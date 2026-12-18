"""Read-only HTTPS checks of the public Meteofact site using Globalping."""
import json
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

API = "https://api.globalping.io/v1/measurements"
HOST = "meteofact.ru"
COUNTRIES = ("UA", "RU", "DE", "US", "SG")
ROUTES = ("/", "/healthz", "/api/forecast?id=524901")
HEADERS = ("cf-ray", "x-meteofact-release", "cf-cache-status", "server")
TRANSPORT_FAILURE = re.compile(
    r"ERR_[A-Z_]+|EAI_AGAIN|ENOTFOUND|ECONNRESET|ECONNREFUSED|ETIMEDOUT|"
    r"timed out|timeout|certificate|socket hang up|network unreachable",
    re.IGNORECASE,
)


def json_request(url, body=None):
    headers = {"User-Agent": "Meteofact-uptime/1.0"}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode()
    with urlopen(Request(url, data=data, headers=headers), timeout=8) as response:
        return json.load(response)


def response_error(path, result):
    if result.get("status") != "finished":
        output = str(result.get("rawOutput", ""))
        failure = TRANSPORT_FAILURE.search(output)
        return failure.group(0) if failure else "probe_" + result.get("status", "unknown")
    if result.get("statusCode") != 200:
        return f"HTTP {result.get('statusCode', 'unknown')}"
    body = result.get("rawBody") or ""
    if path == "/healthz":
        return None if body.strip() == "ok" else "unexpected health response"
    if path == "/":
        return None if re.search(r"<title>[^<]*meteofact", body, re.I) else "unexpected homepage"
    if result.get("truncated"):
        return None if re.search(r'"data"\s*:\s*\{.*?"current"\s*:\s*\{', body, re.S) else "unrecognized forecast prefix"
    try:
        if isinstance(json.loads(body)["data"]["current"]["time"], str):
            return None
    except (KeyError, TypeError, ValueError):
        pass
    return "invalid forecast JSON"


def check(path, started):
    row = {"checked_at_utc": started, "path": path}
    measurement_id = None
    url = urlsplit(path)
    request = {"method": "GET", "path": url.path, "headers": {"user-agent": "Meteofact-uptime/1.0"}}
    if url.query:
        request["query"] = url.query
    try:
        created = json_request(API, {
            "type": "http",
            "target": HOST,
            "locations": [{"country": country, "limit": 1} for country in COUNTRIES],
            "measurementOptions": {
                "protocol": "HTTPS",
                "request": request,
            },
        })
        measurement_id = created["id"]
        if not re.fullmatch(r"[a-zA-Z0-9]+", measurement_id):
            raise ValueError("invalid measurement id")
        deadline = time.monotonic() + 27
        while True:
            measurement = json_request(f"{API}/{measurement_id}")
            if measurement["status"] == "finished":
                break
            if time.monotonic() >= deadline:
                raise TimeoutError("regional measurement did not finish")
            time.sleep(2)
    except (HTTPError, URLError, TimeoutError, KeyError, ValueError) as error:
        reason = f"Globalping HTTP {error.code}" if isinstance(error, HTTPError) else type(error).__name__
        return [dict(row, country=country, measurement=measurement_id,
                     result="monitor_error", error=reason) for country in COUNTRIES]

    rows = []
    for probe in measurement["results"]:
        location, result = probe["probe"], probe["result"]
        headers = {key.lower(): value for key, value in result.get("headers", {}).items()}
        times = result.get("timings", {})
        error = response_error(path, result)
        rows.append(dict(row, country=location.get("country"), region=location.get("region"),
                         city=location.get("city"), asn=location.get("asn"),
                         result="probe_error" if error else "ok", error=error,
                         http_status=result.get("statusCode"), response_ms=times.get("total"),
                         dns_ms=times.get("dns"), tcp_ms=times.get("tcp"),
                         tls_ms=times.get("tls"), ttfb_ms=times.get("firstByte"),
                         measurement=measurement_id,
                         headers={k: headers[k] for k in HEADERS if k in headers}))
    observed = {r["country"] for r in rows}
    rows.extend(dict(row, country=country, measurement=measurement_id,
                     result="monitor_error", error="no regional probe available")
                for country in COUNTRIES if country not in observed)
    return rows


def main():
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with ThreadPoolExecutor(max_workers=len(ROUTES)) as pool:
        rows = [row for results in pool.map(lambda path: check(path, started), ROUTES) for row in results]
    report = "\n".join(json.dumps(row, ensure_ascii=False) for row in rows) + "\n"
    Path("uptime.jsonl").write_text(report, encoding="utf-8")
    print(report, end="")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as file:
            file.write(f"### {HOST} · {started}\n\n")
            file.write("| Path | Probe | HTTP | ms | Result |\n|---|---|---:|---:|---|\n")
            for row in rows:
                probe = ", ".join(filter(None, (row.get("city"), row.get("country"))))
                file.write(f"| {row['path']} | {probe} | {row.get('http_status') or '—'} | "
                           f"{row.get('response_ms') or '—'} | {row['error'] or 'OK'} |\n")
    return int(any(row["result"] != "ok" for row in rows))


if __name__ == "__main__":
    raise SystemExit(main())
