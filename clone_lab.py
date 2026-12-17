import os
import time
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup

BASE_URL = "https://sakhtotoolid.ir/lab/"
DOMAIN = "sakhtotoolid.ir"
OUT_DIR = "docs"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
}

session = requests.Session()
session.headers.update(HEADERS)
downloaded_assets = set()


def safe_filename(url):
    parsed = urlparse(url)
    path = parsed.path.lstrip("/")
    if not path or path.endswith("/"):
        path += "index.html"
    return os.path.join(OUT_DIR, path.replace("/", os.sep))


def download_asset(url):
    url = url.split("#")[0]
    if not url or url.startswith(("data:", "mailto:", "javascript:")):
        return None
    if DOMAIN not in urlparse(url).netloc:
        return None
    if url in downloaded_assets:
        return safe_filename(url)

    local_path = safe_filename(url)
    os.makedirs(os.path.dirname(local_path), exist_ok=True)
    try:
        r = session.get(url, timeout=15)
        if r.status_code == 200:
            with open(local_path, "wb") as f:
                f.write(r.content)
            downloaded_assets.add(url)
            return local_path
    except Exception as e:
        print(f"  [!] Asset error {url}: {e}")
    return None


def make_relative(from_file, to_file):
    rel = os.path.relpath(to_file, os.path.dirname(from_file))
    return rel.replace("\\", "/")


def process_page(url):
    print(f"[+] Downloading page: {url}")
    try:
        r = session.get(url, timeout=20)
        if r.status_code != 200:
            print(f"  [!] Status {r.status_code} for {url}")
            return
    except Exception as e:
        print(f"  [!] Failed {url}: {e}")
        return

    page_path = safe_filename(url)
    if not page_path.endswith(".html"):
        page_path = os.path.join(page_path, "index.html")
    os.makedirs(os.path.dirname(page_path), exist_ok=True)

    soup = BeautifulSoup(r.text, "html.parser")

    asset_tags = [
        ("link", "href", ["stylesheet", "icon", "shortcut icon"]),
        ("script", "src", None),
        ("img", "src", None),
        ("source", "src", None),
    ]

    for tag_name, attr, rel_filter in asset_tags:
        for tag in soup.find_all(tag_name):
            if rel_filter:
                rel = tag.get("rel", [])
                if not any(x in rel_filter for x in rel):
                    continue
            val = tag.get(attr)
            if not val:
                continue
            full_url = urljoin(url, val)
            if DOMAIN in urlparse(full_url).netloc:
                local_asset = download_asset(full_url)
                if local_asset:
                    tag[attr] = make_relative(page_path, local_asset)

    for a in soup.find_all("a", href=True):
        href = a["href"]
        full_href = urljoin(url, href)
        if full_href.startswith(BASE_URL):
            target_path = safe_filename(full_href)
            if not target_path.endswith(".html"):
                target_path = os.path.join(target_path, "index.html")
            a["href"] = make_relative(page_path, target_path)

    with open(page_path, "w", encoding="utf-8") as f:
        f.write(str(soup))


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"[*] Fetching main lab page: {BASE_URL}")
    r = session.get(BASE_URL, timeout=20)
    r.raise_for_status()

    soup = BeautifulSoup(r.text, "html.parser")
    lab_links = set()

    for a in soup.find_all("a", href=True):
        full_url = urljoin(BASE_URL, a["href"]).split("#")[0].split("?")[0]
        if full_url.startswith(BASE_URL) and full_url != BASE_URL:
            if not full_url.endswith("/"):
                full_url += "/"
            lab_links.add(full_url)

    print(f"[*] Found {len(lab_links)} simulator links.")

    process_page(BASE_URL)

    for i, link in enumerate(sorted(lab_links), 1):
        print(f"({i}/{len(lab_links)}) ", end="")
        process_page(link)
        time.sleep(0.3)

    root_index = os.path.join(OUT_DIR, "index.html")
    if not os.path.exists(root_index):
        with open(root_index, "w", encoding="utf-8") as f:
            f.write('<meta http-equiv="refresh" content="0; url=./lab/index.html" />')

    print(f"\n[DONE] Saved to ./{OUT_DIR}")


if __name__ == "__main__":
    main()
