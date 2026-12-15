# Build a small, signed Aquaris update: just Aquaris's own files (aquaris/), not a whole Aeris.
# Aquaris downloads these from the "aquaris-<version>" GitHub releases (see aquaris/updates.js),
# checks the signature with the public key it carries, and Aeris Core loads the new files the next
# time Aquaris starts (see "Aquaris updates" in aeris/addon/api/parent.js).
#
# Usage: aquaris_update.py <out folder> <private key .pem> [--min-engine 1.4.2]
# Makes:  aquaris-update-<v>.zip, aquaris-update-<v>.json and aquaris-update-<v>.json.sig
# The .json says the version, the engine it needs, the zip's size and SHA-256, and what's new.
# The .sig is an Ed25519 signature of the .json's exact bytes (base64), made with openssl.
import base64, hashlib, json, pathlib, re, subprocess, sys, tempfile, zipfile

repo = pathlib.Path(__file__).resolve().parents[2]
src = repo / "aquaris"
SKIP = re.compile(r"(^|/)(__pycache__|\.DS_Store|Thumbs\.db)(/|$)")


def whats_new():
    text = (src / "tour.js").read_text(encoding="utf-8")
    version = re.search(r'const AQUARIS_RELEASE = "([^"]+)"', text).group(1)
    block = text[text.index("const WHATS_NEW = [") :]
    block = block[block.index(f'["{version}", [') :]
    notes = []
    for line in block.splitlines()[1:]:
        line = line.strip().rstrip(",")
        if line.startswith("]]"):
            break
        if line.startswith('["'):
            # each item is ["icon", "title", "words"]; the words may be in '…' when they hold quotes
            parts = re.findall(r'"((?:[^"\\]|\\.)*)"|\'((?:[^\'\\]|\\.)*)\'', line)
            notes.append([re.sub(r"\\(.)", r"\1", x or y) for x, y in parts][:3])
    return version, notes


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        sys.exit(__doc__ or "usage: aquaris_update.py <out> <key.pem> [--min-engine X]")
    out, key = pathlib.Path(args[0]), pathlib.Path(args[1])
    min_engine = args[args.index("--min-engine") + 1] if "--min-engine" in args else (repo / "aeris/version.txt").read_text().strip()
    version, notes = whats_new()
    out.mkdir(parents=True, exist_ok=True)

    zpath = out / f"aquaris-update-{version}.zip"
    files = sorted(p for p in src.rglob("*") if p.is_file() and not SKIP.search(p.relative_to(src).as_posix()))
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in files:
            info = zipfile.ZipInfo(p.relative_to(src).as_posix(), date_time=(2020, 1, 1, 0, 0, 0))   # same bytes every build
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, p.read_bytes())
    data = zpath.read_bytes()

    info = {
        "aquaris": version,
        "minEngine": min_engine,
        "zip": zpath.name,
        "size": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "files": len(files),
        "notes": notes,
    }
    jpath = out / f"aquaris-update-{version}.json"
    jpath.write_text(json.dumps(info, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")

    with tempfile.TemporaryDirectory() as tmp:
        raw = pathlib.Path(tmp) / "sig"
        subprocess.run(["openssl", "pkeyutl", "-sign", "-rawin", "-inkey", str(key), "-in", str(jpath), "-out", str(raw)], check=True)
        (out / (jpath.name + ".sig")).write_text(base64.b64encode(raw.read_bytes()).decode() + "\n", newline="\n")
    print(f"Aquaris {version} update: {len(files)} files, {len(data) / 1e6:.1f} MB, needs engine {min_engine}")


if __name__ == "__main__":
    main()
