import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { setInterval } from 'node:timers';
import {
  LANGS, INDEX_LANGS, ORIGIN, E, parsePath, pathFor, nameFor, brandHome, prepareTemplates, renderPage, sitemapIndex, sitemap, parsePeriodPage, periodPagePaths, periodLandingPaths, renderPeriodLanding, tomorrowLink,
  searchTerms, searchDays, searchDayOffset, searchLanding, countryName, directoryLabel, footerSources,
} from './core.mjs';
import { parsePeriod, periodRows } from './periods.mjs';
import { openCache } from './forecast-cache.mjs';
import { disambiguate, qualifiedPlaces } from './localities.mjs';
import { builderPage, builderPath, framePage, parseFrame, widgetLink } from './widget.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = resolve(process.env.MF_DATA || '/var/lib/meteofact');
const catalog = resolve(process.env.MF_CATALOG || resolve(data, 'places.sqlite'));
const indexFloor = Number(process.env.MF_INDEX_LIMIT ?? 40);
const indexCeiling = Number(process.env.MF_INDEX_MAX ?? indexFloor);
if (![indexFloor, indexCeiling].every(i => Number.isSafeInteger(i) && i >= 0 && i <= 10_000_000) || indexFloor > indexCeiling || (!indexFloor && indexCeiling)) {
  throw Error('Require 0 <= MF_INDEX_LIMIT <= MF_INDEX_MAX <= 10000000; a zero floor disables rollout');
}
mkdirSync(data, { recursive: true });
const db = new DatabaseSync(catalog, { readOnly: true });
const join = 'places p LEFT JOIN regions r ON r.code=p.country||\'.\'||p.admin1';
const byId = db.prepare(`SELECT p.*,r.name AS region FROM ${join} WHERE p.id=? AND p.rank IS NOT NULL`);
const getPlace = id => disambiguate(byId.get(id));
const roll = db.prepare('SELECT * FROM places WHERE rank BETWEEN ? AND ? ORDER BY rank LIMIT 12');
const exact = db.prepare('SELECT id FROM aliases WHERE name=? ORDER BY population DESC,id LIMIT 8');
const prefix = db.prepare('SELECT DISTINCT id FROM (SELECT id FROM aliases WHERE name>? AND name<? ORDER BY name LIMIT 256) LIMIT 8');
const cache = openCache(resolve(data, 'weather.sqlite'));
const catalogStat = statSync(catalog);
cache.useCatalog(catalogStat.mtimeMs);
let indexLimit = cache.cohort(indexFloor, indexCeiling);

const assets = new Map([
  ['subpages.css', 'text/css'], ['season.js', 'application/javascript'], ['season.css', 'text/css'], ['app.js', 'application/javascript'], ['clock.js', 'application/javascript'], ['clock.css', 'text/css'],
  ['manifest.webmanifest', 'application/manifest+json'], ['icon-192.png', 'image/png'],
  ['icon-512.png', 'image/png'], ['favicon.ico','image/x-icon'], ['sw.js', 'application/javascript'], ['widget.js', 'application/javascript'],
].map(([file, type]) => {
  const body = readFileSync(resolve(root,file));
  const version = createHash('sha256').update(body).digest('hex').slice(0,16);
  return ['/' + file, { type, body, version }];
}));
const versioned = path => path + '?v=' + assets.get(path).version;
const seasonHead = '<link rel="stylesheet" href="' + versioned('/season.css') +
  '"><script src="' + versioned('/season.js') + '" defer></script>';
const subpageHead = '<link rel="stylesheet" href="' + versioned('/subpages.css') + '">';
const template = readFileSync(resolve(root, 'index.html'), 'utf8')
  .replace(/\/app\.js(?:\?v=[a-zA-Z0-9_-]+)?(?=['"])/g, versioned('/app.js'))
  .replace(/\/clock\.js(?:\?v=[a-zA-Z0-9_-]+)?(?=['"])/g, versioned('/clock.js'))
  .replace("'/season.js'", "'" + versioned('/season.js') + "'")
  .replace('href="/season.css"', 'href="' + versioned('/season.css') + '"')
  .replace('href="/clock.css"', 'href="' + versioned('/clock.css') + '"')
  .replace('<meta charset="UTF-8">', '<meta charset="UTF-8">' +
    ['/season.js','/app.js'].map(path => '<link rel="preload" as="script" href="' + versioned(path) + '">').join(''));
const seasonalBrand = template.match(/<div class="brand">(<svg[\s\S]*?<\/svg>)meteofact\.ru<\/div>/)?.[1] || '';
const templates = prepareTemplates(template);
// Keep the widget code recoverable, but do not serve it unless explicitly enabled.
const widgetsEnabled = process.env.MF_WIDGETS_ENABLED === '1';
const widgetFooter = (lang,id) => widgetsEnabled ? widgetLink(lang,id) : '';
const home = brandHome(template)
  .replace('<!-- MF_DIRECTORY -->', footerSources)
  .replace('<!-- MF_WIDGET -->',widgetFooter('ru'));
let release = '';
try {
  release = readFileSync(resolve(root, '.mf-release'), 'utf8').trim();
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const healthHeaders = /^[a-f0-9]{40}$/.test(release) ? { 'X-Meteofact-Release':release } : {};
const HTML = 'text/html; charset=utf-8', TXT = 'text/plain; charset=utf-8', XML = 'application/xml; charset=utf-8';
const JSON_TYPE = 'application/json; charset=utf-8';
const noindex = { 'X-Robots-Tag': 'noindex, follow' };
const retry = { 'Retry-After': '60', ...noindex };
const idPattern = /^[1-9][0-9]{0,11}$/;
const iframeHeaders = {
  ...noindex,
  'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors *",
  'Referrer-Policy':'no-referrer',
};
const frameBodies = new Map();
function limiter(capacity, perSecond) {
  let tokens = capacity, time = Date.now();
  return () => {
    const now = Date.now();
    tokens = Math.min(capacity,tokens + Math.max(0,now-time)*perSecond/1000);
    time = now;
    if (tokens < 1) return false;
    tokens--;
    return true;
  };
}
const allowFrame = limiter(100,20);
const allowWidgetSearch = limiter(40,10);
function sendFrame(req,res,value) {
  const remaining = Math.floor((value.until-Date.now())/1000);
  return send(req,res,200,HTML,value.body,{
    ...iframeHeaders,'Cache-Control':remaining > 0 ? 'public,max-age=' + remaining + ',must-revalidate' : 'no-store',
  });
}

function send(req, res, status, type, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', ...headers });
  res.end(req.method === 'HEAD' ? undefined : body);
}
function getPlaces(rows) {
  return rows.map(({ id }) => getPlace(id)).filter(Boolean);
}
// Allow direct links for all catalog cities, but grow indexable variants slowly.
const initialPeriodCities = [701404,524901]; // Melitopol pilot and Moscow.
const eligiblePeriodCity = place => initialPeriodCities.includes(place.id) ||
  (place.rank > 0 && place.rank <= Math.min(20,indexLimit));
function periodSitemapPaths(place,lang='ru') {
  if(!place || !eligiblePeriodCity(place) || !cache.recentlyReady(place.id))return [];
  const short=cache.cached(place);
  const monthly=short?.expires>Date.now()&&!!periodRows(short,cache.cachedSeasonal(place),30);
  return periodPagePaths(place,monthly,lang);
}
const homepage = home
  .replace('<main class="wrap" id="main">','<main class="wrap mf-home" id="main">')
  .replace(/<!-- MF_TOMORROW --><button type="button" data-day-offset="1" aria-pressed="false">[^<]*<\/button>/,tomorrowLink('ru'))
  .replace('id="periodControls" hidden>','id="periodControls">');
function homePage() {
  const places = getPlaces(cache.popular(indexLimit,6));
  if (!places.length) return homepage;
  const items = places.map(place => {
    const names = Object.fromEntries(LANGS.map(lang=>[lang,nameFor(place,lang)]));
    return '<li><a href="' + E(pathFor(place,'ru')) + '" data-names="' + E(JSON.stringify(names)) + '">' +
      E(names.ru) + '</a></li>';
  });
  return homepage.replace('<!-- MF_RELATED -->', '<details class="mf-related" id="mfPopular"><summary>Прогнозы для городов</summary><ul>' +
    items.join('') + '</ul></details>');
}
function search(query, lang) {
  const terms = searchTerms(query);
  const hits = new Set(terms
    .flatMap(term => [qualifiedPlaces.get(term),...exact.all(term).map(({id})=>id)])
    .filter(Boolean));
  if (hits.size < 8) {
    for (const term of terms) {
      for (const { id } of prefix.all(term, term + '\u{10ffff}')) hits.add(id);
    }
  }
  return getPlaces([...hits].slice(0, 8).map(id => ({ id }))).map(place => ({
    id: place.id, name: nameFor(place, lang), admin1: place.region, country: countryName(place.country, lang),
    latitude: place.latitude, longitude: place.longitude, href: pathFor(place, lang),
  }));
}
function forecastPlace(query) {
  if (query.has('id')) {
    const id = query.get('id');
    return idPattern.test(id) ? getPlace(Number(id)) : undefined;
  }
  const lat = query.get('latitude'), lon = query.get('longitude');
  const decimal = /^-?\d{1,3}(?:\.\d{1,8})?$/;
  return decimal.test(lat) && decimal.test(lon) && Math.abs(+lat) <= 90 && Math.abs(+lon) <= 180 ?
    { latitude: +lat, longitude: +lon } : undefined;
}
function directory(path) {
  const route = path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/places\/(?:([a-z]{2})\/(?:([1-9][0-9]{0,7})\/)?)?$/);
  if (!route) return null;
  const [, lang, code, page] = route;
  const base = '/' + lang + '/places/', heading = directoryLabel[lang];
  let title = heading, links, next;
  if (code) {
    const country = code.toUpperCase(), regionPath = base + code + '/';
    title += ' · ' + countryName(country, lang);
    const rows = cache.regional(country, Number(page ?? 0), indexLimit, 101);
    if (!rows.length) return null;
    const items = rows.slice(0, 100);
    links = getPlaces(items).map(p => [pathFor(p, lang), nameFor(p, lang), p.region]);
    if (rows.length === 101) {
      const more = {ru:'Ещё города',en:'More cities',de:'Weitere Orte',nl:'Meer plaatsen',uk:'Ще міста',es:'Más ciudades',fr:'Plus de villes',pt:'Mais cidades'};
      next = [regionPath + items.at(-1).rank + '/', more[lang]];
    }
  } else {
    links = cache.countries(indexLimit).map(({ country }) => [base + country.toLowerCase() + '/', countryName(country, lang)]);
    if (!links.length) return null;
  }
  const anchor = ([href,label,extra]) => '<a href="' + E(href) + '"><span class="mf-catalog-label">' + E(label) +
    (extra?'<small>'+E(extra)+'</small>':'') + '</span><span class="mf-chevron" aria-hidden="true">›</span></a>';
  const list = links.map(item => '<li>' + anchor(item) + '</li>').join('');
  const nav = widgetFooter(lang);
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + E(title) + ' | Meteofact</title><link rel="icon" href="/favicon.ico">' + seasonHead + subpageHead +
    '</head><body class="mf-subpage"><main class="mf-page-shell"><header class="mf-page-bar"><a class="brand" href="/">' +
    seasonalBrand + 'meteofact.ru</a></header>' + (code?'<a class="mf-back" href="'+E(base)+'"><span aria-hidden="true">‹</span>'+E(heading)+'</a>':'') +
    '<h1 class="mf-page-title">' + E(code?countryName(code.toUpperCase(),lang):heading) + '</h1><ul class="mf-catalog-list">' + list + '</ul>' +
    (next?'<div class="mf-catalog-more">'+anchor(next)+'</div>':'') + (nav?'<footer class="mf-page-nav">' + nav + '</footer>':'') + '</main></body></html>';
}

const server = createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) return send(req, res, 405, TXT, 'Method not allowed', { Allow:'GET, HEAD' });
    const url = new URL(req.url, ORIGIN), path = url.pathname;
    if (/^www\.meteofact\.ru(?::\d+)?$/i.test(req.headers.host ?? '')) {
      const canonical = path === '/index.html' ? '/' : path;
      return send(req,res,301,TXT,'Moved',{Location:ORIGIN + canonical + url.search});
    }
    if (!widgetsEnabled && (path === '/widget.js' || /^\/(?:[a-z]{2}\/)?widget\/?$/.test(path) ||
      /^\/embed\/weather(?:\/|$)/.test(path) || /^\/api\/widget(?:\/|$)/.test(path))) {
      return send(req,res,410,TXT,'Weather widgets are no longer available.',noindex);
    }
    if (path === '/') return send(req, res, 200, HTML, homePage());
    const landing=path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/weather\/(tomorrow|day-after-tomorrow|7-days|14-days|30-days)(\/?)$/);
    if(landing){
      if(!landing[3])return send(req,res,301,TXT,'Moved',{Location:path+'/'+url.search});
      const [,lang,slug]=landing;
      const ids=[...new Set([524901,498817,701404,...cache.popular(indexLimit,6).map(p=>p.id)])];
      return send(req,res,200,HTML,renderPeriodLanding(lang==='ru'?home:brandHome(templates.pages[lang]).replace('<!-- MF_DIRECTORY -->',footerSources).replace('<!-- MF_WIDGET -->',widgetFooter(lang)),slug,ids.map(getPlace).filter(Boolean).slice(0,6),lang,subpageHead));
    }
    if (path === '/index.html') return send(req,res,301,TXT,'Moved',{Location:'/' + url.search});
    if (/^\/(?:ru|en|de|nl|uk|es|fr|pt)\/widget$/.test(path) || path === '/widget') {
      return send(req,res,301,TXT,'Moved',{Location:path + '/' + url.search});
    }
    if (path === '/healthz') return send(req, res, 200, TXT, 'ok\n', { ...noindex, ...healthHeaders });
    const asset = assets.get(path);
    if (asset) {
      const current = url.searchParams.get('v') === asset.version;
      const tag = 'W/"' + asset.version + '"';
      const headers = { ETag:tag, 'Cache-Control':path === '/sw.js' ? 'no-cache' :
        current ? 'public,max-age=31536000,immutable' : /\.(?:js|css)$/.test(path) ? 'no-cache' : 'public,max-age=300' };
      if (req.headers['if-none-match']?.split(',').map(x => x.trim()).some(x => x === tag || x === '*')) {
        return send(req, res, 304, asset.type, '', headers);
      }
      return send(req, res, 200, asset.type, asset.body, headers);
    }
    if (path === '/robots.txt') return send(req, res, 200, TXT, 'User-agent: *\nAllow: /\nSitemap: ' + ORIGIN + '/sitemap.xml\n');
    if (path === '/sitemap.xml') return send(req, res, 200, XML, sitemapIndex(cache.shards(indexLimit)));
    if (path === '/sitemaps/home.xml') return send(req,res,200,XML,sitemap([],undefined,[...(widgetsEnabled ? INDEX_LANGS.map(builderPath) : []),...periodLandingPaths(),...initialPeriodCities.flatMap(id=>INDEX_LANGS.flatMap(lang=>periodSitemapPaths(getPlace(id),lang)))]));
    const map = path.match(/^\/sitemaps\/(ru|en|de|nl|uk|es|fr|pt)-([1-9]\d{0,3})\.xml$/);
    if (map && INDEX_LANGS.includes(map[1])) {
      const rows = getPlaces(cache.shard(Number(map[2]), indexLimit));
      const extra=rows.filter(p=>!initialPeriodCities.includes(p.id)).flatMap(p=>periodSitemapPaths(p,map[1]));
      return rows.length ? send(req, res, 200, XML, sitemap(rows, map[1], extra)) : send(req, res, 404, TXT, 'Not found', noindex);
    }
    if (path === '/widget/') return send(req,res,302,TXT,'Found',{Location:builderPath('en')});
    const builder = path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/widget\/$/);
    if (builder) {
      const id = url.searchParams.get('city');
      const place = (idPattern.test(id) ? getPlace(Number(id)) : null) || getPlace(701404);
      return place ? send(req,res,200,HTML,builderPage(builder[1],place,versioned('/widget.js'),seasonHead,seasonalBrand,subpageHead),{
        ...(INDEX_LANGS.includes(builder[1]) ? {} : noindex),
        'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'",
      }) : send(req,res,503,TXT,'Temporarily unavailable',retry);
    }
    if (path.startsWith('/embed/weather/')) {
      if (!allowFrame()) return send(req,res,429,TXT,'Please retry later',{...iframeHeaders,'Retry-After':'60'});
      const options = parseFrame(path), place = options && getPlace(options.id);
      if (!place) return send(req,res,404,TXT,'Not found',iframeHeaders);
      const entry = frameBodies.get(path);
      if (entry?.until > Date.now()) return sendFrame(req,res,entry);
      const forecast = req.method === 'HEAD' ? cache.cached(place) : await cache.widget(place);
      if (!forecast || forecast.expires <= Date.now()) {
        return send(req,res,503,HTML,framePage(place,options,null,seasonalBrand),{...iframeHeaders,'Retry-After':'60'});
      }
      const value = {body:framePage(place,options,forecast,seasonalBrand),until:Math.min(forecast.expires,Date.now()+60_000)};
      frameBodies.delete(path);
      if (frameBodies.size >= 256) frameBodies.delete(frameBodies.keys().next().value);
      frameBodies.set(path,value);
      return sendFrame(req,res,value);
    }
    if (path === '/api/widget/places') {
      if (!allowWidgetSearch()) return send(req,res,429,JSON_TYPE,'{}',retry);
      const lang = url.searchParams.get('lang'), q = url.searchParams.get('q')?.trim() ?? '';
      if (!LANGS.includes(lang) || q.length > 120 || q.length < 2) return send(req,res,400,JSON_TYPE,'{}',noindex);
      return send(req,res,200,JSON_TYPE,JSON.stringify({results:search(q,lang)}),noindex);
    }
    const proof = path.match(/^\/(google[a-f0-9]{8,64}\.html|yandex_[a-f0-9]{8,64}\.html|BingSiteAuth\.xml)$/);
    if (proof) {
      try {
        const file = resolve(data, 'verification', proof[1]);
        if (statSync(file).size <= 16384) {
          return send(req, res, 200, path.endsWith('.xml') ? XML : HTML, readFileSync(file), noindex);
        }
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    if (path === '/api/places') {
      const lang = url.searchParams.get('lang'), q = url.searchParams.get('q')?.trim() ?? '';
      if (!LANGS.includes(lang) || q.length > 120 || q.length < 2) return send(req, res, 400, JSON_TYPE, '{}', noindex);
      const landing=searchLanding(q,lang);
      if(landing)return send(req,res,200,JSON_TYPE,JSON.stringify({results:[],landing}),noindex);
      let results = search(q, lang);
      if (!results.length && q.length >= 3 && searchTerms(q).length) {
        results = (await cache.geocode(searchTerms(q)[0], lang))
          .filter(p => Number.isSafeInteger(p.id) && typeof p.name === 'string' &&
            Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
          .map(p => {
            const place = getPlace(p.id);
            return { id:p.id, name:p.name, latitude:p.latitude, longitude:p.longitude,
              country:p.country, admin1:p.admin1, href:place ? pathFor(place, lang) : null };
          });
      }
      const days=searchDays(q);
      if(days)results=results.map(result=>({...result,days}));
      const dayOffset=searchDayOffset(q);
      if(dayOffset!==null)results=results.map(result=>({...result,dayOffset}));
      return send(req, res, 200, JSON_TYPE, JSON.stringify({ results }), noindex);
    }
    if (path === '/api/forecast') {
      const place = forecastPlace(url.searchParams);
      if (!place) return send(req, res, 404, JSON_TYPE, '{}', noindex);
      const forecast = await cache.get(place);
      return forecast ? send(req, res, 200, JSON_TYPE, JSON.stringify(forecast), noindex) :
        send(req, res, 503, JSON_TYPE, '{}', retry);
    }
    if (path === '/api/forecast/extended') {
      const place=forecastPlace(url.searchParams);
      if(!place)return send(req,res,404,JSON_TYPE,'{}',noindex);
      const forecast=await cache.seasonal(place,req.method==='HEAD');
      return forecast?send(req,res,200,JSON_TYPE,JSON.stringify(forecast),noindex):
        send(req,res,503,JSON_TYPE,'{}',retry);
    }
    const periodPage = parsePeriodPage(path);
    if(periodPage){
      const {id,slug,lang}=periodPage;
      const place=getPlace(id);
      if(!place)return send(req,res,404,TXT,'Not found',noindex);
      const target=pathFor(place,lang)+slug+'/';
      if(path!==target)return send(req,res,301,TXT,'Moved',{Location:target+url.search});
      const forecast=await cache.get(place);
      const fresh=forecast?.expires>Date.now()?forecast:null;
      const extended=fresh&&slug==='30-days'?await cache.seasonal(place,req.method==='HEAD'):null;
      const ready=!!fresh&&(slug!=='30-days'||!!periodRows(fresh,extended,30));
      const eligible=ready&&INDEX_LANGS.includes(lang)&&eligiblePeriodCity(place);
      const body=renderPage(templates,place,lang,fresh,eligible,[],{slug,extended})
        .replace('<!-- MF_WIDGET -->',widgetFooter(lang,place.id));
      return send(req,res,ready?200:503,HTML,body,ready?(eligible?{}:noindex):retry);
    }
    // Other previously published period URLs still consolidate into the city page.
    const period = parsePeriod(path);
    if (period) {
      const place=getPlace(period.id);
      if(!place)return send(req,res,404,TXT,'Not found',noindex);
      return send(req,res,301,TXT,'Moved',{Location:pathFor(place,period.lang)});
    }
    const route = parsePath(path);
    if (route) {
      const place = getPlace(route.id);
      if (!place) return send(req, res, 404, TXT, 'Not found', noindex);
      const canonical = pathFor(place, route.lang);
      if (path !== canonical) return send(req, res, 301, TXT, 'Moved', { Location:canonical + url.search });
      const forecast = await cache.get(place);
      const fresh = forecast?.expires > Date.now() ? forecast : null;
      const eligible = INDEX_LANGS.includes(route.lang) && place.rank <= indexLimit && (fresh || cache.recentlyReady(place.id));
      const related = fresh && eligible && /^[A-Z]{2}$/.test(place.country) ?
        getPlaces(cache.regional(place.country, 0, indexLimit, 7)).filter(item => item.id !== place.id).slice(0,6) : [];
      const body = renderPage(templates, place, route.lang, fresh, eligible, related)
        .replace('<!-- MF_WIDGET -->',widgetFooter(route.lang,place.id));
      const headers = eligible ? {} : {...noindex};
      if (!fresh) headers['Retry-After'] = '60';
      return send(req, res, fresh ? 200 : 503, HTML, body, headers);
    }
    const region = directory(path);
    if (region) return send(req, res, 200, HTML, region, noindex);
    return send(req, res, 404, TXT, 'Not found', noindex);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) send(req, res, 503, TXT, 'Temporarily unavailable', retry);
  }
});
server.requestTimeout = 15000;
const host = process.env.MF_HOST || '127.0.0.1';
const port = Number(process.env.PORT ?? 8787);
server.listen(port, host, () => console.log('Meteofact listening on %s:%d', host, server.address().port));

let warming = false;
async function warm() {
  if (warming) return;
  warming = true;
  try {
    indexLimit = cache.cohort(indexFloor, indexCeiling);
    const cursor = cache.cursor();
    let rows = roll.all(cursor + 1, indexLimit);
    if (!rows.length) rows = roll.all(1, indexLimit);
    const due = getPlaces(cache.due(indexLimit,4));
    const batch = [...new Map([...due,...rows].map(place=>[place.id,place])).values()];
    for (let i = 0; i < batch.length; i += 2) {
      await Promise.all(batch.slice(i, i + 2).map(place => cache.get(place, true)));
    }
    if (rows.length) cache.saveCursor(rows.at(-1).rank);
  } catch (error) {
    console.error('Forecast refresh:', error);
  } finally {
    warming = false;
  }
}
setInterval(() => {
  try {
    cache.purge();
  } catch (error) {
    console.error('Cache cleanup:', error);
  }
}, 60000).unref();
if (indexLimit && process.env.MF_BACKGROUND !== '0') {
  setInterval(warm, 60000).unref();
  void warm();
}
