import { russianRegion } from './regions.mjs';
import { LANGS, countryName, searchTerms } from './core.mjs';
import { disambiguate, qualifiedPlaces } from './localities.mjs';

const limit = 8;
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/ё/g, 'е')
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const fold = value => value.normalize('NFKD').replace(/(\p{Script=Latin})\p{M}+/gu, '$1').normalize('NFC')
  .replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/ł/g, 'l');

const cyrillic = {
  а:'a', б:'b', в:'v', г:'g', ґ:'g', д:'d', е:'e', є:'ie', ж:'zh', з:'z',
  и:'i', і:'i', ї:'i', й:'i', к:'k', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r',
  с:'s', т:'t', у:'u', ф:'f', х:'kh', ц:'ts', ч:'ch', ш:'sh', щ:'shch',
  ъ:'', ы:'y', ь:'', э:'e', ю:'yu', я:'ya',
};
const latin = {
  shch:'щ', zh:'ж', kh:'х', ts:'ц', ch:'ч', sh:'ш', ya:'я', yu:'ю', ye:'е', yo:'е',
  a:'а', b:'б', c:'к', d:'д', e:'е', f:'ф', g:'г', h:'х', i:'и', j:'й',
  k:'к', l:'л', m:'м', n:'н', o:'о', p:'п', q:'к', r:'р', s:'с', t:'т',
  u:'у', v:'в', w:'в', x:'кс', y:'й', z:'з',
};
const toLatin = (name, ukrainian) => name.replace(/\p{Script=Cyrillic}/gu, letter =>
  ukrainian && letter === 'и' ? 'y' : cyrillic[letter] ?? letter);
const toCyrillic = name => fold(name).replace(/shch|zh|kh|ts|ch|sh|ya|yu|ye|yo|[a-z]/g, letter => latin[letter]);

const caseEndings = [
  [/(?:ых|их)$/, ['ые', 'ие']],
  [/ах$/, ['ы', 'и', 'а']],
  [/ях$/, ['и', 'я']],
  [/(?<=[бвгджзклмнпрстфхцчшщ])ле$/, ['ел']],
  [/(?<=[бвгджзклмнпрстфхцчшщ])ке$/, ['ок']],
  [/нем$/, ['ний']],
  [/ові$|еві$|єві$/, ['ів', 'їв', 'ов', 'ев']],
  [/ыми$|ими$/, ['ый', 'ий', 'ые', 'ие']],
  [/ого$|ому$|ої$|ій$/, ['ий', 'ый', 'ой', 'ая', 'яя', 'а']],
  [/ском$|скому$/, ['ский', 'ское']],
  [/ой$|ою$|ій$|ею$/, ['а', 'я', 'ь']],
  [/ей$|ея$/, ['я', 'ей']],
  [/ом$|ім$|ем$/, ['', 'ь', 'ый', 'ий', 'ое']],
  [/ї$|і$|е$/, ['', 'а', 'я', 'ь', 'й', 'о']],
  [/ы$|и$|у$|ю$|а$|я$/, ['', 'а', 'я', 'ь']],
];
function caseForms(name) {
  const words = name.split(' ');
  let variants = [name];
  for (const [index, word] of words.entries()) {
    if (!/^[\p{Script=Cyrillic}]{3,}$/u.test(word)) continue;
    const forms = new Set(caseEndings.flatMap(([end, replacements]) =>
      end.test(word) ? replacements.map(replacement => word.replace(end, replacement)) : []));
    // Avoid exhausting the combination budget on identical variants.
    forms.delete(word);
    const extra = [];
    for (const variant of variants) {
      for (const form of forms) {
        const parts = variant.split(' ');
        parts[index] = form;
        extra.push(parts.join(' '));
      }
    }
    variants = [...new Set([...variants, ...extra])].slice(0, 96);
  }
  return variants;
}

function nativeCaseForms(name) {
  return /\p{Script=Cyrillic}/u.test(name) ? [...new Set([...searchTerms(name), ...caseForms(name)])] : [];
}

function transliterations(name) {
  if (!/\p{Script=Cyrillic}/u.test(name)) {
    const transliterated = toCyrillic(name);
    return [...new Set([...searchTerms(transliterated), ...caseForms(transliterated)])];
  }
  return nativeCaseForms(name).flatMap(form => [toLatin(form, false), toLatin(form, true)]);
}

// Generate one edit and test indexed alias keys. The alphabet and length cap
// keep the work independent of the number of settlements in the catalog.
function nearby(name) {
  const word = Array.from(fold(name));
  if (word.length < 4 || word.length > 36) return [];
  const alphabet = Array.from(/\p{Script=Cyrillic}/u.test(name) ?
    'абвгґдеєжзиіїйклмнопрстуфхцчшщъыьэюя ' : 'abcdefghijklmnopqrstuvwxyz ');
  const variants = new Set();
  for (let i = 0; i <= word.length; i++) {
    const before = word.slice(0, i).join(''), after = word.slice(i + 1).join('');
    if (i < word.length) variants.add(before + after);
    if (i + 1 < word.length) variants.add(before + word[i + 1] + word[i] + word.slice(i + 2).join(''));
    for (const letter of alphabet) {
      variants.add(before + letter + (word[i] ?? '') + after);
      if (i < word.length) variants.add(before + letter + after);
    }
  }
  variants.delete(word.join(''));
  return [...variants].filter(variant => variant === variant.trim() && !variant.includes('  '));
}

const countries = new Map();
function addArea(map, label, code) {
  const key = fold(normalize(label));
  if (!key) return;
  const codes = map.get(key) ?? new Set();
  codes.add(code);
  map.set(key, codes);
}
for (const first of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  for (const last of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const code = first + last;
    for (const lang of LANGS) {
      const name = countryName(code, lang);
      if (name !== code) {
        addArea(countries, name, code);
        addArea(countries, code, code);
      }
    }
  }
}
for (const [code, names] of Object.entries({
  GB:['UK', 'Great Britain', 'Великобритании', 'Соединённое Королевство'],
  US:['USA', 'U.S.A.', 'United States of America', 'США', 'Соединённые Штаты Америки'],
  RU:['РФ', 'Российская Федерация', 'России'], UA:['Украине', 'Україні', 'України'],
  NL:['Holland', 'Голландия', 'Нидерландах'], DE:['Deutschland', 'Германии', 'Німеччині'],
  FR:['Франции', 'Франції'], CA:['Канаде', 'Канаді'], ES:['Испании', 'Іспанії'],
  BR:['Бразилии', 'Бразилії'], PT:['Португалии', 'Португалії'], MM:['Myanmar', 'Burma', 'Birma', 'Бирма', 'Бірма'],
})) for (const name of names) addArea(countries, name, code);

function combineAreas(first, second) {
  if (!first.size || !second.size) return new Set();
  return new Set([
    ...[...first].filter(code => [...second].some(area => withinArea(code, area))),
    ...[...second].filter(code => [...first].some(area => withinArea(code, area))),
  ]);
}

const areaConnector = /^(?:in|im|bei|en|de|du|des|del|of|dans|em|no|na|do|da|в|во|у|з) | (?:in|im|bei|en|de|du|des|del|of|dans|em|no|na|do|da|в|во|у|з)$/gu;
const areaArticle = /^(?:the|het|der|die|das|el|la|los|las|le|les|os|as) /;
const placeAlternatives = /\s+(?:or|vs\.?|либо|или|oder|або|чи|o|ou|\/|\|)\s+/iu;

const withinArea = (code, area) => code === area || code.startsWith(area + '.');
const includesArea = (codes, place) => [...codes].some(area => withinArea(`${place.country}.${place.admin1}.${place.admin2 ?? ''}`, area));

export function createPlaceSearch(db) {
  const tables = new Set(db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(row => row.name));
  const regionCode = "p.country||'.'||p.admin1";
  const subdivisionCode = regionCode + "||'.'||p.admin2";
  const subdivisions = tables.has('search_subdivisions');
  const select = `SELECT p.*,r.name AS region${subdivisions ? ',s.name AS subregion' : ''}
    FROM places p LEFT JOIN regions r ON r.code=${regionCode}` +
    (subdivisions ? ` LEFT JOIN search_subdivisions s ON s.code=${subdivisionCode}` : '');
  const active = 'p.rank IS NOT NULL';
  const areas = `AND (?1 IS NULL OR EXISTS (SELECT 1 FROM json_each(?1) area
    WHERE area.value=p.country OR area.value=${regionCode}${subdivisions ? ` OR area.value=${subdivisionCode}` : ''}))`;
  const aliasTables = ['aliases', ...['search_aliases'].filter(table => tables.has(table))];
  const exact = db.prepare(`WITH candidates AS (
    ${aliasTables.map(table => `SELECT DISTINCT a.id FROM json_each(?2) names JOIN ${table} a ON a.name=names.value`).join(' UNION ')}
  ) ${select} JOIN candidates c ON c.id=p.id WHERE ${active} ${areas}
    ORDER BY p.population DESC,p.id LIMIT ${limit}`);
  const prefix = db.prepare(`WITH candidates AS (
    ${aliasTables.map(table => `SELECT id FROM (
      SELECT DISTINCT a.id FROM (
        SELECT id FROM ${table} WHERE name>?2 AND name<?3 ORDER BY name LIMIT 768
      ) a JOIN places p ON a.id=p.id WHERE ${active} ${areas} LIMIT 128
    )`).join(' UNION ')}
  ) ${select} JOIN candidates c ON c.id=p.id WHERE ${active}
    ORDER BY p.population DESC,p.id LIMIT ${limit}`);
  const byId = db.prepare(`${select} WHERE p.id=? AND ${active}`);
  const localRegions = new Map();
  const regionNames = new Map();
  for (const {code, name} of db.prepare('SELECT code,name FROM regions').all()) {
    regionNames.set(code, name);
    addArea(localRegions, name, code);
    const ru = russianRegion(code);
    if (ru) {
      addArea(localRegions, ru, code);
      if (ru.startsWith('Республика ')) addArea(localRegions, ru.slice('Республика '.length), code);
    }
    const [, subdivision] = code.split('.');
    if (/^[A-Z]{2,3}$/.test(subdivision)) addArea(localRegions, subdivision, code);
  }
  const subdivisionName = subdivisions ? db.prepare('SELECT name FROM search_subdivisions WHERE code=?') : null;
  const regionAlias = tables.has('region_search_aliases') && db.prepare(`
    SELECT DISTINCT r.code FROM json_each(?) keys JOIN region_search_aliases r ON r.name=keys.value`);

  function areaFor() {
    const cache = new Map();
    function find(keys) {
      if (!keys.length) return new Set();
      return new Set([
        ...keys.flatMap(key => [...(countries.get(key) ?? []), ...(localRegions.get(key) ?? [])]),
        ...(regionAlias ? regionAlias.all(JSON.stringify(keys)).map(row => row.code) : []),
      ]);
    }
    return function area(text, recover = '') {
      const key = fold(text).replace(areaConnector, '').trim();
      const cacheKey = `${recover}:${key}`;
      if (cache.has(cacheKey)) return cache.get(cacheKey);
      let codes = find([...new Set([key, key.replace(areaArticle, '')])]);
      if (recover && !codes.size && key.length >= 5) {
        codes = find(nativeCaseForms(key).map(fold));
        if (!codes.size) codes = find(transliterations(key).map(fold));
        if (recover === 'case') {
          const sovereign = [...codes].filter(code => code.length === 2);
          if (sovereign.length) codes = new Set(sovereign);
        }
        if (!codes.size && recover === 'typo' && key.split(' ').length <= 3) codes = find(nearby(key));
      }
      cache.set(cacheKey, codes);
      return codes;
    };
  }

  function qualifiedCandidates(words, area, recover = '') {
    function areaPhrase(from, until) {
      const text = words.slice(from, until).join(' ');
      const direct = area(text, recover);
      if (direct.size) return direct;
      for (let middle = from + 1; middle < until; middle++) {
        const result = combineAreas(area(words.slice(from, middle).join(' '), recover),
          area(words.slice(middle, until).join(' '), recover));
        if (result.size) return result;
      }
      return direct;
    }
    const candidates = [];
    for (let start = 0; start < words.length; start++) {
      const before = start ? areaPhrase(0, start) : null;
      if (before && !before.size) continue;
      for (let end = words.length; end > start; end--) {
        const after = end < words.length ? areaPhrase(end, words.length) : null;
        if (after && !after.size) continue;
        const locations = before && after ? combineAreas(before, after) : before || after;
        if (locations?.size === 0) continue;
        candidates.push({name:words.slice(start, end).join(' '), locations, size:end - start});
      }
    }
    return candidates.sort((a,b) => b.size - a.size);
  }

  function explicitCandidates(city, area, recover = false) {
    const parts = city.split(/[,;]/).flatMap(part => {
      const name = normalize(part);
      // Parentheses can be part of an official country or settlement name.
      if (!/[()]/.test(part) || area(name).size || matches([name], null).length) return [name];
      return part.split(/[()]/).map(normalize);
    }).filter(Boolean);
    if (parts.length < 2) return null;
    const scopes = parts.map(part => area(part, recover ? 'typo' : ''));
    const tail = scopes.slice(1);
    if (tail.length >= 2 && tail.every(codes => codes.size) && !tail.reduce(combineAreas).size &&
        (matches([parts[0]], null).length || (recover && !scopes[0].size))) {
      return {candidates:[], conflict:true, hardConflict:true, hasQualifier:true};
    }
    const candidates = [];
    let conflict = false;
    for (let i = 0; i < parts.length; i++) {
      const qualifiers = scopes.filter((_, j) => i !== j);
      if (qualifiers.some(codes => !codes.size)) continue;
      const locations = qualifiers.reduce(combineAreas);
      if (!locations.size) conflict = true;
      else candidates.push({name:parts[i], locations});
    }
    return {candidates, conflict, hasQualifier:scopes.some(codes => codes.size)};
  }

  function matches(names, locations) {
    const keys = [...new Set(names.flatMap(name => [name, fold(name)]))].filter(name => name.length >= 2);
    return keys.length ? exact.all(locations ? JSON.stringify([...locations]) : null, JSON.stringify(keys)) : [];
  }

  function results(places, exact, {areas = [], issue = '', ambiguous = places.length > 1, source = 'literal'} = {}) {
    return {places:places.map(disambiguate), ambiguous, exact, issue, source,
      areas:[...areas].slice(0, limit).map(code => ({code, region:regionNames.get(code) ??
        (code.split('.').length > 2 ? subdivisionName?.get(code)?.name : undefined)}))};
  }

  const directName = name => [name];
  function lookupCandidates(candidates, variants) {
    const hitsById = new Map(), trusted = new Set();
    for (const candidate of candidates) {
      const keys = variants(candidate.name);
      for (const hit of matches(keys, candidate.locations)) {
        hitsById.set(hit.id, hit);
        if (variants === nearby && (candidate.locations || [hit.name, hit.ascii_name].some(value => keys.includes(fold(normalize(value)))))) {
          trusted.add(hit.id);
        }
      }
    }
    const hits = [...hitsById.values()].sort((a,b) => b.population - a.population || a.id - b.id);
    const source = variants === transliterations ? 'transliteration' : variants === nearby ? 'spelling' :
      variants === nativeCaseForms ? 'inflection' : 'literal';
    const confident = variants !== transliterations && (variants !== nearby || trusted.has(hits[0]?.id));
    return hits.length ? results(hits.slice(0,limit), confident, {source}) : null;
  }

  // The prepositional form of one city can be another town's literal name.
  // Never discard that literal alternative or auto-select the larger town.
  function withInflections(literal, candidates) {
    const inflected = candidates.filter(({name}) => /(?:е|ах|ях)$/u.test(name));
    const extra = inflected.flatMap(({name,locations}) =>
      matches(nativeCaseForms(name).filter(form => form !== name), locations));
    const distinct = new Map([...literal, ...extra].map(place => [place.id, place]));
    if (distinct.size === literal.length) return results(literal, true);
    const ranked = [...distinct.values()].sort((a,b) => b.population - a.population || a.id - b.id);
    const kept = ranked.slice(0,limit);
    if (!kept.some(place => place.id === literal[0].id)) kept[limit-1] = literal[0];
    return results(kept, false, {source:'inflection', ambiguous:true});
  }

  function searchOne(city, literalOnly) {
    const name = normalize(city);
    const words = name.split(' ');
    if (name.length < 2 || name.length > 120 || words.length > 12) return results([], false);
    const known = qualifiedPlaces.get(name);
    const locality = known && byId.get(known);
    if (locality) return results([locality], true);

    const area = areaFor();
    const literal = matches([name], null);
    const bareArea = !literalOnly && area(name, literal.length ? '' : 'case');
    if (bareArea?.size) {
      const forms = new Set((literal.length ? [name] : [...nativeCaseForms(name), ...transliterations(name)]).map(fold));
      const cities = literal.length ? literal : matches([...forms], null);
      const isSubdivision = [...bareArea].some(code => code.includes('.'));
      const places = cities.filter(place => includesArea(bareArea, place) || (isSubdivision &&
        [place.name, place.ascii_name, place.name_ru, place.name_en, place.name_de, place.name_nl]
          .some(label => label && forms.has(fold(normalize(label))))));
      const [capital] = places;
      if (places.length === 1 && capital.feature === 'PPLC' && !bareArea.has(capital.country) &&
          bareArea.has(`${capital.country}.${capital.admin1}`)) return results(places, true);
      return results(places, false, {areas:bareArea, issue:'chooseCity'});
    }
    const separated = /[,;()]/.test(city);
    if (literalOnly && !separated) return results(literal, Boolean(literal.length));
    const explicit = separated ? explicitCandidates(city, area) : null;
    if (literal.length && !explicit?.hasQualifier) {
      return literalOnly ? results(literal, true) : withInflections(literal, [{name,locations:null}]);
    }
    const qualified = explicit ? explicit.candidates : qualifiedCandidates(words, area);
    let candidates = qualified.filter(candidate => candidate.locations);
    if (!literalOnly && !explicit && !candidates.length) candidates.push({name, locations:null});

    for (const variants of literalOnly ? [directName] : [directName, nativeCaseForms, transliterations]) {
      const hit = lookupCandidates(candidates, variants);
      if (hit) return !literalOnly && variants === directName ? withInflections(hit.places, candidates) : hit;
    }
    if (literalOnly) return results([], false);
    if (explicit?.hardConflict) return results([], false, {issue:'conflictingAreas'});
    if (explicit) {
      // A city can also be a region name (e.g. a township). Retry the explicit
      // qualifiers after a failed exact lookup, even if the city matched an area.
      const corrected = explicitCandidates(city, area, true);
      if (corrected.conflict && !corrected.candidates.length) return results([], false, {issue:'conflictingAreas'});
      const hit = lookupCandidates(corrected.candidates, directName);
      if (hit) return hit;
      candidates = corrected.candidates;
    } else if (words.length >= 2 && words.length <= 4) {
      // An unpunctuated qualifier may contain a typo. Require an exact city in that area.
      const corrected = qualifiedCandidates(words, area, 'typo').filter(candidate => candidate.locations);
      const hit = lookupCandidates(corrected, directName);
      if (hit) return hit;
    }
    const fuzzy = lookupCandidates(candidates, nearby);
    if (fuzzy) return fuzzy;
    for (const candidate of candidates) {
      const places = prefix.all(candidate.locations ? JSON.stringify([...candidate.locations]) : null,
        candidate.name, candidate.name + '\u{10ffff}');
      if (places.length) return results(places, false, {source:'prefix'});
    }
    return results([], false, {issue:explicit || candidates.some(candidate => candidate.locations) ? 'unknownPlaceInArea' : ''});
  }

  // Unfamiliar service or extra words: offer indexed city spans for confirmation
  // only. Never weaken a failed region filter or fall back to a partial auto-pick.
  function suggestFragments(city, match) {
    if (match.places.length || match.issue || match.ambiguous || /[,;()\d]/u.test(city)) return match;
    const words = normalize(city).split(' ');
    if (words.length < 2 || words.length > 6) return match;
    for (let size = words.length - 1; size > 0; size--) {
      const spans = [];
      for (let i=0; i+size<=words.length; i++) {
        const name = words.slice(i, i+size).join(' ');
        if (name.length >= 3) spans.push({name,locations:null});
      }
      const hit = lookupCandidates(spans, name => [name, ...nativeCaseForms(name)]);
      if (hit) return {...hit, ambiguous:true, exact:false, source:'fragment'};
    }
    return match;
  }

  function search(city, literalOnly) {
    if (literalOnly) return searchOne(city, true);
    const alternatives = city.split(placeAlternatives);
    if (alternatives.length < 2) return searchOne(city, false);
    if (alternatives.length > 3) return results([], false, {ambiguous:true});
    const literal = searchOne(city, true);
    if (literal.exact) return literal;
    const first = searchOne(alternatives[0], false);
    const qualifiedCity = first.exact && first.places.length && alternatives[0].includes(',') && alternatives[0].split(',')[0];
    const matches = alternatives.flatMap((part,index) => {
      const match = index ? searchOne(part, false) : first;
      if (index && qualifiedCity && match.issue === 'chooseCity') return [searchOne(`${qualifiedCity}, ${part}`, false)];
      if (match.places.length || match.issue === 'conflictingAreas' || !part.includes(',')) return [match];
      const cities = part.split(',').map(city => searchOne(city, true));
      return cities.every(city => city.exact) ? cities : [match];
    });
    const places = new Map();
    for (let i = 0; i < limit; i++) {
      for (const match of matches) {
        const place = match.places[i];
        if (place && places.size < limit) places.set(place.id, place);
      }
    }
    return results([...places.values()], false, {ambiguous:true});
  }

  const recent = new Map();
  return function find(city, _lang, {literalOnly = false, suggest = false} = {}) {
    const key = `${literalOnly}:${suggest}:${city.normalize('NFC').toLowerCase()}`;
    const previous = recent.get(key);
    let match = previous ?? search(city, literalOnly);
    if (!previous && suggest && !literalOnly) match = suggestFragments(city, match);
    if (previous) recent.delete(key);
    else if (recent.size >= 512) recent.delete(recent.keys().next().value);
    recent.set(key, match);
    return match;
  };
}
