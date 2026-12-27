import { regionFor } from './regions.mjs';
import { pilot } from './pilot-periods.mjs';
import { russianOverview } from './overview.mjs';
import { periodIntent } from './period-intent.mjs';
const LANGS = ['ru', 'en', 'de', 'nl', 'uk', 'es', 'fr', 'pt'];
// The installed IndexNow helper accepts only the four established sitemap locales.
const INDEX_LANGS = ['ru','en','de','nl'];
const ORIGIN = 'https://meteofact.ru';
const MAX_AGE = 2 * 3600000;
const DAY = 24 * 3600000;
const E = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const json = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const slug = name => String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100).replace(/-+$/, '') || 'city';
const pathFor = (place, lang) => '/' + lang + '/weather/' + slug(place.ascii_name || place.name) + '-' + place.id + '/';
const parsePath = path => {
  const match = path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/weather\/(?:[a-z0-9-]{1,100}-)?([1-9][0-9]{0,11})\/?$/);
  return match && { lang: match[1], id: Number(match[2]) };
};
// Use Ukrainian names for common cities; keep catalog spelling for other localities.
const ukrainianNames = {
  UA: {kyiv:'Київ',kiev:'Київ',kharkiv:'Харків',kharkov:'Харків',odesa:'Одеса',odessa:'Одеса',lviv:'Львів',
    dnipro:'Дніпро',dnepropetrovsk:'Дніпро',zaporizhzhia:'Запоріжжя',zaporozhye:'Запоріжжя',melitopol:'Мелітополь',
    mykolaiv:'Миколаїв',nikolaev:'Миколаїв',kherson:'Херсон',vinnytsia:'Вінниця',vinnitsa:'Вінниця',poltava:'Полтава',
    sumy:'Суми',chernihiv:'Чернігів',chernigov:'Чернігів',ternopil:'Тернопіль',lutsk:'Луцьк',rivne:'Рівне',
    luhansk:'Луганськ',lugansk:'Луганськ',donetsk:'Донецьк',cherkasy:'Черкаси',zhytomyr:'Житомир',
    khmelnytskyi:'Хмельницький',chernivtsi:'Чернівці','ivano-frankivsk':'Івано-Франківськ',uzhhorod:'Ужгород'},
  ES:{madrid:'Мадрид'}, DE:{berlin:'Берлін'}, GB:{london:'Лондон'}, FR:{paris:'Париж'},
  NL:{amsterdam:'Амстердам'}, RU:{moscow:'Москва','saint petersburg':'Санкт-Петербург'},
};
const nameFor = (p, l) => p['name_' + l] || (l === 'uk' ? ukrainianNames[p.country]?.[String(p.ascii_name || '').toLowerCase()] : '') || (l === 'ru' ? p.name : p.ascii_name) || p.name;
const normalizeName = s => s.normalize('NFKC').toLowerCase().replace(/ё/g, 'е')
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const locative = new Map(Object.entries({
  Мелитополь: 'Мелитополе', Москва: 'Москве', 'Санкт-Петербург': 'Санкт-Петербурге',
  Берлин: 'Берлине', Лондон: 'Лондоне', Амстердам: 'Амстердаме', Париж: 'Париже',
  Мелітополь: 'Мелітополі', Київ: 'Києві', Киев: 'Киеве', Минск: 'Минске', Псков:'Пскове', Рыбинск:'Рыбинске', 'Великий Новгород':'Великом Новгороде',
}));
const nominative = new Map([...locative].map(([name, inflected]) => [normalizeName(inflected), normalizeName(name)]));
const ukrainianSearch = new Map();
for(const names of Object.values(ukrainianNames))for(const [ascii,name] of Object.entries(names)){
  const key=normalizeName(name);ukrainianSearch.set(key,[...(ukrainianSearch.get(key)||[]),normalizeName(ascii)]);
}
const intentSuffix = / (?:сьогодні|за годинами|погодинно|на тиждень|на 7 днів|на 14 днів|сегодня|завтра|почасово|по часам|на (?:(?:эту|следующую) неделю|неделю|7 дней|14 дней|2 недели)|today|tomorrow|hourly|now|(?:this|next) week|(?:(?:for the |the )?next )?(?:7|14)(?: days| day forecast)|heute und morgen|heute|morgen|nächste woche|stündlich|(?:7|14) tage|vandaag|per uur|(?:de )?komende week|volgende week|(?:7|14) dagen|weather forecast|weather|wetter|weer|погода|hoy|mañana|por horas|(?:7|14) días|esta semana|aujourd hui|demain|par heure|(?:7|14) jours|cette semaine|hoje|amanhã|por hora|(?:7|14) dias|esta semana)$/u;
function searchDays(input) { return periodIntent(normalizeName(input))?.days ?? null; }
const relativeDays = [
  /(?:^| )(?:сегодня|сьогодні|today|heute|vandaag|hoy|aujourd hui|hoje)$/u,
  /(?:^| )(?:на |for )?(?:завтра|tomorrow|morgen|mañana|demain|amanhã)$/u,
  /(?:^| )(?:на |for (?:the )?)?(?:послезавтра|после завтра|післязавтра|day after tomorrow|übermorgen|overmorgen|pasado mañana|après demain|depois de amanhã)$/u,
];
function searchDayOffset(input) {
  const full=normalizeName(input);
  for(const i of [2,1,0])if(relativeDays[i].test(full))return i;
  return null;
}

function searchTerms(input) {
  const full = normalizeName(input);
  const offset=searchDayOffset(full);
  const query=offset===null?full:full.replace(relativeDays[offset],'').trim();
  let city = (periodIntent(query)?.city || query).replace(/^(?:(?:почасовая |погодинна )?погода|прогноз погоды|прогноз погоди|температура)(?: в| во| у)? |^(?:(?:hourly )?weather(?: forecast)?(?: in| for)?|wetter(?: in| für)?|(?:het )?weer(?: in| voor)?|(?:el )?tiempo(?: en)?|pronóstico(?: del tiempo)?(?: en| para)?|météo(?: à| en| pour)?|(?:o )?tempo(?: em)?|previsão(?: do tempo)?(?: em| para)?) /u, '');
  while (intentSuffix.test(city)) city = city.replace(intentSuffix, '');
  return [...new Set([nominative.get(city), city, ...(ukrainianSearch.get(nominative.get(city)||city)||[]), full].filter(s => s?.length >= 2))];
}
const regions = Object.fromEntries(LANGS.map(lang => [lang, new Intl.DisplayNames(lang, { type: 'region' })]));
const countryName = (country, lang) => /^[A-Z]{2}$/.test(country) ? regions[lang].of(country) : '';
const directoryLabel = {
  ru: 'Прогнозы по странам', en: 'Forecasts by country', de: 'Wetter nach Land', nl: 'Weer per land', uk: 'Прогнози за країнами', es:'Pronósticos por país',fr:'Prévisions par pays',pt:'Previsões por país',
};
function distinctRegion(p, l) {
  const region = regionFor(p, l);
  const key = region && normalizeName(region.replace(/ City$/i, ''));
  return key && ![nameFor(p,l), p.ascii_name, p.name].some(value =>
    value && normalizeName(value) === key) ? region : '';
}

export function placeLabel(p, l) {
  return [nameFor(p,l), distinctRegion(p,l)].filter(Boolean).join(' · ');
}

function metadata(p, l) {
  const n = nameFor(p, l);
  const where = [distinctRegion(p,l), countryName(p.country, l)].filter(Boolean).join(', ');
  const heading = {
    ru: locative.has(n) ? 'Погода в ' + locative.get(n) : 'Погода: ' + n,
    en: 'Weather in ' + n, de: 'Wetter in ' + n, nl: 'Weer in ' + n, uk: 'Погода: ' + n, es:'Tiempo en ' + n, fr:'Météo à ' + n, pt:'Tempo em ' + n,
  }[l];
  const period = {
    ru: 'сегодня, завтра, на 7, 14 и 30 дней', en: 'today, tomorrow, 7, 14 and 30 days',
    de: 'heute, morgen, 7, 14 und 30 Tage', nl: 'vandaag, morgen, 7, 14 en 30 dagen', uk: 'сьогодні, завтра, на 7, 14 і 30 днів', es:'hoy, mañana, 7, 14 y 30 días',fr:'aujourd’hui, demain, 7, 14 et 30 jours',pt:'hoje, amanhã, 7, 14 e 30 dias',
  }[l];
  const description = {
    ru: 'Погода по часам сегодня, завтра и послезавтра. Температура, осадки и ветер на неделю и 14 дней. С 15-го дня прогноз ориентировочный.',
    en: 'Hourly weather today, tomorrow and the day after, plus weekly, 14-day and approximate 30-day forecasts with temperatures, chance of rain, wind and humidity.',
    de: 'Wetter pro Stunde, für 7 und 14 Tage und eine ungefähre 30-Tage-Prognose. Temperatur, Regenwahrscheinlichkeit, Wind und Luftfeuchtigkeit.',
    nl: 'Weer per uur, voor een week en 14 dagen, met een indicatie voor 30 dagen. Temperatuur, neerslagkans, wind en luchtvochtigheid.',
    uk: 'Погода сьогодні, завтра та післязавтра за годинами, прогноз на тиждень, 14 днів та орієнтовно на 30 днів. Температура, ймовірність опадів, вітер і вологість.',
    es:'Pronóstico por horas, semanal, de 14 días y aproximado de 30 días. Temperatura, probabilidad de precipitación, viento y humedad.',
    fr:'Prévisions horaires, à 7 et 14 jours et tendance à 30 jours. Température, probabilité de précipitations, vent et humidité.',
    pt:'Previsão horária, semanal, para 14 dias e tendência a 30 dias. Temperatura, probabilidade de precipitação, vento e humidade.',
  }[l];
  return {
    heading, where, title: heading + (where ? ' (' + where + ')' : '') + ' — ' + period + ' | Meteofact',
    description: n + (where ? ' (' + where + ')' : '') + '. ' + description,
    canonical: ORIGIN + pathFor(p, l),
    alternates: Object.fromEntries(INDEX_LANGS.map(lang => [lang, ORIGIN + pathFor(p, lang)])),
  };
}
const current=['temperature_2m','apparent_temperature','weather_code','is_day','wind_speed_10m','relative_humidity_2m','pressure_msl','wind_direction_10m'];
const hourly=['temperature_2m','weather_code','is_day','apparent_temperature','pressure_msl','relative_humidity_2m','wind_speed_10m','wind_direction_10m','precipitation_probability'];
const daily=['weather_code','temperature_2m_min','temperature_2m_max','sunrise','sunset','precipitation_probability_max'];
function validForecast(d) {
  if (!d || typeof d.timezone !== 'string' || !Number.isInteger(d.utc_offset_seconds) ||
      Math.abs(d.utc_offset_seconds) > 14 * 3600 || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(d.current?.time) ||
      !Number.isFinite(d.current.temperature_2m) || !current.every(k => Object.hasOwn(d.current, k))) return false;
  return [['hourly', hourly, 24], ['daily', daily, 14]].every(([section, fields, min]) => {
    const values = d[section], time = values?.time;
    const format = section === 'daily' ? /^\d{4}-\d{2}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
    return Array.isArray(time) && time.length >= min && time.every(x => format.test(x) && Number.isFinite(Date.parse(x + (section === 'daily' ? '' : 'Z')))) &&
      fields.every(field => Array.isArray(values[field]) && values[field].length === time.length);
  }) && d.daily.temperature_2m_min.every(Number.isFinite) && d.daily.temperature_2m_max.every(Number.isFinite) &&
    d.daily.time[0] === d.current.time.slice(0, 10) && d.hourly.time.some(time => time.startsWith(d.current.time.slice(0, 13)));
}
const forecastUnits = Math.ceil((current.length + hourly.length + daily.length) / 10);
function forecastDayEnd(data) {
  return Date.parse(data.daily.time[0] + 'T00:00:00Z') - data.utc_offset_seconds * 1000 + DAY;
}
function forecastExpiry(data, at) {
  const offset = data.utc_offset_seconds * 1000;
  const observation = Date.parse(data.current.time + 'Z') - offset;
  if (!Number.isFinite(observation) || observation > at + 15 * 60_000 || at - observation >= MAX_AGE) return 0;
  return Math.min(at + MAX_AGE, observation + MAX_AGE, forecastDayEnd(data));
}
function forecastURL(p){const u=new URL('https://api.open-meteo.com/v1/forecast');for(const [k,v] of Object.entries({latitude:p.latitude,longitude:p.longitude,current:current.join(','),hourly:hourly.join(','),daily:daily.join(','),forecast_days:14,timezone:'auto',wind_speed_unit:'ms'}))u.searchParams.set(k,String(v));return u}
function localize(h,dict,l){const i=LANGS.indexOf(l)-1;if(i<0)return h;const tr=s=>{const k=s.trim();return Object.hasOwn(dict,k)&&dict[k]?.[i]?s.replace(k,()=>E(dict[k][i])):s};return h.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/gi).map((p,i)=>i%2?p:p.replace(/>([^<>]+)(?=<)/g,(_,s)=>'>'+tr(s)).replace(/\b(aria-label|title|placeholder)="([^"]*)"/g,(_,k,v)=>k+'="'+tr(v)+'"')).join('')}
function prepareTemplates(template) {
  const dict = JSON.parse(template.match(/window\.mfDict=(\{[^\n]*\});/)[1]);
  return Object.fromEntries(LANGS.map(lang => [lang, localize(template, dict, lang)]));
}
const pageLabels = {
  ru: ['Ощущается', 'Обновлено', 'Сегодня', 'Завтра', 'Влажность', 'Ветер', 'м/с', 'Прогноз на 14 дней', 'Другие города страны'],
  en: ['Feels like', 'Updated', 'Today', 'Tomorrow', 'Humidity', 'Wind', 'm/s', '14-day forecast', 'Other cities in this country'],
  de: ['Gefühlt', 'Aktualisiert', 'Heute', 'Morgen', 'Luftfeuchtigkeit', 'Wind', 'm/s', '14-Tage-Prognose', 'Weitere Orte im Land'],
  nl: ['Gevoelstemperatuur', 'Bijgewerkt', 'Vandaag', 'Morgen', 'Luchtvochtigheid', 'Wind', 'm/s', '14-daagse verwachting', 'Andere plaatsen in dit land'],
  uk: ['Відчувається', 'Оновлено', 'Сьогодні', 'Завтра', 'Вологість', 'Вітер', 'м/с', 'Прогноз на 14 днів', 'Інші міста країни'],
  es:['Sensación térmica','Actualizado','Hoy','Mañana','Humedad','Viento','m/s','Pronóstico de 14 días','Otras ciudades del país'],
  fr:['Ressenti','Mis à jour','Aujourd’hui','Demain','Humidité','Vent','m/s','Prévisions à 14 jours','Autres villes du pays'],
  pt:['Sensação térmica','Atualizado','Hoje','Amanhã','Humidade','Vento','m/s','Previsão para 14 dias','Outras cidades do país'],
};
function brandHome(template) {
  const identity = {
    '@context':'https://schema.org', '@type':'WebSite', url:ORIGIN + '/',
    name:'Meteofact', alternateName:['Метеофакт','meteofact.ru'],
  };
  return template
    .replace('<head>', '<head><script type="application/ld+json">' + json(identity) +
      '</script><script>window.mfSeoEnabled=true;</script>')
    .replace(/(<div class="plain-brand">)<div class="brand">([\s\S]*?meteofact\.ru)<\/div>/,
      '$1<h1 class="brand">$2</h1>')
    .replace('<h1><button class="city-title" id="city"></button></h1>',
      '<div class="mf-city-heading"><button class="city-title" id="city">Прогноз погоды</button></div>')
    .replace('Получаем актуальный прогноз…</div>', 'Получаем актуальный прогноз…</div><noscript><p>Метеофакт показывает почасовую погоду и прогноз на 14 дней. Откройте <a href="/ru/places/">прогнозы по странам</a>.</p></noscript>');
}

// Template positions are immutable and shared across requests. Keep all values
// request-local and assemble the HTML once, without re-scanning inserted data.
const positions = new WeakMap();
function pageSlots(templates, lang) {
  if (!positions.has(templates)) positions.set(templates, new Map());
  const byLang = positions.get(templates);
  if (!byLang.has(lang)) byLang.set(lang, new Map());
  const slots = byLang.get(lang), source = templates[lang], edits = [];
  function patch(re, value) {
    let slot = slots.get(re.source);
    if (!slot) {
      const match = re.exec(source);
      if (!match) throw Error('Template mismatch: ' + re);
      slot = {start:match.index, end:match.index + match[0].length};
      slots.set(re.source, slot);
    }
    edits.push({...slot, value});
  }
  function html() {
    const parts = [];
    let cursor = 0;
    for (const {start, end, value} of edits.sort((a,b) => a.start-b.start)) {
      if (start < cursor) throw Error('Overlapping template edits');
      parts.push(source.slice(cursor,start), value);
      cursor = end;
    }
    parts.push(source.slice(cursor));
    return parts.join('');
  }
  return {patch, html};
}

function renderPage(templates, p, l, c, eligible, related = [], context = null) {
  const m = metadata(p, l), n = nameFor(p, l);
  const active = context?.active, day = active?.day, rows = active?.rows;
  const city = pathFor(p,l);
  const cityHeading = m.heading;
  let filter = '';
  if (active) {
    const location = n + (m.where ? ' (' + m.where + ')' : '');
    m.canonical += active.slug;
    m.heading = 'Погода в ' + pilot.get(p.id);
    if (day) {
      filter = '#dayOffset=' + active.offset;
      m.heading += active.offset === 1 ? ' на завтра' : ' послезавтра';
      m.title = m.heading + ', ' + day.label + ' — по часам | Meteofact';
      m.description = location + '. ' + active.label + ', ' + day.label +
        ', прогноз по местному времени. Температура, вероятность осадков и ветер по часам, восход и закат.';
    } else {
      filter = '#days=' + active.days;
      m.heading += ' на ' + active.label;
      m.title = m.heading + ' — прогноз по дням | Meteofact';
      m.description = location + '. Прогноз на ' + active.label +
        '. Минимальная и максимальная температура, осадки по дням.' +
        (active.extended ? ' С 15-го дня прогноз ориентировочный по модели ECMWF EC46.' : '');
    }
  }
  const {patch, html} = pageSlots(templates, l);
  patch(/<html lang="[^"]+">/, '<html lang="' + l + '">');
  patch(/<title>[\s\S]*?<\/title>/, '<title>' + E(m.title) + '</title>');
  patch(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + E(m.description) + '">');
  patch(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + E(m.canonical) + '">');
  // The pilot has no equivalent landing pages in other languages.
  const alternatives = active ? '' : INDEX_LANGS.map(lang => '<link rel="alternate" hreflang="' + lang + '" href="' + E(m.alternates[lang]) + '">')
    .join('') + '<link rel="alternate" hreflang="x-default" href="' + E(m.alternates.en) + '">';
  for (const [k,v] of Object.entries({url:m.canonical,title:m.title,description:m.description,locale:{ru:'ru_RU',en:'en_GB',de:'de_DE',nl:'nl_NL',uk:'uk_UA',es:'es_ES',fr:'fr_FR',pt:'pt_PT'}[l]})) {
    patch(new RegExp('<meta property="og:'+k+'" content="[^"]*">'), '<meta property="og:'+k+'" content="'+E(v)+'">');
  }
  const overview = c && l === 'ru' ? russianOverview(c.data) : null;
  const boot = {
    lang: l, title: m.title, heading: m.heading, ...(active ? {
      cityHeading, dayOffset:active.offset, days:active.days, extended:active.extended,
    } : {}),
    links: Object.fromEntries(LANGS.map(lang => [lang, pathFor(p, lang) + filter])),
    place: { id: p.id, name: n, latitude: p.latitude, longitude: p.longitude },
    forecast: overview ? {...c.data, overview} : c?.data, at: c?.at, expires: c?.expires,
  };
  patch(/<head>/, '<head><script>window.mfSeoEnabled=true;window.mfPage=' + json(boot) + ';</script>' +
    (eligible ? (c ? alternatives : '') : '<meta name="robots" content="noindex,follow">'));
  patch(/<h1><button class="city-title" id="city"><\/button><\/h1>/,
    '<h1 class="mf-city-heading"><button class="city-title" id="city">' +
    (active ? '<span>' + E(m.heading) + '</span>' : E(m.heading)) + '</button></h1>');
  patch(/<!-- MF_DIRECTORY -->/, directoryLink(l));
  let nearby = '';
  if (context) {
    patch(/id="periodControls" hidden>/, 'id="periodControls"><noscript><style>' +
      '#periodControls button,#periodControls .mf-period-custom{display:none}</style></noscript>');
    const links = [];
    const tabs = [{offset:0, label:'Сегодня', slug:''}, ...context.periods.values()];
    for (const tab of tabs) {
      if (tab.days) {
        if (tab !== active) links.push('<li><a href="' + E(city + tab.slug) + '">На ' + tab.label + '</a></li>');
      } else if (tab.offset !== (active?.offset ?? 0)) {
        patch(new RegExp('<button type="button" data-day-offset="' + tab.offset + '" aria-pressed="[^"]+">[^<]+</button>'),
          '<a href="' + E(city + tab.slug) + '" data-day-offset="' + tab.offset + '" aria-current="false">' + tab.label + '</a>');
      }
    }
    if (day) patch(new RegExp('data-day-offset="' + active.offset + '" aria-pressed="false"'),
      'data-day-offset="' + active.offset + '" aria-pressed="true"');
    if (rows) {
      links.unshift('<li><a href="' + E(city) + '">Основной прогноз</a></li>');
      if (active.days !== 14) {
        patch(/<option value="14" selected>/, '<option value="14">');
        patch(new RegExp('<option value="' + active.days + '">'), '<option value="' + active.days + '" selected>');
      }
      if (active.extended) patch(/id="periodStatus" role="status" hidden><\/p>/,
        'id="periodStatus" role="status">После 14-го дня прогноз ориентировочный (ECMWF EC46), осадки в мм вместо вероятности.</p>');
    }
    if (links.length) nearby = '<details class="mf-related"><summary>Прогноз по дням</summary><ul>' +
      links.join('') + '</ul></details>';
    const items = context.nearby.map(place => '<li><a href="' + E(pathFor(place,l) + (active?.slug ?? '')) +
      '">' + E(nameFor(place,l) + ' · ' + countryName(place.country,l)) + '</a></li>');
    const title = day ? 'Погода ' + active.label.toLowerCase() : rows ? 'Прогноз на ' + active.label : 'Прогнозы';
    if (items) nearby += '<details class="mf-related"><summary>' + title +
      ' в других городах</summary><ul>' + items + '</ul></details>';
  }
  if (related.length) {
    const title = pageLabels[l][8], country = countryName(p.country, l);
    const links = related.map(place => '<li><a href="' + E(pathFor(place,l)) + '">' +
      E(placeLabel(place,l)) + '</a></li>').join('');
    patch(/<!-- MF_RELATED -->/, nearby + '<details class="mf-related"><summary>' + E(title) + '</summary><ul>' +
      links + '<li><a href="/' + l + '/places/' + p.country.toLowerCase() + '/">' + E(country) + '</a></li></ul></details>');
  } else if (nearby) patch(/<!-- MF_RELATED -->/, nearby + '<!-- MF_RELATED -->');
  if (!c) {
    const unavailable = {ru:'Прогноз недоступен',en:'Forecast unavailable',de:'Vorhersage nicht verfügbar',nl:'Verwachting niet beschikbaar',uk:'Прогноз недоступний',es:'Pronóstico no disponible',fr:'Prévisions indisponibles',pt:'Previsão indisponível'};
    patch(/<div id="skeleton" class="skeleton">[^<]*<\/div>/,
      '<div id="skeleton" class="skeleton">' + E(unavailable[l]) + '</div>');
    return html();
  }
  const d = c.data, t = x => Number.isFinite(x) ? Math.round(x) + '°' : '—';
  const [feels, updated, today, tomorrow, humidity, wind, unit, fortnight] = pageLabels[l];
  const date = dateFormats[l];
  const stamp = stampFormats[l].format(c.at + d.utc_offset_seconds * 1000);
  patch(/<div class="timestamp" id="timestamp" aria-live="polite">[^<]*<\/div>/,
    '<div class="timestamp" id="timestamp" aria-live="polite">' + E(updated + ' ' + stamp) + '</div>');
  patch(/<div id="skeleton" class="skeleton">[^<]*<\/div>/, '<div id="skeleton" class="skeleton" hidden></div>');
  patch(/<div class="weather-body" id="weatherBody" hidden>/, '<div class="weather-body" id="weatherBody">');
  if (day) {
    patch(/aria-label="Текущая погода"/, 'aria-label="' + active.label + '"');
    patch(/<h2 id="hourTitle">По часам<\/h2>/, '<h2 id="hourTitle">' + active.label + ', ' + E(day.label) + '</h2>');
    patch(/Ближайшие 24 часа<\/span>/, 'По часам · местное время</span>');
    patch(/<h2 id="metricTitle">Сейчас в деталях<\/h2>/, '<h2 id="metricTitle">' + active.label + ' около 12:00</h2>');
    patch(/<section class="weather-outlook">/, '<section class="weather-outlook" hidden>');
    patch(/<h2 id="summaryTitle">Сегодня<\/h2>/, '<h2 id="summaryTitle">' + active.label + '</h2>');
    const rise = d.daily.sunrise[active.offset], set = d.daily.sunset[active.offset];
    if (rise && set) patch(/<div id="sun"><\/div>/, '<div id="sun">Восход ' +
      E(rise.slice(11,16)) + ' · Закат ' + E(set.slice(11,16)) + '</div>');
  }
  const maximum = d.daily.temperature_2m_max[active?.offset ?? 0];
  const mainValue = day ? (Math.round(maximum) > 0 ? '+' : '') + t(maximum) : t(d.current.temperature_2m);
  const detail = day ? 'Максимум · минимум ' + t(d.daily.temperature_2m_min[active.offset]) : E(feels) + ' ' + t(d.current.apparent_temperature);
  patch(/<div class="primary-weather" id="current"><\/div>/,
    '<div class="primary-weather" id="current"><div class="temperature">' + mainValue +
    '</div><div class="feels">' + detail + '</div></div>');
  const afterTomorrow={ru:'Послезавтра',en:'Day after tomorrow',de:'Übermorgen',nl:'Overmorgen',uk:'Післязавтра',es:'Pasado mañana',fr:'Après-demain',pt:'Depois de amanhã'}[l];
  const dayRow = (value, i, min, max, rain, extended) =>
    '<div class="day-row mf-day"><time datetime="' + E(value) + '">' + E([today,tomorrow,afterTomorrow][i] ??
      date.format(new Date(value + 'T12:00Z'))) + '</time><span class="low">' + t(min) +
    '</span><span class="high">' + t(max) + '</span><span class="rain">' +
    (extended ? numberFormats[l].format(rain) + ' мм' : percent(rain)) + '</span></div>';
  const days = rows ? rows.map((r,i) => dayRow(r.date,i,r.min,r.max,r.rain,r.extended)) :
    d.daily.time.slice(0,14).map((value,i) => dayRow(value,i,d.daily.temperature_2m_min[i],
      d.daily.temperature_2m_max[i],d.daily.precipitation_probability_max[i],false));
  const summary = active?.summary ?? overview;
  const summaryTitle = rows ? 'Температура и осадки на ' + active.label : 'Погода на завтра и прогноз на неделю';
  patch(/<div class="day-list" id="days"><\/div>/,
    '<div class="day-list" id="days">' + days.slice(0,4).join('') +
    '<details class="mf-ssr-days"><summary>' + E(rows ? 'Прогноз на ' + active.label : fortnight) +
    '</summary>' + days.slice(4).join('') + '</details></div>' +
    (summary ? '<details class="mf-overview" id="forecastOverview"><summary>' + summaryTitle + '</summary>' +
      '<div>' + summary.map(line => '<p>' + E(line) + '</p>').join('') + '</div></details>' : ''));
  const noon = day ? d.hourly.time.indexOf(day.date + 'T12:00') : -1;
  const speed = value => Number.isFinite(value) ? numberFormats[l].format(value) + ' ' + unit : '—';
  const metrics = day ? [[humidity, percent(d.hourly.relative_humidity_2m[noon])], [wind, speed(d.hourly.wind_speed_10m[noon])]] :
    [[humidity, percent(d.current.relative_humidity_2m)], [wind, speed(d.current.wind_speed_10m)]];
  patch(/<div class="metrics" id="metrics"><\/div>/, '<div class="metrics" id="metrics">' +
    metrics.map(([label,value]) => '<div class="metric-item"><div class="metric-label">' + E(label) +
      '</div><div class="metric-val">' + E(value) + '</div></div>').join('') + '</div>');
  const hour = new Date(c.at + d.utc_offset_seconds * 1000).toISOString().slice(0, 13);
  const start = day?.start ?? Math.max(0, d.hourly.time.findIndex(value => value >= hour + ':00'));
  patch(/<div class="hour-strip" id="hours"><\/div>/, '<div class="hour-strip" id="hours">' +
    d.hourly.time.slice(start, day?.end ?? start + 24).map((value, i) =>
      '<div class="hour"><time class="hour-time" datetime="' + E(value) + '">' + E(value.slice(11,16)) +
      '</time><div class="hour-value">' + t(d.hourly.temperature_2m[start + i]) + '</div><div class="hour-secondary">' +
      percent(d.hourly.precipitation_probability[start + i]) + '</div>' +
      (day ? '<div class="hour-secondary">' + speed(d.hourly.wind_speed_10m[start + i]) + '</div>' : '') + '</div>').join('') + '</div>');
  return html();
}
const stampFormats = Object.fromEntries(LANGS.map(lang => [lang,
  new Intl.DateTimeFormat(lang, {timeZone:'UTC', dateStyle:'short', timeStyle:'short'})]));
const dateFormats = Object.fromEntries(LANGS.map(lang => [lang,
  new Intl.DateTimeFormat(lang, {timeZone:'UTC', weekday:'short', day:'numeric', month:'short'})]));
const numberFormats = Object.fromEntries(LANGS.map(lang => [lang, new Intl.NumberFormat(lang,{maximumFractionDigits:1})]));
const percent = value => Number.isFinite(value) ? Math.round(value) + '%' : '—';
const directoryLink = l => '<a class="footer-credit" id="mfCatalog" href="/' + l + '/places/">' + E(directoryLabel[l]) +
  '</a><a class="footer-credit" href="https://www.geonames.org/">GeoNames</a>' +
  '<a class="footer-credit" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>';
const xml = '<?xml version="1.0" encoding="UTF-8"?>';
const sitemapIndex = shards => xml + '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  ['home', ...INDEX_LANGS.flatMap(l => shards.map(i => l + '-' + i))].map(shard => '<sitemap><loc>' + ORIGIN + '/sitemaps/' +
    shard + '.xml</loc></sitemap>').join('') + '</sitemapindex>';
function sitemap(rows, l, extra = []) {
  const paths = l ? [...rows.map(p => pathFor(p, l)),...extra] : ['/',...extra];
  return xml + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.map(path => '<url><loc>' + E(ORIGIN + path) + '</loc></url>').join('') + '</urlset>';
}
export { LANGS, INDEX_LANGS, ORIGIN, E, pathFor, parsePath, nameFor, metadata, validForecast, forecastExpiry, forecastDayEnd, forecastURL, forecastUnits,
  brandHome, prepareTemplates, renderPage, sitemapIndex, sitemap, searchTerms, searchDays, searchDayOffset, countryName, directoryLabel, directoryLink };
