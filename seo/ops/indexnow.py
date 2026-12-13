#!/usr/bin/env python3
"""Notify IndexNow of newly discoverable canonical pages, not hourly weather changes."""
import json, os, re, sys, tempfile, subprocess, urllib.request, urllib.error
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = "https://meteofact.ru"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
STATE = Path("/var/lib/meteofact-indexnow")
def get(url, limit=8_000_000):
    # The public key must be accessible externally. Read our own sitemap
    # from the local TLS origin so internal jobs do not depend on edge bot rules.
    if not url.startswith(ROOT + "/"):
        raise RuntimeError("Unexpected URL")
    args = ["curl", "-fsS", "--max-time", "20", "--max-filesize", str(limit)]
    if url.endswith(".xml"):
        args += ["--resolve", "meteofact.ru:443:127.0.0.1"]
    raw = subprocess.run(args + [url], check=True, capture_output=True).stdout
    if len(raw) > limit:
        raise RuntimeError("Response exceeds limit")
    return raw

def main():
    key = (STATE / "key.txt").read_text().strip()
    if not re.fullmatch(r"[a-f0-9]{32}", key):
        raise RuntimeError("Invalid IndexNow key")
    key_url = ROOT + "/" + key + ".txt"
    if get(key_url, 128).decode().strip() != key:
        raise RuntimeError("Public verification key unavailable")
    path = STATE / "sent.json"
    old = set(json.loads(path.read_text())) if path.exists() else set()
    index = ET.fromstring(get(ROOT + "/sitemap.xml"))
    shards = [x.text for x in index.findall("s:sitemap/s:loc", NS)]
    if not shards or len(shards) > 400:
        raise RuntimeError("Unexpected sitemap inventory")
    urls = set()
    for shard in shards:
        if not shard or not re.fullmatch(re.escape(ROOT) + r"/sitemaps/(?:home|(?:ru|en|de|nl)-[1-9][0-9]{0,3})\.xml", shard):
            raise RuntimeError("Unexpected sitemap URL")
        doc = ET.fromstring(get(shard))  # retry later if readiness changes during enumeration
        for e in doc.findall("s:url/s:loc", NS):
            url = e.text or ""
            if url == ROOT + "/" or re.fullmatch(re.escape(ROOT) + r"/(?:ru|en|de|nl)/weather/[a-z0-9-]+-[1-9][0-9]{0,11}/", url):
                urls.add(url)
    batch = sorted(urls - old)[:1000]
    if not batch:
        print("No new canonical URLs")
        return
    body = json.dumps({"host":"meteofact.ru","key":key,"keyLocation":key_url,"urlList":batch}).encode()
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body, headers={"Content-Type":"application/json; charset=utf-8"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            status = r.status
            r.read(4096)
    except urllib.error.HTTPError as error:
        print("IndexNow rejected HTTP", error.code, file=sys.stderr)
        raise
    if status not in (200, 202):
        raise RuntimeError("Unexpected IndexNow response " + str(status))
    old.update(batch)
    with tempfile.NamedTemporaryFile(mode="w",dir=STATE,delete=False) as f:
        json.dump(sorted(old),f); tmp=f.name
        f.flush(); os.fsync(f.fileno())
    os.replace(tmp,path)
    print(f"IndexNow HTTP {status}; submitted {len(batch)}; tracked {len(old)}")

if __name__ == "__main__":
    main()
