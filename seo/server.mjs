import { regionFor, russianRegion } from './regions.mjs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { setInterval } from 'node:timers';
import {
  LANGS, INDEX_LANGS, ORIGIN, E, parsePath, pathFor, nameFor, brandHome, prepareTemplates, renderPage, sitemapIndex, sitemap,
  searchTerms, countryName, directoryLabel, directoryLink, placeLabel,
} from './core.mjs';
import { russianOverview } from './overview.mjs';
import { publicationPlan } from './publication.mjs';
import { pilot, tomorrowData, nearestPilot, localDay } from './tomorrow.mjs';
import { parsePeriodRedirect } from './periods.mjs';
import { openCache } from './forecast-cache.mjs';
import { disambiguate, qualifiedPlaces } from './localities.mjs';
import { createPlaceSearch } from './place-search.mjs';
import { parseSearchIntent } from './search-intent.mjs';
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
const plan = publicationPlan(db, indexCeiling);
const byRank = db.prepare('SELECT * FROM places WHERE rank=?');
function roll(after, limit) {
  const batch = [];
  for (let slot = after + 1; slot <= Math.min(after + 12,limit); slot++) {
    const place = byRank.get(plan.original(slot));
    if (place) batch.push(place);
  }
  return batch;
}
const exact = db.prepare('SELECT id FROM aliases WHERE name=? ORDER BY population DESC,id LIMIT 8');
const prefix = db.prepare('SELECT DISTINCT id FROM (SELECT id FROM aliases WHERE name>? AND name<? ORDER BY name LIMIT 256) LIMIT 8');
const findPlaces = createPlaceSearch(db);
const cache = openCache(resolve(data, 'weather.sqlite'), fetch, Date.now, plan);
const catalogStat = statSync(catalog);
cache.useCatalog(catalogStat.mtimeMs);
let indexLimit = cache.cohort(indexFloor, indexCeiling);

const assets = new Map([
  ['app.js', 'application/javascript'], ['clock.js', 'application/javascript'], ['clock.css', 'text/css'],
  ['manifest.webmanifest', 'application/manifest+json'], ['icon-192.png', 'image/png'],
  ['favicon-32.png', 'image/png'], ['favicon-48.png', 'image/png'], ['favicon-96.png', 'image/png'],
  ['icon-512.png', 'image/png'], ['favicon.ico','image/x-icon'], ['sw.js', 'application/javascript'], ['widget.js', 'application/javascript'],
].map(([file, type]) => {
  const body = readFileSync(resolve(root,file));
  const version = createHash('sha256').update(body).digest('hex').slice(0,16);
  return ['/' + file, { type, body, version }];
}));
const versioned = path => path + '?v=' + assets.get(path).version;
const template = readFileSync(resolve(root, 'index.html'), 'utf8')
  .replace(/\/app\.js(?:\?v=[a-zA-Z0-9_-]+)?(?=['"])/g, versioned('/app.js'))
  .replace(/\/clock\.js(?:\?v=[a-zA-Z0-9_-]+)?(?=['"])/g, versioned('/clock.js'))
  .replace('href="/clock.css"', 'href="' + versioned('/clock.css') + '"')
  .replace('<meta charset="UTF-8">', '<meta charset="UTF-8"><link rel="preload" as="script" href="' + versioned('/app.js') + '">');
const templates = prepareTemplates(template);
const home = brandHome(template)
  .replace('<!-- MF_DIRECTORY -->', directoryLink('ru'))
  .replace('<!-- MF_WIDGET -->',widgetLink('ru'));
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
const pilotCities = getPlaces([...pilot.keys()].map(id => ({id})));
const pilotById = new Map(pilotCities.map(p => [p.id, p]));
function inPilot(place, lang) {
  return lang === 'ru' && pilot.has(place.id) && plan.rank(place.rank) <= indexLimit;
}
// Only retain validation metadata for the ten pilots. Check publication,
// the live SQLite version and the city's calendar even on a hit.
const verified = new Map();
function hasTomorrow(place) {
  if (!inPilot(place, 'ru')) return false;
  const stamp = cache.publishedVersion(place);
  if (!stamp) return false;
  const prior = verified.get(place.id);
  if (prior?.at === stamp.at && prior.expires === stamp.expires && prior.today === localDay(prior.zone)) return true;
  const forecast = cache.cached(place);
  if (!tomorrowData(forecast)) return false;
  verified.set(place.id, {at:forecast.at, expires:forecast.expires,
    today:forecast.data.daily.time[0], zone:forecast.data.timezone});
  return true;
}

// The catalogue is immutable for the life of this process. Fetch only slug
// fields in publication order, without one region join per city. Recheck
// membership and pilot readiness before reusing the last XML document.
const mapPlaces = db.prepare(`SELECT p.id,p.ascii_name,p.name
  FROM json_each(?) j JOIN places p ON p.id=j.value WHERE p.rank IS NOT NULL ORDER BY j.key`);
let lastMap;
function cityMap(lang, shard) {
  const members = cache.shard(shard, indexLimit);
  if (!members.length) return null;
  const ids = [], extra = [];
  for (const {id} of members) {
    ids.push(id);
    const place = lang === 'ru' && pilotById.get(id);
    if (place && hasTomorrow(place)) extra.push(pathFor(place,'ru') + 'tomorrow/');
  }
  const key = JSON.stringify(ids);
  const periods = extra.join(',');
  if (lastMap?.lang === lang && lastMap.key === key && lastMap.periods === periods) return lastMap.xml;
  const rows = mapPlaces.all(key);
  if (!rows.length) return null;
  const xml = sitemap(rows,lang,extra);
  lastMap = {lang,key,periods,xml};
  return xml;
}

function homePage() {
  const local = plan.markets.slice(0,4).flatMap(code => cache.regional(code,0,indexLimit,3));
  const cities = [...cache.popular(indexLimit,6), ...local];
  const places = getPlaces([...new Map(cities.map(row => [row.id,row])).values()]);
  if (!places.length) return home;
  const items = places.map(place => {
    const names = Object.fromEntries(LANGS.map(lang=>[lang,nameFor(place,lang)]));
    return '<li><a href="' + E(pathFor(place,'ru')) + '" data-names="' + E(JSON.stringify(names)) + '">' +
      E(names.ru) + '</a></li>';
  });
  return home.replace('<!-- MF_RELATED -->', '<details class="mf-related" id="mfPopular"><summary>Прогнозы для городов</summary><ul>' +
    items.join('') + '</ul></details>');
}
function searchWidgetPlaces(query, lang) {
  const terms = searchTerms(query);
  const hits = new Set(terms
    .flatMap(term => [qualifiedPlaces.get(term),...exact.all(term).map(({id})=>id)])
    .filter(Boolean));
  if (hits.size < 8) {
    for (const term of terms) {
      for (const { id } of prefix.all(term, term + '\u{10ffff}')) hits.add(id);
    }
  }
  return getPlaces([...hits].slice(0, 8).map(id => ({ id }))).map(place => placeResult(place, lang));
}
function placeResult(place, lang) {
  return {
    id: place.id, name: nameFor(place, lang), admin1: regionFor(place,lang), country: countryName(place.country, lang),
    ...(place.subregion && place.subregion !== place.region ? {admin2:place.subregion} : {}),
    latitude: place.latitude, longitude: place.longitude, href: pathFor(place, lang),
  };
}
function recoverLiteralCity(hints, lang) {
  const key = name => name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  const candidates = [];
  for (const hint of hints ?? []) {
    const literal = findPlaces(hint.city, lang, {literalOnly:true});
    const names = new Set(hint.city.split(/[,;()]/u).map(key));
    const places = literal.places.filter(place =>
      [place.name, place.ascii_name, place.name_ru, place.name_en, place.name_de, place.name_nl]
        .some(name => name && names.has(key(name))));
    if (places.length) candidates.push({hint, match:{...literal, places, ambiguous:places.length > 1}});
  }
  if (candidates.length < 2) return candidates[0];
  const places = new Map(candidates.flatMap(({match})=>match.places).map(place => [place.id, place]));
  return {
    hint:{city:candidates[0].hint.city, metric:null, conflicts:[...new Set(candidates.flatMap(({hint})=>hint.conflicts))],
      blocked:[...new Set(candidates.flatMap(({hint})=>hint.blocked))]},
    match:{...candidates[0].match, places:[...places.values()].slice(0,8), ambiguous:true, exact:false},
  };
}
function requestedFilters(parsed) {
  return Object.fromEntries(['days','dayOffset','weekday','metric']
    .filter(key=>parsed[key] != null).map(key=>[key,parsed[key]]));
}
async function searchForecast(query, lang) {
  const parsed = parseSearchIntent(query);
  // A full catalog name can contain a word that also describes the weather.
  const literal = parsed.recognized && (parsed.city || parsed.serviceMentioned) ? findPlaces(query, lang, {literalOnly:true}) : null;
  const isLiteral = Boolean(literal?.exact);
  const recovered = isLiteral ? null : recoverLiteralCity(parsed.literalCityHints, lang);
  const filters = recovered ? {...parsed, ...recovered.hint} : parsed;
  const city = isLiteral || !parsed.recognized ? query : filters.city;
  const conflicts = isLiteral ? [] : filters.conflicts;
  const blocked = isLiteral ? [] : filters.blocked;
  const intent = isLiteral ? {} : requestedFilters(filters);
  if (!city) {
    if (!Object.keys(intent).length && parsed.recognized && !conflicts.length && !blocked.length) intent.dayOffset = 0;
    return {results:[], intent, conflicts, blocked, cityRequested:false, ambiguous:false, exact:false};
  }

  const match = isLiteral ? literal : recovered?.match ?? findPlaces(city, lang, {suggest:parsed.recognized});
  let {ambiguous, exact} = match;
  // A standalone weather word may also be an exact city name, such as Rain.
  const currentIntent = recovered && !parsed.city ? requestedFilters(parsed) : null;
  if(currentIntent && !Object.keys(currentIntent).length && !blocked.length && !conflicts.length) currentIntent.dayOffset = 0;
  const chooseInterpretation = Boolean(currentIntent && Object.keys(currentIntent).length);
  if (chooseInterpretation) ambiguous = true;
  let results = match.places.map(place => placeResult(place, lang));
  // Keep the existing geocoder fallback for plain city and postal-code searches.
  // Natural-language queries are resolved locally and never sent to the provider.
  const fallback = !parsed.recognized && !match.issue && !ambiguous && searchTerms(query)[0];
  if (!results.length && fallback && fallback.length >= 3) {
    results = (await cache.geocode(fallback, lang))
      .filter(p => Number.isSafeInteger(p.id) && typeof p.name === 'string' &&
        Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
      .map(p => {
        const place = getPlace(p.id);
        return place ? placeResult(place, lang) : {
          id:p.id, name:p.name, latitude:p.latitude, longitude:p.longitude,
          country:p.country, admin1:p.admin1, href:null,
        };
      });
    ambiguous = results.length > 1;
    exact = results.length === 1;
  }
  const areas = match.areas.map(({code, region}) => ({
    code, region:lang === 'ru' ? russianRegion(code) || region : region, country:countryName(code.slice(0,2), lang),
  }));
  return {results:results.map(place => ({...place, ...intent})), intent, conflicts, blocked,
    cityRequested:true, ambiguous, exact, locationIssue:match.issue, areas,
    matchSource:match.places.length ? match.source : results.length ? 'geocoder' : null,
    ...(chooseInterpretation ? {currentIntent} : {})};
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
  let title = heading, links;
  if (code) {
    const country = code.toUpperCase(), regionPath = base + code + '/';
    title += ' · ' + countryName(country, lang);
    const rows = cache.regional(country, Number(page ?? 0), indexLimit, 101);
    if (!rows.length) return null;
    const items = rows.slice(0, 100);
    links = getPlaces(items).map(p => [pathFor(p, lang), placeLabel(p,lang)]);
    if (rows.length === 101) {
      const more = {ru:'Ещё города',en:'More cities',de:'Weitere Orte',nl:'Meer plaatsen',uk:'Ще міста',es:'Más ciudades',fr:'Plus de villes',pt:'Mais cidades'};
      links.push([regionPath + items.at(-1).rank + '/', more[lang]]);
    }
  } else {
    links = cache.countries(indexLimit).map(({ country }) => [base + country.toLowerCase() + '/', countryName(country, lang)]);
    if (!links.length) return null;
  }
  const anchor = ([href, label]) => '<a href="' + E(href) + '">' + E(label) + '</a>';
  const list = links.map(item => '<li>' + anchor(item) + '</li>').join('');
  return '<!doctype html><html lang="' + lang + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + E(title) + ' | Meteofact</title><style>body{font:1rem/1.65 system-ui;color:#172432;margin:2rem auto;max-width:48rem;padding:0 1rem}a{color:#165e97}h1{line-height:1.2}</style>' +
    '<main><nav>' + anchor(['/', 'Meteofact']) + (code ? ' · ' + anchor([base, heading]) : '') + '</nav><h1>' + E(title) +
    '</h1><ul>' + list + '</ul></main></html>';
}

const server = createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) return send(req, res, 405, TXT, 'Method not allowed', { Allow:'GET, HEAD' });
    const url = new URL(req.url, ORIGIN), path = url.pathname;
    if (/^www\.meteofact\.ru(?::\d+)?$/i.test(req.headers.host ?? '')) {
      const canonical = path === '/index.html' ? '/' : path;
      return send(req,res,301,TXT,'Moved',{Location:ORIGIN + canonical + url.search});
    }
    if (path === '/') return send(req, res, 200, HTML, homePage());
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
    if (path === '/sitemaps/home.xml') return send(req,res,200,XML,sitemap([],undefined,INDEX_LANGS.map(builderPath)));
    const map = path.match(/^\/sitemaps\/(ru|en|de|nl|uk|es|fr|pt)-([1-9]\d{0,3})\.xml$/);
    if (map && INDEX_LANGS.includes(map[1])) {
      const xml = cityMap(map[1],Number(map[2]));
      return xml ? send(req, res, 200, XML, xml) : send(req, res, 404, TXT, 'Not found', noindex);
    }
    if (path === '/widget/') return send(req,res,302,TXT,'Found',{Location:builderPath('en')});
    const builder = path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/widget\/$/);
    if (builder) {
      const id = url.searchParams.get('city');
      const place = (idPattern.test(id) ? getPlace(Number(id)) : null) || getPlace(701404);
      return place ? send(req,res,200,HTML,builderPage(builder[1],place,versioned('/widget.js')),{
        ...(INDEX_LANGS.includes(builder[1]) ? {} : noindex),
        'Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'",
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
        return send(req,res,503,HTML,framePage(place,options,null),{...iframeHeaders,'Retry-After':'60'});
      }
      const value = {body:framePage(place,options,forecast),until:Math.min(forecast.expires,Date.now()+60_000)};
      frameBodies.delete(path);
      if (frameBodies.size >= 256) frameBodies.delete(frameBodies.keys().next().value);
      frameBodies.set(path,value);
      return sendFrame(req,res,value);
    }
    if (path === '/api/widget/places') {
      if (!allowWidgetSearch()) return send(req,res,429,JSON_TYPE,'{}',retry);
      const lang = url.searchParams.get('lang'), q = url.searchParams.get('q')?.trim() ?? '';
      if (!LANGS.includes(lang) || q.length > 120 || q.length < 2) return send(req,res,400,JSON_TYPE,'{}',noindex);
      return send(req,res,200,JSON_TYPE,JSON.stringify({results:searchWidgetPlaces(q,lang)}),noindex);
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
      return send(req, res, 200, JSON_TYPE, JSON.stringify(await searchForecast(q, lang)), noindex);
    }
    if (path === '/api/forecast') {
      const place = forecastPlace(url.searchParams);
      if (!place) return send(req, res, 404, JSON_TYPE, '{}', noindex);
      const forecast = await cache.get(place);
      const result = forecast && url.searchParams.get('lang') === 'ru' ?
        {...forecast, data:{...forecast.data, overview:russianOverview(forecast.data)}} : forecast;
      return result ? send(req, res, 200, JSON_TYPE, JSON.stringify(result), noindex) :
        send(req, res, 503, JSON_TYPE, '{}', retry);
    }
    if (path === '/api/forecast/extended') {
      const place=forecastPlace(url.searchParams);
      if(!place)return send(req,res,404,JSON_TYPE,'{}',noindex);
      const forecast=await cache.seasonal(place,req.method==='HEAD');
      return forecast?send(req,res,200,JSON_TYPE,JSON.stringify(forecast),noindex):
        send(req,res,503,JSON_TYPE,'{}',retry);
    }
    // Keep legacy redirects for all periods and locales outside the active pilot.
    const period = parsePeriodRedirect(path, url.searchParams);
    const tomorrow = period?.id && period.filters.get('dayOffset') === '1' &&
      period.lang === 'ru' && pilot.has(period.id) && getPlace(period.id);
    const landing = tomorrow && inPilot(tomorrow, period.lang);
    if (period && !landing) {
      const {id, lang, filters, query} = period;
      const place = id ? getPlace(id) : null;
      if (id && !place) return send(req,res,404,TXT,'Not found',noindex);
      const target = place ? pathFor(place, lang) : '/';
      return send(req,res,301,TXT,'Moved',{
        Location:target + (query.size ? '?' + query : '') + (filters.size ? '#' + filters : ''),
      });
    }
    const route = landing ? period : parsePath(path);
    if (route) {
      const place = landing ? tomorrow : getPlace(route.id);
      if (!place) return send(req, res, 404, TXT, 'Not found', noindex);
      const canonical = pathFor(place, route.lang) + (landing ? 'tomorrow/' : '');
      if (path !== canonical) return send(req, res, 301, TXT, 'Moved', { Location:canonical + url.search });
      const forecast = landing && req.method === 'HEAD' ? cache.cached(place) : await cache.get(place);
      const fresh = forecast?.expires > Date.now() ? forecast : null;
      const eligible = INDEX_LANGS.includes(route.lang) && plan.rank(place.rank) <= indexLimit && (fresh || cache.recentlyReady(place.id));
      const day = inPilot(place,route.lang) && tomorrowData(fresh);
      if (landing && !day) return send(req,res,503,TXT,'Temporarily unavailable',retry);
      const context = day ? {day, landing, nearby:nearestPilot(place,pilotCities,hasTomorrow)} : null;
      const related = fresh && eligible && /^[A-Z]{2}$/.test(place.country) ?
        getPlaces(cache.regional(place.country, 0, indexLimit, 7)).filter(item => item.id !== place.id).slice(0,6) : [];
      const body = renderPage(templates, place, route.lang, fresh, eligible, related, context)
        .replace('<!-- MF_WIDGET -->',widgetLink(route.lang,place.id));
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
    let rows = roll(cursor, indexLimit);
    if (!rows.length) rows = roll(0, indexLimit);
    const due = getPlaces(cache.due(indexLimit,4));
    const batch = [...new Map([...due,...rows].map(place=>[place.id,place])).values()];
    for (let i = 0; i < batch.length; i += 2) {
      await Promise.all(batch.slice(i, i + 2).map(place => cache.get(place, true)));
    }
    if (rows.length) cache.saveCursor(plan.rank(rows.at(-1).rank));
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
