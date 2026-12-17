import os, re
from bs4 import BeautifulSoup

samples = [
    "docs/lab/index.html",
    "docs/lab/vernier-caliper/index.html",
    "docs/lab/machining-calculator/index.html",
    "docs/lab/cnc-gcode/index.html",
    "docs/lab/turbocharger/index.html",
    "docs/lab/bend-radius/index.html",
]

for path in samples:
    if not os.path.exists(path):
        print("MISSING:", path)
        continue
    with open(path, "r", encoding="utf-8", errors="ignore") as f:
        html = f.read()
    soup = BeautifulSoup(html, "html.parser")
    print("=" * 60)
    print(f"FILE: {path} (size={len(html)})")
    print("TITLE:", soup.title.string.strip() if soup.title and soup.title.string else None)
    print("IFRAMES:", [(i.get("src"), i.get("id"), i.get("class")) for i in soup.find_all("iframe")])
    print("CANVASES:", [(c.get("id"), c.get("class")) for c in soup.find_all("canvas")])
    print("SVGS count:", len(soup.find_all("svg")))
    # Find largest script tags or external scripts
    scripts = soup.find_all("script")
    print(f"SCRIPTS count: {len(scripts)}")
    for idx, s in enumerate(scripts):
        src = s.get("src")
        txt = (s.string or "").strip()
        if src:
            if "litespeed" not in src and "jquery" not in src:
                print(f"  script[{idx}] src={src}")
        elif len(txt) > 500:
            snippet = txt[:160].replace("\n", " ")
            print(f"  script[{idx}] inline len={len(txt)} type={s.get('type')} start={snippet!r}")
    # Find main content container
    for sel in ["main", "article", ".elementor-location-single", ".entry-content", "#primary", "#content", ".e-con", "[data-widget_type]"]:
        els = soup.select(sel)
        if els:
            print(f"  selector {sel}: count={len(els)}")
    # Check custom html widgets in elementor
    html_widgets = soup.select('[data-widget_type="html.default"], .elementor-widget-html')
    print(f"  elementor html widgets: {len(html_widgets)}")
    for hw in html_widgets:
        print("    widget len:", len(str(hw)), "classes:", hw.get("class"), "first 200:", str(hw)[:200].replace("\n", " "))
