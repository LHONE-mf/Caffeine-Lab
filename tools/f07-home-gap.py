"""Measure the same synthetic home states in two ACE Lite builds."""
import json
import pathlib
import subprocess
import sys
from importlib import import_module

from PIL import Image

native = import_module("native-lite-preview")
CASES = ("goalZero", "goalHalf", "goalOff")


def frame(folder, result):
    if not result["expected_screen"]:
        raise ValueError(f"Missing home frame: {folder}")
    return folder / f"frame-{len(result['frames'])-1}.jpg"


def measure(path, case):
    img = Image.open(path).convert("RGB")
    if img.size != (466, 466):
        raise ValueError(f"Invalid frame size: {path}")

    def color(x, y, expected):
        return max(abs(a-b) for a, b in zip(img.getpixel((x, y)), expected)) <= 9

    # Both samples are inside the flat part of the card. One avoids text.
    card = max(y for y in range(195, 220)
               if any(color(x, y, (27, 30, 35)) for x in (94, 373)))
    rail = [y for y in range(215, 241) if color(340, y, (54, 62, 73))]
    hint = min(y for y in range(239, 281)
               if sum(min(img.getpixel((x, y))) > 135 for x in range(90, 376)) > 4)
    if bool(rail) != (case != "goalOff"):
        raise ValueError(f"Wrong rail visibility: {path}")
    if rail:
        filled = color(115, rail[len(rail)//2], (144, 199, 255))
        if filled != (case == "goalHalf"):
            raise ValueError(f"Wrong rail fill: {path}")

    clearance = []
    for left, right in ((52, 233), (233, 414)):
        for top, end, palette in (
            (280, 357, ((144, 199, 255), (37, 41, 46))),
            (357, 425, ((34, 38, 44),)),
        ):
            radius = max(((x-232.5)**2+(y-232.5)**2)**0.5
                         for y in range(top,end) for x in range(left,right)
                         if any(color(x,y,tone) for tone in palette))
            clearance.append(round(233-radius,1))

    return {
        "card_to_rail": min(rail)-card-1 if rail else None,
        "rail_to_hint": hint-max(rail)-1 if rail else None,
        "card_to_hint": hint-card-1,
        "button_clearance": min(clearance),
    }


def main(sim, root, baseline_hap):
    before = root / "home-gap-before"
    before.mkdir()
    code = "import {cases} from './tools/watch-cases.js'; console.log(JSON.stringify(cases()))"
    paths = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code]))
    current = json.loads((root / "results.json").read_text())
    rows, figures = {}, []
    for case in CASES:
        for lang in ("ru", "en", "zh"):
            name = f"{case}-{lang}"
            args = json.dumps(lang) + "," + json.dumps(paths[case])
            original = native.probe_copy(sim, baseline_hap, before / name, args)
            files = [frame(before / name, original), frame(root / name, current[name])]
            a,b = (measure(path, case) for path in files)
            rows[name] = {"before": a, "after": b}
            figures.append(f'<section><h2>{name}</h2>' + "".join(
                f'<img src="{path.relative_to(root)}" alt="{label} {name}">'
                for path, label in zip(files, ("Before", "After"))) + '</section>')
    (root / "home-gap.json").write_text(json.dumps(rows, indent=2))
    (root / "home-gap.html").write_text(
        '<meta charset="utf-8"><style>body{background:#23252a;color:white}'
        'img{border-radius:50%;margin:4px}</style><h1>Home · before / after</h1>' + "".join(figures))
    for name,row in rows.items():
        a,b = row["before"],row["after"]
        if b["button_clearance"] < 6:
            raise ValueError(f"Button near the circle boundary: {name} {b}")
        if b["card_to_rail"] is not None:
            if b["card_to_rail"]-a["card_to_rail"] < 4 or b["rail_to_hint"] < 8:
                raise ValueError(f"Insufficient clearance: {name} {a} -> {b}")


if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]).resolve(strict=True), pathlib.Path(sys.argv[2]), sys.argv[3])
