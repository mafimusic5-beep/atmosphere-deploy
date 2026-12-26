import { DatabaseSync } from 'node:sqlite';
import { resolve } from 'node:path';
import { statSync } from 'node:fs';
import { publicationPlan, publicationView } from '../publication.mjs';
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
const floor = Number(process.env.MF_INDEX_LIMIT ?? 40);
const ceiling = Number(process.env.MF_INDEX_MAX ?? floor);
const cohort = Math.min(ceiling, Math.max(floor, value('cohort') ?? floor));
const catalog = new DatabaseSync(resolve(process.env.MF_CATALOG || resolve(data,'places.sqlite')), {readOnly:true});
const plan = publicationPlan(catalog, ceiling);
publicationView(db, plan);
const fresh = db.prepare('SELECT COUNT(*) AS count FROM published WHERE expires>? AND rank<=?');
const city = catalog.prepare('SELECT id, name, country FROM places WHERE rank=?');
const preview = [];
for (let slot = plan.keep + 1; slot <= Math.min(ceiling, plan.keep+12); slot++) {
  preview.push({slot,active:slot<=cohort,...city.get(plan.original(slot))});
}
catalog.close();
console.log(JSON.stringify({
  at:iso(time), observedFrom:iso(value('telemetryStart')), units:'locally reserved, not provider billing',
  floor, backgroundEnabled: Boolean(cohort && process.env.MF_BACKGROUND !== '0'),
  lastCohortCheck:iso(value('cohortChecked')), storedCohort:value('cohort') ?? null,
  windows, cohort, ceiling, protectedRanks:plan.keep, markets:plan.markets, preview, indexedFreshCities:fresh.get(time,cohort).count,
  forecastRequests:value('forecastRequests') ?? 0, geocodingRequests:value('geocodingRequests') ?? 0,
  widgetForecastRequests:value('widgetForecastRequests') ?? 0,
  cohortObservedDays:value('cohortObservedDays') ?? null, cohortPeakForeground:value('cohortPeakForeground') ?? null,
  provider429s:value('http429') ?? 0, last429:iso(value('last429')), pausedUntil:iso(value('pause')),
  cacheBytes:statSync(resolve(data,'weather.sqlite')).size,
}, null, 2));
db.close();
