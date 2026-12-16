"""One live page per case. Only the simulator copy gets a driver."""
import hashlib
import json
import pathlib
import sys
import tempfile
import zipfile

from importlib import import_module

native = import_module("native-lite-preview")
HASHES = {
    "final": "931859638f7d5d7f2f0964f37f17a23e78cbda7488d38bdf2286e736e73cf06e",
    "internal": "f91f3ecdab6829d0666353ebecf35af33054f5963a9d76adfe7b5632e04216b7",
    "prior": "5306259fb7ced25e421f9fa1e1810faec748dbcb6cb8c86a2ca5e32f4109beeb",
}


def steps(build, mode):
    menu = [4] if build == "final" else []
    route = [0,2,2,0,0,11,3,2,5,11,4,2,3,0,0,11,7]
    if mode == "typical":
        route += [12,5,12,4,12,6,"nextDay"]
    route += [12,"swipe","exit",12,4,1,7,12,5,7,12,6,7,"mark",
              12,9,"24 h",0,"48 h",0,"12 h",0,"24 h","plot",14,13]
    if mode != "plain":
        route += [16,"turn"]
    if menu:
        route += ["point",4,10,"back"]
        if mode == "fast":
            route += ["repeat"]
    route += menu+[2,"range"]+menu+[3,"peak",10]+menu+[1,"date"]
    if mode == "empty":
        route += [2,0,2,6,1,2,1,5]
    route += [11]+menu+([4] if menu else [11])
    return route+["24 h",12,12,0,8,0,11,"result",10,10,10,"done"]


def payload(hap, dest, build):
    with zipfile.ZipFile(hap) as package:
        raw = package.read("entry-default-unsigned.bin")
    assert hashlib.sha256(raw).hexdigest() == HASHES[build]
    return native.unpack(hap, dest)


def inject(hap, dest, build, mode):
    app, bundle, route = payload(hap, dest, build)
    page = app / (route + ".js")
    cycles = mode == "cycles"
    driver = pathlib.Path(__file__).with_name("f07-cycles.js" if cycles else "f07-live.js").read_text()
    params = "ViewModel,requireNative" + (",setTimeout,clearTimeout" if cycles else "")
    args = "12" if cycles else json.dumps(steps(build, mode), separators=(",",":")) + (",35" if mode == "fast" else ",360")
    script = ("\n".join(line.strip() for line in driver.splitlines() if not line.startswith("//"))
              + "\nreplay(function(" + params + "){return " + page.read_text().strip() + "\n}," + args + ");")
    assert len(script.encode()) <= 49152
    page.write_text(script)
    return app, bundle, route


def run(sim, root, inputs):
    results = {}
    for build, hap in zip(list(HASHES)[:1] if len(inputs)==1 else HASHES, inputs, strict=True):
        modes = ["focus","plain","fast","empty","typical"] if build == "final" else ["focus"]
        for mode in (["cycles"] if len(inputs)==1 else modes):
            name = build + "-" + mode
            out = root / name
            out.mkdir(parents=True, exist_ok=True)
            with tempfile.TemporaryDirectory() as temp:
                app, bundle, route = inject(hap, pathlib.Path(temp), build, mode)
                results[name] = native.capture(sim, app, bundle, route, out, replay=True)
            (root / "results.json").write_text(json.dumps(results, indent=2))
            print(name, results[name], flush=True)
    if not all(r["expected_screen"] for r in results.values()):
        sys.exit("Incomplete replay, inspect last step and frames")


if __name__ == "__main__":
    run(pathlib.Path(sys.argv[1]).resolve(strict=True), pathlib.Path(sys.argv[2]), sys.argv[3:])
