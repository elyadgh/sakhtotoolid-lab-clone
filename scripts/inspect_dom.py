import os
import re
from bs4 import BeautifulSoup

for path in ["docs/lab/vernier-caliper/index.html", "docs/lab/bend-radius/index.html"]:
    print("=" * 70)
    print("FILE:", path)
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        soup = BeautifulSoup(f.read(), "html.parser")
    base_dir = os.path.dirname(path)
    for link in soup.find_all("link", rel="stylesheet"):
        href = link.get("href", "")
        full = os.path.normpath(os.path.join(base_dir, href))
        if not os.path.exists(full):
            continue
        with open(full, "r", encoding="utf-8", errors="ignore") as cf:
            t = cf.read()
        has_shl = ".shl-wrap" in t
        has_katex = ".katex" in t
        has_hmyt = "hmyt" in t
        has_elem = "elementor" in t
        print(f"  {os.path.basename(href)} ({len(t)}B) shl={has_shl} katex={has_katex} hmyt={has_hmyt} elem={has_elem} | {t[:110].replace(chr(10),' ')!r}")
        if has_shl:
            vars_m = re.findall(r"(--[a-zA-Z0-9_-]+\s*:\s*[^;}{]+)", t)
            print("    SHL VARS:", vars_m[:55])
            print("    SHL HEAD:", t[:1400].replace("\n", " "))
