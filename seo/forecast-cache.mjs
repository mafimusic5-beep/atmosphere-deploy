import { DatabaseSync } from 'node:sqlite';
import { gzipSync, gunzipSync } from 'node:zlib';
import { forecastURL, validForecast, forecastExpiry } from './core.mjs';

const minute = 60_000;
const budget = [[1, 200], [60, 2000], [1440, 9000], [31 * 1440, 270000]];
// The API counts variables in units of ten. Reserve more than the weight of all 23 fields.
const weight = 4;
const maxInFlight = 8;
const refreshAhead = 20 * minute;

export function openCache(path, request = fetch, now = Date.now) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA busy_timeout=2000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS forecasts(
      key TEXT PRIMARY KEY, at INTEGER NOT NULL, expires INTEGER NOT NULL, payload BLOB NOT NULL
    );
    CREATE INDEX IF NOT EXISTS forecast_expiry ON forecasts(expires);
    CREATE TABLE IF NOT EXISTS readiness(
      id INTEGER PRIMARY KEY, rank INTEGER NOT NULL, country TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ready_rank ON readiness(rank);
    CREATE INDEX IF NOT EXISTS ready_country ON readiness(country,rank);
    CREATE INDEX IF NOT EXISTS ready_expiry ON readiness(expires);
    CREATE TABLE IF NOT EXISTS usage(
      minute INTEGER PRIMARY KEY, total INTEGER NOT NULL, foreground INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value INTEGER NOT NULL);
  `);
  const setting = db.prepare('SELECT value FROM settings WHERE key=?');
  const set = db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)');
  const load = db.prepare('SELECT * FROM forecasts WHERE key=? AND expires>?');
  const save = db.prepare('INSERT OR REPLACE INTO forecasts VALUES(?,?,?,?)');
  const ready = db.prepare('INSERT OR REPLACE INTO readiness VALUES(?,?,?,?)');
  const usage = db.prepare('SELECT SUM(total) AS total, SUM(foreground) AS foreground FROM usage WHERE minute>=?');
  const debit = db.prepare(`INSERT INTO usage VALUES(?,?,?)
    ON CONFLICT(minute) DO UPDATE SET total=total+excluded.total,foreground=foreground+excluded.foreground`);
  const flights = new Map(), failures = new Map();
  const keyFor = p => [p.latitude, p.longitude].join(',');
  function reserve(background) {
    const time = now(), bucket = Math.floor(time / minute);
    db.exec('BEGIN IMMEDIATE');
    try {
      if ((setting.get('pause')?.value ?? 0) > time) return false;
      for (const [window, limit] of budget) {
        const used = usage.get(bucket - window);
        if (used.total + weight > limit || (background ? used.total - used.foreground : used.foreground) + weight > limit / 2) return false;
      }
      debit.run(bucket, weight, background ? 0 : weight);
      db.exec('COMMIT');
      return true;
    } finally {
      if (db.isTransaction) db.exec('ROLLBACK');
    }
  }

  function raw(place) {
    return load.get(keyFor(place), now());
  }
  function mark(place, row) {
    if (place.rank) ready.run(place.id, place.rank, place.country, row.expires);
  }
  function decode(row) {
    return { at: row.at, expires: row.expires, data: JSON.parse(gunzipSync(row.payload)) };
  }
  async function upstream(url) {
    const response = await request(url, { signal: AbortSignal.timeout(6500) });
    if (response.status === 429) {
      const header = response.headers.get('Retry-After');
      const delay = header && (/^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - now());
      set.run('pause', now() + Math.max(minute, delay || 60 * minute));
    }
    if (!response.ok) throw Error(`Open-Meteo HTTP ${response.status}`);
    return response;
  }

  const geoCache = new Map(), geoFlights = new Map();
  async function geocode(query, language) {
    const key = language + ':' + query;
    const saved = geoCache.get(key);
    if (saved && saved.until > now()) return saved.results;
    if (geoFlights.has(key)) return geoFlights.get(key);
    if (geoFlights.size >= 2 || !reserve(false)) return [];
    const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
    url.search = new URLSearchParams({ name: query, language, count: '8', format: 'json' });
    const pending = upstream(url).then(response => response.json()).then(data => {
      const results = Array.isArray(data.results) ? data.results.slice(0, 8) : [];
      geoCache.delete(key);
      geoCache.set(key, { results, until: now() + 60 * minute });
      if (geoCache.size > 256) geoCache.delete(geoCache.keys().next().value);
      return results;
    }).catch(error => {
      console.warn('Geocoding:', error.message);
      return [];
    }).finally(() => geoFlights.delete(key));
    geoFlights.set(key, pending);
    return pending;
  }

  async function fetchForecast(place, key) {
    try {
      const response = await upstream(forecastURL(place));
      const data = await response.json();
      const at = now(), expires = validForecast(data) ? forecastExpiry(data, at) : 0;
      if (expires <= at) throw Error('Invalid or expired forecast');
      save.run(key, at, expires, gzipSync(JSON.stringify(data)));
      return { data, at, expires };
    } catch (error) {
      failures.set(key, now() + 2 * minute);
      if (failures.size > 2000) failures.delete(failures.keys().next().value);
      console.warn(error.message);
      return null;
    }
  }
  async function get(place, background = false) {
    const key = keyFor(place), row = raw(place);
    if (row && (!background || row.expires - now() > refreshAhead)) {
      if (place.rank && !readyById.get(place.id, row.expires)) mark(place, row);
      return background ? true : decode(row);
    }
    let pending = flights.get(key);
    if (!pending && flights.size < maxInFlight && (failures.get(key) ?? 0) <= now() && reserve(background)) {
      pending = fetchForecast(place, key).finally(() => flights.delete(key));
      flights.set(key, pending);
    }
    const result = pending ? await pending : null;
    if (result) mark(place, result);
    return result || (row && row.expires > now() ? decode(row) : null);
  }

  const readyById = db.prepare('SELECT 1 FROM readiness WHERE id=? AND expires=?');
  const bounds = db.prepare('SELECT DISTINCT ((rank-1)/10000)+1 AS shard FROM readiness WHERE expires>? AND rank<=? ORDER BY shard');
  const shard = db.prepare('SELECT id FROM readiness WHERE rank BETWEEN ? AND ? AND expires>? ORDER BY rank');
  const countries = db.prepare("SELECT DISTINCT country FROM readiness WHERE expires>? AND rank<=? AND country<>'' ORDER BY country");
  const regional = db.prepare('SELECT id,rank FROM readiness WHERE country=? AND rank>? AND rank<=? AND expires>? ORDER BY rank LIMIT ?');
  const clearForecasts = db.prepare('DELETE FROM forecasts WHERE expires<?');
  const clearReady = db.prepare('DELETE FROM readiness WHERE expires<=?');
  const clearUsage = db.prepare('DELETE FROM usage WHERE minute<?');
  return {
    get,
    geocode,
    useCatalog(version) {
      if (setting.get('catalog')?.value === version) return;
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec("DELETE FROM readiness; DELETE FROM settings WHERE key='cursor';");
        set.run('catalog', version);
        db.exec('COMMIT');
      } finally {
        if (db.isTransaction) db.exec('ROLLBACK');
      }
    },
    shards: limit => bounds.all(now(), limit).map(row => row.shard),
    shard: (number, limit) => shard.all((number - 1) * 10000 + 1, Math.min(number * 10000, limit), now()),
    countries: limit => countries.all(now(), limit),
    regional: (country, after, limit, count) => regional.all(country, after, limit, now(), count),
    cursor: () => setting.get('cursor')?.value ?? 0,
    saveCursor: rank => set.run('cursor', rank),
    purge() {
      const time = now();
      clearForecasts.run(time - 24 * 60 * minute);
      clearReady.run(time);
      clearUsage.run(Math.floor(time / minute) - 31 * 1440 - 1);
    },
    close: () => db.close(),
  };
}
