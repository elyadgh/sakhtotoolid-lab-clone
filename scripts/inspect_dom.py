import os
import re
from bs4 import BeautifulSoup

samples = [
    "docs/lab/vernier-caliper/index.html",
    "docs/lab/cnc-gcode/index.html",
    "docs/lab/machining-calculator/index.html",
    "docs/lab/turbocharger/index.html",
    "docs/lab/bend-radius/index.html",
    "docs/lab/lathe-machine/index.html",
]

for path in samples:
    print("=" * 70)
    print("FILE:", path)
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        html = f.read()
    soup = BeautifulSoup(html, "html.parser")
    base_dir = os.path.dirname(path)
    css_texts = []
    for link in soup.find_all("link", rel="stylesheet"):
        href = link.get("href", "")
        full = os.path.normpath(os.path.join(base_dir, href))
        if os.path.exists(full):
            with open(full, "r", encoding="utf-8", errors="ignore") as cf:
                t = cf.read()
                css_texts.append((href, t))
                print(f"  LINK CSS: {href} ({len(t)}B)")
    for i, st in enumerate(soup.find_all("style")):
        t = st.string or st.get_text() or ""
        css_texts.append((f"inline[{i}]", t))
        if len(t) > 50:
            print(f"  INLINE STYLE[{i}]: len={len(t)}")

    all_css = "\n".join(t for _, t in css_texts)
    # Extract :root / .shl-wrap CSS custom properties
    vars_found = re.findall(r"(--[a-zA-Z0-9_-]+\s*:\s*[^;}{]+)", all_css)
    print(f"  CSS VARS ({len(vars_found)}):", vars_found[:35])
    # Extract gradient rules
    grads = re.findall(r"([^{};]*gradient\([^)]+\)[^;]*)", all_css)
    print(f"  GRADIENTS ({len(grads)}):", [g.strip()[:120] for g in grads[:12]])
    # Extract background rules on .shl-wrap, #app, body, .canvas-card, button
    bg_rules = re.findall(r"((?:\.shl-wrap|#app|body|\.canvas-card|\.controls-bar|\.btn|button)[^{]*\{[^}]+\})", all_css)
    print(f"  KEY RULES ({len(bg_rules)}):")
    for r in bg_rules[:10]:
        print("   ", r.replace("\n", " ")[:180])
