import os
import re
import time
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup

BASE_URL = "https://sakhtotoolid.ir/lab/"
DOMAIN = "sakhtotoolid.ir"
OUT_DIR = "docs"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "fa-IR,fa;q=0.9,en-US;q=0.8,en;q=0.7",
}

session = requests.Session()
session.headers.update(HEADERS)

downloaded_assets = {}
processed_pages = set()
failed_pages = []


def fetch_with_retry(url, timeout=25, retries=3):
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            r = session.get(url, timeout=timeout)
            if r.status_code == 200:
                return r
            last_err = f"HTTP {r.status_code}"
        except Exception as e:
            last_err = str(e)
        if attempt < retries:
            time.sleep(1.5 * attempt)
    print(f"  [!] Failed after {retries} tries: {url} ({last_err})")
    return None


def safe_filename(url, force_html=False):
    parsed = urlparse(url)
    path = parsed.path.lstrip("/")
    if not path or path.endswith("/"):
        path += "index.html"
    elif force_html and not os.path.splitext(path)[1]:
        path = path.rstrip("/") + "/index.html"
    return os.path.join(OUT_DIR, path.replace("/", os.sep))


def make_relative(from_file, to_file):
    rel = os.path.relpath(to_file, os.path.dirname(from_file))
    return rel.replace("\\", "/")


def is_same_domain(url):
    netloc = urlparse(url).netloc.lower()
    return netloc == DOMAIN or netloc.endswith("." + DOMAIN)


def download_asset(url):
    clean_url = url.split("#")[0].split("?")[0]
    if not clean_url or clean_url.startswith(("data:", "mailto:", "javascript:", "tel:", "blob:")):
        return None
    if not is_same_domain(clean_url):
        return None
    if clean_url in downloaded_assets:
        return downloaded_assets[clean_url]

    local_path = safe_filename(clean_url)
    os.makedirs(os.path.dirname(local_path), exist_ok=True)

    r = fetch_with_retry(url, timeout=20, retries=3)
    if not r:
        return None

    content = r.content
    if local_path.lower().endswith(".css"):
        try:
            css_text = r.text
            css_text = process_css_urls(css_text, clean_url, local_path)
            content = css_text.encode("utf-8")
        except Exception as e:
            print(f"  [!] CSS parse warning for {clean_url}: {e}")

    with open(local_path, "wb") as f:
        f.write(content)

    downloaded_assets[clean_url] = local_path
    return local_path


def process_css_urls(css_text, css_url, css_local_path):
    url_pattern = re.compile(r"url\(\s*(['\"]?)([^)'\"]+)\1\s*\)")

    def repl(match):
        quote = match.group(1)
        raw = match.group(2).strip()
        if not raw or raw.startswith(("data:", "http://www.w3.org", "https://www.w3.org", "#")):
            return match.group(0)
        full_url = urljoin(css_url, raw)
        if is_same_domain(full_url):
            local_asset = download_asset(full_url)
            if local_asset:
                rel = make_relative(css_local_path, local_asset)
                return f"url({quote}{rel}{quote})"
        return match.group(0)

    return url_pattern.sub(repl, css_text)


def rewrite_srcset(srcset_val, page_url, page_path):
    parts = []
    for item in srcset_val.split(","):
        item = item.strip()
        if not item:
            continue
        tokens = item.split()
        raw_url = tokens[0]
        descriptor = " ".join(tokens[1:])
        full_url = urljoin(page_url, raw_url)
        if is_same_domain(full_url):
            local_asset = download_asset(full_url)
            if local_asset:
                raw_url = make_relative(page_path, local_asset)
        parts.append(f"{raw_url} {descriptor}".strip())
    return ", ".join(parts)


def process_page(url, depth=0):
    norm_url = url.split("#")[0].split("?")[0]
    if norm_url in processed_pages:
        return safe_filename(norm_url, force_html=True)
    processed_pages.add(norm_url)

    prefix = "  " * depth
    print(f"{prefix}[+] Downloading page: {norm_url}", flush=True)
    r = fetch_with_retry(norm_url, timeout=25, retries=3)
    if not r:
        failed_pages.append(norm_url)
        return None

    page_path = safe_filename(norm_url, force_html=True)
    os.makedirs(os.path.dirname(page_path), exist_ok=True)

    soup = BeautifulSoup(r.text, "html.parser")

    # Convert LiteSpeed lazy scripts so they run normally on static hosting
    for script in soup.find_all("script"):
        if script.get("type") == "litespeed/javascript":
            script["type"] = "text/javascript"
        if script.get("data-src") and not script.get("src"):
            script["src"] = script["data-src"]
            del script["data-src"]

    # Convert LiteSpeed lazy images/iframes
    for tag in soup.find_all(["img", "iframe", "source"]):
        for lazy_attr in ("data-src", "data-litespeed-src"):
            if tag.get(lazy_attr):
                val = tag[lazy_attr]
                if not tag.get("src") or str(tag.get("src", "")).startswith("data:image/svg+xml"):
                    tag["src"] = val
                del tag[lazy_attr]
        if tag.get("data-srcset") and not tag.get("srcset"):
            tag["srcset"] = tag["data-srcset"]
            del tag["data-srcset"]

    # Download stylesheets, icons, preloads, scripts, images, media
    asset_tags = [
        ("link", "href", ["stylesheet", "icon", "shortcut icon", "apple-touch-icon"]),
        ("script", "src", None),
        ("img", "src", None),
        ("source", "src", None),
        ("video", "src", None),
        ("audio", "src", None),
    ]

    for tag_name, attr, rel_filter in asset_tags:
        for tag in soup.find_all(tag_name):
            if rel_filter:
                rel = [x.lower() for x in tag.get("rel", [])]
                if not any(x in rel_filter for x in rel):
                    continue
            val = tag.get(attr)
            if not val:
                continue
            full_url = urljoin(norm_url, val)
            if is_same_domain(full_url):
                local_asset = download_asset(full_url)
                if local_asset:
                    tag[attr] = make_relative(page_path, local_asset)

    # Rewrite srcset attributes
    for tag in soup.find_all(["img", "source"], srcset=True):
        tag["srcset"] = rewrite_srcset(tag["srcset"], norm_url, page_path)

    # Download inline style url(...) assets
    for style_tag in soup.find_all("style"):
        if style_tag.string:
            style_tag.string = process_css_urls(style_tag.string, norm_url, page_path)

    # Recursively download same-domain iframes (critical if simulators are embedded via iframe)
    if depth < 2:
        for iframe in soup.find_all("iframe", src=True):
            full_iframe = urljoin(norm_url, iframe["src"])
            if is_same_domain(full_iframe):
                iframe_path = process_page(full_iframe, depth=depth + 1)
                if iframe_path:
                    iframe["src"] = make_relative(page_path, iframe_path)

    # Rewrite internal /lab/ and /exclusive/ links
    for a in soup.find_all("a", href=True):
        href = a["href"]
        full_href = urljoin(norm_url, href).split("#")[0].split("?")[0]
        if full_href.startswith(BASE_URL) or full_href.startswith("https://sakhtotoolid.ir/exclusive/"):
            target_path = safe_filename(full_href, force_html=True)
            a["href"] = make_relative(page_path, target_path)

    with open(page_path, "w", encoding="utf-8") as f:
        f.write(str(soup))

    return page_path


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    # Prevent GitHub Pages Jekyll processing from ignoring static assets
    with open(os.path.join(OUT_DIR, ".nojekyll"), "w", encoding="utf-8") as f:
        f.write("")

    print(f"[*] Fetching main lab page: {BASE_URL}", flush=True)
    r = fetch_with_retry(BASE_URL, timeout=25, retries=3)
    if not r:
        raise RuntimeError(f"Could not fetch {BASE_URL}")

    soup = BeautifulSoup(r.text, "html.parser")
    target_links = set()

    for a in soup.find_all("a", href=True):
        full_url = urljoin(BASE_URL, a["href"]).split("#")[0].split("?")[0]
        if (
            (full_url.startswith(BASE_URL) and full_url != BASE_URL)
            or full_url.startswith("https://sakhtotoolid.ir/exclusive/")
        ):
            if not full_url.endswith("/"):
                full_url += "/"
            target_links.add(full_url)

    print(f"[*] Found {len(target_links)} simulator/exclusive links.", flush=True)

    process_page(BASE_URL)

    for i, link in enumerate(sorted(target_links), 1):
        print(f"({i}/{len(target_links)}) ", end="", flush=True)
        process_page(link)
        time.sleep(0.25)

    # Create root redirect to ./lab/index.html for GitHub Pages
    root_index = os.path.join(OUT_DIR, "index.html")
    with open(root_index, "w", encoding="utf-8") as f:
        f.write(
            '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">'
            '<meta http-equiv="refresh" content="0; url=./lab/index.html">'
            '<title>شبیه‌سازهای ساخت و تولید</title></head>'
            '<body><a href="./lab/index.html">ورود به شبیه‌سازها</a></body></html>'
        )

    print("\n================ SUMMARY ================", flush=True)
    print(f"Pages processed: {len(processed_pages)}", flush=True)
    print(f"Assets downloaded: {len(downloaded_assets)}", flush=True)
    print(f"Failed pages: {len(failed_pages)}", flush=True)
    for fp in failed_pages:
        print(f"  - FAILED: {fp}", flush=True)
    print("=========================================", flush=True)


if __name__ == "__main__":
    main()
