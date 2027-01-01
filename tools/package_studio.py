"""Finish the checked desktop package without loading the entire library into RAM."""
import shutil
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent.parent
GENERATED = ROOT / "site/generated"


def package():
    subprocess.run(["node", "tools/library-lock.mjs"], cwd=ROOT, check=True)
    library = ROOT / "public/library"
    files = sorted(p for p in library.rglob("*") if p.is_file())
    output = GENERATED / "Mazat.zip"
    base = GENERATED / "studio-base.zip"
    # Reject a stale editor before replacing a previously verified download.
    with ZipFile(base) as archive:
        for key in ("tools/mcp.js", "dist/index.html"):
            if archive.read(key) != (ROOT / key).read_bytes():
                raise RuntimeError(f"Stale {key} in desktop package. Run npm run build first.")
        if any(key.startswith("public/") or key in ("src/source-identity.js", "src/source-ids.json")
               for key in archive.namelist()):
            raise RuntimeError("Unexpected source library in desktop package. Run npm run build first.")
    shutil.copyfile(base, output)
    with ZipFile(output, "a", compression=ZIP_DEFLATED, compresslevel=4) as archive:
        for path in files:
            archive.write(path, path.relative_to(ROOT).as_posix())
    with ZipFile(output) as archive:
        for path in files:
            key = path.relative_to(ROOT).as_posix()
            if archive.read(key) != path.read_bytes():
                raise RuntimeError("Incorrect packaged asset " + key)
        for key in (
            "dist/index.html", "launch.py", "START HERE.txt", "AGENTS.md", "tools/mcp.js",
            "tools/create.mjs", "tools/pieces.mjs", "tools/find.mjs",
            "tools/qa-hair-motion.mjs", "src/integration/vrm/springs.mjs",
            "src/retired-wardrobe.js", "src/wardrobe-archive.json",
            "examples/wardrobe.json", "examples/anime-detailed.json",
            "examples/anime.json", "examples/asymmetric.json", "docs/accessories.md",
            "docs/anime-detailed.md", "docs/tactical-gear.md",
        ):
            archive.getinfo(key)
    if output.stat().st_size >= 2**31:
        raise RuntimeError("Package too large for GitHub Releases")
    print(f"Verified {len(files)} library assets in {output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    package()
