"""Read-only comparison of existing HAPs using standalone JerryScript.

Native ACE functions are stubs, so a pass is not a device launch test.
"""
import io
import json
import pathlib
import struct
import subprocess
import sys
import tempfile
import zipfile


def read_payload(hap):
    with zipfile.ZipFile(hap) as archive:
        names = archive.namelist()
        if len(names) != 1 or not names[0].endswith(".bin"):
            raise ValueError("Expected one BIN")
        stream = io.BytesIO(archive.read(names[0]))
    if stream.read(1) != b"\xbe":
        raise ValueError("Invalid BIN magic")

    def read_exact(size):
        if size > len(stream.getbuffer()) - stream.tell():
            raise ValueError("Truncated BIN")
        return stream.read(size)

    def string():
        return read_exact(struct.unpack(">I", read_exact(4))[0]).decode()

    bundle = string()
    files = {}
    while stream.tell() < len(stream.getbuffer()):
        name, directory = string(), string()
        path = (directory + "/" if directory else "") + name
        if path in files:
            raise ValueError("Duplicate BIN entry")
        files[path] = read_exact(struct.unpack(">Q", read_exact(8))[0])
    config = json.loads(files["config.json"])
    if bundle != config["app"]["bundleName"]:
        raise ValueError("Bundle mismatch")
    module = config["module"]
    ability = next(a for a in module["abilities"] if a["name"] == module["mainAbility"])
    route = next(r for r in module["js"] if r["name"] == ability["name"])
    root = "/assets/js/" + ability["srcPath"] + "/"
    print("BIN paths:", root, route["pages"][0], flush=True)
    return files[root + "app.js"].decode(), files[root + route["pages"][0] + ".js"].decode()


def execute(engine, hap):
    app, page = map(json.dumps, read_payload(hap))
    script = """
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function ViewModel(options) {
  check(options && typeof options === 'object', 'Missing options');
  for (var key in options) {
    if (Object.prototype.hasOwnProperty.call(options, key)) this[key] = options[key];
  }
}
function _c(tag, props, children) {
  return {tag: tag, props: props, children: children};
}
var app = eval(APP_SOURCE);
check(app instanceof ViewModel, 'App model');
check(typeof app.onCreate === 'function', 'App lifecycle');
app.onCreate();
var page = eval(PAGE_SOURCE);
check(page instanceof ViewModel, 'Page model');
check(typeof page.render === 'function', 'Render function');
check(page.data && page.styleSheet, 'Page data and styles');
for (var key in page.data) page[key] = page.data[key];
var view = page.render(page);
check(view.tag === 'div' && view.children[0].tag === 'text', 'Render tree');
check(view.children[0].props.attrs.value() === page.title, 'Text binding');
check(typeof page.title === 'string', 'Text value');
app.onDestroy();
print('PASS: JerryScript evaluated both packed scripts and smoke render');
""".replace("APP_SOURCE", app).replace("PAGE_SOURCE", page)
    with tempfile.TemporaryDirectory() as directory:
        path = pathlib.Path(directory) / "runtime-check.js"
        path.write_text(script, encoding="utf-8")
        return subprocess.run([engine, str(path)], timeout=15, check=False).returncode


if __name__ == "__main__":
    engine, baseline, corrected = sys.argv[1:]
    print("Baseline (negative control):", flush=True)
    old_status = execute(engine, baseline)
    print("Corrected payload:", flush=True)
    new_status = execute(engine, corrected)
    print(f"Exit status: baseline={old_status}, corrected={new_status}", flush=True)
    if old_status == 0 or new_status != 0:
        sys.exit(1)
