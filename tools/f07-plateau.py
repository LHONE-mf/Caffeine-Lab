"""One matched batch. Each arm has a fresh simulator and one continuous page."""
import concurrent.futures
import json
import pathlib
import re
import subprocess
import sys
import tempfile
import time
from importlib import import_module

replay = import_module("f07-replay")
native = replay.native
# The full stream arm is already complete. Simulator needs a connected client.
MODES = ("quietCanvas", "idle", "points", "plain", "prior", "quietPoints")


def inject(hap, dest, mode, candidate=False):
    build = "prior" if mode == "prior" else "final"
    app, bundle, route = native.unpack(hap, dest) if candidate else replay.payload(hap, dest, build)
    page = app / (route + ".js")
    driver = pathlib.Path(__file__).with_name("f07-cycles.js").read_text()
    script = ("\n".join(line.strip() for line in driver.splitlines() if not line.startswith("//"))
              + "\nreplay(function(ViewModel,requireNative,setTimeout,clearTimeout){return "
              + page.read_text().strip() + "\n}," + json.dumps("points" if mode == "quietPoints" else mode) + ");")
    assert len(script.encode()) <= 49152
    page.write_text(script)
    # Count paint entries. Only the negative control discards drawing commands,
    # after getContext and before fillRect. The graph and series still run.
    source = app / "app.js"
    code = source.read_text()
    needle, = re.findall(r'[$\w]+\.fillStyle="#111216"', code)
    hook = 'console.warn("PAINT_CONTOUR");'
    if mode in ("quietCanvas", "quietPoints"):
        hook += 'var noop=function(){};n={fillRect:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop};'
    code = code.replace(needle, hook + needle)
    assert len(code.encode()) <= 49152
    source.write_text(code)
    return app, bundle, route


def monitor(ws, out, deadline, result, pid):
    start = time.monotonic()
    stage = ""
    last = -1
    count = 0
    latest = None
    with (out / "samples.tsv").open("w") as samples:
        while time.monotonic() < deadline:
            try:
                frame = ws.recv(timeout=0.13)
                if isinstance(frame, bytes):
                    count += 1
                    latest = frame
            except TimeoutError:
                pass
            log = (out / "simulator.log").read_text(errors="replace")
            marker = log.rsplit("F07 ", 1)[-1].partition("\n")[0] if "F07 " in log else "startup"
            now = time.monotonic() - start
            if now-last < 1 and marker == stage:
                continue
            stage, last = marker, now
            if marker.startswith("cursor") and latest:
                (out / (marker.split()[0] + ".jpg")).write_bytes(latest[40:])
            rss = subprocess.run(["ps","-o","rss=","-p",str(pid)], capture_output=True, text=True).stdout.strip()
            heap = (out / "commands.log")
            messages = heap.read_bytes().split(b'\0')[:-1] if heap.exists() else []
            mem = [json.loads(m)["result"] for m in messages if b'memoryUsage' in m]
            stats = mem[-1] if mem else {}
            fields = [round(now,3), count, rss, len(mem), stats.get("allocBytes",0),
                      stats.get("peakAllocBytes",0), log.count("PAINT_CONTOUR"), marker]
            print(*fields, sep="\t", file=samples, flush=True)
            if marker.startswith(("PASS","FAIL")):
                result.update(expected_screen=marker.startswith("PASS"), last=fields)
                return


def main(sim, root, hap, prior):
    def measure(mode):
        out = root / mode
        out.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as temp:
            app, bundle, route = inject(prior if mode=="prior" else hap, pathlib.Path(temp), mode)
            result = native.capture(sim, app, bundle, route, out, observer=monitor)
        print(mode, result, flush=True)
        return mode, result
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(MODES)) as pool:
        results = dict(pool.map(measure, MODES))
    (root / "results.json").write_text(json.dumps(results, indent=2))
    if not all(r["expected_screen"] for r in results.values()):
        sys.exit("Incomplete comparison")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]).resolve(strict=True), pathlib.Path(sys.argv[2]), *sys.argv[3:])
