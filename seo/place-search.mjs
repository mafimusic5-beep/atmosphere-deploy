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
  [/ові$|еві$|єві$/, ['ів', 'їв', 'ов', 'ев']],
  [/ыми$|ими$/, ['ый', 'ий', 'ые', 'ие']],
  [/ого$|ому$|ої$|ій$/, ['ий', 'ый', 'ой', 'ая', 'яя', 'а']],
  [/ском$|скому$/, ['ский', 'ское']],
  [/ой$|ою$|ій$|ею$/, ['а', 'я', 'ь']],
  [/ей$|ея$/, ['я', 'ей']],
  [/ом$|ім$|ем$/, ['', 'ь', 'ый', 'ий', 'ое']],
  [/і$|е$/, ['', 'а', 'я', 'ь', 'й', 'о']],
  [/ы$|и$|у$|ю$|а$|я$/, ['', 'а', 'я', 'ь']],
];
function caseForms(name) {
  const words = name.split(' ');
  let variants = [name];
  for (const [index, word] of words.entries()) {
    if (!/^[\p{Script=Cyrillic}]{4,}$/u.test(word)) continue;
    const forms = new Set(caseEndings.flatMap(([end, replacements]) =>
      end.test(word) ? replacements.map(replacement => word.replace(end, replacement)) : []));
    const extra = [];
    for (const variant of variants) {
      for (const form of forms) {
        const parts = variant.split(' ');
        parts[index] = form;
        extra.push(parts.join(' '));
      }
    }
    variants = [...variants, ...extra].slice(0, 64);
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
  BR:['Бразилии', 'Бразилії'], PT:['Португалии', 'Португалії'],
})) for (const name of names) addArea(countries, name, code);

function combineAreas(first, second) {
  if (!first.size || !second.size) return new Set();
  const combined = new Set();
  for (const code of first) {
    if (second.has(code) || (code.length > 2 && second.has(code.slice(0, 2)))) combined.add(code);
  }
  for (const code of second) {
    if (code.length > 2 && first.has(code.slice(0, 2))) combined.add(code);
  }
  return combined;
}

const areaConnector = /^(?:in|im|en|de|du|of|dans|em|no|na|в|во|у) | (?:in|im|en|de|du|of|dans|em|no|na|в|во|у)$/gu;

export function createPlaceSearch(db) {
  const tables = new Set(db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all().map(row => row.name));
  const select = "SELECT p.*,r.name AS region FROM places p LEFT JOIN regions r ON r.code=p.country||'.'||p.admin1";
  const active = 'p.rank IS NOT NULL';
  const areas = `AND (?1 IS NULL OR EXISTS (SELECT 1 FROM json_each(?1) area
    WHERE area.value=p.country OR area.value=p.country||'.'||p.admin1))`;
  const aliasTables = ['aliases', ...['search_aliases'].filter(table => tables.has(table))];
  const exact = db.prepare(`WITH candidates AS (
    ${aliasTables.map(table => `SELECT DISTINCT a.id FROM json_each(?2) names JOIN ${table} a ON a.name=names.value`).join(' UNION ')}
  ) ${select} JOIN candidates c ON c.id=p.id WHERE ${active} ${areas}
    ORDER BY p.population DESC,p.id LIMIT ${limit}`);
  const prefix = db.prepare(`WITH candidates AS (
    ${aliasTables.map(table => `SELECT DISTINCT id FROM (
      SELECT a.id FROM ${table} a JOIN places p ON a.id=p.id
      WHERE a.name>?2 AND a.name<?3 AND ${active} ${areas} ORDER BY a.name LIMIT 128
    )`).join(' UNION ')}
  ) ${select} JOIN candidates c ON c.id=p.id WHERE ${active}
    ORDER BY p.population DESC,p.id LIMIT ${limit}`);
  const byId = db.prepare(`${select} WHERE p.id=? AND ${active}`);
  const localRegions = new Map();
  for (const {code, name} of db.prepare('SELECT code,name FROM regions').all()) {
    addArea(localRegions, name, code);
    const [, subdivision] = code.split('.');
    if (/^[A-Z]{2,3}$/.test(subdivision)) addArea(localRegions, subdivision, code);
  }
  const regionAlias = tables.has('region_search_aliases') &&
    db.prepare('SELECT code FROM region_search_aliases WHERE name=?');

  function qualifiedCandidates(words) {
    const cache = new Map();
    function area(text) {
      if (cache.has(text)) return cache.get(text);
      const key = fold(text);
      const codes = new Set([
        ...countries.get(key) ?? [], ...localRegions.get(key) ?? [],
        ...(regionAlias ? regionAlias.all(key).map(row => row.code) : []),
      ]);
      cache.set(text, codes);
      return codes;
    }
    function areaPhrase(from, until) {
      const text = words.slice(from, until).join(' ');
      const direct = area(text);
      if (direct.size) return direct;
      const unconnected = text.replace(areaConnector, '');
      if (unconnected !== text) {
        const result = area(unconnected);
        if (result.size) return result;
      }
      for (let middle = from + 1; middle < until; middle++) {
        const result = combineAreas(area(words.slice(from, middle).join(' ')),
          area(words.slice(middle, until).join(' ')));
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

  function matches(names, locations) {
    const keys = [...new Set(names.flatMap(name => [name, fold(name)]))].filter(name => name.length >= 2);
    return keys.length ? exact.all(locations ? JSON.stringify([...locations]) : null, JSON.stringify(keys)) : [];
  }

  function results(places, exact) {
    return {places:places.map(disambiguate), ambiguous:places.length > 1, exact};
  }

  return function search(city, _lang, {literalOnly = false} = {}) {
    const name = normalize(city);
    const words = name.split(' ');
    if (name.length < 2 || name.length > 120 || words.length > 12) return results([], false);
    if (literalOnly) {
      const hits = matches([name], null);
      if (hits.length) return results(hits, true);
      // A comma in a literal place query can explicitly separate the city and region.
      if (city.includes(',')) {
        for (const candidate of qualifiedCandidates(words)) {
          if (!candidate.locations) continue;
          const qualified = matches([candidate.name], candidate.locations);
          if (qualified.length) return results(qualified, true);
        }
      }
      return results([], false);
    }
    const known = qualifiedPlaces.get(name);
    const locality = known && byId.get(known);
    if (locality) return results([locality], true);

    const candidates = qualifiedCandidates(words);
    for (const variants of [candidate => [candidate], nativeCaseForms, transliterations, nearby]) {
      for (const candidate of candidates) {
        const hits = matches(variants(candidate.name), candidate.locations);
        if (hits.length) return results(hits, true);
      }
    }
    for (const candidate of candidates) {
      const places = prefix.all(candidate.locations ? JSON.stringify([...candidate.locations]) : null,
        candidate.name, candidate.name + '\u{10ffff}');
      if (places.length) return results(places, false);
    }
    return results([], false);
  };
}
