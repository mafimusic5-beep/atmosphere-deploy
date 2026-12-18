import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { framePage } from '../widget.mjs';
import { periodRows, seasonalExpiry, seasonalURL } from '../periods.mjs';
import { searchTerms, searchDays, searchDayOffset } from '../core.mjs';
import { nextCohort } from '../quota.mjs';
import { openCache } from '../forecast-cache.mjs';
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

async function start(widgets=true) {
  server = spawn(process.execPath, ['--import', './seo/test/provider.mjs', 'seo/server.mjs'], {
    cwd:root, env:{ ...process.env, MF_DATA:dir, MF_CATALOG:join(dir,'places.sqlite'), MF_TEST_CLOCK:clock,
      MF_INDEX_LIMIT:'2', MF_BACKGROUND:'0', MF_WIDGETS_ENABLED:widgets?'1':'', PORT:'0', MF_HOST:'127.0.0.1' },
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
    (4,"Old Town","PPLQ",12,0,"NL"),
    (2638778,"St Ives","PPL",50,5500,"GB"),
    (2638776,"Saint Ives","PPL",52,17000,"GB")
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
  await start(false);
  for(const path of ['/widget','/widget/','/ru/widget/','/pt/widget?city=701404','/widget.js?v=old',
    '/embed/weather/701404/ru/light/standard/','/api/widget/places?q=Melitopol&lang=en']){
    const response=await get(path,{redirect:'manual'});
    assert.equal(response.status,410,path);
    assert.match(response.headers.get('x-robots-tag'),/noindex/,path);
    assert.equal(response.headers.get('cache-control'),'no-store',path);
  }
  for(const path of ['/','/en/weather/tomorrow/','/sitemaps/home.xml']){
    const response=await get(path);
    assert.equal(response.status,200,path);
    const text=await response.text();
    assert.doesNotMatch(text,/(?:href="|<loc>)[^"<>]*\/widget\/|id="mfWidget"/,path);
    if(path.endsWith('.xml'))assert.match(text,/\/ru\/weather\/tomorrow\//);
  }
  await stop();
  await start();
  assert.equal((await get('/healthz')).status, 200);
  const shell = await (await get('/')).text();
  const widgetWinter=(latitude,month,theme='dark')=>framePage({latitude,name:'Example',id:123,country:'UA'},
    {lang:'en',theme,size:'standard'},null,undefined,Date.UTC(2026,month-1,15));
  assert.match(widgetWinter(50,12),/<html[^>]+class="dark standard" data-mf-season="winter"/);
  assert.match(widgetWinter(-35,7,'transparent'),/<html[^>]+class="transparent standard" data-mf-season="winter"/);
  for(const [lat,month] of [[50,7],[-35,12],[12,12],[-12,7]]){
    assert.doesNotMatch(widgetWinter(lat,month),/<html[^>]+data-mf-season=/);
  }
  const seasonSource = await (await get('/season.js')).text();
  const seasonCss = await (await get('/season.css')).text();
  assert.match((await get("/ru/widget/")).headers.get("content-security-policy"), /style-src .self./);
  assert.match(seasonCss,/prefers-reduced-motion:no-preference/);
  const scene=(lat,initialMonth,extra={})=>{
    const season=new Date(2026,initialMonth-1,12);
    class Clock extends Date{constructor(...a){super(...(a.length?a:[season]))}static now(){return season.getTime()}}
    const dataset = {}, window = {mfPage:extra.page};
    runInContext(seasonSource,createContext({window,document:{documentElement:{dataset}},Date:Clock,
      localStorage:{getItem:()=>JSON.stringify({latitude:lat})},
      Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone:extra.zone})})},
      clearTimeout(){},setTimeout(){}}));
    return {dataset, season:window.mfSeason, now:season.getTime()};
  };
  assert.equal(scene(55,12).dataset.mfSeason,'winter');
  assert.equal(scene(55,6).dataset.mfSeason,undefined);
  assert.equal(scene(-35,12).dataset.mfSeason,undefined);
  assert.equal(scene(-35,6).dataset.mfSeason,'winter');
  assert.equal(scene(12,12).dataset.mfSeason,undefined);
  assert.equal(scene(undefined,12,{zone:'Europe/Paris'}).dataset.mfSeason,'winter');
  assert.equal(scene(55,12,{page:{place:{latitude:-35}}}).dataset.mfSeason,undefined);
  const snow=scene(55,12);
  snow.season.apply(55,{month:12,code:73,at:snow.now});
  assert.equal(snow.dataset.mfSnow,'true');
  snow.season.apply(55,{month:12,code:73,at:snow.now-900000});
  assert.equal(snow.dataset.mfSnow,undefined);
  for(const path of ['/','/ru/weather/7-days/','/fr/widget/']){
    const html=await (await get(path)).text();
    assert.match(html,/\/season\.js\?v=[a-f0-9]{16}/,path);
    assert.match(html,/\/season\.css\?v=[a-f0-9]{16}/,path);
    assert.match(html,/class="mf-winter-cap"/,path);
  }

  // Exercise the production startup policy with simulated browser permission states.
  const app = await (await get('/app.js')).text();
  const geoStartup = app.slice(app.indexOf('function startLocationOrForecast(){'),app.indexOf("$('loc').onclick=",app.indexOf('function startLocationOrForecast(){')));
  async function checkGeo({landing=false,city=false,saved=false,secure=true,permission='prompt',seen=false,interaction=false}, expected) {
    const calls=[], state=new Map(seen ? [['meteofact.locationPrompted','1']] : []);
    const context=createContext({
      window:{mfPage:city},localPeriod:landing,last:saved,validPlace:p=>p,place:'home',isSecureContext:secure,
      locRequest:0,request:0,
      navigator:{geolocation:{},permissions:permission==='unsupported'?undefined:{
        query:async({name})=>{assert.equal(name,'geolocation');if(interaction)context.locRequest++;if(permission==='error')throw Error('not supported');return {state:permission};}
      }},
      sessionStorage:{getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)},
      load:()=>calls.push('forecast'),locate:quiet=>{assert.equal(quiet,true);calls.push('home-location')},
      locateForPeriod:()=>calls.push('period-location')
    });
    await runInContext(geoStartup+'\nstartLocationOrForecast()',context);
    assert.deepEqual(calls,expected);
    if(permission!=='granted'&&expected.some(c=>c.endsWith('location')))assert.equal(state.get('meteofact.locationPrompted'),'1');
  }
  await checkGeo({},['home-location']);
  await checkGeo({landing:true},['period-location']);
  await checkGeo({landing:true,permission:'denied'},[]);
  await checkGeo({permission:'denied'},['forecast']);
  await checkGeo({landing:true,seen:true},[]);
  await checkGeo({landing:true,seen:true,permission:'granted'},['period-location']);
  await checkGeo({saved:true},['forecast']);
  await checkGeo({city:true},['forecast']);
  await checkGeo({secure:false},['forecast']);
  await checkGeo({landing:true,permission:'unsupported'},['period-location']);
  await checkGeo({landing:true,permission:'error'},['period-location']);
  await checkGeo({interaction:true},[]);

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
  assert.match(shell,/<title>Meteofact — погода/);
  assert.match(shell,/<link rel="icon" href="\/icon-192.png"/);
  assert.equal((await get('/favicon.ico')).status,200);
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
  const genericPeriods=['tomorrow','day-after-tomorrow','7-days','14-days','30-days'];
  const homeMap=await (await get('/sitemaps/home.xml')).text();
  const cleanFooter=html=>{
    const foot=html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0]||'';
    assert.doesNotMatch(foot,/href="[^"]*(?:\/places\/|\/weather\/tomorrow\/)/);
  };
  cleanFooter(shell);
  assert.match(shell, /class="mf-tomorrow-link" href="\/ru\/weather\/tomorrow\/"/);
  assert.match(shell, /id="periodControls">[^]*?<a class="mf-tomorrow-link" href="\/ru\/weather\/tomorrow\/" data-day-offset="1"/);
  assert.equal((shell.match(/data-day-offset="1"/g)||[]).length,1);
  for(const [lang,q] of [['ru','погода сегодня'],['uk','погода сьогодні'],['en','weather today']]){
    const response=await get('/api/places?'+new URLSearchParams({q,lang}));
    const {results,landing}=await response.json();
    assert.equal(landing.href,'/',q);
    assert.deepEqual(results,[],q);
  }
  assert.match(shell,/href="https:\/\/www\.geonames\.org\/"/);
  for(const key of genericPeriods){
    const path='/ru/weather/'+key+'/';
    const response=await get(path,{redirect:'manual'});
    const html=await response.text();
    assert.equal(response.status,200,path);
    assert.ok(html.includes('rel="canonical" href="https://meteofact.ru'+path+'"'),path);
    assert.equal((html.match(/<h1\b/g)||[]).length,1,path);
    assert.ok(html.includes('id="localPeriodLocation" hidden'),path);
    assert.ok(html.includes('id="localPeriodSearch" hidden'),path);
    assert.ok(html.includes('href="/ru/weather/melitopol-701404/'+key+'/"'),path);
    assert.ok(homeMap.includes('https://meteofact.ru'+path),path);
    assert.ok(html.includes('window.mfLocalPeriod={"slug":"'+key+'"'),path);
  }
  assert.equal((await get('/ru/weather/tomorrow',{redirect:'manual'})).headers.get('location'),'/ru/weather/tomorrow/');
  const langQueries={ru:'погода на завтра',en:'weather tomorrow',de:'Wetter morgen',nl:'weer morgen',
    uk:'погода на завтра',es:'tiempo para mañana',fr:'météo demain',pt:'tempo amanhã'};
  for(const [lang,q] of Object.entries(langQueries)){
    const response=await get('/api/places?'+new URLSearchParams({q,lang}));
    assert.equal((await response.json()).landing.href,'/'+lang+'/weather/tomorrow/',q);
    for(const period of genericPeriods){
      const path='/'+lang+'/weather/'+period+'/';
      const landing=await get(path,{redirect:'manual'});
      const markup=await landing.text();
      assert.equal(landing.status,200,path);
      assert.equal(landing.headers.get('x-robots-tag'),null,path);
      assert.ok(markup.includes('<html lang="'+lang+'">'),path);
      assert.ok(markup.includes('rel="canonical" href="https://meteofact.ru'+path+'"'),path);
      for(const alt of Object.keys(langQueries))assert.ok(markup.includes('hreflang="'+alt+'" href="https://meteofact.ru/'+alt+'/weather/'+period+'/"'),path);
      assert.ok(homeMap.includes('https://meteofact.ru'+path),path);
    }
  }
  for(const [q,href] of [['weather tomorrow','/en/weather/tomorrow/'],['météo après-demain','/fr/weather/day-after-tomorrow/'],['Wetter für 7 Tage','/de/weather/7-days/'],['tempo para 30 dias','/pt/weather/30-days/']]){
    const response=await get('/api/places?'+new URLSearchParams({q,lang:'ru'}));
    assert.equal((await response.json()).landing.href,href,q);
  }
  const assetPath = shell.match(/href="(\/app\.js\?v=[a-f0-9]{16})"/)[1];
  // The actual dynamic loader must use exactly the same content hash as preload.
  assert.deepEqual([...shell.matchAll(/\/app\.js\?v=[a-zA-Z0-9_-]+/g)].map(m=>m[0]),[assetPath,assetPath]);
  assert.equal((await get('/app.js?v=city-seo-seasonal1')).headers.get('cache-control'),'no-cache');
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
  await Promise.all(['ru','en','de','nl','uk','es','fr','pt'].map(async lang => {
    const path = '/' + lang + '/weather/melitopol-701404/';
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-robots-tag'), ['ru','en','de','nl'].includes(lang)?null:'noindex, follow');
    const html = await response.text();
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
    assert.doesNotMatch(body,/season\.(?:js|css)|<script/);
    assert.match(body,/<html[^>]+data-mf-season="winter"/);
    assert.match(body,/class="mf-winter-cap"/);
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
  const themedDirectory = await (await get('/en/places/ua/')).text();
  assert.match(themedDirectory,/class="mf-catalog-list"/);
  assert.match(themedDirectory,/class="mf-back" href="\/en\/places\//);
  assert.match(themedDirectory,/href="\/en\/widget\//);
  const styledBuilder = await (await get('/en/widget/')).text();
  assert.match(styledBuilder,/class="mf-subpage"/);
  cleanFooter(styledBuilder);
  cleanFooter(themedDirectory);
  for(const path of ['/en/widget/','/en/places/ua/','/en/weather/tomorrow/']){
    const html=await (await get(path)).text();
    assert.match(html,/\/subpages\.css\?v=[a-f0-9]{16}/,path);
    cleanFooter(html);
  }
  assert.doesNotMatch(shell,/subpages\.css/);

  assert.match(themedDirectory,/season\.js/);
  assert.match(themedDirectory,/mf-winter-cap/);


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
  const staleFrame = await get('/embed/weather/701404/en/dark/compact/', {method:'HEAD'});
  assert.equal(staleFrame.status,503);
  assert.equal(staleFrame.headers.get('cache-control'),'no-store');
  writeFileSync(clock + '.outage','1');
  const rollover = await get('/ru/weather/melitopol-701404/');
  assert.equal(rollover.status,503);
  assert.equal(rollover.headers.get('retry-after'),'60');
  assert.equal(rollover.headers.get('x-robots-tag'),null);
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
    const periodPicker=html.indexOf('id="periodPicker"'),forecastDays=html.indexOf('id="forecastDays"'),dailyList=html.indexOf('id="days"');
    assert.ok(forecastDays<periodPicker && periodPicker<dailyList,'period buttons belong in the daily forecast header');
    assert.match(html,/<h2>Ближайшие дни <span id="periodLabel"[^>]*>14 дней<\/span><\/h2>/);
    assert.doesNotMatch(html,/<select id="periodSelect"/);
    const group=html.match(/<div class="mf-period-presets"[^>]*>([\s\S]*?)<\/div>/)[1];
    assert.deepEqual([...group.matchAll(/data-days="(\d+)"/g)].map(m=>Number(m[1])),[7,14,30]);
    assert.match(group,/data-days="14" aria-pressed="true"/);
    for(const n of [7,14,30])assert.match(group,new RegExp('data-days="'+n+'"[^>]*aria-label="'+n+' дней"[^>]*>'+n+' дней</button>'));
    assert.match(html,/\.mf-forecast-head\{[^}]*flex-wrap:nowrap/);
    assert.doesNotMatch(html,/\.mf-period-presets:not\(\[hidden\]\)\{[^}]*flex:1 0 100%/);
    assert.doesNotMatch(html,/href="[^"]+\/\d+-days\//);
  }
  assert.match(city,/<title>Погода в Мелитополе.*14 дней/);
  assert.doesNotMatch(city,/<title>[^<]*30 дней/);
  assert.match(city,/class="mf-tomorrow-link" href="\/ru\/weather\/melitopol-701404\/tomorrow\/"/);
  assert.match(city,/id="periodControls">[^]*?<a class="mf-tomorrow-link" href="\/ru\/weather\/melitopol-701404\/tomorrow\/" data-day-offset="1"/);
  assert.equal((city.match(/data-day-offset="1"/g)||[]).length,1);
  assert.match(city,/Давление на уровне моря · \d{2}:\d{2}<\/div><div class="metric-val">15 мм рт\. ст\.<\/div>/);
  assert.match(city,/<time datetime="[^"]+">Послезавтра<\/time>/);
  for(const [q,lang,offset] of [
    ['погода в Мелитополе сегодня','ru',0],['погода в Мелитополе завтра','ru',1],['погода в Мелитополе на завтра','ru',1],['погода в Мелитополе послезавтра','ru',2],
    ['погода в Мелітополі післязавтра','uk',2],['Melitopol weather day after tomorrow','en',2],
    ['Wetter in Melitopol übermorgen','de',2],['weer in Melitopol overmorgen','nl',2]
  ]){
    assert.equal(searchDayOffset(q),offset,q);
    const results=(await (await get('/api/places?'+new URLSearchParams({q,lang}))).json()).results;
    assert.equal(results[0].id,701404,q);
    assert.equal(results[0].dayOffset,offset,q);
    assert.equal(results[0].href,'/'+lang+'/weather/melitopol-701404/');
  }
  assert.match(city,/rel="canonical" href="https:\/\/meteofact.ru\/ru\/weather\/melitopol-701404\/"/);
  for(const path of ['26-days/','46-days/','forecast/?days=26']){
    const redirect=await get(base+path,{redirect:'manual'});
    assert.equal(redirect.status,301);
    assert.equal(redirect.headers.get('location'),base);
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
  const suffixes=['tomorrow','day-after-tomorrow','7-days','14-days','30-days'];
  const pilotMap=await (await get('/sitemaps/home.xml')).text();
  const regularMap=await (await get('/sitemaps/ru-1.xml')).text();
  assert.ok(!regularMap.includes(base+'7-days/'),'pilot listed in only one sitemap');
  for(const [i,suffix] of suffixes.entries()){
    const path=base+suffix+'/';
    const response=await get(path,{redirect:'manual'});
    const html=await response.text();
    assert.equal(response.status,200,path);
    assert.equal(response.headers.get('x-robots-tag'),null,path);
    assert.ok(html.includes('rel="canonical" href="https://meteofact.ru'+path+'"'),path);
    assert.match(html,/<h1[^>]*><button[^>]*>Погода в Мелитополе на /);
    assert.ok(pilotMap.includes('https://meteofact.ru'+path),path);
    const boot=JSON.parse(html.match(/window\.mfPage=(\{[^\n]*?\});<\/script>/)[1]);
    if(i<2){
      assert.equal(boot.dayOffset,i+1);
      const hourList=html.split('id="hours">')[1].split('</section>')[0];
      assert.ok(hourList.includes('datetime="2026-12-'+(14+i)+'T00:00"'),path);
      assert.equal((hourList.match(/class="hour"/g)||[]).length,24,path);
    }else{
      const amount=[7,14,30][i-2];
      assert.equal(boot.days,amount);
      assert.equal((html.match(/class="day-row mf-day/g)||[]).length,amount,path);
      if(amount===30){
        assert.match(html,/class="rain">30 мм<\/span>/);
        assert.match(html,/id="periodStatus" role="status">После 14-го дня прогноз ориентировочный\./);
      }
    }
  }
  const intlCity=await get('/en/weather/melitopol-701404/7-days/',{redirect:'manual'});
  assert.equal(intlCity.status,200);
  assert.match(await intlCity.text(),/<title>Weather in Melitopol for 7 days/);
  const cityUk=await get('/uk/weather/melitopol-701404/day-after-tomorrow/');
  assert.equal(cityUk.status,200);
  assert.match(cityUk.headers.get('x-robots-tag'),/noindex/);
  assert.match(await cityUk.text(),/<title>Погода: Мелітополь на післязавтра/);
  const another='/ru/weather/mykolaiv-700569/7-days/';
  const otherCity=await get(another,{redirect:'manual'});
  assert.equal(otherCity.status,200);
  const otherHtml=await otherCity.text();
  assert.ok(otherHtml.includes('rel="canonical" href="https://meteofact.ru'+another+'"'));
  assert.equal((otherHtml.match(/class="day-row mf-day/g)||[]).length,7);
  const offCohort=await get('/ru/weather/melitopol-3/7-days/',{redirect:'manual'});
  assert.equal(offCohort.status,200);
  assert.match(offCohort.headers.get('x-robots-tag'),/noindex/);
  const afterCity=(await (await get('/sitemaps/ru-1.xml')).text());
  if(!otherCity.headers.has('x-robots-tag')){
    assert.ok(afterCity.includes(another));
    assert.ok(!afterCity.includes('/ru/weather/mykolaiv-700569/30-days/'),'no seasonal forecast warmed by sitemap');
  }
  assert.equal((await get('/ru/weather/missing-99999/tomorrow/')).status,404);

  assert.equal((await get('/api/forecast/extended?id=99999')).status,404);
  // Execute the exact browser data selection logic in isolation.
  const source=await (await get(assetPath)).text();
  const formatLogic=source.slice(source.indexOf('function formatPeriod('),source.indexOf('function periodControls('));
  const formatContext=createContext({Intl,mfLocale:()=> 'ru-RU'});
  runInContext(formatLogic,formatContext);
  for(const n of [7,14,26,30])assert.equal(runInContext('formatPeriod('+n+')',formatContext),n+' дней');
  const buttons=[7,14,30].map(days=>({dataset:{days},setAttribute(name,value){this[name]=value}}));
  const picker={dataset:{},hidden:true,setAttribute(name,value){this[name]=value},querySelectorAll:()=>buttons};
  const elements={periodPicker:picker,periodControls:{},periodLabel:{},periodStatus:{},periodRetry:{}};
  const labelContext=createContext({Intl,mfLocale:()=> 'uk-UA',mfT:s=>s,period:30,selected:0,
    extendedPending:false,extendedFailed:false,$:id=>elements[id],
    document:{querySelectorAll:s=>s.includes('data-days')?buttons:[]}});
  runInContext(source.slice(source.indexOf('function formatPeriod('),source.indexOf('function chooseDay('))+'\nperiodControls(Array(30));',labelContext);
  assert.deepEqual(buttons.map(b=>b.textContent),['7 днів','14 днів','30 днів']);
  assert.deepEqual(buttons.map(b=>b['aria-pressed']),['false','false','true']);
  assert.equal(elements.periodStatus.textContent,'После 14-го дня прогноз ориентировочный.');
  for(const available of [14,19]){
    labelContext.extendedFailed=available===14;
    runInContext('periodControls(Array('+available+'));',labelContext);
    assert.equal(elements.periodLabel.textContent,available+' днів');
    assert.match(elements.periodStatus.textContent,new RegExp('Доступно '+available+' из 30 дней'));
  }
  const logic=source.slice(source.indexOf('function periodDisplayRows('),source.indexOf('function resetExtended('));
  const short=(await (await get('/api/forecast?id=701404')).json()).data.daily;
  const long=(await (await get(extended)).json()).data.daily;
  const context=createContext({short,long});
  runInContext(logic,context);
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
  for(const [i,available] of [19,14].entries()){
    at(started+(i+3)*86400000);
    writeFileSync(clock+'.seasonal-days',String(available));
    const partial=await get(base+'30-days/');
    const html=await partial.text();
    assert.equal(partial.status,503);
    assert.match(partial.headers.get('x-robots-tag'),/noindex/);
    assert.equal((html.match(/class="day-row mf-day/g)||[]).length,available);
    assert.match(html,new RegExp('role="status">Доступно '+available+' из 30 дней\.'));
    assert.ok(!(await (await get('/sitemaps/home.xml')).text()).includes(base+'30-days/'));
  }
  console.log('Integration passed: inline period controls, seasonal cache and quota, redirects, canonical and sitemap;');
  console.log('Integration passed: widgets, cache and quota, regional search, SSR, backoff, sitemap and expiry');
} finally {
  await stop();
  rmSync(dir, {recursive:true,force:true});
}
