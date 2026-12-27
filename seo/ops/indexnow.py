#!/usr/bin/env python3
"""Notify IndexNow of newly discoverable canonical pages, not hourly weather changes."""
import json, os, re, sys, tempfile, subprocess, time, urllib.request, urllib.error
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = "https://meteofact.ru"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
STATE = Path("/var/lib/meteofact-indexnow")
CONTENT = Path("/opt/meteofact/current/seo/content-revision.txt")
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

def read_json(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def write_json(path, value):
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as f:
        json.dump(value, f)
        tmp = Path(f.name)
        f.flush()
        os.fsync(f.fileno())
    try:
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def retry_seconds(header):
    if header:
        if header.isdecimal():
            return int(header)
        try:
            return max(0, int(parsedate_to_datetime(header).timestamp() - time.time()))
        except (ValueError, OverflowError, TypeError):
            pass
    return 3600


def main():
    pending_path = STATE / "pending.json"
    pending = read_json(pending_path, {})
    if pending.get("retryAt", 0) > time.time():
        print("IndexNow retry deferred")
        return
    key = (STATE / "key.txt").read_text().strip()
    if not re.fullmatch(r"[a-f0-9]{32}", key):
        raise RuntimeError("Invalid IndexNow key")
    key_url = ROOT + "/" + key + ".txt"
    if get(key_url, 128).decode().strip() != key:
        raise RuntimeError("Public verification key unavailable")
    path = STATE / "sent.json"
    old = set(read_json(path, []))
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
            city = url
            if url.startswith(ROOT + "/ru/weather/"):
                city = re.sub(r"/(?:tomorrow|day-after-tomorrow|(?:7|10|14|30)-days)/$", "/", url)
            if url == ROOT + "/" or re.fullmatch(re.escape(ROOT) + r"/(?:ru|en|de|nl)/weather/[a-z0-9-]+-[1-9][0-9]{0,11}/", city):
                urls.add(url)
    revision_path = STATE / "content.json"
    revision = CONTENT.read_text().strip() if CONTENT.exists() else ""
    if revision and not re.fullmatch(r"[a-zA-Z0-9.-]{1,64}", revision):
        raise RuntimeError("Invalid content revision")
    recorded = read_json(revision_path, {})
    if revision and not recorded:
        # Establish a baseline for URLs already sent by the installed legacy helper.
        recorded = {"revision": revision, "seen": sorted(old)}
        write_json(revision_path, recorded)
    seen = set(recorded.get("seen", [])) if revision == recorded.get("revision") else set()
    changed = {url for url in urls & old - seen if "/weather/" in url} if revision else set()
    batch = sorted(urls - old)[:1000]
    batch += sorted(changed)[:1000-len(batch)]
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
        if error.code == 429:
            pending["retryAt"] = int(time.time()) + max(3600, retry_seconds(error.headers.get("Retry-After")))
            write_json(pending_path, pending)
        print("IndexNow rejected HTTP", error.code, file=sys.stderr)
        raise
    if status == 202:
        attempts = min(pending.get("pendingAttempts", 0) + 1, 4)
        delay = min(7, 2 ** (attempts - 1)) * 86400
        write_json(pending_path, {"retryAt": int(time.time()) + delay, "pendingAttempts": attempts})
        print(f"IndexNow HTTP 202; validation pending for {len(batch)} URLs; retry in {delay // 86400} day(s)")
        return
    if status != 200:
        raise RuntimeError("Unexpected IndexNow response " + str(status))
    old.update(batch)
    write_json(path, sorted(old))
    if revision:
        write_json(revision_path, {"revision": revision, "seen": sorted(seen | set(batch))})
    pending_path.unlink(missing_ok=True)
    print(f"IndexNow HTTP 200; received {len(batch)}; tracked {len(old)}")

if __name__ == "__main__":
    main()
