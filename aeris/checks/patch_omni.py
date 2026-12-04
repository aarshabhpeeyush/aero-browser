# Puts the current Aquaris (and the rest of Aeris Core) into an already built Aeris, by swapping it
# into that copy's omni.ja. Used by the automatic checks, so they test today's code without
# rebuilding the whole browser.
# Usage: python3 -I patch_omni.py <path to omni.ja> [build number]
import json, pathlib, shutil, subprocess, sys, tempfile, zipfile

repo = pathlib.Path(__file__).resolve().parents[2]
omni = pathlib.Path(sys.argv[1])
build = sys.argv[2] if len(sys.argv) > 2 else None

with tempfile.TemporaryDirectory() as tmpdir:
    fake = pathlib.Path(tmpdir) / "src"
    (fake / "browser/extensions").mkdir(parents=True)
    (fake / "browser/extensions/moz.build").write_text("DIRS += [\n]\n")
    subprocess.run([sys.executable, "-I", str(repo / "aeris/tools/addon.py"), str(fake)], check=True, cwd=repo, stdout=subprocess.DEVNULL)
    ext = fake / "browser/extensions/aeris/extension"

    version = None
    if build:
        m = json.loads((ext / "manifest.json").read_text())
        version = m["version"] = f'{m["version"]}.{build}'
        (ext / "manifest.json").write_text(json.dumps(m, indent=2))

    prefix = "chrome/browser/builtin-addons/aeris/"
    builtins = "chrome/browser/content/browser/built_in_addons.json"
    tmp = omni.with_suffix(".new")
    with zipfile.ZipFile(omni) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.filename.startswith(prefix):
                continue
            data = zin.read(item.filename)
            if version and item.filename == builtins:
                listing = json.loads(data)
                for b in listing["builtins"]:
                    if b["addon_id"] == "aeris-core@aeris.app":
                        b["addon_version"] = version
                data = json.dumps(listing).encode()
            zout.writestr(item, data)
        for f in ext.rglob("*"):
            if f.is_file():
                zout.write(f, prefix + f.relative_to(ext).as_posix())
    tmp.replace(omni)
    print("patched", sum(1 for f in ext.rglob("*") if f.is_file()), "files", "as " + version if version else "")
