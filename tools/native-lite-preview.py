"""Capture native SDK simulator frames from existing, unmodified BIN payloads.

Protocol: https://github.com/ohosvscode/previewer-frontend/blob/main/docs/protocol.md
This drives ACE Lite, not a mock. It doesn't test the on-watch installer or firmware.
"""
from importlib import import_module
import io
import json
import pathlib
import socket
import tempfile
import struct
import subprocess
import sys
import threading
import time
import uuid
import zipfile

from PIL import Image
from websockets.sync.client import connect


def unpack(hap, target):
    with zipfile.ZipFile(hap) as archive:
        names = archive.namelist()
        if len(names) != 1 or not names[0].endswith(".bin"):
            raise ValueError("Expected one unsigned BIN")
        stream = io.BytesIO(archive.read(names[0]))

    def take(size):
        if size > len(stream.getbuffer()) - stream.tell():
            raise ValueError("Truncated BIN")
        return stream.read(size)

    def string():
        return take(struct.unpack(">I", take(4))[0]).decode()

    if take(1) != b"\xbe":
        raise ValueError("Invalid magic")
    bundle = string()
    seen = set()
    while stream.tell() < len(stream.getbuffer()):
        name, directory = string(), string()
        path = pathlib.PurePosixPath(directory.lstrip("/")) / name
        if path.is_absolute() or ".." in path.parts or path in seen:
            raise ValueError("Unsafe or duplicate path")
        seen.add(path)
        dest = target / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(take(struct.unpack(">Q", take(8))[0]))
    config = json.loads((target / "config.json").read_text())
    if config["app"]["bundleName"] != bundle:
        raise ValueError("Bundle mismatch")
    mod = config["module"]
    ability = next(a for a in mod["abilities"] if a["name"] == mod["mainAbility"])
    route = next(r for r in mod["js"] if r["name"] == ability["name"])
    app = target / "assets/js" / ability["srcPath"]
    return app, bundle, route["pages"][0]


def drain(listener, filename, channel):
    listener.settimeout(8)
    try:
        conn, _ = listener.accept()
        with conn, filename.open("wb") as log:
            if channel is not None:
                channel.append(conn)
            while data := conn.recv(4096):
                log.write(data)
                log.flush()
    except OSError:
        pass


STAT_PLOTS = ("statsPlotYear", "statsPlotMonth", "statsPlotLine", "statsPlotEmpty")
CHARTS = ("graph", "cursor", "reloaded", "rangeOn", "historical", "more", "tripleMenu", "compare", "short", "long")


def score_frame(frame, dest):
    if not isinstance(frame, bytes) or len(frame) < 43:
        raise ValueError("Invalid frame")
    magic, ow, oh, w, h, version = struct.unpack_from(">IiiiiH", frame)
    if (magic, ow, oh, w, h, version) != (0x12345678, 466, 466, 466, 466, 2):
        raise ValueError("Unexpected frame header")
    payload = frame[40:]
    img = Image.open(io.BytesIO(payload)).convert("RGB")
    if img.size != (466, 466):
        raise ValueError("Unexpected JPEG dimensions")
    dest.write_bytes(payload)
    pixels = list(img.crop((83, 83, 383, 383)).getdata())
    case = dest.parent.name.split("-")[0]
    if case in STAT_PLOTS:
        canvas = list(img.crop((107, 168, 359, 285)).getdata())
        accent = sum(1 for r, g, b in canvas if r > 165 and g > 80 and r > b + 65)
        surface = sum(1 for r, g, b in canvas if 14 <= r <= 20 and 15 <= g <= 22 and 17 <= b <= 25)
        return {"accent": accent, "canvas": surface,
                "expected_screen": surface > 12000 and (case == "statsPlotEmpty" or accent > 25)}
    if case in CHARTS:
        orange = sum(1 for r, g, b in pixels if r > 165 and g > 95 and r > b + 75)
        blue = sum(1 for r, g, b in pixels if b > 150 and b > r + 50)
        return {"orange": orange, "blue": blue, "expected_screen": orange > 30 and blue > 20}
    if case not in ("old", "meta", "cjs"):
        dark = sum(1 for r, g, b in pixels if max(r, g, b) < 38)
        white = sum(1 for r, g, b in pixels if min(r, g, b) > 200)
        return {"dark": dark, "white": white, "expected_screen": dark > 15000 and white > 50}
    green = sum(1 for r, g, b in pixels if g > r + 25 and g > b + 15 and 40 < g < 140)
    red = sum(1 for r, g, b in pixels if r > g + 35 and r > b + 25 and 55 < r < 135)
    white = sum(1 for r, g, b in pixels if min(r, g, b) > 200)
    return {"red_pixels": red, "green_pixels": green, "white_pixels": white,
            "expected_screen": (red if dest.parent.name in ("current", "recipe", "model") else green) > 15000 and white > 50}


def follow(ws, out, deadline, result, pid):
    # A connection and a rendered launch page are not a completed route.
    count = 0
    start = time.monotonic()
    stage = ""
    sampled = 0
    while time.monotonic() < deadline:
        try:
            frame = ws.recv(timeout=1)
            if isinstance(frame, bytes):
                dest = out / f"step-{count:03}.jpg"
                if struct.unpack_from(">IiiiiH", frame)[:5] != (0x12345678, 466, 466, 466, 466):
                    raise ValueError("Invalid live frame")
                dest.write_bytes(frame[40:])
                count += 1
        except TimeoutError:
            pass
        log = (out / "simulator.log").read_text(errors="replace")
        markers = [line.split("F07 ")[-1] for line in log.splitlines() if "F07 " in line]
        result.update(frame_count=count, markers=markers)
        if out.name == "final-cycles" and (time.monotonic() - sampled >= 1 or (markers and stage != markers[-1])):
            stage = markers[-1] if markers else "startup"
            sampled = time.monotonic()
            rss = subprocess.run(["ps", "-o", "rss=", "-p", str(pid)], capture_output=True, text=True).stdout.strip()
            with (out / "memory.tsv").open("a") as samples:
                samples.write(f"{time.monotonic()-start:.3f}\t{count}\t{rss}\t{stage}\n")
        if "F07 FAIL" in log or "F07 PASS" in log:
            result["expected_screen"] = "F07 PASS" in log and count > 10
            return


def capture(sim, app, bundle, route, out, replay=False, observer=None, screen_mode=None, channel=None):
    sid = uuid.uuid4().hex
    base = "lite" + sid[:16]
    pipe = pathlib.Path("/tmp") / (base + "_commandPipe")
    with socket.socket() as reserve:
        reserve.bind(("127.0.0.1", 0))
        port = reserve.getsockname()[1]
    result = {"expected_screen": False, "frames": [], "errors": []}
    with socket.socket(socket.AF_UNIX) as listener:
        listener.bind(str(pipe))
        listener.listen(1)
        thread = threading.Thread(target=drain, args=(listener, out / "commands.log", channel), daemon=True)
        thread.start()
        try:
            with (out / "simulator.log").open("wb") as log:
                args = [str(sim), "-device", "liteWearable", "-shape", "circle",
                        "-or", "466", "466", "-cr", "466", "466", "-j", str(app),
                        "-n", bundle, "-url", route, "-s", base,
                        "-lws", str(port), "-sid", sid]
                if screen_mode:
                    args.extend(["-sm", screen_mode])
                with subprocess.Popen(args, cwd=sim.parent, stdout=log, stderr=subprocess.STDOUT) as proc:
                    try:
                        deadline = time.monotonic() + (210 if out.name == "final-cycles" else 80 if replay else 20)
                        if observer:
                            deadline = time.monotonic() + (115 if screen_mode else 450)
                        while time.monotonic() < deadline and proc.poll() is None:
                            try:
                                with connect(f"ws://127.0.0.1:{port}/{sid}", open_timeout=2, close_timeout=1) as ws:
                                    if observer:
                                        observer(ws, out, deadline, result, proc.pid)
                                        break
                                    if replay:
                                        follow(ws, out, deadline, result, proc.pid)
                                        break
                                    if out.name.split("-")[0] in CHARTS + STAT_PLOTS:
                                        # The simulator first emits the launch screen, then the paced Canvas.
                                        for i in range(12):
                                            frame = ws.recv(timeout=3)
                                            stats = score_frame(frame, out / f"frame-{i}.jpg")
                                            result["frames"].append(stats)
                                            if stats["expected_screen"]:
                                                result["expected_screen"] = True
                                                break
                                        break
                                    frame = ws.recv(timeout=3)
                                    stats = score_frame(frame, out / f"frame-{len(result['frames'])}.jpg")
                                    result["frames"].append(stats)
                                    if stats["expected_screen"]:
                                        result["expected_screen"] = True
                                        break
                            except (OSError, TimeoutError, ValueError) as err:
                                result["errors"].append(str(err))
                            except Exception as err:
                                result["errors"].append(f"{type(err).__name__}: {err}")
                            time.sleep(0.25)
                        result["exit_before_cleanup"] = proc.poll()
                    finally:
                        if proc.poll() is None:
                            proc.kill()
                        proc.wait(timeout=5)
        finally:
            pipe.unlink(missing_ok=True)
            thread.join(timeout=1)
    return result


def probe_copy(sim, hap, out, args, **options):
    # Never edit the original preview, artifact or device storage.
    out.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        app, bundle, route = unpack(hap, pathlib.Path(temp))
        page = app / (route + ".js")
        method = "watchProbe" if args else "recipePreview"
        script = "watch-probe.js" if args else "recipe-preview.js"
        probe = pathlib.Path(__file__).with_name(script).read_text()
        page.write_text(probe + "\n" + method + "(function(ViewModel,requireNative,setTimeout,clearTimeout){return " +
                        page.read_text().strip() + "\n}," + (args or json.dumps(out.name)) + ");")
        return capture(sim, app, bundle, route, out, **options)


def main():
    sim = pathlib.Path(sys.argv[1]).resolve(strict=True)
    root = pathlib.Path(sys.argv[2]).resolve()
    results = {}
    names = ("current",) if len(sys.argv) == 4 else ("old", "cjs", "meta")
    for name, hap in zip(names, sys.argv[3:], strict=True):
        out = root / name
        out.mkdir(parents=True, exist_ok=True)
        try:
            app, bundle, route = unpack(hap, out / "payload")
            results[name] = capture(sim, app, bundle, route, out)
        except Exception as err:
            results[name] = {"expected_screen": False, "error": repr(err)}
        print(name, json.dumps(results[name]), flush=True)
    if names == ("current",) and results["current"]["expected_screen"]:
        results["recipe"] = probe_copy(sim, sys.argv[3], root / "recipe", None)
        code = "import {cases} from './tools/watch-cases.js'; console.log(JSON.stringify(cases()))"
        paths = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code]))
        gallery = ['<meta charset="utf-8"><style>body{background:#24252a;color:white;font:16px sans-serif}'
                   'figure{display:inline-grid;margin:6px}img{border-radius:50%}input:checked~figure img{width:37mm}'
                   '</style><input type=checkbox id=size><label for=size>37 mm (approx.) / 466 px</label><hr>']
        invalid_stats = []
        for case, steps in paths.items():
            for lang in ("ru", "en", "zh"):
                name = case + "-" + lang
                args = json.dumps(lang) + "," + json.dumps(steps)
                result = probe_copy(sim, sys.argv[3], root / name, args)
                results[name] = result
                if case.startswith(("stats", "breakdown")):
                    route = ("breakdown" if case.startswith("breakdown") else
                             "goalsReport" if case.startswith("statsGoal") and case != "statsGoalLink" else
                             "awards" if case == "statsAwards" else
                             "statsPlot" if case.startswith("statsPlot") else "statistics")
                    log = (root / name / "simulator.log").read_text(errors="replace")
                    if (not result["expected_screen"] or f"P6 {route} " not in log or
                            (case == "statsYearLast" and " · 00:00" not in log)):
                        invalid_stats.append(name)
                print(name, result["expected_screen"], flush=True)
                if result["frames"]:
                    frame = len(result["frames"]) - 1
                    gallery.append(f'<figure>{name}<img src="{name}/frame-{frame}.jpg"></figure>')
            (root / "index.html").write_text("\n".join(gallery))
            (root / "results.json").write_text(json.dumps(results, indent=2))
        import_module("f07-touch").watch_cards(sim, root / "touch", sys.argv[3])
        missing = [key for key, result in results.items() if not result["expected_screen"]]
        if missing:
            sys.exit(f"Missing native frames: {missing}")
        if invalid_stats:
            sys.exit(f"Missing native statistics states: {invalid_stats}")
    (root / "results.json").write_text(json.dumps(results, indent=2))
    if names == ("current",):
        if not results["current"]["expected_screen"]:
            sys.exit("Current app did not render the expected screen")
    elif results["old"]["expected_screen"] or not all(results[n]["expected_screen"] for n in ("cjs", "meta")):
        sys.exit("Native preview did not reproduce the expected negative/positive controls")


if __name__ == "__main__":
    main()
