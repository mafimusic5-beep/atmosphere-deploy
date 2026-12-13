# Meteofact: worldwide city SEO (preview)

Not deployed. Production main and the VPS remain unchanged.

## What is included
- Full GeoNames populated-place import from allCountries.zip and alternateNamesV2.zip (except historical, abandoned and destroyed settlements), with localized names for ru/en/de/nl when available. GeoNames CC BY attribution remains in Sources.
- Stable language-specific URL based on city ID, e.g. /ru/weather/melitopol-700569/ (actual slug from catalog), 301 from ID-only URL, 404 for unknown city. Explicit page language overrides IP on that page; homepage retains language preference. Automatic on a city page returns to homepage.
- Server-rendered real cached hourly and daily forecast preview, full existing interactive interface, canonical and hreflang. Noindex for missing/expired data. Sitemap shards only for fresh cache entries, 10,000 URLs per file.
- Existing Open-Meteo and attribution retained. The cache warmer makes at most 20 HTTP requests per explicit invocation; weighted provider usage may be higher. No scheduler or commercial purchase.

## Staging
Requires Python 3, Node >=22.13 with node:sqlite, disk and memory check before importing global data. Download official dumps from https://download.geonames.org/export/dump/ outside public repo.
```sh
export MF_DATA=/path/to/staging-data
mkdir -p "$MF_DATA/forecasts"
python3 seo/import_geonames.py --places /path/to/allCountries.zip --names /path/to/alternateNamesV2.zip --out "$MF_DATA/places.sqlite"
MF_REFRESH_LIMIT=3 node seo/refresh.mjs 700569
node seo/server.mjs
```
Loopback port 8787. Test root, city ID redirect, 4 locales, real forecast, bad IDs, noindex, robots and sitemaps. Full real import, Node runtime integration, live API and browser tests are pending. Current sitemap inventory scans cache files and is for a small pilot; before scale add persistent readiness index, regional directory links, fair quota-aware refresh rotation, and retention policy. Do not expose millions of untested or empty pages to indexing.

## Deployment gate
Existing production deployer publishes only four static files. Do not merge/deploy this branch until integration checks pass. Use separate unprivileged service and reverse proxy only meteofact.ru with rollback, monitor CPU/disk/API quota. Verify live site before submitting sitemap to Google/Yandex/Bing. Commercial API terms must be arranged before monetization.
