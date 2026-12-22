import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = process.env.MF_BENCH_REPO || fileURLToPath(new URL('../..', import.meta.url));
assert.ok(process.env.MF_CATALOG, 'Set MF_CATALOG to the full, imported GeoNames SQLite catalog');
const catalog = resolve(process.env.MF_CATALOG);
const requests = Number(process.env.MF_BENCH_REQUESTS || 1600);
const concurrency = Number(process.env.MF_BENCH_CONCURRENCY || 16);
assert.ok(Number.isInteger(requests) && requests >= 100 && requests <= 100_000);
assert.ok(Number.isInteger(concurrency) && concurrency >= 1 && concurrency <= 128);

const db = new DatabaseSync(catalog, {readOnly:true});
const counts = db.prepare('SELECT count(*) AS settlements, count(rank) AS active, max(rank) AS maxRank FROM places').get();
assert.ok(counts.active >= 1_000_000, 'The load test needs the full catalog, including low-ranked places');
const langs = ['ru', 'en', 'de', 'nl', 'uk', 'es', 'fr', 'pt'];
const localPhrases = ['погода завтра в', 'weather tomorrow in', 'Wetter morgen in', 'weer morgen in',
  'погода завтра в', 'tiempo mañana en', 'météo demain à', 'tempo amanhã em'];
const readPlace = db.prepare('SELECT name,country FROM places WHERE rank=?');
const names = new Intl.DisplayNames('en', {type:'region'});
const locales = Array.from({length:512}, (_, index) => {
  const place = readPlace.get(1 + Math.floor(index * (counts.maxRank - 1) / 512));
  const language = index % langs.length;
  const area = /^[A-Z]{2}$/.test(place.country) ? `, ${names.of(place.country)}` : '';
  return [langs[language], `${localPhrases[language]} ${place.name}${area}`.slice(0,120)];
});
db.close();

const frequent = [
  ['ru','погода на ближайшие семь дней'], ['en','weather for 7 or 14 days in London'],
  ['de','Luftdruck morgen in Berlin, Deutschland'], ['nl','weer voor twee weken in Amsterdam'],
  ['uk','тиск післязавтра у Львові'], ['es','¿Lloverá mañana en Madrid, España?'],
  ['fr','météo à Paris, Texas, France'], ['pt','Humidade amanhã em Lisboa, Portugal'],
  ['ru','Атмосферное давление сегодня в Москве, Россия'], ['en','Weather in Lodnon, Ontario tomorrow'],
  ['en','Weather in Springfield, Illinos, United States'], ['en','Weather tomorrow in San, Greenland'],
  ['en','weather in Springfield Missouri or Paris France on Friday'], ['ru','pogoda v Amsterdame zavtra'],
  ['en','Weather tomorrow in Zzzzlocalitynotfound'], ['es','pronóstico en Santiago de Compostela a treinta días'],
  ['en','London tomorrow'], ['en','Westray Island weather'],
];

const dir = mkdtempSync(join(tmpdir(), 'meteofact-search-load-'));
const clock = join(dir, 'clock');
writeFileSync(clock, String(Date.now()));
const server = spawn(process.execPath, ['--import', './seo/test/provider.mjs', 'seo/server.mjs'], {
  cwd:root,
  env:{...process.env, MF_DATA:dir, MF_CATALOG:catalog, MF_TEST_CLOCK:clock, MF_INDEX_LIMIT:'0',
    MF_INDEX_MAX:'0', MF_BACKGROUND:'0', MF_HOST:'127.0.0.1', PORT:'0'},
});
server.stderr.pipe(process.stderr);
const exit = once(server, 'exit');
let peakRssKiB = 0;
function sampleMemory() {
  try {
    const status = readFileSync(`/proc/${server.pid}/status`, 'utf8');
    const highWater = Number(status.match(/^VmHWM:\s+(\d+)/m)?.[1] ?? 0);
    peakRssKiB = Math.max(peakRssKiB, highWater);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

try {
  const port = await Promise.race([
    once(server.stdout, 'data').then(([data]) => Number(data.toString().match(/127\.0\.0\.1:(\d+)/)?.[1])),
    exit.then(() => { throw Error('Search benchmark server exited before listening'); }),
    sleep(10_000, 0, {ref:false}),
  ]);
  assert.ok(port, 'Search benchmark server did not start');
  const origin = `http://127.0.0.1:${port}`;

  async function search([lang, q]) {
    const response = await fetch(origin + '/api/places?' + new URLSearchParams({lang, q}), {
      signal:AbortSignal.timeout(10_000),
    });
    assert.equal(response.status, 200, q);
    const payload = await response.json();
    assert.ok(Array.isArray(payload.results) && payload.results.length <= 8 && payload.intent, q);
    return payload.results.length;
  }

  async function run(label, workload, count, clients) {
    let next = 0, withResults = 0;
    const timings = [];
    const start = performance.now();
    await Promise.all(Array.from({length:clients}, async () => {
      while (next < count) {
        const index = next++;
        const before = performance.now();
        if (await search(workload[index % workload.length])) withResults++;
        timings.push(performance.now() - before);
      }
    }));
    const elapsed = performance.now() - start;
    timings.sort((a,b) => a - b);
    const percentile = fraction => Number(timings[Math.ceil(fraction * timings.length) - 1].toFixed(2));
    sampleMemory();
    console.log(JSON.stringify({profile:label, requests:count, clients, withResults,
      requestsPerSecond:Number((count * 1000 / elapsed).toFixed(1)), p50Ms:percentile(.5),
      p95Ms:percentile(.95), p99Ms:percentile(.99), maxMs:percentile(1), peakRssMiB:Number((peakRssKiB / 1024).toFixed(1))}));
  }

  console.log(JSON.stringify({...counts, node:process.version, availableCpus:availableParallelism()}));
  await run('distinct catalog and mixed queries', [...locales, ...frequent], Math.min(requests, locales.length + frequent.length), concurrency);
  await run('repeated mixed queries', frequent, requests, concurrency);
  let upstreamCalls = 0;
  try { upstreamCalls = readFileSync(clock + '.calls', 'utf8').trim().split('\n').filter(Boolean).length; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  console.log(JSON.stringify({upstreamCalls}));
  assert.equal(upstreamCalls, 0, 'Natural-language lookup should stay in the local catalog');
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    server.kill();
    await exit;
  }
  rmSync(dir, {recursive:true, force:true});
}
