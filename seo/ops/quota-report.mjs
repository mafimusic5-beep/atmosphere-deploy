import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import { statSync } from 'node:fs';
import { minute, limits } from '../quota.mjs';

const data = resolve(process.env.MF_DATA || '/var/lib/meteofact');
const db = new DatabaseSync(resolve(data, 'weather.sqlite'), { readOnly:true });
const summary = db.prepare(`SELECT COALESCE(SUM(total),0) AS reserved, COALESCE(SUM(foreground),0) AS foreground
  FROM usage WHERE minute>=?`);
const settings = db.prepare('SELECT value FROM settings WHERE key=?');
const value = key => settings.get(key)?.value;
const time = Date.now(), bucket = Math.floor(time / minute);
const iso = timestamp => timestamp ? new Date(timestamp).toISOString() : null;
const windows = limits.map(([minutes, ceiling]) => {
  const { reserved, foreground } = summary.get(bucket - minutes);
  return { minutes, ceiling, reserved, foreground, background:reserved-foreground };
});
const fresh = db.prepare('SELECT COUNT(*) AS count FROM readiness WHERE expires>? AND rank<=?');
const floor = Number(process.env.MF_INDEX_LIMIT ?? 40);
const cohort = Number(process.env.MF_INDEX_MAX ?? floor) > floor ? (value('cohort') ?? floor) : floor;
console.log(JSON.stringify({
  at:iso(time), observedFrom:iso(value('telemetryStart')), units:'locally reserved, not provider billing',
  windows, cohort, indexedFreshCities:fresh.get(time,cohort).count,
  forecastRequests:value('forecastRequests') ?? 0, geocodingRequests:value('geocodingRequests') ?? 0,
  widgetForecastRequests:value('widgetForecastRequests') ?? 0,
  cohortObservedDays:value('cohortObservedDays') ?? null, cohortPeakForeground:value('cohortPeakForeground') ?? null,
  provider429s:value('http429') ?? 0, last429:iso(value('last429')), pausedUntil:iso(value('pause')),
  cacheBytes:statSync(resolve(data,'weather.sqlite')).size,
}, null, 2));
db.close();
