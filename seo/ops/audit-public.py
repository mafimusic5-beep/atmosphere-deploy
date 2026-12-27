#!/usr/bin/env python3
"""Read-only check of sitemap-listed pages and live canonical metadata."""

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

PERIODS = ("tomorrow", "day-after-tomorrow", "7-days", "10-days", "14-days", "30-days")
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
        periods = [url for url in page if url.rstrip("/").split("/")[-1] in PERIODS]
        assert 0 < len(page) - len(periods) <= 10_000, item.text
        assert len({url.rsplit("/", 2)[0] for url in periods}) <= 10, item.text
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
            temporary = False
            try:
                actual, headers, body = get(expected)
            except HTTPError as reply:
                if reply.code != 503 or "/weather/" not in urlparse(url).path or not reply.headers.get("Retry-After"):
                    raise
                temporary = True
                actual, headers, body = reply.geturl(), reply.headers, reply.read(8_000_000).decode()
            assert actual == expected, "sitemap redirects"
            assert "noindex" not in headers.get("X-Robots-Tag", "").lower(), "noindex header"
            meta = Metadata()
            meta.feed(body)
            assert meta.canonical == [url], "canonical mismatch"
            assert not any("noindex" in value.lower() for value in meta.robots), "noindex meta"
            if temporary:
                assert 'class="temperature">' not in body, "expired temperature in 503"
                return True, f"{url} temporarily unavailable (503 with Retry-After)"
            if urlparse(url).path != "/":
                assert meta.headings == 1, "missing or duplicate heading"
                if "/weather/" in urlparse(url).path:
                    assert 'class="temperature">' in body, "missing SSR forecast"
                if urlparse(url).path.endswith("/widget/"):
                    assert 'id="widget-preview"' in body and 'id="widget-code"' in body, "missing widget builder"
                if url.rstrip("/").split("/")[-1] in PERIODS:
                    assert urlparse(url).path.startswith("/ru/weather/") and not meta.alternates
                    assert url.rsplit("/", 2)[0] + "/" in inventory, "missing base city"
                    return True, None
                assert set(meta.alternates) == LANGS and set(meta.alternates.values()) <= inventory, "hreflang outside sitemap"
                for lang, target in meta.alternates.items():
                    expected_locale = "en" if lang == "x-default" else lang
                    assert target == "https://meteofact.ru/" + expected_locale + "/" + url.split("/", 4)[4], "hreflang mismatch"
            return True, None
        except Exception as error:
            return False, f"{url} {error}"

    with ThreadPoolExecutor(max_workers=4) as pool:
        checks = list(pool.map(check, targets))
    temporary = sum(ok and bool(message) for ok,message in checks)
    print(f"Sitemap URLs: {len(urls)}. Per locale: {dict(counts)}. Tested URLs: {len(targets)}. Temporarily unavailable: {temporary}.")
    for _, message in checks:
        if message:
            print(message)
    return sum(not ok for ok,_ in checks)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", default="https://meteofact.ru")
    parser.add_argument("--all", action="store_true", help="Check all URLs with at most four simultaneous requests")
    args = parser.parse_args()
    raise SystemExit(bool(audit(args.origin.rstrip("/"), args.all)))
