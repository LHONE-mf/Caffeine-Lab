"""Measure rendered ACE Lite rows and replay physical-coordinate taps."""
import io
import json
import math
import pathlib
import subprocess
import sys
import zipfile
from importlib import import_module

from PIL import Image

touch = import_module("f07-touch")
nav_color = (34, 38, 44)


def measure(img):
    pixels = img.convert("RGB").load()
    bands = []
    edge = 0
    for y in range(150, 455):
        face = [x for x in range(45, 421) if
                max(abs(a - b) for a, b in zip(pixels[x, y], nav_color)) <= 6]
        if len(face) > 61:
            if bands and y - bands[-1][1] <= 3:
                bands[-1][1] = y
            else:
                bands.append([y, y])
            for x in face:
                edge = max(edge, math.hypot(x - 232.5, y - 232.5))
    return bands, round(233 - edge, 1)


def gaps(bands):
    return [b[0] - a[1] - 1 for a, b in zip(bands, bands[1:])]


def inspect(root, baseline):
    results = json.loads((root / "results.json").read_text())
    old = json.loads(baseline.read("results.json"))
    evidence = {}
    prefixes = ("planMore", "statsYear", "statsMidnight")
    for key, result in results.items():
        if not key.startswith(prefixes):
            continue
        path = root / key / f"frame-{len(result['frames']) - 1}.jpg"
        img = Image.open(path)
        bands, edge = measure(img)
        primary = key.startswith("planMore") or not key.startswith("statsMidnight")
        expected = 3 if primary else 2
        assert len(bands) >= expected, (key, bands)
        measured = gaps(bands[-2:] if key.startswith("planMore") else bands[-expected:])
        assert all(8 <= gap <= 23 for gap in measured), (key, bands, measured)
        assert edge >= 2, (key, edge)
        item = {"bands": bands, "gaps": measured, "circle_px": edge}
        if key.startswith("planMore"):
            top = bands[-3][0]
            text = img.convert("RGB").load()
            ink = [y for y in range(top - 30, top) if
                   sum(min(text[x, y]) > 130 for x in range(72, 395)) > 4]
            assert ink and top - ink[-1] - 1 >= 8, (key, top, ink)
            item["note_gap"] = top - ink[-1] - 1
        lang = key.rsplit("-", 1)[1]
        match = f"stats-{lang}" if key == f"statsYear-{lang}" else key
        if match in old:
            frame = len(old[match]["frames"]) - 1
            prev, old_edge = measure(Image.open(io.BytesIO(baseline.read(f"{match}/frame-{frame}.jpg"))))
            item["baseline_bands"] = prev
            item["baseline_circle_px"] = old_edge
        evidence[key] = item
    assert len(evidence) >= 30, len(evidence)
    (root / "pagination-geometry.json").write_text(json.dumps(evidence, indent=2))
    print("Pagination pixel checks", len(evidence), flush=True)


def main(sim, root, hap, before=None):
    if before:
        with zipfile.ZipFile(before) as baseline:
            inspect(root, baseline)
    at = root / "pagination-touch"
    at.mkdir(exist_ok=True)
    module = "import {cases} from './tools/watch-cases.js'; console.log(JSON.stringify(cases()))"
    paths = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", module]))
    evidence = {}
    for case in ("planMore", "statsYear", "statsGoalLink"):
        for lang in ("ru", "en", "zh"):
            def points(path):
                bands, edge = measure(Image.open(path))
                card, pager, footer = bands[-3:]
                if case == "statsGoalLink":
                    assert edge >= 2 and min(gaps(bands[-3:])) >= 8, (bands, edge)
                    return [(233, (card[1]+pager[0])//2, []),
                            (233, (pager[1]+footer[0])//2, []),
                            (233, card[0]+4, ["s2"])]
                return [(233, pager[0] - 3, []),
                        (233, (pager[1] + footer[0]) // 2, []),
                        (233, pager[1] - 3, ["s11"])]

            name = f"{case}-{lang}"
            args = json.dumps([lang, paths[case], True])[1:-1]
            result = touch.run(sim, hap, at / name, args, points)
            print(name, result, flush=True)
            evidence[name] = result
            (at / "results.json").write_text(json.dumps(evidence, indent=2))
            assert result["expected_screen"], name
            assert b"TOUCH write" not in (at / name / "simulator.log").read_bytes()


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]).resolve(strict=True), pathlib.Path(sys.argv[2]), *sys.argv[3:])
