"""Drive ACE Lite at 466x466. Only the initial route uses scripted handlers."""
import json
import pathlib
import re
import subprocess
import sys
import time
from importlib import import_module

native = import_module("native-lite-preview")


def run(sim, hap, out, args, points):
    channel = []

    def observe(ws, folder, deadline, result, pid):
        def frames(seconds, name):
            end = time.monotonic() + seconds
            while time.monotonic() < end:
                try:
                    frame = ws.recv(timeout=max(0.001, end - time.monotonic()))
                except TimeoutError:
                    break
                native.score_frame(frame, folder / (name + ".jpg"))

        def events():
            return re.findall(rb"TOUCH (\w+)", (folder / "simulator.log").read_bytes())

        try:
            frames(0.8, "before")
            rows = result["points"] = []
            for x, y, expected in (points(folder / "before.jpg") if callable(points) else points):
                start = len(events())
                for command in ("MousePress", "MouseRelease"):
                    msg = dict(version="1.0.1", type="action", command=command, args=dict(x=x, y=y))
                    channel[0].sendall(json.dumps(msg).encode() + b"\0")
                    frames(0.12 if command == "MousePress" else 0.45, f"{x}-{y}")
                hits = [key.decode() for key in events()[start:]]
                rows.append(dict(x=x, y=y, expected=expected, hits=hits))
            result["expected_screen"] = bool(rows) and all(row["hits"] == row["expected"] for row in rows)
        except (IndexError, OSError, ValueError) as err:
            result["errors"].append(repr(err))

    return native.probe_copy(sim, hap, out, args, observer=observe, channel=channel)


def main(sim, root, hap, tests=None):
    root.mkdir(parents=True, exist_ok=True)
    code = "import {cases} from './tools/watch-cases.js'; console.log(JSON.stringify(cases()))"
    paths = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code]))
    # Sample outside, in the gap and just inside both ends of each button.
    tests = tests or {
        "graph-back": [(111, 399, []), (229, 399, []), (117, 399, ["s8"])],
        "graph-plan": [(355, 399, []), (236, 399, []), (349, 399, ["s10"])],
        "graph-inner": [(233, 399, []), (222, 399, ["s8"])],
        "graph-steps": [(94, 298, ["k13"]), (371, 298, ["k14"]), (244, 399, ["s10"])],
        "more-back": [(177, 407, []), (288, 407, []), (295, 407, ["s10"])],
    }
    results = {}
    for case, points in tests.items():
        for lang in ("ru", "en", "zh"):
            name = case + "-" + lang
            args = json.dumps([lang, paths[case.split("-")[0]], True])[1:-1]
            result = run(sim, hap, root / name, args, points)
            results[name] = result
            print(name, result, flush=True)
            (root / "results.json").write_text(json.dumps(results, indent=2))
    if not all(r["expected_screen"] for r in results.values()):
        sys.exit("Check touch logs for missing input or unexpected actions")


def watch_cards(sim, root, hap):
    main(sim, root, hap, {
        "home-add": [(233, 332, []), (218, 332, ["k0"])],
        "home-plan": [(233, 297, []), (233, 267, ["k10"])],
        "home-history": [(233, 175, ["k2"])],
        "home-menu": [(170, 403, ["k12"]), (233, 235, ["s2"])],
        "more-graph": [(233, 185, ["s0"])],
        "more-settings": [(233, 319, []), (233, 285, ["s4"])],
        "favorite-portion": [(233, 188, []), (310, 188, ["s1"])],
    })


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]).resolve(strict=True), pathlib.Path(sys.argv[2]), sys.argv[3])
