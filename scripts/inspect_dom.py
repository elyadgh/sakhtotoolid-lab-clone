import os
import subprocess
from bs4 import BeautifulSoup

# 1. Inspect vernier-caliper & cnc-gcode DOM + all script/css files in detail
for path in ["docs/lab/vernier-caliper/index.html", "docs/lab/cnc-gcode/index.html", "docs/lab/index.html"]:
    print("=" * 70)
    print("DEEP INSPECT:", path)
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        soup = BeautifulSoup(f.read(), "html.parser")

    base_dir = os.path.dirname(path)
    print("-- CSS LINKS --")
    for link in soup.find_all("link", rel=lambda r: r and "stylesheet" in [x.lower() for x in r]):
        href = link.get("href", "")
        full = os.path.normpath(os.path.join(base_dir, href))
        sz = os.path.getsize(full) if os.path.exists(full) else -1
        head_txt = ""
        if os.path.exists(full):
            with open(full, "r", encoding="utf-8", errors="ignore") as cf:
                head_txt = cf.read(140).replace("\n", " ")
        print(f"  CSS {href} ({sz}B): {head_txt!r}")

    print("-- EXTERNAL SCRIPTS --")
    for s in soup.find_all("script", src=True):
        src = s.get("src", "")
        full = os.path.normpath(os.path.join(base_dir, src))
        sz = os.path.getsize(full) if os.path.exists(full) else -1
        head_txt = ""
        if os.path.exists(full):
            with open(full, "r", encoding="utf-8", errors="ignore") as jf:
                head_txt = jf.read(160).replace("\n", " ")
        print(f"  JS {src} ({sz}B): {head_txt!r}")

    main_el = soup.find("main")
    if main_el:
        print("-- MAIN CHILDREN --")
        for child in main_el.find_all(recursive=False):
            print(" ", child.name, child.get("id"), child.get("class"), "len=", len(str(child)))
        # Find where the canvas lives
        for c in main_el.find_all("canvas"):
            anc = []
            p = c.parent
            while p and p.name != "body":
                anc.append(f"{p.name}#{p.get('id') or ''}.{'.'.join(p.get('class') or [])[:50]}")
                p = p.parent
            print("  CANVAS ANCESTORS:", " <- ".join(anc))

    # Also print top-level body children
    body = soup.find("body")
    if body:
        print("-- BODY CHILDREN --")
        for child in body.find_all(recursive=False):
            if child.name in ("div", "header", "footer", "main", "section", "nav", "aside"):
                print(" ", child.name, child.get("id"), child.get("class"), "len=", len(str(child)))

# 2. Check Rust toolchain and run sim-core unit tests!
print("=" * 70)
print("RUST CHECK:")
r = subprocess.run(["cargo", "test", "--manifest-path", "crates/sim-core/Cargo.toml"], capture_output=True, text=True)
print(r.stdout)
print(r.stderr)
print("CARGO TEST EXIT:", r.returncode)
