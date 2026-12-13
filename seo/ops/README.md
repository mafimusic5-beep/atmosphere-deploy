# Production release and IndexNow
Work on seo-city-engine. Promote only approved, tested commits to seo-production (fast-forward, do not force). Server checks that branch every two minutes. Root-owned installed deploy script does not self-update. It runs integration tests in a private non-root sandbox, atomically switches current, checks health, and restores prior release on failure. Changes to service, Nginx, or catalog importer are rejected pending manual review. Other database migrations must also be reviewed before promotion. Old releases kept for rollback. Failed commit is blocked until a new commit or explicit administrator review. Never put secrets in this public repository.
IndexNow submits newly discovered canonical URLs from fresh sitemaps once; temporary sitemap absence is not a deletion. No hourly forecast notifications, no analytics, no automatic expansion of city budget. Check service journal and status. HTTP 200 means received, 202 means key validation pending, not indexing. Google uses sitemap rather than IndexNow.

## Checks after a release

`python3 seo/ops/audit-public.py --all` checks robots.txt, sitemap inventory, indexability signals and reciprocal hreflang on listed URLs. Its default samples one URL from each shard. The response header `X-Meteofact-Release` on `/healthz` identifies the active commit when the installed deployer supplied the release marker.

Run `node seo/ops/quota-report.mjs` with the same data directory and rollout environment as the service. It reads SQLite without changing the database. Its reservations conservatively round up API usage and include failed calls. Compare the foreground/background windows, ready city count and recent 429s before changing rollout settings. The app uses current service settings and introduces no new production database tables.

The IndexNow helper is installed separately at `/usr/local/lib/meteofact/indexnow.py`. Repository edits to the helper do not replace that installed copy. The revised helper keeps HTTP 202 deliveries pending, retries after one to seven days, and honours Retry-After on 429. The legacy sent file remains intact because it contains no per-batch HTTP status. The updater sends new canonical paths and ignores routine forecast refreshes. Use the IndexNow journal and the Bing and Yandex consoles to corroborate receipt and indexing.

For a substantial editorial or forecast-content change, advance `seo/content-revision.txt` in the tested release. The helper sends refreshed, canonical weather URLs at most once per revision. The first observed revision establishes a baseline for URLs already recorded by the legacy helper. Never advance this marker for routine forecast updates, stylesheet changes or unrelated releases.

## Embeddable weather widget

Localised builders at `/{ru,en,de,nl}/widget/` are canonical and listed in the home sitemap shard. Frame URLs at `/embed/weather/{id}/{locale}/{light|dark}/{compact|standard|wide}/` are noindex. Embeds contain no JavaScript and include upstream data attribution and a nofollow Meteofact link. Widget HTML is cached for at most 60 seconds and never beyond forecast expiry. Builders search only the local GeoNames catalogue.

Frames share the existing weather cache and request de-duplication. Widget cache misses use the background quota, with at most one widget forecast in flight and an independent rolling limit of 12 per hour, 90 per day and 1,000 over 31 days. The existing SQLite settings table stores reservations, without a schema or catalogue migration. `quota-report.mjs` shows widget forecast reservations alongside service totals. Widget traffic is throttled process-wide. An expired forecast is replaced by an unavailable state and a HEAD request never fetches a missing forecast.
