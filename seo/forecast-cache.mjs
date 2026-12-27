import { DatabaseSync } from 'node:sqlite';
import { gzipSync, gunzipSync } from 'node:zlib';
import { forecastURL, validForecast, forecastExpiry, forecastDayEnd, forecastUnits } from './core.mjs';
import { seasonalURL, seasonalExpiry, seasonalUnits } from './periods.mjs';
import { publicationView } from './publication.mjs';
import { backgroundShare, limits, minute, nextCohort } from './quota.mjs';

const maxInFlight = 8;
const maxBackgroundInFlight = 2;
const refreshAhead = 12 * minute;
const sitemapGrace = 15 * minute;

export function openCache(path, request = fetch, now = Date.now, plan) {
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
  publicationView(db, plan);
  const countReady = db.prepare('SELECT COUNT(*) AS count FROM published WHERE expires>? AND rank<=?');
  const increment = db.prepare(`INSERT INTO settings VALUES(?,1)
    ON CONFLICT(key) DO UPDATE SET value=value+1`);
  let backgroundInFlight = 0, widgetInFlight = 0;
  const widgetHourKey = hour => 'widget-hour-' + String(hour).padStart(10,'0');
  const widgetSums = db.prepare('SELECT COALESCE(SUM(value),0) AS count FROM settings WHERE key BETWEEN ? AND ?');
  const seasonalHourKey = hour => 'seasonal-hour-' + String(hour).padStart(10,'0');
  const widgetCounts = [[1,12],[24,90],[31*24,1000]];
  const clearWidgetUsage = db.prepare('DELETE FROM settings WHERE key BETWEEN ? AND ?');
  const load = db.prepare('SELECT * FROM forecasts WHERE key=? AND expires>?');
  // A published forecast can be replaced before its original expiry.
  const publishedVersion = db.prepare(`SELECT f.at, f.expires, e.at AS longAt, e.expires AS longExpires
    FROM forecasts f JOIN readiness r ON r.id=?
    LEFT JOIN forecasts e ON e.key=? AND e.expires>?
    WHERE f.key=? AND f.expires>? AND r.expires>?`);
  const save = db.prepare('INSERT OR REPLACE INTO forecasts VALUES(?,?,?,?)');
  const ready = db.prepare('INSERT OR REPLACE INTO readiness VALUES(?,?,?,?)');
  const usage = db.prepare('SELECT SUM(total) AS total, SUM(foreground) AS foreground FROM usage WHERE minute>=?');
  const lastWeek = db.prepare(`SELECT CAST((? - minute) / 1440 AS INTEGER) AS day, SUM(foreground) AS foreground,
    COUNT(DISTINCT CASE WHEN total > foreground THEN minute / 60 END) AS activeHours
    FROM usage WHERE minute BETWEEN ? AND ? GROUP BY day`);
  const debit = db.prepare(`INSERT INTO usage VALUES(?,?,?)
    ON CONFLICT(minute) DO UPDATE SET total=total+excluded.total,foreground=foreground+excluded.foreground`);
  const flights = new Map(), failures = new Map();
  const keyFor = p => [p.latitude, p.longitude].join(',');
  function reserve(background, weight, endpoint, widget = false, seasonal = false) {
    const time = now(), bucket = Math.floor(time / minute);
    db.exec('BEGIN IMMEDIATE');
    try {
      if ((setting.get('pause')?.value ?? 0) > time) return false;
      for (const [window, limit] of limits) {
        const used = usage.get(bucket - window);
        if (used.total + weight > limit ||
            (background && used.total - used.foreground + weight > limit * backgroundShare)) return false;
      }
      if (widget) {
        const hour = Math.floor(bucket / 60), key = widgetHourKey(hour);
        if (widgetCounts.some(([window,limit]) => widgetSums.get(widgetHourKey(hour-window),key).count >= limit)) return false;
        increment.run(key);
        increment.run('widgetForecastRequests');
      }
      if (seasonal) {
        const hour = Math.floor(bucket / 60), key = seasonalHourKey(hour);
        if ([[1,10],[24,50],[31*24,800]].some(([window,limit])=>widgetSums.get(seasonalHourKey(hour-window),key).count>=limit)) return false;
        increment.run(key);
      }
      debit.run(bucket, weight, background ? 0 : weight);
      increment.run(endpoint);
      if (!setting.get('telemetryStart')) set.run('telemetryStart', time);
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
      const time = now();
      set.run('pause', Math.max(setting.get('pause')?.value ?? 0, time + Math.max(minute, delay || 60 * minute)));
      set.run('last429', time);
      increment.run('http429');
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
    if (geoFlights.size >= 2 || !reserve(false, 1, 'geocodingRequests')) return [];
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
  function needsRefresh(row) {
    if (!row) return true;
    const time = now();
    if (row.expires - time > refreshAhead || time - row.at < 15 * minute) return false;
    // A request on the same local day cannot extend a midnight-limited forecast.
    return row.expires < forecastDayEnd(decode(row).data);
  }

  async function get(place, mode) {
    const background = mode === 'warm', widget = mode === 'widget', reserved = background || widget;
    const key = keyFor(place), row = raw(place);
    if (row && (!background || !needsRefresh(row))) {
      if (place.rank && !readyById.get(place.id, row.expires)) mark(place, row);
      return background ? true : decode(row);
    }
    let pending = flights.get(key);
    const slot = flights.size < maxInFlight &&
      (!reserved || backgroundInFlight < maxBackgroundInFlight) && (!widget || widgetInFlight === 0);
    if (!pending && slot && (failures.get(key) ?? 0) <= now() && reserve(reserved, forecastUnits, 'forecastRequests', widget)) {
      if (reserved) backgroundInFlight++;
      if (widget) widgetInFlight++;
      pending = fetchForecast(place, key).finally(() => {
        flights.delete(key);
        if (reserved) backgroundInFlight--;
        if (widget) widgetInFlight--;
      });
      flights.set(key, pending);
    }
    const result = pending ? await pending : null;
    if (result) mark(place, result);
    return result || (row && row.expires > now() ? (background ? true : decode(row)) : null);
  }

  const seasonalKey = place => 'ec46-v1:' + keyFor(place);
  function cachedSeasonal(place) {
    const row=load.get(seasonalKey(place),now());
    return row?decode(row):null;
  }
  async function seasonal(place, head=false) {
    const key=seasonalKey(place), row=cachedSeasonal(place);
    if(row||head)return row;
    let pending=flights.get(key);
    if(!pending && flights.size<maxInFlight && backgroundInFlight<maxBackgroundInFlight &&
        (failures.get(key)??0)<=now() && reserve(true,seasonalUnits,'seasonalRequests',false,true)) {
      backgroundInFlight++;
      pending=(async()=>{
        try {
          const data=await (await upstream(seasonalURL(place))).json();
          const at=now(),expires=seasonalExpiry(data,at);
          if(expires<=at)throw Error('Invalid or expired seasonal forecast');
          save.run(key,at,expires,gzipSync(JSON.stringify(data)));
          return {data,at,expires};
        } catch(error) {
          failures.set(key,now()+15*minute);
          if(failures.size>2000)failures.delete(failures.keys().next().value);
          console.warn(error.message);
          return null;
        } finally {
          flights.delete(key);
          backgroundInFlight--;
        }
      })();
      flights.set(key,pending);
    }
    return pending?await pending:null;
  }

  function cohort(floor, ceiling) {
    if (floor === ceiling) return floor;
    const time = now();
    const old = Math.min(ceiling, Math.max(floor, setting.get('cohort')?.value ?? floor));
    const last429 = setting.get('last429')?.value;
    if (last429 && time - last429 < 1440 * minute) {
      set.run('cohort', floor);
      set.run('cohortChecked', time);
      return floor;
    }
    if (time - (setting.get('cohortChecked')?.value ?? 0) < 24 * 60 * minute) return old;
    const bucket = Math.floor(time / minute);
    const week = lastWeek.all(bucket,bucket - 7*1440 + 1,bucket);
    const observedDays = week.filter(day => day.activeHours >= 18).length;
    const foregroundDay = Math.max(usage.get(bucket - 1440).foreground ?? 0, ...week.map(day=>day.foreground));
    const next = nextCohort({
      floor, ceiling, active:old, time, last429,
      measuredFor: time - (setting.get('telemetryStart')?.value ?? time),
      observedDays, foregroundDay,
      foregroundMonth: usage.get(bucket - 31 * 1440).foreground ?? 0,
      coverage: countReady.get(time, old).count / old,
    });
    set.run('cohortObservedDays',observedDays);
    set.run('cohortPeakForeground',foregroundDay);
    set.run('cohort', next);
    set.run('cohortChecked', time);
    return next;
  }

  const readyById = db.prepare('SELECT 1 FROM readiness WHERE id=? AND expires=?');
  const bounds = db.prepare('SELECT DISTINCT ((rank-1)/10000)+1 AS shard FROM published WHERE expires>? AND rank<=? ORDER BY shard');
  const shard = db.prepare('SELECT id,expires FROM published WHERE rank BETWEEN ? AND ? AND expires>? ORDER BY rank');
  // Cache only the last membership list. total_changes covers this connection,
  // data_version covers other writers. Time can remove a member without a write.
  const revision = db.prepare('SELECT total_changes() AS local, data_version AS external FROM pragma_data_version');
  let lastShard;
  function members(number, limit) {
    const t = now(), rev = revision.get();
    if (lastShard?.number === number && lastShard.limit === limit &&
        lastShard.local === rev.local && lastShard.external === rev.external &&
        lastShard.at <= t && t < lastShard.until) return lastShard.rows;
    const rows = shard.all((number - 1) * 10000 + 1, Math.min(number * 10000, limit), t - sitemapGrace);
    const until = rows.reduce((time,row) => Math.min(time,row.expires + sitemapGrace), Infinity);
    lastShard = {...rev, number, limit, rows, at:t, until};
    return rows;
  }
  const imminent = db.prepare('SELECT id FROM published WHERE expires>? AND expires<=? AND rank<=? ORDER BY expires LIMIT ?');
  const recent = db.prepare('SELECT id FROM readiness WHERE id=? AND expires>?');
  const popular = db.prepare('SELECT id FROM published WHERE expires>? AND rank<=? ORDER BY rank LIMIT ?');
  const countries = db.prepare("SELECT DISTINCT country FROM published WHERE expires>? AND rank<=? AND country<>'' ORDER BY country");
  const regional = db.prepare('SELECT id,rank FROM published WHERE country=? AND rank>? AND rank<=? AND expires>? ORDER BY rank LIMIT ?');
  const clearForecasts = db.prepare('DELETE FROM forecasts WHERE expires<?');
  const clearReady = db.prepare('DELETE FROM readiness WHERE expires<=?');
  const clearUsage = db.prepare('DELETE FROM usage WHERE minute<?');
  return {
    get: (place, background = false) => get(place, background ? 'warm' : 'foreground'),
    widget: place => get(place, 'widget'),
    cached(place) {
      const row = raw(place);
      return row ? decode(row) : null;
    },
    geocode,
    seasonal,
    cachedSeasonal,
    cohort,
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
    shards: limit => bounds.all(now() - sitemapGrace, limit).map(row => row.shard),
    shard: members,
    publishedVersion(place) {
      const t = now();
      return publishedVersion.get(place.id, seasonalKey(place), t, keyFor(place), t, t - sitemapGrace);
    },
    recentlyReady: id => Boolean(recent.get(id,now() - sitemapGrace)),
    due: (limit,count) => {
      const t = now();
      return imminent.all(t - sitemapGrace,t + refreshAhead,limit,count);
    },
    popular: (limit,count) => popular.all(now(),limit,count),
    countries: limit => countries.all(now(), limit),
    regional: (country, after, limit, count) => regional.all(country, after, limit, now(), count),
    cursor: () => setting.get('cursor')?.value ?? 0,
    saveCursor: rank => set.run('cursor', rank),
    purge() {
      const time = now();
      clearForecasts.run(time - 24 * 60 * minute);
      clearReady.run(time - sitemapGrace);
      clearUsage.run(Math.floor(time / minute) - 31 * 1440 - 1);
      clearWidgetUsage.run(seasonalHourKey(0),seasonalHourKey(Math.floor(time/(60*minute))-31*24-1));
      clearWidgetUsage.run(widgetHourKey(0),widgetHourKey(Math.floor(time / (60 * minute)) - 31*24 - 1));
    },
    close: () => db.close(),
  };
}
