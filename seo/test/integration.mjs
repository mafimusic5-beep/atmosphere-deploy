import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { periodRows, seasonalExpiry, seasonalURL } from '../periods.mjs';
import { parseSearchIntent } from '../search-intent.mjs';
import { searchTerms, searchDays, searchDayOffset } from '../core.mjs';
import { publicationPlan } from '../publication.mjs';
import { nextCohort } from '../quota.mjs';
import { openCache } from '../forecast-cache.mjs';
import { testTomorrow } from './tomorrow.mjs';
import { forecastResponse } from './provider.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { get as httpGet } from 'node:http';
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

async function start(settings = {}) {
  server = spawn(process.execPath, ['--import', './seo/test/provider.mjs', 'seo/server.mjs'], {
    cwd:root, env:{ ...process.env, MF_DATA:dir, MF_CATALOG:join(dir,'places.sqlite'), MF_TEST_CLOCK:clock,
      MF_INDEX_LIMIT:'12', MF_INDEX_MAX:'12', MF_INDEX_KEEP:'12', MF_INDEX_MARKETS:'RU', MF_INDEX_PRIORITY:'',
      MF_BACKGROUND:'0', PORT:'0', MF_HOST:'127.0.0.1', ...settings },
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
  execFileSync(process.execPath, ['seo/test/intent-orders.mjs'], {cwd:root, stdio:'inherit'});
  execFileSync(process.execPath, ['seo/test/search-corpus.mjs'], {cwd:root, stdio:'inherit'});
  execFileSync('python3', ['-c', `
import sys, zipfile
from pathlib import Path
out = Path(sys.argv[1])
places = [
    (701404,"Melitopol","PPLA2",46,150000,"UA"),
    (700569,"Mykolaiv","PPLA",47,300000,"UA"),
    (3,"Melitopol","PPL",50,2,"KZ"),
    (4,"Old Town","PPLQ",12,0,"NL"),
    (2638778,"St Ives","PPL",50,5500,"GB"),
    (2638776,"Saint Ives","PPL",52,17000,"GB"),
    (524901,"Moscow","PPLC",55.75,12655050,"RU","48"),
    (2759794,"Amsterdam","PPLC",52.37,741636,"NL"),
    (2643743,"London","PPLC",51.51,8961989,"GB"),
    (2800866,"Zutphen","PPL",52.14,36188,"NL"),
    (2821164,"Cochem","PPLA3",50.15,5215,"DE"),
    (2988507,"Paris","PPLC",48.85,2138551,"FR"),
    (2267057,"Lisbon","PPLC",38.72,517802,"PT"),
    (3117735,"Madrid","PPLC",40.42,3255944,"ES"),
    (4250542,"Springfield","PPLA",39.80,116565,"US","IL","167"),
    (4409896,"Springfield","PPLA2",37.22,166810,"US","MO","077"),
    (5219720,"Wind Gap","PPL",40.85,2700,"US","PA"),
    (2850808,"Rain","PPL",48.69,8000,"DE"),
    (2849649,"Regen","PPL",48.97,11000,"DE"),
    (2762423,"Vent","PPL",46.86,150,"AT"),
    (479561,"Ufa","PPLA",54.74,1100000,"RU","08"),
    (2733317,"Ufe","PPL",42.03,200,"PT"),
    (515012,"Orel","PPLA",52.9,300000,"RU"),
    (3090007,"Orle","PPL",54.64,1000,"PL"),
    (476077,"Velikiye Luki","PPL",56.34,90000,"RU"),
    (523750,"Naberezhnye Chelny","PPL",55.74,500000,"RU","73"),
    (551487,"Kazan","PPLA",55.79,1300000,"RU","73"),
    (9009902,"Testograd","PPL",46.96,100,"US"),
    (9009901,"Meteofact Valley","PPL",46.97,100,"US"),
    (2635208,"Westray","PPL",59.3,25,"GB")
]
with zipfile.ZipFile(out/"all.zip","w") as archive:
    rows = [[id,n,n,"",lat,31,"P",f,cc,"",region[0] if region else "01",region[1] if len(region)>1 else "","","",pop,"","","Europe/Kyiv","2026-12-01"]
            for id,n,f,lat,pop,cc,*region in places]
    rows.extend([
        [9000001,"Sangamon County","Sangamon County","",39.8,-89.7,"A","ADM2","US","","IL","167","","",0,"","","America/Chicago","2026-12-01"],
        [9000002,"Greene County","Greene County","",37.3,-93.3,"A","ADM2","US","","MO","077","","",0,"","","America/Chicago","2026-12-01"],
    ])
    archive.writestr("allCountries.txt", "\\n".join("\\t".join(map(str,row)) for row in rows))
aliases = [
    (479561,"ru","Уфа"), (515012,"ru","Орёл"), (3090007,"ru","Орле"),
    (476077,"ru","Великие Луки"), (523750,"ru","Набережные Челны"), (551487,"ru","Казань"),
    (701404,"ru","Мелитополь"), (3,"ru","Мелитополь"), (524901,"ru","Москва"),
    (2759794,"ru","Амстердам"), (2267057,"pt","Lisboa"), (2635208,"en","Westray Island"),
    (9000001,"fr","Comté de Sangamon"), (9000002,"en","Springfield"),
]
with zipfile.ZipFile(out/"names.zip","w") as archive:
    archive.writestr("alternateNamesV2.txt", "\\n".join(
        f"{i}\\t{id}\\t{lang}\\t{name}\\t1\\t0\\t0\\t0\\t" for i,(id,lang,name) in enumerate(aliases,1)))
(out/"regions.txt").write_text("US.IL\\tIllinois\\nUS.MO\\tMissouri\\nUS.TX\\tTexas\\nUS.GA\\tGeorgia\\nRU.48\\tMoscow\\nRU.08\\tBashkortostan Republic\\nRU.73\\tTatarstan Republic\\n", encoding="utf-8")
`, dir]);
  execFileSync('python3', ['seo/import_geonames.py', '--places', join(dir,'all.zip'), '--names', join(dir,'names.zip'),
    '--regions', join(dir,'regions.txt'), '--out', join(dir,'places.sqlite')], { cwd:root });
  const catalog = new DatabaseSync(join(dir,'places.sqlite'), {readOnly:true});
  const tables = new Set(catalog.prepare('SELECT name FROM sqlite_schema WHERE type=\'table\'').all().map(row=>row.name));
  const plan = publicationPlan(catalog, 12, {MF_INDEX_KEEP:'7',MF_INDEX_MARKETS:'RU,US',MF_INDEX_PRIORITY:'2635208'});
  const rank = id => catalog.prepare('SELECT rank FROM places WHERE id=?').get(id).rank;
  assert.equal(plan.rank(rank(2635208)), 8);
  assert.equal(plan.rank(rank(551487)), 9);
  assert.equal(plan.rank(rank(4409896)), 10);
  assert.equal(plan.rank(rank(479561)), 11);
  for (const {rank:base} of catalog.prepare('SELECT rank FROM places WHERE rank IS NOT NULL').all()) {
    assert.equal(plan.original(plan.rank(base)), base);
    if (base <= 7) assert.equal(plan.rank(base), base);
  }
  assert.throws(() => publicationPlan(catalog, 12, {MF_INDEX_PRIORITY:'4'}), /inactive/);
  catalog.close();
  at(started);
  await start();
  assert.equal((await get('/healthz')).status, 200);
  const shell = await (await get('/')).text();
  // Run the actual inline locale implementation with simulated Cloudflare countries.
  const languageScript = shell.slice(shell.indexOf('const mfSupportedLanguages='),shell.indexOf('window.mfReady='));
  assert.ok(languageScript.includes('async function mfDetectLanguage()'));
  const storage = entries => {
    const data = new Map(Object.entries(entries));
    return {getItem:k=>data.get(k)||null,setItem:()=>{throw Error('Language must not be persisted')},removeItem:k=>data.delete(k)};
  };
  async function checkLanguage(country,browser,hash,expected,temporary='') {
    const localStorage=storage({'meteofact.language':'ru','meteofact.autoLanguage':'ru','meteofact.autoLanguage.v2':'ru','atmosphere.place':'keep'});
    const sessionStorage=storage({'meteofact.country':'RU','meteofact.language':'nl'});
    let calls=0,reloads=0,assigned='';
    const location={hash,pathname:'/',search:'?test=1',reload:()=>{reloads++},assign:value=>{assigned=value}};
    const history={replaceState:(_a,_b,url)=>{location.hash=new URL(url,'https://meteofact.ru').hash}};
    const context=createContext({window:{localStorage,sessionStorage},location,history,navigator:{languages:[browser]},
      AbortController,setTimeout,clearTimeout,fetch:async(url,options)=>{
        calls++;assert.equal(url,'/cdn-cgi/trace');assert.equal(options.cache,'no-store');
        return {ok:!!country,text:async()=> 'loc='+country+'\n'};
      }});
    runInContext(languageScript,context);
    assert.equal(await runInContext('mfDetectLanguage()',context),expected);
    assert.equal(calls,1);
    assert.equal(runInContext('mfTemporaryLanguage',context),temporary);
    assert.equal(location.hash,'');
    for(const store of [localStorage,sessionStorage])for(const key of ['meteofact.language','meteofact.autoLanguage','meteofact.autoLanguage.v2','meteofact.country'])assert.equal(store.getItem(key),null);
    assert.equal(localStorage.getItem('atmosphere.place'),'keep');
    await runInContext("mfSetLanguage('de')",context);
    assert.equal(location.hash,'#mf-once-lang=de');
    assert.equal(reloads,1);
    assert.equal(runInContext('mfConsumeLanguage()',context),'de');
    assert.equal(runInContext('mfConsumeLanguage()',context),'');
    await runInContext("mfSetLanguage('auto')",context);
    assert.equal(location.hash,'');
    assert.equal(reloads,2);
    context.window.mfPage={links:{nl:'/nl/weather/701404/',[expected]:'/'+expected+'/weather/701404/'}};
    await runInContext("mfSetLanguage('nl')",context);
    assert.equal(assigned,'/nl/weather/701404/');
    await runInContext("mfSetLanguage('auto')",context);
    assert.equal(assigned,'/'+expected+'/weather/701404/');
  }
  for(const [country,browser,hash,expected,temporary] of [
    ['RU','en-US','','ru'],['BY','en-US','','ru'],['KZ','en-US','','ru'],['KG','en-US','','ru'],['UA','en-US','','uk'],['UA','ru-RU','','uk'],
    ['US','ru-RU','','en'],['NL','ru-RU','','nl'],['DE','de-DE','','de'],['FR','ru-RU','','fr'],['ES','en-US','','es'],['MX','en-US','','es'],['BR','ru-RU','','pt'],['PT','en-US','','pt'],
    ['US','ru-RU','#mf-lang=ru','en'],['RU','en-US','#mf-once-lang=nl','ru','nl'],
    ['','ru-RU','','ru'],['','uk-UA','','uk'],['','fr-FR','','fr'],['XX','en-US','','en']
  ]) await checkLanguage(country,browser,hash,expected,temporary);
  assert.match(shell,/Язык и страна для его выбора не сохраняются в локальном или сеансовом хранилище/);
  assert.doesNotMatch(shell,/<h2[^>]*>Подробнее о погоде<\/h2>/);
  assert.match(shell,/id="metricTitle"/);
  const website = JSON.parse(shell.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(website['@type'],'WebSite');
  assert.equal(website.name,'Meteofact');
  assert.deepEqual(website.alternateName,['Метеофакт','meteofact.ru']);
  assert.match(shell,/<h1 class="brand">[\s\S]*?meteofact\.ru<\/h1>/);
  assert.ok(shell.includes('<title>Метеофакт — мировая погода и прогнозы на 7, 14 и 30 дней</title>'));
  assert.ok(shell.includes('<meta name="description" content="Актуальная погода по всему миру. Почасовые прогнозы и метеоданные в едином сервисе.">'));
  assert.ok(shell.includes('<meta property="og:title" content="Метеофакт — мировая погода и прогнозы на 7, 14 и 30 дней">'));
  assert.ok(shell.includes('<meta property="og:description" content="Актуальная погода по всему миру. Почасовые прогнозы и метеоданные в едином сервисе.">'));
  for (const size of [32,48,96]) {
    const path = `/favicon-${size}.png`;
    assert.ok(shell.includes(`<link rel="icon" href="${path}" type="image/png" sizes="${size}x${size}">`));
    const res = await get(path,{redirect:'manual'});
    assert.equal(res.status,200);
    assert.match(res.headers.get('content-type'),/^image\/png/);
    const png = Buffer.from(await res.arrayBuffer());
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),size);
    assert.equal(png.readUInt32BE(20),size);
    assert.equal(png[24],8); // Truecolor antialiasing, not the old 2-bit palette.
    assert.ok([2,6].includes(png[25]));
  }
  assert.ok(shell.includes('<link rel="apple-touch-icon" href="/icon-192.png" sizes="192x192">'));
  const icoResponse = await get('/favicon.ico');
  assert.equal(icoResponse.status,200);
  assert.match(icoResponse.headers.get('content-type'),/^image\/x-icon/);
  const ico = Buffer.from(await icoResponse.arrayBuffer());
  assert.equal(ico.readUInt16LE(2),1);
  assert.equal(ico.readUInt16LE(4),4);
  assert.deepEqual(Array.from({length:4},(_,i) => [ico[6+i*16],ico[7+i*16]]),[[16,16],[32,32],[48,48],[96,96]]);
  const touchResponse = await get('/icon-192.png');
  assert.equal(touchResponse.status,200);
  const touch = Buffer.from(await touchResponse.arrayBuffer());
  assert.equal(touch.readUInt32BE(16),192);
  assert.equal(touch.readUInt32BE(20),192);
  assert.equal(touch[24],8);
  assert.ok([2,6].includes(touch[25]));
  assert.equal((await get('/index.html?utm_source=test',{redirect:'manual'})).headers.get('location'),'/?utm_source=test');
  const alternateHost = await new Promise((resolve,reject) => {
    httpGet(origin + '/index.html',{headers:{Host:'www.meteofact.ru'}},response => {
      response.resume();
      resolve(response.headers.location);
    }).on('error',reject);
  });
  assert.equal(alternateHost,'https://meteofact.ru/');
  assert.equal((await get('/nl/widget?city=701404',{redirect:'manual'})).headers.get('location'),'/nl/widget/?city=701404');
  for (const [q,city] of [['погода в пскове завтра по часам','псков'],['st ives cornwall weather forecast 7 days','st ives cornwall'],
    ['wetter cochem morgen stündlich','cochem'],['weer zutphen morgen per uur','zutphen']]) {
    assert.equal(searchTerms(q)[0],city);
  }
  const assetPath = shell.match(/href="(\/app\.js\?v=[a-f0-9]{16})"/)[1];
  // The actual dynamic loader must use exactly the same content hash as preload.
  assert.deepEqual([...shell.matchAll(/\/app\.js\?v=[a-zA-Z0-9_-]+/g)].map(m=>m[0]),[assetPath,assetPath]);
  assert.equal((await get('/app.js?v=city-seo-seasonal1')).headers.get('cache-control'),'no-cache');
  assert.doesNotMatch(shell, /mf-seasonal-theme|mf-winter-cap|mf-snow-particles|data-mf-season|data-mf-snow/);
  const asset = await get(assetPath);
  assert.doesNotMatch(await asset.clone().text(), /mfApplySeason|mfIsWinter|mfIsSnow|mfSeason|mfSnow/);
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
  await Promise.all(['ru','en','de','nl','uk','es','fr','pt'].map(async lang => {
    const path = '/' + lang + '/weather/melitopol-701404/';
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-robots-tag'), ['ru','en','de','nl'].includes(lang)?null:'noindex, follow');
    const html = await response.text();
    assert.doesNotMatch(html, /mf-seasonal-theme|mf-winter-cap|mf-snow-particles|data-mf-season|data-mf-snow/);
    assert.match(html, new RegExp('<html lang="' + lang + '">'));
    assert.ok(html.includes('<link rel="canonical" href="https://meteofact.ru' + path + '">'));
    assert.equal((html.match(/hreflang=/g) || []).length, ['ru','en','de','nl'].includes(lang)?5:0);
    assert.equal((html.match(/class="day-row mf-day"/g) || []).length, 14);
    assert.equal((html.match(/class="hour-time"/g) || []).length, 24);
    assert.match(html, /class="temperature">20°/);
    assert.match(html, /class="metric-val">20%/);
    if (lang==='es') assert.match(html,/Sensación térmica/);
    if (lang==='fr') assert.match(html,/Politique de confidentialité/);
    if (lang==='pt') assert.match(html,/Política de privacidade/);
    if (lang==='uk') {
      assert.match(html, /<html lang="uk">/);
      assert.match(html, /Погода: Мелітополь/);
      assert.match(html, /Політика конфіденційності/);
      assert.match(html, /Відчувається/);
    }
    if (lang==='ru') assert.match(html, /<h1[^>]*><button[^>]*>Погода в Мелитополе<\/button><\/h1>/);
  }));
  assert.match(await (await get('/')).text(), /<details class="mf-related" id="mfPopular">/);
  assert.equal(countCalls(), 1, 'eight concurrent language pages share one Open-Meteo request');
  assert.match(shell, /href="\/ru\/widget\/"/);
  assert.match(await (await get('/sitemaps/home.xml')).text(), /https:\/\/meteofact.ru\/en\/widget\//);
  for (const lang of ['ru','en','de','nl','uk','es','fr','pt']) {
    const builder = await get('/' + lang + '/widget/?city=701404');
    assert.equal(builder.status,200);
    const html = await builder.text();
    assert.equal((html.match(/hreflang=/g) || []).length,['ru','en','de','nl'].includes(lang)?5:0);
    assert.match(html, /id="widget-code"/);
    const frame = await get('/embed/weather/701404/' + lang + '/dark/compact/');
    assert.equal(frame.status,200);
    assert.match(frame.headers.get('x-robots-tag'), /noindex/);
    assert.match(frame.headers.get('content-security-policy'), /frame-ancestors \*/);
    assert.match(frame.headers.get('cache-control'), /max-age=\d+/);
    const body = await frame.text();
    assert.match(body, /class="dark compact"/);
    assert.match(body, /class="now">20°/);
    assert.match(body, /rel="nofollow noopener noreferrer"/);
    assert.doesNotMatch(body, /<script/);
  }
  assert.doesNotMatch(shell, /id="mfWidgetPromo"/);
  const custom = await get('/embed/weather/701404/en/blue/extended/f/square/');
  assert.equal(custom.status,200);
  const customBody = await custom.text();
  assert.match(customBody,/class="blue extended square"/);
  assert.match(customBody,/class="now">68°/);
  assert.match(customBody,/class="weather-icon"/);
  assert.match(customBody,/Full forecast/);
  assert.equal((await get('/embed/weather/701404/en/blue/extended/x/square/')).status,404);
  assert.equal(countCalls(),1,'embedded widgets reuse site forecasts');
  assert.equal((await get('/embed/weather/3/en/light/wide/', {method:'HEAD'})).status,503);
  assert.equal(countCalls(),1,'HEAD cannot trigger a forecast fetch');
  assert.equal((await get('/embed/weather/3/en/light/wide/')).status,200);
  assert.equal((await get('/embed/weather/701404/en/invalid/wide/')).status,404);
  const widgetSearch = await (await get('/api/widget/places?q=Melitopol&lang=en')).json();
  assert.ok(widgetSearch.results.some(p=>p.id===3));
  const noMatch = await (await get('/api/widget/places?q=__unknown_test__&lang=en')).json();
  assert.deepEqual(noMatch.results,[]);
  assert.equal(countCalls(),2,'widget search never calls geocoding API');
  for (const [q,id,region] of [
    ['weather in St Ives Cornwall next 14 days',2638778,'Cornwall'],
    ['weather in St Ives Cambridgeshire',2638776,'Cambridgeshire'],
  ]) {
    const results = (await (await get('/api/widget/places?' + new URLSearchParams({q,lang:'en'}))).json()).results;
    assert.equal(results[0].id,id);
    assert.equal(results[0].admin1,region);
  }
  const twin = await get('/en/weather/melitopol-3/');
  assert.equal(twin.status, 200);
  assert.match(twin.headers.get('x-robots-tag'), /noindex/);
  assert.doesNotMatch(await twin.text(), /hreflang=/);
  assert.equal((await get('/en/weather/4/')).status, 404);
  assert.equal((await get('/en/weather/99999/')).status, 404);
  assert.equal((await get('/en/weather/melitopol-701404/', {method:'HEAD'})).status, 200);
  assert.match(await (await get('/sitemap.xml')).text(), /sitemaps\/ru-1.xml/);
  assert.match(await (await get('/sitemaps/ru-1.xml')).text(), /melitopol-701404/);
  assert.equal((await get('/sitemaps/uk-1.xml')).status,404);
  assert.doesNotMatch(await (await get('/sitemap.xml')).text(), /uk-1/);
  assert.doesNotMatch(await (await get('/sitemaps/home.xml')).text(), /\/uk\/widget\//);
  assert.equal((await get('/uk/places/')).status,200);
  const ukrainianResult = (await (await get('/api/places?' + new URLSearchParams({q:'погода Мелітополь на тиждень',lang:'uk'}))).json()).results[0];
  assert.equal(ukrainianResult.id,701404);
  assert.equal(ukrainianResult.name,'Мелітополь');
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
  assert.match(await (await get('/sitemaps/ru-1.xml')).text(),/melitopol-701404/,
    'previously ready URL survives a short rollover');
  assert.doesNotMatch(await (await get('/sitemaps/ru-1.xml')).text(),/melitopol-701404\/tomorrow/);
  const staleFrame = await get('/embed/weather/701404/en/dark/compact/', {method:'HEAD'});
  assert.equal(staleFrame.status,503);
  assert.equal(staleFrame.headers.get('cache-control'),'no-store');
  writeFileSync(clock + '.outage','1');
  const rollover = await get('/ru/weather/melitopol-701404/');
  assert.equal(rollover.status,503);
  assert.equal(rollover.headers.get('retry-after'),'60');
  assert.equal(rollover.headers.get('x-robots-tag'),null);
  const staleDay = await get('/ru/weather/melitopol-701404/tomorrow/');
  assert.equal(staleDay.status,503);
  assert.equal(staleDay.headers.get('retry-after'),'60');
  const temporary = await rollover.text();
  assert.match(temporary,/rel="canonical"/);
  assert.doesNotMatch(temporary,/class="temperature"|noindex/);
  at(started + 2 * 3600000 + 15 * 60_000);
  assert.equal((await get('/sitemaps/ru-1.xml')).status,404,'a prolonged outage removes the URL');
  rmSync(clock + '.outage');
  assert.equal((await get('/api/forecast?id=701404')).status, 200, 'allows refresh after backoff');
  assert.match(await (await get('/sitemaps/ru-1.xml')).text(),/melitopol-701404/);
  assert.equal(countCalls(), 7);
  for (let i=0;i<65;i++) {
    assert.equal((await get('/api/forecast?latitude=14&longitude=' + i)).status, 200);
  }
  assert.equal((await get('/api/forecast?latitude=14&longitude=65')).status, 503, 'weighted minute budget enforced');
  assert.equal(countCalls(), 72);
  assert.equal((await get('/api/forecast?id=701404')).status, 200);

  let throttled = false;
  for (let attempt = 0; attempt < 101; attempt++) {
    const response = await get('/embed/weather/701404/en/light/standard/', {method:'HEAD'});
    if (response.status === 429) {
      assert.ok(response.headers.get('retry-after'));
      throttled = true;
      break;
    }
  }
  assert.ok(throttled,'embedded traffic is throttled independently of forecast fetches');

  const state = {floor:40, ceiling:1000, active:40, measuredFor:7*86400000, observedDays:7,
    foregroundDay:500, foregroundMonth:15000, coverage:1, time:started};
  assert.equal(nextCohort(state),60);
  assert.equal(nextCohort({...state,active:60}),63,'monthly background budget allows a partial step');
  assert.equal(nextCohort({...state,active:60,ceiling:61}),61);
  assert.equal(nextCohort({...state,active:60,ceiling:60}),60);
  assert.equal(nextCohort({...state,active:60,coverage:0.94}),60);
  assert.equal(nextCohort({...state, measuredFor:0}),40);
  assert.equal(nextCohort({...state, observedDays:6}),40);
  assert.equal(nextCohort({...state, coverage:0.8}),40);
  assert.equal(nextCohort({...state, active:60, last429:started-1000}),40);
  assert.equal(nextCohort({...state, active:60, foregroundDay:4000}),40);

  const cohortPath = join(dir,'cohort.sqlite');
  const cohort = openCache(cohortPath,fetch,() => started);
  const telemetry = new DatabaseSync(cohortPath);
  try {
    telemetry.prepare("INSERT INTO settings VALUES('telemetryStart',?)").run(started - 8 * 86400000);
    const record = telemetry.prepare('INSERT INTO usage VALUES(?,?,?)');
    const ready = telemetry.prepare('INSERT INTO readiness VALUES(?,?,?,?)');
    for (let hour=0;hour<24*7;hour++) record.run(Math.floor(started/60_000)-hour*60,6,3);
    for (let id=1;id<=40;id++) ready.run(id,id,'RU',started+60_000);
    assert.equal(cohort.cohort(40,60),60,'a full observed week allows controlled expansion');
    assert.equal(telemetry.prepare("SELECT value FROM settings WHERE key='cohortObservedDays'").get().value,7);
  } finally {
    telemetry.close();
    cohort.close();
  }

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

  let widgetCalls = 0;
  const widgets = openCache(join(dir,'widgets.sqlite'), url => {
    widgetCalls++;
    return forecastResponse(url, started);
  }, () => started);
  try {
    for (let longitude = 0; longitude < 12; longitude++) {
      assert.ok(await widgets.widget({latitude:10,longitude}));
    }
    assert.equal(await widgets.widget({latitude:10,longitude:12}),null);
    assert.equal(widgetCalls,12,'widgets cannot exceed the independent cold-request allowance');
    assert.ok(await widgets.get({latitude:10,longitude:12}),'direct visitors retain upstream capacity');
    assert.ok(await widgets.widget({latitude:10,longitude:12}),'widgets can still use the shared cache');
    assert.equal(widgetCalls,13);
  } finally {
    widgets.close();
  }

  at(Date.UTC(2026,11,13,12,30));
  const base='/ru/weather/melitopol-701404/';
  const queries=[
    ['погода в Мелитополе на 26 дней','ru',26],
    ['weather in Melitopol for 26 days','en',26],
    ['погода в Мелітополі на 26 днів','uk',26],
    ['Wetter in Melitopol 30 Tage','de',30],
    ['weer in Melitopol 7 dagen','nl',7],
  ];
  for(const [q,lang,days] of queries) {
    assert.equal(searchDays(q),days,q);
    const results=(await (await get('/api/places?'+new URLSearchParams({q,lang}))).json()).results;
    assert.equal(results[0].id,701404,q);
    assert.equal(results[0].href,'/'+lang+'/weather/melitopol-701404/');
    assert.equal(results[0].days,days);
  }
  const page=await get(base);
  assert.equal(page.status,200);
  const city=await page.text();
  for(const html of [city,shell]) {
    assert.deepEqual([...html.matchAll(/\/app\.js\?v=[a-zA-Z0-9_-]+/g)].map(m=>m[0]),[assetPath,assetPath]);
    assert.doesNotMatch(html,/id="mfWidgetPromo"|mf-widget-promo/);
    const footer=html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
    assert.match(footer,/id="mfWidget" href="\/ru\/widget\/(?:\?city=701404)?">Виджеты погоды<\/a>/);
    assert.equal((html.match(/id="mfWidget"/g)||[]).length,1,'one widget link, confined to footer');
    assert.match(html,/id="periodControls"/);
    assert.match(html,/data-day-offset="0"/);
    assert.match(html,/data-day-offset="1"/);
    assert.match(html,/data-day-offset="2"/);
    assert.ok(html.indexOf('id="periodControls"')<html.indexOf('id="current"'));
    for(const n of [7,14,30])assert.match(html,new RegExp('<option value="'+n+'"'));
    assert.match(html,/id="periodSelect"/);
    assert.match(html,/<option value="46">46 дней<\/option>/);
    if (html === shell) assert.doesNotMatch(html,/href="[^"]+\/\d+-days\//);
    else for (const days of [7,10,14]) assert.ok(html.includes('href="'+base+days+'-days/"'));
  }
  assert.match(city,/<title>Погода в Мелитополе.*30 дней/);
  assert.match(city,/<time datetime="[^"]+">Послезавтра<\/time>/);
  for(const [q,lang,offset] of [
    ['погода в Мелитополе завтра','ru',1],['погода в Мелитополе на завтра','ru',1],['погода в Мелитополе послезавтра','ru',2],
    ['погода в Мелітополі післязавтра','uk',2],['Melitopol weather day after tomorrow','en',2],
    ['Wetter in Melitopol übermorgen','de',2],['weer in Melitopol overmorgen','nl',2]
  ]){
    assert.equal(searchDayOffset(q),offset,q);
    const results=(await (await get('/api/places?'+new URLSearchParams({q,lang}))).json()).results;
    assert.equal(results[0].id,701404,q);
    assert.equal(results[0].dayOffset,offset,q);
    assert.equal(results[0].href,'/'+lang+'/weather/melitopol-701404/');
  }
  const search = async (q, lang = 'en') => {
    const response = await get('/api/places?' + new URLSearchParams({q,lang}));
    assert.equal(response.status, 200, q);
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    return response.json();
  };
  const callsBeforeSearch = countCalls();
  for (const [q, lang, id, intent] of [
    ['Какая погода', 'ru', null, {dayOffset:0}],
    ['Какая погода будет завтра', 'ru', null, {dayOffset:1}],
    ['Погода на ближайшие семь дней', 'ru', null, {days:7}],
    ['Прогноз на две недели', 'ru', null, {days:14}],
    ['Погода на месяц', 'ru', null, {days:30}],
    ['Погода в Амстердаме завтра', 'ru', 2759794, {dayOffset:1}],
    ['Weather in London next week', 'en', 2643743, {days:7}],
    ['Атмосферное давление сегодня в Москве', 'ru', 524901, {dayOffset:0,metric:'pressure'}],
    ['Niederschlag in Cochem übermorgen', 'de', 2821164, {dayOffset:2,metric:'rain'}],
    ['Wind in Zutphen voor twee weken', 'nl', 2800866, {days:14,metric:'wind'}],
    ['Погода в Мелітополі на найближчі сім днів', 'uk', 701404, {days:7}],
    ['Lluvia mañana en Madrid', 'es', 3117735, {dayOffset:1,metric:'rain'}],
    ['Météo à Paris pour deux semaines', 'fr', 2988507, {days:14}],
    [`Umidade hoje em ${tables.has('search_aliases')?'Lisboa':'Lisbon'}`, 'pt', 2267057, {dayOffset:0,metric:'humidity'}],
    ['Météo à Paris demain', 'de', 2988507, {dayOffset:1}],
    ['Wether in Londn tomorow', 'en', 2643743, {dayOffset:1}],
    ['pogoda v Moskve zavtra', 'ru', 524901, {dayOffset:1}],
    ['7-day forecast in Westray Island', 'en', 2635208, {days:7}],
    ['Погода через три дня', 'ru', null, {dayOffset:3}],
    ['Weather in London on Friday', 'en', 2643743, {weekday:5}],
  ]) {
    const result = await search(q, lang);
    assert.deepEqual(result.intent, intent, q);
    assert.equal(result.cityRequested, id !== null, q);
    if (id === null) {
      assert.deepEqual(result.results, [], q);
    } else {
      assert.equal(result.results[0]?.id, id, q);
      for (const [key, value] of Object.entries(intent)) assert.equal(result.results[0][key], value, q);
    }
  }
  for (const [q,id,intent] of [
    ['погода в Уфе завтра',479561,{dayOffset:1}],
    ['Метеофакт в Уфе, Россия завтра Гисметео',479561,{dayOffset:1}],
    ['Гисметео на 7 Метеофакт дней в Великих Луках',476077,{days:7}],
    ['на две недели РП5 погода в Набережных Челнах',523750,{days:14}],
    ['в Казани, Татарстан через Яндекс.Погода 3 дня',551487,{dayOffset:3}],
    ['метео факт Казань',551487,{}],
    ['Казань foreca на 10 в Татарстане дней',551487,{days:10}],
    ['погода на 10 в Уфе дней',479561,{days:10}],
    ['по данным Гисметео на неделю в Казани',551487,{days:7}],
    ['Метеофакт погода на завтра',null,{dayOffset:1}],
    ['Gismeteo weather in London next week',2643743,{days:7}],
    ['Meteofact Valley',9009901,{}],
  ]) {
    const reply = await search(q,'ru');
    assert.equal(reply.results[0]?.id ?? null,id,q);
    assert.deepEqual(reply.intent,intent,q);
    assert.equal(reply.cityRequested,id !== null,q);
  }
  const eagle = await search('погода в Орле завтра','ru');
  assert.equal(eagle.ambiguous,true);
  assert.deepEqual(eagle.results.map(p=>p.id),[515012,3090007]);
  const region = await search('погода в Казани, Татарстан','ru');
  assert.equal(region.results[0].admin1,'Республика Татарстан');
  const unknownService = await search('CloudBrand погода в Уфе завтра','ru');
  assert.equal(unknownService.matchSource,'fragment');
  assert.equal(unknownService.exact,false);
  assert.equal(unknownService.results[0].id,479561);
  const weak = await search('погода в Тестограде завтра','ru');
  assert.equal(weak.matchSource,'transliteration');
  assert.equal(weak.exact,false);
  const unclear = await search('погода Уфа на 7','ru');
  assert.deepEqual(unclear.blocked,['days']);
  assert.equal(unclear.results[0].id,479561);
  const ambiguous = await search('Weather in Springfield tomorrow');
  assert.equal(ambiguous.ambiguous, true);
  assert.deepEqual(ambiguous.intent, {dayOffset:1});
  assert.deepEqual(new Set(ambiguous.results.map(place => place.admin1)), new Set(['Missouri','Illinois']));
  for (const [q, id] of [
    ['weather tomorrow for Springfield Illinois USA', 4250542],
    ['Weather in Springfield, Illinos, United States', 4250542],
    ['Weather in Springfield Illinos', 4250542],
    ['погода в Мелитополе Казахстан на неделю', 3],
    ...(tables.has('search_subdivisions')? [['Météo à Springfield, Comté de Sangamon, États-Unis demain', 4250542]] : []),
  ]) {
    const result = await search(q);
    assert.equal(result.ambiguous, false, q);
    assert.deepEqual(result.results.map(place => place.id), [id], q);
  }
  const county = await search('weather in Springfield, Greene County, Missouri, USA tomorrow');
  if(tables.has('search_subdivisions')){
    assert.equal(county.results[0]?.id, 4409896);
    assert.equal(county.results[0].admin2, 'Greene County');
  }else assert.deepEqual(county.results, [], 'an unavailable subdivision must not select a different Springfield');
  assert.deepEqual(county.intent, {dayOffset:1});
  const placeWithMetricName = await search('Wind Gap tomorrow');
  assert.equal(placeWithMetricName.results[0]?.id, 5219720);
  assert.deepEqual(placeWithMetricName.intent, {dayOffset:1});
  for(const [q,lang,id,metric] of [
    ['Weather in Rain tomorrow','en',2850808],
    ['Rain, Germany tomorrow','en',2850808],
    ['Regen, Germany tomorrow','de',2849649],
    ['Druck morgen in Regen','de',2849649,'pressure'],
    ['Météo à Vent demain','fr',2762423],
    ['Vent, Autriche, demain','fr',2762423],
  ]){
    const reply=await search(q,lang);
    assert.equal(reply.results[0]?.id,id,q);
    assert.deepEqual(reply.intent,metric?{dayOffset:1,metric}:{dayOffset:1},q);
  }
  const rain=await search('Rain tomorrow');
  assert.equal(rain.ambiguous,true);
  assert.deepEqual(rain.results.map(({id})=>id),[2850808]);
  assert.deepEqual(rain.intent,{dayOffset:1});
  assert.deepEqual(rain.currentIntent,{dayOffset:1,metric:'rain'});
  const plainRain=await search('Will it rain tomorrow?');
  assert.deepEqual(plainRain.intent,{dayOffset:1,metric:'rain'});
  assert.equal(plainRain.currentIntent,undefined);

  for(const [lang,hours,days,id] of [
    ['ru','погода в Москве через три часа','погода в Москве через три дня',524901],
    ['en','weather for the next 24 hours in London','weather for the next 24 days in London',2643743],
    ['de','Wetter in London in zwei Stunden','Wetter in London in zwei Tagen',2643743],
    ['nl','weer in Amsterdam over 2 uur','weer in Amsterdam over 2 dagen',2759794],
    ['uk','погода в Мелітополі через дві години','погода в Мелітополі через два дні',701404],
    ['es','tiempo en Madrid dentro de 2 horas','tiempo en Madrid dentro de 2 días',3117735],
    ['fr','Quel temps fera-t-il à Paris dans deux heures ?','Quel temps fera-t-il à Paris dans deux jours ?',2988507],
    ['pt','Tempo em Lisbon daqui a duas horas','Tempo em Lisbon daqui a dois dias',2267057],
  ]){
    const hourly=await search(hours,lang);
    assert.ok(hourly.results.some(place=>place.id===id),hours);
    assert.deepEqual(hourly.intent,{},hours);
    assert.deepEqual(hourly.blocked,['time'],hours);
    const daily=await search(days,lang);
    assert.ok(daily.results.some(place=>place.id===id),days);
    assert.deepEqual(daily.intent,lang==='en'?{days:24}:{dayOffset:lang==='ru'?3:2},days);
    assert.deepEqual(daily.blocked,[],days);
  }
  for(const q of ['weather in 2 days and 3 hours','weather for 2 days or 4 hours','weather at 12:30','weather in 30 minutes',
    'погода через час','погода на час','weather next hour']){
    const reply=await search(q);
    assert.deepEqual(reply.intent,{},q);
    assert.ok([...reply.blocked,...reply.conflicts].includes('time'),q);
  }

  const disjunction = await search('Weather in London or Paris tomorrow');
  assert.ok(disjunction.ambiguous);
  assert.deepEqual(disjunction.results.map(place => place.id), [2643743,2988507]);
  assert.deepEqual(disjunction.intent, {dayOffset:1});
  const regionChoices = await search('Weather in Springfield, Illinois or Missouri tomorrow');
  assert.ok(regionChoices.ambiguous);
  assert.deepEqual(new Set(regionChoices.results.map(place => place.id)), new Set([4250542,4409896]));
  assert.deepEqual(regionChoices.intent, {dayOffset:1});
  const incompatible = await search('Paris, Texas, France weather');
  assert.equal(incompatible.locationIssue, 'conflictingAreas');
  assert.deepEqual(incompatible.results, []);
  const area = await search('Weather in Georgia tomorrow');
  assert.equal(area.locationIssue, 'chooseCity');
  assert.deepEqual(area.areas.map(({code})=>code).sort(), ['GE','US.GA']);
  assert.deepEqual(area.intent, {dayOffset:1});

  for (const [q, conflicts, intent] of [
    ['weather for 7 or 14 days', ['days'], {}],
    ['today or tomorrow in London', ['dayOffset'], {}],
    ['wind or rain tomorrow', ['metric'], {dayOffset:1}],
    ['humidity tomorrow for 7–14 days in London', ['days'], {dayOffset:1,metric:'humidity'}],
  ]) {
    const result = await search(q);
    assert.deepEqual(result.conflicts.sort(), conflicts, q);
    assert.deepEqual(result.intent, intent, q);
  }
  const unsupported = await search('weather for 90 days');
  assert.deepEqual(unsupported.blocked, ['days']);
  assert.deepEqual(unsupported.intent, {});
  const unknown = await search('weather tomorrow in zzzzzzzz');
  assert.equal(unknown.cityRequested, true);
  assert.deepEqual(unknown.intent, {dayOffset:1});
  assert.deepEqual(unknown.results, []);
  for (const [q, city] of [
    ['Weather in The Hague, Netherlands tomorrow', 'The Hague, Netherlands'],
    ['weather in Los Angeles California tomorrow', 'Los Angeles California'],
    ['Gaat het morgen regenen in Den Haag?', 'Den Haag'],
    ['Como vai estar o tempo amanhã em Rio de Janeiro?', 'Rio de Janeiro'],
    ['когда дождь в Санкт-Петербурге', 'Санкт-Петербурге'],
    ['weather in Rain tomorrow', 'Rain'],
    ['forecast for twenty one days from today', ''],
  ]) assert.equal(parseSearchIntent(q).city, city, q);
  assert.equal(countCalls(), callsBeforeSearch, 'weather-language searches do not call the weather or geocoding provider');
  const obscure = await get('/en/weather/westray-2635208/');
  assert.equal(obscure.status, 200);
  assert.equal(obscure.headers.get('x-robots-tag'), 'noindex, follow');
  assert.doesNotMatch(await (await get('/sitemaps/en-1.xml')).text(), /westray-2635208/);
  assert.match(city,/rel="canonical" href="https:\/\/meteofact.ru\/ru\/weather\/melitopol-701404\/"/);
  for (const [path, destination] of [
    ...[6,8,26,46].map(days => [base+days+'-days/', base+'#days='+days]),
    [base+'forecast/?days=26&utm_source=test', base+'?utm_source=test#days=26'],
    ['/en/weather/melitopol-701404/tomorrow/', '/en/weather/melitopol-701404/#dayOffset=1'],
    ['/ru/weather/melitopol-3/tomorrow/', '/ru/weather/melitopol-3/#dayOffset=1'],
    ['/ru/weather/701404/tomorrow?ref=test', base+'tomorrow/?ref=test'],
    [base+'forecast/?days=10&utm_source=test', base+'10-days/?utm_source=test'],
    [base+'day-after-tomorrow',base+'day-after-tomorrow/'],
    [base+'7-days/?days=10&src=old',base+'7-days/?src=old'],
    ['/ru/weather/701404/7-days/',base+'7-days/'],
    ['/ru/weather/melitopol-3/day-after-tomorrow/', '/ru/weather/melitopol-3/#dayOffset=2'],
    ['/en/weather/melitopol-701404/14-days/', '/en/weather/melitopol-701404/#days=14'],
    ['/en/weather/7-days/', '/#mf-once-lang=en&days=7'],
  ]) {
    const redirect=await get(path,{redirect:'manual'});
    assert.equal(redirect.status,301);
    assert.equal(redirect.headers.get('location'),destination);
  }
  assert.equal((await get(base+'47-days/')).status,404);
  const initialCalls=countCalls();
  const extended='/api/forecast/extended?id=701404';
  assert.equal((await get(extended,{method:'HEAD'})).status,503);
  assert.equal(countCalls(),initialCalls,'HEAD does not fetch long forecasts');
  const results=await Promise.all([extended,extended,extended].map(url=>get(url)));
  for(const result of results){
    assert.equal(result.status,200);
    assert.match(result.headers.get('x-robots-tag'),/noindex/);
    const json=await result.json();
    assert.equal(json.data.daily.time.length,46);
  }
  assert.equal(countCalls(),initialCalls+1,'all extended horizons share one seasonal request');
  for(const path of ['/sitemaps/ru-1.xml','/sitemaps/home.xml']){
    const text=await (await get(path)).text();
    if (path.includes('/home')) assert.doesNotMatch(text,/\/\d+-days\//);
    else for (const days of [7,10,14,30]) assert.ok(text.includes(base+days+'-days/'));
  }
  assert.equal((await get('/api/forecast/extended?id=99999')).status,404);
  // Execute the exact browser data selection logic in isolation.
  const source=await (await get(assetPath)).text();
  const ui = createContext({period:14, selected:0,data:{daily:{time:Array(14)}},
    rememberPeriod:()=>{},hourlyModes:new Set(),detailMetrics:new Set()});
  runInContext(source.slice(source.indexOf('function setForecastPeriod('),source.indexOf('function revealForecastIntent(')),ui);
  runInContext('updateForecastIntent({dayOffset:3});updateForecastIntent({days:3})',ui);
  assert.equal(ui.selected,0);
  assert.equal(ui.period,3);
  runInContext('updateForecastIntent({dayOffset:1});updateForecastIntent({days:7})',ui);
  assert.equal(ui.selected,1);
  runInContext('setForecastPeriod(1);updateForecastIntent({dayOffset:2})',ui);
  assert.equal(ui.selected,2);
  assert.equal(ui.period,3);
  const logic=source.slice(source.indexOf('function dailyDisplayCode('),source.indexOf('function resetExtended('));
  const short=(await (await get('/api/forecast?id=701404')).json()).data.daily;
  const long=(await (await get(extended)).json()).data.daily;
  const context=createContext({short,long});
  runInContext(logic,context);
  const fogDay='2026-12-21';
  const fogForecast={daily:{time:[fogDay,'2026-12-22'],weather_code:[45,48]},current:{time:fogDay+'T12:15',weather_code:3},hourly:{time:Array.from({length:24},(_,i)=>fogDay+'T'+String(i).padStart(2,'0')+':00'),weather_code:Array.from({length:24},(_,i)=>i<6?45:3)}};
  context.fogForecast=fogForecast;
  const displayed=()=>runInContext('dailyDisplayCode(fogForecast,0)',context);
  assert.equal(displayed(),3,'past fog does not describe the remaining day');
  assert.equal(runInContext('dailyDisplayCode(fogForecast,1)',context),48,'future daily forecast is unchanged');
  fogForecast.hourly.weather_code[18]=45;
  assert.equal(displayed(),45,'future fog remains visible');
  fogForecast.hourly.weather_code[18]=3;
  fogForecast.current.weather_code=48;
  assert.equal(displayed(),45,'current fog remains visible');
  fogForecast.current.weather_code=3;
  fogForecast.hourly.weather_code[23]=null;
  assert.equal(displayed(),45,'missing hours cannot disprove fog');
  fogForecast.hourly.weather_code[23]=61;
  assert.equal(displayed(),61,'remaining rain is preserved');
  fogForecast.daily.weather_code[0]=75;
  assert.equal(displayed(),75,'non-fog daily forecasts are untouched');

  for(const n of [1,7,14,26,30,46]){
    assert.equal(runInContext('periodDisplayRows(short,long,'+n+').length',context),n);
  }
  assert.equal(runInContext('periodDisplayRows(short,null,30).length',context),14);
  assert.equal(runInContext('periodDisplayRows(short,long,26)[14].long',context),true);
  assert.equal(runInContext('periodDisplayRows(short,long,26)[13].long',context),false);
  assert.equal(runInContext('periodDisplayRows(short,long,26)[14].rain',context),30);
  runInContext('long.time.pop()',context);
  assert.equal(runInContext('periodDisplayRows(short,long,46).length',context),45);
  const seasonalData=await forecastResponse(seasonalURL({latitude:1,longitude:1}),started).json();
  assert.ok(seasonalExpiry(seasonalData,started)>started);
  seasonalData.daily.temperature_2m_max[29]=null;
  assert.ok(seasonalExpiry(seasonalData,started)>started);
  assert.equal(seasonalData.daily.time.length,29);
  assert.equal(periodRows(null,{data:seasonalData},30),null);
  const ordinaryData=await forecastResponse(new URL('https://api.open-meteo.com/v1/forecast?current=temperature_2m&hourly=temperature_2m&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max'),started).json();
  assert.equal(periodRows({data:ordinaryData},{data:seasonalData},30),null);
  assert.equal(periodRows({data:ordinaryData},{data:seasonalData},30,true).length,29);
  let longCalls=0;
  const longCache=openCache(join(dir,'seasonal.sqlite'),url=>{
    longCalls++;return forecastResponse(url,started);
  },()=>started);
  try {
    for(let i=0;i<10;i++)assert.ok(await longCache.seasonal({latitude:1,longitude:i}));
    assert.equal(await longCache.seasonal({latitude:1,longitude:10}),null);
    assert.equal(longCalls,10,'seasonal requests have independent hourly limits');
    assert.ok(await longCache.get({latitude:1,longitude:10}),'standard forecast remains available');
  } finally { longCache.close(); }
  const summary = (await (await get('/api/forecast?id=701404&lang=ru')).json()).data.overview;
  assert.equal(summary.length,5);
  for (const line of summary) assert.ok(city.includes(line),line);
  assert.match(city,/Завтра, 14 декабря/);
  assert.match(city,/с 15-го дня ориентировочные/);
  assert.doesNotMatch(await (await get('/en/weather/melitopol-701404/')).text(), /id="forecastOverview"/);

  // The forecast cached above is reused when its publication priority changes.
  await stop();
  await start({MF_INDEX_LIMIT:'8', MF_INDEX_MAX:'8', MF_INDEX_KEEP:'7', MF_INDEX_PRIORITY:'2635208'});
  const promoted = await get('/ru/weather/westray-2635208/');
  assert.equal(promoted.headers.get('x-robots-tag'), null);
  assert.doesNotMatch(await promoted.text(), /name="robots" content="noindex/);
  assert.equal((await get('/ru/weather/kazan-551487/')).headers.get('x-robots-tag'),'noindex, follow');
  assert.match(await (await get('/ru/places/gb/')).text(), /westray-2635208/);
  for (const lang of ['ru','en','de','nl']) {
    const map = await (await get('/sitemaps/'+lang+'-1.xml')).text();
    assert.match(map,/westray-2635208/);
    assert.doesNotMatch(map,/kazan-551487/);
  }
  await stop();
  await start({MF_INDEX_LIMIT:'8',MF_INDEX_MAX:'8'});
  assert.doesNotMatch(await (await get('/sitemaps/ru-1.xml')).text(),/westray-2635208/);
  assert.match(await (await get('/sitemaps/ru-1.xml')).text(),/kazan-551487/);
  await stop();
  await testTomorrow({dir,start,stop,get,at,countCalls});
  console.log('Integration passed: inline period controls, seasonal cache and quota, redirects, canonical and sitemap;');
  console.log('Integration passed: widgets, cache and quota, regional search, SSR, backoff, sitemap and expiry');
} finally {
  await stop();
  rmSync(dir, {recursive:true,force:true});
}
