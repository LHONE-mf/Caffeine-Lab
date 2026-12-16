"""Compare the SDK screen transport modes with one identical graph trace each."""
import json
import pathlib
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from importlib import import_module

probe = import_module("f07-plateau")


def main(sim, root, hap, candidate=None):
    modes = ("before", "after") if candidate else ("dynamic", "static")
    def measure(mode):
        out = root / mode
        out.mkdir(parents=True)
        with tempfile.TemporaryDirectory() as temp:
            after = mode == "after"
            app, bundle, route = probe.inject(candidate if after else hap, pathlib.Path(temp),
                                              "cursor" if candidate else "transport", after)
            result = probe.native.capture(sim, app, bundle, route, out,
                                          observer=probe.monitor, screen_mode="dynamic" if candidate else mode)
        return mode, result

    with ThreadPoolExecutor(2) as pool:
        results = dict(pool.map(measure, modes))
    (root / "results.json").write_text(json.dumps(results, indent=2))
    for mode, result in results.items():
        if not result["expected_screen"]:
            sys.exit(f"{mode}: no PASS")
        rows = [line.split("\t") for line in (root / mode / "samples.tsv").read_text().splitlines()]
        start = next(row for row in rows if row[-1].startswith("back 0 "))
        end = next(row for row in rows if row[-1].startswith("back 8 "))
        frames = int(end[1]) - int(start[1])
        paints = int(end[6]) - int(start[6])
        print(mode, "frames", frames, "paints", paints, "RSS delta KiB", int(end[2])-int(start[2]))
        if int(start[6]) != 4 or paints != (0 if mode == "after" else 160) or (frames > 0) != (mode != "static"):
            sys.exit("Unmatched drawing or ineffective screen mode")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]).resolve(strict=True), pathlib.Path(sys.argv[2]), *sys.argv[3:])
