import assert from 'node:assert/strict';
import { nextCohort } from '../quota.mjs';
import { openCache } from '../forecast-cache.mjs';
import { forecastResponse } from './provider.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const root = fileURLToPath(new URL('../..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'meteofact-test-'));
const clock = join(dir, 'clock');
const started = Date.UTC(2026, 11, 13, 10, 0);
const at = time => writeFileSync(clock, String(time));
const countCalls = () => readFileSync(clock + '.calls', 'utf8').trim().split('\n').length;
let server, origin;

async function start() {
  server = spawn(process.execPath, ['--import', './seo/test/provider.mjs', 'seo/server.mjs'], {
    cwd:root, env:{ ...process.env, MF_DATA:dir, MF_CATALOG:join(dir,'places.sqlite'), MF_TEST_CLOCK:clock,
      MF_INDEX_LIMIT:'2', MF_BACKGROUND:'0', PORT:'0', MF_HOST:'127.0.0.1' },
  });
  const errors = [];
  server.stderr.on('data', data => errors.push(data.toString()));
  const port = await Promise.race([
    once(server.stdout,'data').then(([data]) => Number(data.toString().match(/127\.0\.0\.1:(\d+)/)?.[1])),
    once(server,'exit').then(() => { throw Error(errors.join('')); }),
    sleep(5000, 0, {ref:false}),
  ]);
  assert.ok(port, 'server did not start');
  origin = 'http://127.0.0.1:' + port;
}
async function stop() {
  if (server?.exitCode === null && server.signalCode === null) {
    server.kill();
    await once(server, 'exit');
  }
}
function get(path, options) {
  return fetch(origin + path, { signal: AbortSignal.timeout(10000), ...options });
}

try {
  execFileSync('python3', ['-c', `
import sys, zipfile
from pathlib import Path
out = Path(sys.argv[1])
places = [
    (701404,"Melitopol","PPLA2",46,150000,"UA"),
    (700569,"Mykolaiv","PPLA",47,300000,"UA"),
    (3,"Melitopol","PPL",50,2,"KZ"),
    (4,"Old Town","PPLQ",12,0,"NL")
]
with zipfile.ZipFile(out/"all.zip","w") as archive:
    archive.writestr("allCountries.txt", "\\n".join("\\t".join(map(str,
        [id,n,n,"",lat,31,"P",f,cc,"","01","","","",pop,"","","Europe/Kyiv","2026-12-01"]))
        for id,n,f,lat,pop,cc in places))
with zipfile.ZipFile(out/"names.zip","w") as archive:
    archive.writestr("alternateNamesV2.txt","1\\t701404\\tru\\tМелитополь\\t1\\t0\\t0\\t0\\t\\n2\\t3\\tru\\tМелитополь\\t1\\t0\\t0\\t0\\t\\n")
`, dir]);
  execFileSync('python3', ['seo/import_geonames.py', '--places', join(dir,'all.zip'), '--names', join(dir,'names.zip'),
    '--out', join(dir,'places.sqlite')], { cwd:root });
  at(started);
  await start();
  assert.equal((await get('/healthz')).status, 200);
  const shell = await (await get('/')).text();
  const assetPath = shell.match(/href="(\/app\.js\?v=[a-f0-9]{16})"/)[1];
  const asset = await get(assetPath);
  assert.match(asset.headers.get('cache-control'), /immutable/);
  assert.equal((await get(assetPath,{headers:{'If-None-Match':asset.headers.get('etag')}})).status, 304);
  assert.equal((await get('/sw.js')).headers.get('cache-control'), 'no-cache');
  assert.match(await (await get('/robots.txt')).text(), /Sitemap: https:\/\/meteofact.ru\/sitemap.xml/);
  assert.doesNotMatch(await (await get('/sitemap.xml')).text(), /ru-1/);
  const redirect = await get('/ru/weather/701404/?utm_source=test', {redirect:'manual'});
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get('location'), '/ru/weather/melitopol-701404/?utm_source=test');
  for (const [q,l] of [['погода Мелитополь','ru'],['погода в Мелитополе','ru'],['Melitopol weather','en'],
    ['Wetter in Melitopol 14 Tage','de'],['weer in Melitopol per uur','nl'],
    ['погода в Мелитополе на неделю','ru'],['Melitopol weather tomorrow','en']]) {
    const {results} = await (await get('/api/places?' + new URLSearchParams({q,lang:l}))).json();
    assert.equal(results[0].id, 701404, q);
    assert.ok(results.some(p => p.id===3), 'same-name locality should appear separately');
  }
  await Promise.all(['ru','en','de','nl'].map(async lang => {
    const path = '/' + lang + '/weather/melitopol-701404/';
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-robots-tag'), null);
    const html = await response.text();
    assert.match(html, new RegExp('<html lang="' + lang + '">'));
    assert.ok(html.includes('<link rel="canonical" href="https://meteofact.ru' + path + '">'));
    assert.equal((html.match(/hreflang=/g) || []).length, 5);
    assert.equal((html.match(/class="day-row mf-day"/g) || []).length, 14);
    assert.equal((html.match(/class="hour-time"/g) || []).length, 24);
    assert.match(html, /class="temperature">20°/);
    assert.match(html, /class="metric-val">20%/);
    if (lang==='ru') assert.match(html, /<h1[^>]*><button[^>]*>Погода в Мелитополе<\/button><\/h1>/);
  }));
  assert.equal(countCalls(), 1, 'four concurrent language pages share one Open-Meteo request');
  const twin = await get('/en/weather/melitopol-3/');
  assert.equal(twin.status, 200);
  assert.match(twin.headers.get('x-robots-tag'), /noindex/);
  assert.doesNotMatch(await twin.text(), /hreflang=/);
  assert.equal((await get('/en/weather/4/')).status, 404);
  assert.equal((await get('/en/weather/99999/')).status, 404);
  assert.equal((await get('/en/weather/melitopol-701404/', {method:'HEAD'})).status, 200);
  assert.match(await (await get('/sitemap.xml')).text(), /sitemaps\/ru-1.xml/);
  assert.match(await (await get('/sitemaps/ru-1.xml')).text(), /melitopol-701404/);
  assert.doesNotMatch(await (await get('/sitemaps/en-1.xml')).text(), /melitopol-3\//);
  assert.match(await (await get('/en/places/ua/')).text(), /melitopol-701404/);

  const neighbor = await get('/en/weather/mykolaiv-700569/');
  assert.match(await neighbor.text(), /href="\/en\/weather\/melitopol-701404\/"/);

  await stop();
  await start();
  assert.equal((await get('/api/forecast?id=701404')).status, 200);
  assert.equal(countCalls(), 3, 'forecast cache survives restart');
  assert.equal((await get('/api/forecast?latitude=12&longitude=1')).status, 503, 'incomplete data rejected');
  assert.equal((await get('/api/forecast?latitude=11&longitude=1')).status, 503);
  assert.equal((await get('/api/forecast?latitude=13&longitude=1')).status, 503);
  assert.equal(countCalls(), 5, 'provider Retry-After stops uncached requests');
  assert.equal((await get('/api/forecast?id=701404')).status, 200, 'cache remains available during backoff');
  at(started + 2 * 3600000);
  assert.equal((await get('/sitemaps/ru-1.xml')).status, 404);
  assert.equal((await get('/api/forecast?id=701404')).status, 200, 'allows refresh after backoff');
  assert.equal(countCalls(), 6);
  for (let i=0;i<65;i++) {
    assert.equal((await get('/api/forecast?latitude=14&longitude=' + i)).status, 200);
  }
  assert.equal((await get('/api/forecast?latitude=14&longitude=65')).status, 503, 'weighted minute budget enforced');
  assert.equal(countCalls(), 71);
  assert.equal((await get('/api/forecast?id=701404')).status, 200);

  const state = {floor:40, ceiling:1000, active:40, measuredFor:7*86400000,
    foregroundDay:500, foregroundMonth:15000, coverage:1, time:started};
  assert.equal(nextCohort(state),60);
  assert.equal(nextCohort({...state, measuredFor:0}),40);
  assert.equal(nextCohort({...state, coverage:0.8}),40);
  assert.equal(nextCohort({...state, active:60, last429:started-1000}),40);
  assert.equal(nextCohort({...state, active:60, foregroundDay:4000}),40);

  let localTime = Date.UTC(2026,11,13,23,30), updates = 0;
  const local = openCache(join(dir,'midnight.sqlite'), url => {
    updates++;
    return forecastResponse(url, localTime);
  }, () => localTime);
  const location = {latitude:1, longitude:1};
  try {
    assert.ok(await local.get(location,true));
    localTime += 25 * 60_000;
    assert.ok(await local.get(location,true));
    assert.equal(updates,1,'midnight-limited forecast must not refresh before rollover');
    localTime += 5 * 60_000;
    assert.ok(await local.get(location,true));
    assert.equal(updates,2,'refresh forecast immediately after local rollover');
  } finally {
    local.close();
  }

  console.log('Integration passed: catalog, search, 4 SSR locales, cache, weighted quota, backoff, sitemap and expiry');
} finally {
  await stop();
  rmSync(dir, {recursive:true,force:true});
}
