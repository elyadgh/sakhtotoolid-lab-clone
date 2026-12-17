import json
import os
import re
import subprocess
from bs4 import BeautifulSoup

DOCS_DIR = "docs"
LAB_DIR = os.path.join(DOCS_DIR, "lab")
CATALOG_PATH = os.path.join(DOCS_DIR, "catalog.json")
THEME_VERSION = "v3"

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
    "st_clean_theme",
    "st-theme-toggle",
    "localStorage.getItem('st_theme')",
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
    'stickyActive:"sticky-ac',
    "wp.hooks",
    "wp.i18n",
    "darklup",
    "Darklup",
    "elementorFrontend",
    "elementorModules",
    "elementor-sticky",
]

CSS_ALWAYS_KEEP_MARKERS = [
    ".shl-wrap",
    ".katex",
    "KaTeX_",
]

CSS_WP_BLOAT_MARKERS = [
    "developed by web-premium.ir",
    "hmyt-",
    "elementor-",
    ".e-con",
    ".e--ua-",
    ".flatpickr-",
    "rtlicons",
    "darklup",
    ".wp-block-",
    ".comments-area",
    "@keyframes slideInRight",
    "@keyframes fadeIn{from{opacity:0}to{opacity:1}}.fadeIn",
    "*{transition:background-color 0s ease}",
    "html{line-height:1.15;-webkit-text-size-adjust:100%}",
]

SHL_HEX_TO_VAR = [
    (re.compile(r"#0d1117\b", re.IGNORECASE), "var(--bg)"),
    (re.compile(r"#0b0d12\b", re.IGNORECASE), "var(--bg)"),
    (re.compile(r"#161b27\b", re.IGNORECASE), "var(--surface)"),
    (re.compile(r"#141a2e\b", re.IGNORECASE), "var(--surface)"),
    (re.compile(r"#1a1a2e\b", re.IGNORECASE), "var(--surface)"),
    (re.compile(r"#1a2340\b", re.IGNORECASE), "var(--surface2)"),
    (re.compile(r"#1f2535\b", re.IGNORECASE), "var(--surface2)"),
    (re.compile(r"#2a3050\b", re.IGNORECASE), "var(--border)"),
]

SHL_RGB_TO_VAR = [
    (re.compile(r"rgba?\(\s*139[\s,]+157[\s,]+195\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--border)"),
    (re.compile(r"rgba?\(\s*30[\s,]+38[\s,]+66\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--surface)"),
    (re.compile(r"rgba?\(\s*20[\s,]+26[\s,]+46\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--surface)"),
    (re.compile(r"rgba?\(\s*31[\s,]+37[\s,]+53\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--surface)"),
    (re.compile(r"rgba?\(\s*22[\s,]+27[\s,]+39\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--surface)"),
    (re.compile(r"rgba?\(\s*13[\s,]+17[\s,]+30\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--bg)"),
    (re.compile(r"rgba?\(\s*13[\s,]+17[\s,]+23\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--bg)"),
    (re.compile(r"rgba?\(\s*124[\s,]+77[\s,]+255\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--accent-lo)"),
    (re.compile(r"rgba?\(\s*156[\s,]+39[\s,]+176\s*[/,]\s*[\d.]+\s*\)", re.IGNORECASE), "var(--accent-lo)"),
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
    for sep in (" — ", " – ", " - ", " | "):
        if sep in t:
            t = t.split(sep)[0].strip()
    return t


def normalize_rel(base_dir, rel_path):
    if not rel_path or rel_path.startswith(("http://", "https://", "data:", "#", "mailto:", "javascript:", "blob:")):
        return None
    clean = rel_path.split("#")[0].split("?")[0].strip()
    if not clean:
        return None
    return os.path.normpath(os.path.join(base_dir, clean))


def load_existing_catalog():
    if os.path.exists(CATALOG_PATH):
        with open(CATALOG_PATH, "r", encoding="utf-8") as f:
            data = json.load(f)
        return (
            {item["slug"]: item for item in data.get("simulators", [])},
            list(data.get("categories", [])),
        )
    return {}, []


def find_fallback_icon(slug):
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
        return True

    content = read_text_safe(full_path, max_bytes=12000)
    if not content:
        return False

    if "jquery.min.js" in low_src or "jQuery v3." in content[:300]:
        uses_jq = bool(re.search(r"\bjQuery\b|\$\s*\(", page_kept_code_blob))
        return not uses_jq

    if "jQuery Migrate" in content[:300]:
        return True

    if "jqueryui.com" in content[:400] or "jQuery UI" in content[:400]:
        uses_jqui = bool(re.search(r"\.draggable\s*\(|\.sortable\s*\(|\.slider\s*\(", page_kept_code_blob))
        return not uses_jqui

    if "marked v15" in content[:300] or "markedjs/marked" in content[:400]:
        uses_marked = bool(re.search(r"\bmarked\b", page_kept_code_blob))
        return not uses_marked

    for marker in EXT_JS_BLOAT_MARKERS:
        if marker in content:
            return True

    if "__esmMin" in content[:400] and ("elementor" in content.lower() or "e-con" in content.lower()):
        return True

    if "darklup" in content.lower() or "dark_mode" in content[:2000].lower():
        return True

    return False


def should_keep_external_css(href, full_path):
    if "swiss-minimal.css" in href:
        return False
    if not full_path or not os.path.exists(full_path):
        return False
    content = read_text_safe(full_path)
    if not content.strip():
        return False
    for keep in CSS_ALWAYS_KEEP_MARKERS:
        if keep in content:
            return True
    for bloat in CSS_WP_BLOAT_MARKERS:
        if bloat in content:
            return False
    if any(tok in content for tok in ("#app", ".canvas-card", ".controls-bar", ".sim-layout")):
        return True
    return False


def harmonize_shl_css_file(full_path, touched_set):
    abs_p = os.path.abspath(full_path)
    if abs_p in touched_set:
        return False
    touched_set.add(abs_p)

    content = read_text_safe(full_path)
    if ".shl-wrap" not in content:
        return False

    updated = content
    for pattern, var_expr in SHL_HEX_TO_VAR:
        updated = re.sub(
            r"(?<!bg:)(?<!surface:)(?<!surface2:)(?<!border:)" + pattern.pattern,
            var_expr,
            updated,
            flags=re.IGNORECASE,
        )

    for pattern, var_expr in SHL_RGB_TO_VAR:
        updated = pattern.sub(var_expr, updated)

    updated = re.sub(
        r"background\s*:\s*linear-gradient\(\s*180deg\s*,\s*var\(--(?:surface|surface2|bg)\)\s*,\s*var\(--(?:surface|surface2|bg)\)\s*\)",
        "background:var(--surface)",
        updated,
        flags=re.IGNORECASE,
    )

    updated = re.sub(
        r"background\s*:\s*linear-gradient\([^;{}]*(?:#4f8ef7|#a78bfa|#f5c842|#d4922a|#f5cf6e|#0a66c2|#7c4dff|#9575ff|#b388ff|#ba68c8|#9c27b0|#ce93d8|#00a896|#00695c|#ef6c00|#e91e63|#e65100|#00bfa5)[^;{}]*\)",
        "background:var(--accent)",
        updated,
        flags=re.IGNORECASE,
    )

    if updated != content:
        with open(full_path, "w", encoding="utf-8") as f:
            f.write(updated)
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


def is_useful_inline_style(txt, st_id):
    if not txt.strip():
        return False
    low_id = (st_id or "").lower()
    if any(b in low_id for b in ("wp-emoji", "darklup", "hmyt", "elementor", "global-styles", "classic-theme")):
        return False
    if any(b in txt for b in (".st-clean-bar", ".st-bar", "Vazirmatn-FD-Regular", ".elementor-", ".hmyt-", "darklup", "--wp--preset", ".e-con", ".st-dot-art")):
        return False
    if any(k in txt for k in (".shl-wrap", "#app", ".canvas-card", ".controls-bar", ".katex", "canvas")):
        return True
    return False


def optimize_simulator_page(slug, catalog_entry, touched_css):
    page_path = os.path.join(LAB_DIR, slug, "index.html")
    if not os.path.exists(page_path):
        return None

    raw_html = read_text_safe(page_path)
    orig_size = len(raw_html.encode("utf-8"))
    soup = BeautifulSoup(raw_html, "html.parser")
    page_dir = os.path.dirname(page_path)

    raw_title = soup.title.string if soup.title and soup.title.string else slug
    title = (catalog_entry.get("title") if catalog_entry else "") or clean_title(raw_title) or slug

    single_el = soup.select_one(".elementor-location-single")
    extra_cats = []
    if single_el:
        for cls in single_el.get("class") or []:
            if cls in CAT_CLASS_MAP:
                extra_cats.append(CAT_CLASS_MAP[cls])

    sim_root = soup.select_one(".shl-wrap")
    if not sim_root:
        sim_root = soup.find("main", id="app") or soup.find("main")
    if not sim_root and single_el:
        sim_root = single_el
    if not sim_root:
        return {"slug": slug, "error": "no-sim-root", "orig_size": orig_size, "new_size": orig_size}

    for junk_sel in [
        ".elementor-location-header",
        ".elementor-location-footer",
        ".elementor-location-popup",
        ".hmyt-ajax-search-wrapper",
        "#hmyt-fs-overlay",
        ".hmyt-mobile-bottom-nav",
        ".site-nav",
    ]:
        for el in sim_root.select(junk_sel):
            el.decompose()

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
        if should_keep_external_css(href, full):
            harmonize_shl_css_file(full, touched_css)
            seen_css.add(href)
            kept_css_links.append(href)

    kept_inline_styles = []
    for st in soup.find_all("style"):
        if sim_root in st.parents:
            continue
        txt = st.string or st.get_text() or ""
        if is_useful_inline_style(txt, st.get("id")):
            kept_inline_styles.append(txt)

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

    definitely_kept_blob = str(sim_root)
    for sc in candidate_inline_scripts:
        definitely_kept_blob += "\n" + (sc.string or sc.get_text() or "")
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
            if is_bloat_external_js(src, full, definitely_kept_blob):
                continue
        seen_js.add(src)
        kept_ext_scripts.append((src, sc.get("defer") is not None, sc.get("async") is not None))

    css_tags = "\n".join(f'  <link rel="stylesheet" href="{href}">' for href in kept_css_links)
    inline_style_tags = "\n".join(f"  <style>{txt}</style>" for txt in kept_inline_styles)
    ext_script_tags = "\n".join(
        f'  <script src="{src}"{" defer" if d else ""}{" async" if a else ""}></script>'
        for src, d, a in kept_ext_scripts
    )
    inline_script_tags = "\n".join(str(sc) for sc in candidate_inline_scripts)

    clean_html = f"""<!doctype html>
<html lang="fa" dir="rtl" data-theme="dark" data-optimized="swiss-{THEME_VERSION}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} — آزمایشگاه ساخت و تولید</title>
  <link rel="icon" href="../../wp-content/uploads/2026/10/new_favicon-150x150.png">
  <script>(function(){{var t=localStorage.getItem('st_theme')||'dark';document.documentElement.setAttribute('data-theme',t);}})();</script>
{css_tags}
{inline_style_tags}
  <link rel="stylesheet" href="../../assets/swiss-minimal.css?v={THEME_VERSION}">
</head>
<body>
  <nav class="st-bar">
    <div class="st-bar-right">
      <a class="st-back" href="../index.html">← فهرست ابزارها</a>
      <span class="st-sep" aria-hidden="true"></span>
      <h1 class="st-bar-title">{title}</h1>
    </div>
    <button type="button" class="st-theme-btn" id="st-theme-toggle">تم روشن</button>
  </nav>
  <div class="st-page">
{str(sim_root)}
  </div>
  <script>
    (function(){{
      var k='st_theme';
      var btn=document.getElementById('st-theme-toggle');
      function sync(){{
        var cur=document.documentElement.getAttribute('data-theme')||'dark';
        if(btn) btn.textContent = cur==='dark' ? 'تم روشن' : 'تم تیره';
      }}
      sync();
      if(btn) btn.addEventListener('click', function(){{
        var next=(document.documentElement.getAttribute('data-theme')||'dark')==='dark'?'light':'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem(k, next);
        sync();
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

    return {
        "slug": slug,
        "title": title,
        "extra_cats": extra_cats,
        "orig_size": orig_size,
        "new_size": len(clean_html.encode("utf-8")),
        "new_css": len(kept_css_links),
    }


def build_swiss_hub(simulators, categories_order):
    hub_data = json.dumps(
        {"categories": categories_order, "simulators": simulators},
        ensure_ascii=False,
    )

    hub_html = f"""<!doctype html>
<html lang="fa" dir="rtl" data-theme="dark" data-optimized="swiss-{THEME_VERSION}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>آزمایشگاه ساخت و تولید</title>
  <link rel="icon" href="../wp-content/uploads/2026/10/new_favicon-150x150.png">
  <script>(function(){{var t=localStorage.getItem('st_theme')||'dark';document.documentElement.setAttribute('data-theme',t);}})();</script>
  <link rel="stylesheet" href="../assets/swiss-minimal.css?v={THEME_VERSION}">
</head>
<body>
  <div class="hub-wrap">
    <header class="hub-header">
      <div class="hub-title-group">
        <h1>آزمایشگاه ساخت و تولید</h1>
        <span class="hub-count" id="count">{len(simulators)} ابزار</span>
      </div>
      <button type="button" class="st-theme-btn" id="theme-btn">تم روشن</button>
    </header>

    <div class="hub-controls">
      <div class="hub-search">
        <input id="q" type="search" placeholder="جستجو در ابزارها (کولیس، تراش، CNC، خم‌کاری، یاتاقان...)" autocomplete="off">
        <span class="hub-kbd">Ctrl+K</span>
      </div>
      <div class="hub-cats" id="cats"></div>
    </div>

    <div class="hub-grid" id="grid"></div>
    <div class="hub-empty" id="empty">موردی یافت نشد.</div>
  </div>

  <script>
    const DATA = {hub_data};
    const state = {{ cat: 'همه', q: '' }};

    const tk = 'st_theme';
    const themeBtn = document.getElementById('theme-btn');
    function syncThemeBtn() {{
      const cur = document.documentElement.getAttribute('data-theme') || 'dark';
      themeBtn.textContent = cur === 'dark' ? 'تم روشن' : 'تم تیره';
    }}
    syncThemeBtn();
    themeBtn.addEventListener('click', () => {{
      const cur = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(tk, next);
      syncThemeBtn();
    }});

    const catsEl = document.getElementById('cats');
    const gridEl = document.getElementById('grid');
    const emptyEl = document.getElementById('empty');
    const countEl = document.getElementById('count');
    const qEl = document.getElementById('q');

    function renderCats() {{
      const allCats = ['همه', ...DATA.categories];
      catsEl.innerHTML = allCats.map(c =>
        `<button type="button" class="hub-cat ${{state.cat === c ? 'active' : ''}}" data-cat="${{c}}">${{c}}</button>`
      ).join('');
      catsEl.querySelectorAll('.hub-cat').forEach(btn => {{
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

      countEl.textContent = filtered.length === DATA.simulators.length
        ? `${{DATA.simulators.length}} ابزار`
        : `${{filtered.length}} از ${{DATA.simulators.length}} ابزار`;
      emptyEl.style.display = filtered.length ? 'none' : 'block';

      gridEl.innerHTML = filtered.map(s => {{
        const ico = s.icon
          ? `<img src="${{s.icon}}" alt="" loading="lazy">`
          : `<span class="hub-ico-fallback">${{s.title.slice(0, 1)}}</span>`;
        const tag = (s.categories || [])[0] || '';
        return `<a class="hub-item" href="./${{s.slug}}/index.html">`
          + `<div class="hub-ico">${{ico}}</div>`
          + `<div class="hub-item-body">`
          + `<div class="hub-item-name">${{s.title}}</div>`
          + `<div class="hub-item-cat">${{tag}}</div>`
          + `</div></a>`;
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


def collect_referenced_files():
    """Find every asset file under docs/ referenced by HTML, CSS, JS, or catalog.json."""
    referenced = set()
    docs_abs = os.path.abspath(DOCS_DIR)
    lab_abs = os.path.abspath(LAB_DIR)

    def add_candidate(base_dir, raw):
        p = normalize_rel(base_dir, raw)
        if p:
            ap = os.path.abspath(p)
            if ap.startswith(docs_abs) and os.path.isfile(ap):
                referenced.add(ap)

    path_regex = re.compile(
        r"""((?:(?:\.\./)+|\./|/)?(?:wp-content|wp-includes|lab-pages|assets)/[A-Za-z0-9._/\-@]+)"""
    )

    for root, _, files in os.walk(DOCS_DIR):
        for fn in files:
            if not fn.endswith((".html", ".css", ".js", ".json")):
                continue
            fpath = os.path.join(root, fn)
            txt = read_text_safe(fpath)
            if not txt:
                continue

            for m in re.findall(r"""(?:href|src)=["']([^"']+)["']""", txt):
                add_candidate(root, m)
            for m in re.findall(r"""srcset=["']([^"']+)["']""", txt):
                for part in m.split(","):
                    tok = part.strip().split()
                    if tok:
                        add_candidate(root, tok[0])
            for m in re.findall(r"""url\(\s*['"]?([^)'"]+)['"]?\s*\)""", txt):
                add_candidate(root, m)
            for m in path_regex.findall(txt):
                add_candidate(root, m)
                if fn == "catalog.json":
                    add_candidate(lab_abs, m)
                stripped = re.sub(r"^(?:\.\./|\./|/)+", "", m)
                add_candidate(docs_abs, stripped)

    return referenced


def prune_unused_assets():
    """Delete unreferenced files in docs/wp-content, docs/wp-includes, and docs/lab-pages, plus empty dirs."""
    referenced = collect_referenced_files()
    removed_count = 0
    removed_bytes = 0
    removed_by_area = {}

    prune_roots = [
        ("wp-content/plugins", os.path.join(DOCS_DIR, "wp-content", "plugins")),
        ("wp-content/uploads", os.path.join(DOCS_DIR, "wp-content", "uploads")),
        ("wp-content/litespeed", os.path.join(DOCS_DIR, "wp-content", "litespeed")),
        ("wp-includes", os.path.join(DOCS_DIR, "wp-includes")),
        ("lab-pages", os.path.join(DOCS_DIR, "lab-pages")),
    ]

    for label, pr in prune_roots:
        if not os.path.exists(pr):
            continue
        area_cnt = 0
        area_bytes = 0
        for root, _, files in os.walk(pr):
            for fn in files:
                fpath = os.path.abspath(os.path.join(root, fn))
                if fpath not in referenced:
                    try:
                        sz = os.path.getsize(fpath)
                        os.remove(fpath)
                        removed_count += 1
                        removed_bytes += sz
                        area_cnt += 1
                        area_bytes += sz
                    except Exception:
                        pass
        removed_by_area[label] = (area_cnt, area_bytes)

    removed_dirs = 0
    for root, dirs, files in os.walk(DOCS_DIR, topdown=False):
        if os.path.abspath(root) == os.path.abspath(DOCS_DIR):
            continue
        try:
            if not os.listdir(root):
                os.rmdir(root)
                removed_dirs += 1
        except Exception:
            pass

    return removed_count, removed_bytes, removed_dirs, removed_by_area


def verify_local_assets():
    """Verify no HTML or CSS file under docs/ points to a missing local file."""
    broken = []
    for root, _, files in os.walk(DOCS_DIR):
        for fn in files:
            if not fn.endswith((".html", ".css")):
                continue
            fpath = os.path.join(root, fn)
            txt = read_text_safe(fpath)
            refs = []
            if fn.endswith(".html"):
                refs.extend(re.findall(r"""(?:href|src)=["']([^"']+)["']""", txt))
            refs.extend(re.findall(r"""url\(\s*['"]?([^)'"]+)['"]?\s*\)""", txt))
            for raw in refs:
                p = normalize_rel(root, raw)
                if p and not os.path.exists(p):
                    broken.append((os.path.relpath(fpath, DOCS_DIR), raw))
    return broken


def main():
    catalog_map, cat_order = load_existing_catalog()
    slugs = sorted(
        d for d in os.listdir(LAB_DIR)
        if os.path.isdir(os.path.join(LAB_DIR, d)) and os.path.exists(os.path.join(LAB_DIR, d, "index.html"))
    )
    print(f"[*] Processing {len(slugs)} simulators and pruning unused assets...", flush=True)

    touched_css = set()
    final_simulators = []
    errors = []

    for slug in slugs:
        entry = catalog_map.get(slug, {"slug": slug, "title": "", "icon": "", "categories": []})
        res = optimize_simulator_page(slug, entry, touched_css)
        if not res:
            continue
        if res.get("error"):
            errors.append((slug, res["error"]))
            continue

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

    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump({"categories": cat_order, "simulators": final_simulators}, f, ensure_ascii=False, indent=2)

    build_swiss_hub(final_simulators, cat_order)

    removed_cnt, removed_bytes, removed_dirs, by_area = prune_unused_assets()
    broken = verify_local_assets()

    rem_files = 0
    rem_bytes = 0
    for root, _, files in os.walk(DOCS_DIR):
        for fn in files:
            rem_files += 1
            rem_bytes += os.path.getsize(os.path.join(root, fn))

    print("\n================ DEEP CLEANUP SUMMARY ================", flush=True)
    print(f"Simulators verified:  {len(final_simulators)} / {len(slugs)}", flush=True)
    print(f"Removed unused files: {removed_cnt} files ({removed_bytes/1024/1024:.2f} MB), {removed_dirs} empty dirs", flush=True)
    for area, (c, b) in by_area.items():
        if c:
            print(f"  - {area}: {c} files ({b/1024/1024:.2f} MB)", flush=True)
    print(f"Remaining in docs/:   {rem_files} files ({rem_bytes/1024/1024:.2f} MB)", flush=True)
    print(f"Broken local refs:    {len(broken)}", flush=True)
    for src_f, raw_ref in broken[:15]:
        print(f"  [!] {src_f} -> {raw_ref}", flush=True)
    print(f"Errors:               {len(errors)}", flush=True)
    print("======================================================", flush=True)

    r = subprocess.run(
        ["cargo", "test", "--manifest-path", "crates/sim-core/Cargo.toml"],
        capture_output=True,
        text=True,
    )
    print(r.stdout, flush=True)
    if r.returncode != 0:
        print(r.stderr, flush=True)
        raise RuntimeError(f"cargo test failed with exit code {r.returncode}")


if __name__ == "__main__":
    main()
