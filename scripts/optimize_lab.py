import json
import os
import re
import subprocess
from bs4 import BeautifulSoup

DOCS_DIR = "docs"
LAB_DIR = os.path.join(DOCS_DIR, "lab")
CATALOG_PATH = os.path.join(DOCS_DIR, "catalog.json")

# Persian labels for WordPress lab-category-* CSS classes (fallback)
CAT_CLASS_MAP = {
    "lab-category-3d": "سه‌بعدی",
    "lab-category-measuring-instruments": "ابزارآلات اندازه‌گیری",
    "lab-category-workshop": "کارگاه و تولید",
    "lab-category-engineering-calculators": "محاسبه‌گرهای مهندسی",
    "lab-category-virtual-labs": "آزمایشگاه‌های مجازی",
    "lab-category-strength-of-materials": "مقاومت مصالح",
    "lab-category-vehicle-components": "اجزا وسایل نقلیه",
    "lab-category-mechanics": "مکانیک و حرکت",
    "lab-category-mechanisms": "مکانیزم‌ها و ماشین‌ها",
    "lab-category-thermal-fluids": "مهندسی حرارتی و سیالات",
    "lab-category-basic-sciences": "علوم پایه",
    "lab-category-math": "ریاضیات و نمودارها",
}

INLINE_JS_BLOAT_PATTERNS = [
    "DarklupJs",
    "hmytAjaxSearch",
    "hmyt_ai_vars",
    "initSTDotArt",
    "serviceWorker",
    "lazyloadRunObserver",
    "elementorAgentsWebmcpConfig",
    "elementorFrontendConfig",
    "ElementorProFrontendConfig",
    "scrollTopBtn",
    ".copy-page-url",
    ".share-page-url",
    "_wpemojiSettings",
    "wp-emoji",
    "darklup",
]

EXT_JS_BLOAT_MARKERS = [
    "window.HmytLayout",
    "hmyt_recent_searches",
    "hmyt-mobile-bottom-nav",
    "developed by web-premium.ir",
    "switchFontTriggerWrap",
    "elementor-pro",
    "webpackChunkelementor_pro",
    "elementor-webpack-runtime",
    "SmartMenus jQuery Plugin",
    "imagesLoaded PACKAGED",
    "stickyActive:\"sticky-ac",
    "wp.hooks",
    "wp.i18n",
    "darklup",
    "Darklup",
    "elementorFrontend",
    "elementorModules",
    "elementor-sticky",
]

EXT_CSS_KEEP_MARKERS = [
    ".shl-",
    "#app",
    ".canvas-card",
    ".controls-bar",
    ".sim-layout",
    ".katex",
    "@font-face",
    "Vazirmatn",
    "Pinar",
    ".quiz-bar",
    ".practice-bar",
    ".seo-article",
    "cheatsheet-panel",
]

EXT_CSS_BLOAT_MARKERS = [
    ".elementor-7083",
    ".elementor-7094",
    ".elementor-2015",
    ".hmyt-ajax-search",
    ".hmyt-mobile-bottom-nav",
    ".hmyt-fs-overlay",
    "darklup",
    ".wp-block-",
    ".elementor-widget-nav-menu",
    ".e-animations",
    ".elementor-kit-",
    "eicons",
]


def read_text_safe(path, max_bytes=None):
    try:
        with open(path, "r", encoding="utf-8", errors="ignore") as f:
            return f.read(max_bytes) if max_bytes else f.read()
    except Exception:
        return ""


def clean_title(raw_title):
    if not raw_title:
        return ""
    t = raw_title.strip()
    for sep in (" – ", " - ", " | "):
        if sep in t:
            t = t.split(sep)[0].strip()
    return t


def normalize_rel(base_dir, rel_path):
    if not rel_path or rel_path.startswith(("http://", "https://", "data:", "#", "mailto:", "javascript:")):
        return None
    clean = rel_path.split("#")[0].split("?")[0]
    full = os.path.normpath(os.path.join(base_dir, clean))
    return full


def extract_catalog_from_hub():
    """Extract ordered categories, titles, and icons from the original docs/lab/index.html."""
    hub_path = os.path.join(LAB_DIR, "index.html")
    if not os.path.exists(hub_path):
        return {}

    html = read_text_safe(hub_path)
    soup = BeautifulSoup(html, "html.parser")
    if soup.html and soup.html.get("data-optimized") == "true":
        if os.path.exists(CATALOG_PATH):
            with open(CATALOG_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            return {item["slug"]: item for item in data.get("simulators", [])}
        return {}

    catalog = {}
    current_cat = "عمومی"
    skip_headings = {"اختـصاصـی", "ساخت و تولید", "شبیه‌ساز ها", "شبیه‌سازها"}

    # Walk all h2 and a elements in document order inside archive container (or whole body)
    root = soup.select_one(".elementor-location-archive") or soup.body or soup
    for el in root.find_all(["h2", "a"]):
        if el.name == "h2":
            txt = " ".join(el.get_text(" ", strip=True).split())
            if txt and txt not in skip_headings and len(txt) < 60:
                # Normalize Persian diacritics like سِه‌بُعدی -> سه‌بعدی
                txt = re.sub(r"[\u064B-\u065F\u0670\u0640]", "", txt)
                current_cat = txt
        elif el.name == "a":
            href = el.get("href", "")
            # Match links like ./vernier-caliper/index.html or vernier-caliper/index.html
            m = re.match(r"^(?:\./)?([a-z0-9\-]+)/index\.html$", href)
            if not m:
                continue
            slug = m.group(1)
            if not os.path.isdir(os.path.join(LAB_DIR, slug)):
                continue
            title = " ".join(el.get_text(" ", strip=True).split())
            img = el.find("img")
            icon = ""
            if img:
                icon = img.get("src") or img.get("data-src") or ""
                if icon.startswith("data:"):
                    icon = ""
            if slug not in catalog:
                catalog[slug] = {
                    "slug": slug,
                    "title": title or slug,
                    "icon": icon,
                    "categories": [],
                }
            else:
                if title and (not catalog[slug]["title"] or catalog[slug]["title"] == slug):
                    catalog[slug]["title"] = title
                if icon and not catalog[slug]["icon"]:
                    catalog[slug]["icon"] = icon
            if current_cat and current_cat not in catalog[slug]["categories"]:
                catalog[slug]["categories"].append(current_cat)

    return catalog


def find_fallback_icon(slug):
    """Look for a matching SVG/PNG icon in docs/lab-pages/Icons or docs/wp-content/uploads."""
    candidates = [
        f"../lab-pages/Icons/{slug}.svg",
        f"../lab-pages/Icons/{slug}.png",
        f"../lab-pages/Icons/{slug.replace('-', '_')}.svg",
        f"../lab-pages/Icons/{slug.replace('-', '_')}.png",
    ]
    for rel in candidates:
        full = normalize_rel(LAB_DIR, rel)
        if full and os.path.exists(full):
            return rel
    return ""


def is_bloat_external_js(src, full_path, page_kept_code_blob):
    low_src = src.lower()
    if "wp-includes/js/dist/hooks" in low_src or "wp-includes/js/dist/i18n" in low_src:
        return True, "wp-dist"

    content = read_text_safe(full_path, max_bytes=12000)
    if not content:
        return False, "keep-empty"

    # Keep jQuery ONLY if kept simulator code actually uses jQuery or $(
    if "jquery.min.js" in low_src or "jQuery v3." in content[:300]:
        uses_jq = bool(re.search(r"\bjQuery\b|\$\s*\(", page_kept_code_blob))
        return (not uses_jq), ("jquery-unused" if not uses_jq else "jquery-used")

    if "jQuery Migrate" in content[:300]:
        return True, "jquery-migrate"

    if "jqueryui.com" in content[:400] or "jQuery UI" in content[:400]:
        uses_jqui = bool(re.search(r"\.draggable\s*\(|\.sortable\s*\(|\.slider\s*\(", page_kept_code_blob))
        return (not uses_jqui), ("jquery-ui-unused" if not uses_jqui else "jquery-ui-used")

    if "marked v15" in content[:300] or "markedjs/marked" in content[:400]:
        uses_marked = bool(re.search(r"\bmarked\b", page_kept_code_blob))
        return (not uses_marked), ("marked-unused" if not uses_marked else "marked-used")

    for marker in EXT_JS_BLOAT_MARKERS:
        if marker in content:
            return True, f"marker:{marker}"

    # Check Elementor ESM bundles
    if "__esmMin" in content[:400] and ("elementor" in content.lower() or "e-con" in content.lower()):
        return True, "elementor-esm"

    # Check Babel/Darklup front helper (`c578cc0a...`)
    if "darklup" in content.lower() or "dark_mode" in content[:2000].lower():
        return True, "darklup-js"

    return False, "keep"


def is_bloat_external_css(full_path):
    content = read_text_safe(full_path, max_bytes=50000)
    if not content:
        return False
    # Never drop if it contains simulator styling, KaTeX, or font-face
    for keep in EXT_CSS_KEEP_MARKERS:
        if keep in content:
            return False
    for bloat in EXT_CSS_BLOAT_MARKERS:
        if bloat in content:
            return True
    return False


def is_bloat_inline_script(tag):
    t = (tag.get("type") or "").lower()
    if t == "application/ld+json":
        return True
    txt = tag.string or tag.get_text() or ""
    if not txt.strip():
        return True
    for pat in INLINE_JS_BLOAT_PATTERNS:
        if pat in txt:
            return True
    return False


def build_font_css(prefix="../.."):
    return f"""
@font-face {{
  font-family: 'Vazirmatn';
  src: url('{prefix}/wp-content/uploads/2026/10/Vazirmatn-FD-Regular.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}}
@font-face {{
  font-family: 'Vazirmatn';
  src: url('{prefix}/wp-content/uploads/2026/10/Vazirmatn-FD-Medium.woff2') format('woff2');
  font-weight: 500;
  font-style: normal;
  font-display: swap;
}}
@font-face {{
  font-family: 'Vazirmatn';
  src: url('{prefix}/wp-content/uploads/2026/10/Vazirmatn-FD-Bold.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}}
@font-face {{
  font-family: 'Pinar';
  src: url('{prefix}/wp-content/uploads/2026/10/Pinar-FD-Bold.woff2') format('woff2');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}}
"""


SIM_SHELL_CSS = """
:root {
  --shell-bg: #f8fafc;
  --shell-surface: #ffffff;
  --shell-border: #e2e8f0;
  --shell-text: #0f172a;
  --shell-muted: #64748b;
  --shell-accent: #0ea5e9;
}
html[data-theme="dark"] {
  --shell-bg: #0f172a;
  --shell-surface: #1e293b;
  --shell-border: #334155;
  --shell-text: #f1f5f9;
  --shell-muted: #94a3b8;
}
html, body {
  margin: 0;
  padding: 0;
  background: var(--shell-bg);
  color: var(--shell-text);
  font-family: 'Vazirmatn', system-ui, -apple-system, sans-serif;
}
.st-clean-bar {
  position: sticky;
  top: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  background: var(--shell-surface);
  border-bottom: 1px solid var(--shell-border);
  font-family: 'Vazirmatn', sans-serif;
  direction: rtl;
}
.st-clean-bar a.st-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  text-decoration: none;
  color: var(--shell-text);
  font-size: 13px;
  font-weight: 600;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--shell-border);
  transition: border-color .15s, background .15s;
}
.st-clean-bar a.st-back:hover {
  border-color: var(--shell-accent);
}
.st-clean-bar .st-title {
  font-size: 14px;
  font-weight: 700;
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.st-clean-bar .st-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.st-clean-bar button.st-btn {
  cursor: pointer;
  background: transparent;
  color: var(--shell-text);
  border: 1px solid var(--shell-border);
  border-radius: 8px;
  padding: 5px 10px;
  font-family: inherit;
  font-size: 12px;
}
.st-clean-container {
  max-width: 1280px;
  margin: 0 auto;
  padding: 12px 14px 36px;
}
"""


def optimize_simulator_page(slug, catalog_entry):
    page_path = os.path.join(LAB_DIR, slug, "index.html")
    if not os.path.exists(page_path):
        return None

    raw_html = read_text_safe(page_path)
    orig_size = len(raw_html.encode("utf-8"))
    soup = BeautifulSoup(raw_html, "html.parser")

    if soup.html and soup.html.get("data-optimized") == "true":
        return {"slug": slug, "orig_size": orig_size, "new_size": orig_size, "skipped": True}

    page_dir = os.path.dirname(page_path)
    raw_title = soup.title.string if soup.title and soup.title.string else slug
    title = (catalog_entry.get("title") if catalog_entry else "") or clean_title(raw_title) or slug

    # Extract fallback categories from WordPress classes if missing
    single_el = soup.select_one(".elementor-location-single")
    extra_cats = []
    if single_el:
        for cls in single_el.get("class") or []:
            if cls in CAT_CLASS_MAP:
                extra_cats.append(CAT_CLASS_MAP[cls])

    # Extract simulator DOM root
    sim_root = soup.select_one(".shl-wrap")
    if not sim_root:
        sim_root = soup.find("main", id="app") or soup.find("main")
    if not sim_root and single_el:
        sim_root = single_el

    if not sim_root:
        return {"slug": slug, "error": "no-sim-root", "orig_size": orig_size, "new_size": orig_size}

    # Remove any WP share/report widgets accidentally inside single_el
    for junk_sel in [
        ".elementor-location-header",
        ".elementor-location-footer",
        ".elementor-location-popup",
        ".hmyt-ajax-search-wrapper",
        "#hmyt-fs-overlay",
        ".hmyt-mobile-bottom-nav",
    ]:
        for el in sim_root.select(junk_sel):
            el.decompose()

    # Collect stylesheets & inline styles
    kept_css_links = []
    seen_css = set()
    for link in soup.find_all("link"):
        rels = [r.lower() for r in (link.get("rel") or [])]
        if "stylesheet" not in rels:
            continue
        href = link.get("href", "")
        if not href or href in seen_css:
            continue
        full = normalize_rel(page_dir, href)
        if full and os.path.exists(full):
            if is_bloat_external_css(full):
                continue
        seen_css.add(href)
        kept_css_links.append(href)

    kept_inline_styles = []
    for st in soup.find_all("style"):
        # Avoid duplicating styles already inside sim_root
        if sim_root in st.parents:
            continue
        txt = st.string or st.get_text() or ""
        if not txt.strip():
            continue
        st_id = (st.get("id") or "").lower()
        if any(bad in st_id for bad in ("wp-emoji", "darklup", "hmyt")):
            continue
        if any(bad in txt[:600] for bad in (".elementor-7083", ".elementor-7094", ".hmyt-mobile-bottom-nav", "darklup")):
            continue
        kept_inline_styles.append(txt)

    # First pass: collect candidate external & inline scripts to inspect dependencies
    orig_scripts_count = len(soup.find_all("script"))
    candidate_ext_scripts = []
    candidate_inline_scripts = []

    for sc in soup.find_all("script"):
        if sim_root in sc.parents:
            continue
        src = sc.get("src")
        if src:
            candidate_ext_scripts.append((src, sc))
        else:
            if not is_bloat_inline_script(sc):
                candidate_inline_scripts.append(sc)

    # Build a combined blob of definitely-kept simulator scripts to check if jQuery/marked is needed
    definitely_kept_blob = str(sim_root)
    for sc in candidate_inline_scripts:
        definitely_kept_blob += "\n" + (sc.string or sc.get_text() or "")

    # Pre-scan external scripts that are clearly simulator engines
    for src, _ in candidate_ext_scripts:
        full = normalize_rel(page_dir, src)
        if full and os.path.exists(full):
            head = read_text_safe(full, max_bytes=4000)
            if not any(m in head for m in EXT_JS_BLOAT_MARKERS) and "jquery" not in src.lower() and "jquery" not in head[:300].lower():
                definitely_kept_blob += "\n" + read_text_safe(full, max_bytes=50000)

    kept_ext_scripts = []
    seen_js = set()
    for src, sc in candidate_ext_scripts:
        if src in seen_js:
            continue
        full = normalize_rel(page_dir, src)
        if full and os.path.exists(full):
            drop, _ = is_bloat_external_js(src, full, definitely_kept_blob)
            if drop:
                continue
        seen_js.add(src)
        kept_ext_scripts.append((src, sc.get("defer") is not None, sc.get("async") is not None))

    # Build clean minimal HTML document
    css_tags = "\n".join(f'  <link rel="stylesheet" href="{href}">' for href in kept_css_links)
    inline_style_tags = "\n".join(f"  <style>{txt}</style>" for txt in kept_inline_styles)
    ext_script_tags = "\n".join(
        f'  <script src="{src}"{" defer" if d else ""}{" async" if a else ""}></script>'
        for src, d, a in kept_ext_scripts
    )
    inline_script_tags = "\n".join(str(sc) for sc in candidate_inline_scripts)

    clean_html = f"""<!doctype html>
<html lang="fa" dir="rtl" data-optimized="true">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} — آزمایشگاه ساخت و تولید</title>
  <link rel="icon" href="../../wp-content/uploads/2026/10/new_favicon-150x150.png">
  <style>{build_font_css("../..")}{SIM_SHELL_CSS}</style>
{css_tags}
{inline_style_tags}
</head>
<body>
  <nav class="st-clean-bar">
    <a class="st-back" href="../index.html">← همه شبیه‌سازها</a>
    <h1 class="st-title">{title}</h1>
    <div class="st-actions">
      <button type="button" class="st-btn" id="st-theme-toggle" title="تغییر تم">تیره / روشن</button>
    </div>
  </nav>
  <div class="st-clean-container">
{str(sim_root)}
  </div>
  <script>
    (function(){{
      var k='st_clean_theme';
      var saved=localStorage.getItem(k);
      if(saved) document.documentElement.setAttribute('data-theme', saved);
      var btn=document.getElementById('st-theme-toggle');
      if(btn) btn.addEventListener('click', function(){{
        var cur=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';
        document.documentElement.setAttribute('data-theme', cur);
        localStorage.setItem(k, cur);
      }});
    }})();
  </script>
{ext_script_tags}
{inline_script_tags}
</body>
</html>
"""

    with open(page_path, "w", encoding="utf-8") as f:
        f.write(clean_html)

    new_size = len(clean_html.encode("utf-8"))
    return {
        "slug": slug,
        "title": title,
        "extra_cats": extra_cats,
        "orig_size": orig_size,
        "new_size": new_size,
        "orig_scripts": orig_scripts_count,
        "new_scripts": len(kept_ext_scripts) + len(candidate_inline_scripts),
        "kept_css": len(kept_css_links),
    }


def build_minimal_hub(simulators, categories_order):
    """Generate a fast, minimal, RTL Persian index page at docs/lab/index.html."""
    hub_data = json.dumps(
        {"categories": categories_order, "simulators": simulators},
        ensure_ascii=False,
    )

    hub_html = f"""<!doctype html>
<html lang="fa" dir="rtl" data-optimized="true">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>آزمایشگاه شبیه‌سازهای ساخت و تولید ({len(simulators)} ابزار آفلاین)</title>
  <link rel="icon" href="../wp-content/uploads/2026/10/new_favicon-150x150.png">
  <style>
{build_font_css("..")}
:root {{
  --bg: #f8fafc;
  --surface: #ffffff;
  --border: #e2e8f0;
  --text: #0f172a;
  --muted: #64748b;
  --accent: #0284c7;
  --accent-soft: #e0f2fe;
}}
html[data-theme="dark"] {{
  --bg: #0b1120;
  --surface: #111827;
  --border: #1f2937;
  --text: #f1f5f9;
  --muted: #94a3b8;
  --accent: #38bdf8;
  --accent-soft: #0c4a6e;
}}
* {{ box-sizing: border-box; }}
body {{
  margin: 0;
  font-family: 'Vazirmatn', system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.6;
}}
.wrap {{
  max-width: 1180px;
  margin: 0 auto;
  padding: 20px 16px 48px;
}}
header.top {{
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}}
.brand h1 {{
  font-family: 'Pinar', 'Vazirmatn', sans-serif;
  font-size: 22px;
  margin: 0 0 2px;
}}
.brand p {{
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}}
.toolbar {{
  display: flex;
  align-items: center;
  gap: 8px;
}}
.btn {{
  cursor: pointer;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 12px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
}}
.btn:hover {{ border-color: var(--accent); }}
.search-box {{
  position: relative;
  margin-bottom: 14px;
}}
.search-box input {{
  width: 100%;
  padding: 12px 16px;
  font-family: inherit;
  font-size: 14px;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 12px;
  outline: none;
}}
.search-box input:focus {{ border-color: var(--accent); }}
.search-kbd {{
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 11px;
  color: var(--muted);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 2px 6px;
  pointer-events: none;
}}
.cats {{
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 20px;
}}
.cat-pill {{
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--muted);
  border-radius: 999px;
  padding: 5px 12px;
  font-family: inherit;
  font-size: 12.5px;
  transition: all .15s;
}}
.cat-pill.active {{
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}}
.meta-row {{
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
  color: var(--muted);
  margin-bottom: 12px;
}}
.grid {{
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 12px;
}}
.card {{
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
  padding: 16px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  text-decoration: none;
  color: var(--text);
  transition: transform .12s, border-color .15s;
}}
.card:hover {{
  transform: translateY(-2px);
  border-color: var(--accent);
}}
.card img {{
  width: 48px;
  height: 48px;
  object-fit: contain;
}}
.card .fallback-ico {{
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 18px;
}}
.card .name {{
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.4;
}}
.card .tags {{
  font-size: 11px;
  color: var(--muted);
}}
.empty {{
  text-align: center;
  padding: 40px 12px;
  color: var(--muted);
  display: none;
}}
.rust-badge {{
  display: none;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="top">
      <div class="brand">
        <h1>آزمایشگاه شبیه‌سازهای ساخت و تولید</h1>
        <p>نسخه سبک، آفلاین و بدون اضافات وردپرس — قابل اجرا در وب و اپلیکیشن Rust/Tauri</p>
      </div>
      <div class="toolbar">
        <span id="rust-badge" class="rust-badge">Rust / Tauri Engine</span>
        <button type="button" class="btn" id="theme-btn">تیره / روشن</button>
      </div>
    </header>

    <div class="search-box">
      <input id="q" type="search" placeholder="جستجوی سریع بین {len(simulators)} شبیه‌ساز (مثلاً کولیس، تراش، CNC، جوش، یاتاقان)..." autocomplete="off">
      <span class="search-kbd">Ctrl+K</span>
    </div>

    <div class="cats" id="cats"></div>

    <div class="meta-row">
      <span id="count"></span>
      <span>تمام ابزارها کاملاً محلی اجرا می‌شوند</span>
    </div>

    <div class="grid" id="grid"></div>
    <div class="empty" id="empty">شبیه‌سازی با این عبارت پیدا نشد.</div>
  </div>

  <script>
    const DATA = {hub_data};
    const state = {{ cat: 'همه', q: '' }};

    // Theme
    const tk = 'st_clean_theme';
    const saved = localStorage.getItem(tk);
    if (saved) document.documentElement.setAttribute('data-theme', saved);
    document.getElementById('theme-btn').addEventListener('click', () => {{
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(tk, next);
    }});

    // Detect Tauri Rust runtime
    if (window.__TAURI__ || window.__TAURI_INTERNALS__) {{
      document.getElementById('rust-badge').style.display = 'inline-block';
    }}

    const catsEl = document.getElementById('cats');
    const gridEl = document.getElementById('grid');
    const emptyEl = document.getElementById('empty');
    const countEl = document.getElementById('count');
    const qEl = document.getElementById('q');

    function renderCats() {{
      const allCats = ['همه', ...DATA.categories];
      catsEl.innerHTML = allCats.map(c =>
        `<button type="button" class="cat-pill ${{state.cat === c ? 'active' : ''}}" data-cat="${{c}}">${{c}}</button>`
      ).join('');
      catsEl.querySelectorAll('.cat-pill').forEach(btn => {{
        btn.addEventListener('click', () => {{
          state.cat = btn.dataset.cat;
          renderCats();
          renderGrid();
        }});
      }});
    }}

    function renderGrid() {{
      const q = state.q.trim().toLowerCase();
      const filtered = DATA.simulators.filter(s => {{
        const matchCat = state.cat === 'همه' || (s.categories || []).includes(state.cat);
        if (!matchCat) return false;
        if (!q) return true;
        return s.title.toLowerCase().includes(q)
          || s.slug.toLowerCase().includes(q)
          || (s.categories || []).some(c => c.toLowerCase().includes(q));
      }});

      countEl.textContent = `نمایش ${{filtered.length}} از ${{DATA.simulators.length}} شبیه‌ساز`;
      emptyEl.style.display = filtered.length ? 'none' : 'block';

      gridEl.innerHTML = filtered.map(s => {{
        const ico = s.icon
          ? `<img src="${{s.icon}}" alt="${{s.title}}" loading="lazy">`
          : `<div class="fallback-ico">${{s.title.slice(0, 1)}}</div>`;
        const tag = (s.categories || [])[0] || '';
        return `<a class="card" href="./${{s.slug}}/index.html">${{ico}}<div class="name">${{s.title}}</div><div class="tags">${{tag}}</div></a>`;
      }}).join('');
    }}

    qEl.addEventListener('input', e => {{ state.q = e.target.value; renderGrid(); }});
    document.addEventListener('keydown', e => {{
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {{
        e.preventDefault();
        qEl.focus();
      }}
    }});

    renderCats();
    renderGrid();
  </script>
</body>
</html>
"""
    with open(os.path.join(LAB_DIR, "index.html"), "w", encoding="utf-8") as f:
        f.write(hub_html)


def prune_unused_bloat_assets():
    """Remove unreferenced files in docs/wp-content/litespeed and docs/wp-includes to save disk & repo size."""
    referenced = set()

    # Scan all HTML files under docs/
    for root, _, files in os.walk(DOCS_DIR):
        for fn in files:
            if not fn.endswith((".html", ".css")):
                continue
            fpath = os.path.join(root, fn)
            txt = read_text_safe(fpath)
            # Match href/src/url(...)
            for m in re.findall(r"""(?:href|src)=["']([^"']+)["']""", txt):
                p = normalize_rel(root, m)
                if p:
                    referenced.add(os.path.abspath(p))
            for m in re.findall(r"""url\(\s*['"]?([^)'"]+)['"]?\s*\)""", txt):
                p = normalize_rel(root, m)
                if p:
                    referenced.add(os.path.abspath(p))

    removed_count = 0
    removed_bytes = 0
    prune_roots = [
        os.path.join(DOCS_DIR, "wp-content", "litespeed"),
        os.path.join(DOCS_DIR, "wp-includes"),
    ]
    for pr in prune_roots:
        if not os.path.exists(pr):
            continue
        for root, _, files in os.walk(pr):
            for fn in files:
                fpath = os.path.abspath(os.path.join(root, fn))
                if fpath not in referenced:
                    try:
                        removed_bytes += os.path.getsize(fpath)
                        os.remove(fpath)
                        removed_count += 1
                    except Exception:
                        pass
    return removed_count, removed_bytes


def main():
    print("[*] Extracting catalog from docs/lab/index.html...", flush=True)
    catalog_map = extract_catalog_from_hub()

    slugs = sorted(
        d for d in os.listdir(LAB_DIR)
        if os.path.isdir(os.path.join(LAB_DIR, d)) and os.path.exists(os.path.join(LAB_DIR, d, "index.html"))
    )
    print(f"[*] Found {len(slugs)} simulator directories to optimize.", flush=True)

    total_orig = 0
    total_new = 0
    total_orig_scripts = 0
    total_new_scripts = 0
    errors = []
    final_simulators = []
    cat_order = []

    for slug in slugs:
        entry = catalog_map.get(slug, {"slug": slug, "title": "", "icon": "", "categories": []})
        res = optimize_simulator_page(slug, entry)
        if not res:
            continue
        if res.get("error"):
            errors.append((slug, res["error"]))
            continue
        total_orig += res["orig_size"]
        total_new += res["new_size"]
        total_orig_scripts += res.get("orig_scripts", 0)
        total_new_scripts += res.get("new_scripts", 0)

        title = res.get("title") or entry.get("title") or slug
        cats = list(entry.get("categories") or [])
        for ec in res.get("extra_cats") or []:
            if ec not in cats:
                cats.append(ec)
        if not cats:
            cats = ["سایر"]
        for c in cats:
            if c not in cat_order:
                cat_order.append(c)

        icon = entry.get("icon") or find_fallback_icon(slug)
        final_simulators.append({
            "slug": slug,
            "title": title,
            "icon": icon,
            "categories": cats,
        })

    # Save catalog.json
    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump({"categories": cat_order, "simulators": final_simulators}, f, ensure_ascii=False, indent=2)

    # Build minimal RTL hub
    print("[*] Generating minimal RTL hub at docs/lab/index.html...", flush=True)
    build_minimal_hub(final_simulators, cat_order)

    # Prune unused WP/Elementor JS & CSS files
    removed_files, removed_bytes = prune_unused_bloat_assets()

    pct = ((total_orig - total_new) / total_orig * 100.0) if total_orig else 0.0
    print("\n================ OPTIMIZATION SUMMARY ================", flush=True)
    print(f"Simulators optimized: {len(final_simulators)} / {len(slugs)}", flush=True)
    print(f"HTML total size:      {total_orig/1024/1024:.2f} MB -> {total_new/1024/1024:.2f} MB (-{pct:.1f}%)", flush=True)
    if len(final_simulators):
        print(f"Avg scripts / page:   {total_orig_scripts/len(final_simulators):.1f} -> {total_new_scripts/len(final_simulators):.1f}", flush=True)
    print(f"Pruned bloat assets:  {removed_files} files ({removed_bytes/1024/1024:.2f} MB)", flush=True)
    print(f"Errors:               {len(errors)}", flush=True)
    for s, err in errors:
        print(f"  [!] {s}: {err}", flush=True)
    print("======================================================", flush=True)

    # Verify Rust sim-core tests pass cleanly
    print("\n[*] Running Rust sim-core tests...", flush=True)
    r = subprocess.run(
        ["cargo", "test", "--manifest-path", "crates/sim-core/Cargo.toml"],
        capture_output=True,
        text=True,
    )
    print(r.stdout, flush=True)
    print(r.stderr, flush=True)
    if r.returncode != 0:
        raise RuntimeError(f"cargo test failed with exit code {r.returncode}")


if __name__ == "__main__":
    main()
