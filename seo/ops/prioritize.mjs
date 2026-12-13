import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LANGS, nameFor, pathFor } from '../core.mjs';

const data = resolve(process.env.MF_DATA ?? '/var/lib/meteofact');
const catalog = resolve(process.env.MF_CATALOG ?? resolve(data,'places.sqlite'));
const active = Number(process.env.MF_RESEARCH_CURRENT_COHORT ?? 60);
if (!Number.isSafeInteger(active) || active < 0) throw Error('Invalid current cohort');
const source = process.argv[2] ?? new URL('../research/regional-candidates.json',import.meta.url);
const entries = JSON.parse(readFileSync(source,'utf8'));
const db = new DatabaseSync(catalog,{readOnly:true});
const lookup = db.prepare('SELECT * FROM places WHERE id=? AND rank IS NOT NULL');
const market = new Map(LANGS.map(lang=>[lang,[]]));
const ids = new Set();
const validIntents = new Set(['today','tomorrow','week','fortnight','hourly']);

for (const item of entries) {
  if (!Number.isSafeInteger(item.id) || ids.has(item.id) || !market.has(item.lang) || !item.intents.length ||
      item.intents.some(intent=>!validIntents.has(intent))) throw Error('Invalid research record: ' + item.id);
  ids.add(item.id);
  const place = lookup.get(item.id);
  if (!place) throw Error('Unknown active GeoNames ID: ' + item.id);
  if (place.rank <= active) continue;
  const evidence = {
    intents: new Set(item.intents).size * 2,
    population: Math.min(3,Math.floor(Math.log10(Math.max(place.population,1000)))-2),
    qualified: item.qualified ? 2 : 0,
    outreach: item.outreach ? 2 : 0,
    competition: item.competitor ? -2 : 0,
  };
  market.get(item.lang).push({
    id:place.id, city:nameFor(place,item.lang), country:place.country, lang:item.lang, population:place.population,
    currentRank:place.rank, path:pathFor(place,item.lang), score:Object.values(evidence).reduce((a,b)=>a+b,0),
    evidence, competitor:item.competitor ?? null, outreach:item.outreach ?? null, query:item.query,
  });
}
db.close();

const queues = [...market.values()];
for (const queue of queues) queue.sort((a,b)=>b.score-a.score || b.population-a.population || a.id-b.id);
const priority = [];
while (queues.some(queue=>queue.length)) {
  for (const queue of queues) if (queue.length) priority.push(queue.shift());
}
console.log(JSON.stringify({currentCohort:active, priority},null,2));
