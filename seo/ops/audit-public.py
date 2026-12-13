#!/usr/bin/env python3
"""Read-only check of sitemap-listed pages and live canonical metadata."""

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

LANGS = {"ru", "en", "de", "nl", "x-default"}
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = []
        self.alternates = {}
        self.robots = []
        self.headings = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "h1":
            self.headings += 1
        if tag == "link" and a.get("rel") == "canonical":
            self.canonical.append(a.get("href"))
        if tag == "link" and a.get("rel") == "alternate" and a.get("hreflang"):
            self.alternates[a["hreflang"]] = a.get("href")
        if tag == "meta" and a.get("name") == "robots":
            self.robots.append(a.get("content", ""))


def get(url):
    with urlopen(Request(url, headers={"User-Agent": "Meteofact-Site-Check/1.0"}), timeout=20) as response:
        return response.geturl(), response.headers, response.read(8_000_000).decode()


def audit(origin, mode):
    robots = get(origin + "/robots.txt")[2]
    assert "Sitemap: https://meteofact.ru/sitemap.xml" in robots, "robots sitemap declaration"
    index = ET.fromstring(get(origin + "/sitemap.xml")[2])
    urls = []
    by_shard = {}
    for item in index.findall("s:sitemap/s:loc", NS):
        assert item.text.startswith("https://meteofact.ru/sitemaps/"), item.text
        submap = ET.fromstring(get(origin + urlparse(item.text).path)[2])
        page = [entry.text for entry in submap.findall("s:url/s:loc", NS)]
        assert 0 < len(page) <= 10_000, item.text
        by_shard[urlparse(item.text).path] = page
        urls.extend(page)
    inventory = set(urls)
    assert len(inventory) == len(urls), "duplicate sitemap entries"
    assert "https://meteofact.ru/" in urls, "missing homepage"
    counts = Counter(urlparse(url).path.split("/")[1] for url in urls)
    targets = urls if mode else [items[0] for items in by_shard.values()]

    def check(url):
        try:
            assert url.startswith("https://meteofact.ru/"), url
            expected = origin + urlparse(url).path
            actual, headers, body = get(expected)
            assert actual == expected, "sitemap redirects"
            assert "noindex" not in headers.get("X-Robots-Tag", "").lower(), "noindex header"
            meta = Metadata()
            meta.feed(body)
            assert meta.canonical == [url], "canonical mismatch"
            assert not any("noindex" in value.lower() for value in meta.robots), "noindex meta"
            if urlparse(url).path != "/":
                assert meta.headings == 1, "missing or duplicate heading"
                if "/weather/" in urlparse(url).path:
                    assert 'class="temperature">' in body, "missing SSR forecast"
                if urlparse(url).path.endswith("/widget/"):
                    assert 'id="widget-preview"' in body and 'id="widget-code"' in body, "missing widget builder"
                assert set(meta.alternates) == LANGS and set(meta.alternates.values()) <= inventory, "hreflang outside sitemap"
                for lang, target in meta.alternates.items():
                    expected_locale = "en" if lang == "x-default" else lang
                    assert target == "https://meteofact.ru/" + expected_locale + "/" + url.split("/", 4)[4], "hreflang mismatch"
            return None
        except Exception as error:
            return f"{url} {error}"

    with ThreadPoolExecutor(max_workers=4) as pool:
        errors = [result for result in pool.map(check, targets) if result]
    print(f"Sitemap URLs: {len(urls)}. Per locale: {dict(counts)}. Tested URLs: {len(targets)}.")
    for error in errors:
        print(error)
    return len(errors)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", default="https://meteofact.ru")
    parser.add_argument("--all", action="store_true", help="Check all URLs with at most four simultaneous requests")
    args = parser.parse_args()
    raise SystemExit(bool(audit(args.origin.rstrip("/"), args.all)))
