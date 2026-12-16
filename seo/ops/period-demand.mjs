// Merge observed Search Console query/page data into a bounded reviewable allowlist.
// Input: Search Analytics JSON response with dimensions ["page","query"].
// No Google credentials are read or stored. Output is a proposed JSON file on stdout.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ORIGIN, parsePath, searchDays } from '../core.mjs';
import { parsePeriod, demandMap, popularDays, SHORT_DAYS } from '../periods.mjs';

export function mergeDemand(current,data,threshold=3) {
  const prior=demandMap(current), counts=new Map();
  if(!Array.isArray(data?.rows))throw Error('Expected Search Console response with rows and dimensions ["page","query"]');
  for(const row of data.rows) {
    if(!Array.isArray(row.keys)||row.keys.length!==2||!Number.isFinite(row.impressions)||row.impressions<=0)continue;
    const [page,query]=row.keys;
    if(typeof page!=='string'||typeof query!=='string')continue;
    let url;try{url=new URL(page)}catch{continue}
    if(url.origin!==ORIGIN)continue;
    const city=parsePath(url.pathname)||parsePeriod(url.pathname);
    const days=searchDays(query);
    if(!city||!days||days===SHORT_DAYS||popularDays.includes(days))continue;
    const key=city.id+':'+days;
    counts.set(key,(counts.get(key)||0)+row.impressions);
  }
  const next=[...current];
  for(const [key,impressions] of [...counts].sort((a,b)=>b[1]-a[1])) {
    if(impressions<threshold||next.length>=200)break;
    const [id,days]=key.split(':').map(Number);
    if(prior.get(id)?.has(days))continue;
    next.push({id,days});
  }
  demandMap(next);
  return next;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [input,existing='seo/period-demand.json']=process.argv.slice(2);
  if(!input)throw Error('Usage: node seo/ops/period-demand.mjs search-console.json [seo/period-demand.json]');
  console.log(JSON.stringify(mergeDemand(JSON.parse(readFileSync(existing)),JSON.parse(readFileSync(input))),null,2));
}
