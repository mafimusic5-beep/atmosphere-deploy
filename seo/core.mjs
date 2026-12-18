import { periodIntent } from './period-intent.mjs';
import { periodRows } from './periods.mjs';

const periodPages={
  tomorrow:{offset:1}, 'day-after-tomorrow':{offset:2}, '7-days':{days:7}, '14-days':{days:14}, '30-days':{days:30},
};
const periodStrings={
 ru:['Погода','на завтра','на послезавтра','на 7 дней','на 14 дней','на 30 дней','Определить местоположение','Выбрать город','Популярные города','Периоды прогноза','Другой период','Общий прогноз','Прогноз по часам: температура, осадки и ветер.','Температура и вероятность осадков по дням.','После 14-го дня прогноз ориентировочный.','в вашем городе','Послезавтра','мм','ru_RU'],
 en:['Weather','tomorrow','the day after tomorrow','for 7 days','for 14 days','for 30 days','Use my location','Choose a city','Popular cities','Forecast periods','Other periods','Full forecast','Hourly temperature, precipitation and wind.','Daily temperatures and chance of precipitation.','Forecasts beyond 14 days are approximate.','in your city','Day after tomorrow','mm','en_GB'],
 de:['Wetter','morgen','übermorgen','für 7 Tage','für 14 Tage','für 30 Tage','Standort ermitteln','Stadt wählen','Beliebte Städte','Vorhersagezeiträume','Andere Zeiträume','Gesamte Vorhersage','Stündliche Vorhersage für Temperatur, Niederschlag und Wind.','Tagestemperaturen und Niederschlagswahrscheinlichkeit.','Vorhersagen ab dem 15. Tag sind eine Orientierung.','für Ihren Standort','Übermorgen','mm','de_DE'],
 nl:['Weer','morgen','overmorgen','voor 7 dagen','voor 14 dagen','voor 30 dagen','Mijn locatie gebruiken','Kies een stad','Populaire steden','Verwachtingsperiodes','Andere periodes','Volledige weersverwachting','Temperatuur, neerslag en wind per uur.','Dagtemperaturen en kans op neerslag.','Vanaf dag 15 is de verwachting indicatief.','in jouw stad','Overmorgen','mm','nl_NL'],
 uk:['Погода','на завтра','на післязавтра','на 7 днів','на 14 днів','на 30 днів','Визначити місцезнаходження','Вибрати місто','Популярні міста','Періоди прогнозу','Інший період','Загальний прогноз','Погодинний прогноз: температура, опади й вітер.','Температура та ймовірність опадів за днями.','Після 14-го дня прогноз орієнтовний.','у вашому місті','Післязавтра','мм','uk_UA'],
 es:['El tiempo','mañana','pasado mañana','para 7 días','para 14 días','para 30 días','Usar mi ubicación','Elegir una ciudad','Ciudades populares','Periodos del pronóstico','Otros periodos','Pronóstico completo','Temperatura, precipitación y viento por horas.','Temperaturas y probabilidad de precipitación por día.','A partir del día 15, el pronóstico es orientativo.','en tu ciudad','Pasado mañana','mm','es_ES'],
 fr:['Météo','demain','après-demain','à 7 jours','à 14 jours','à 30 jours','Utiliser ma position','Choisir une ville','Villes populaires','Périodes de prévision','Autres périodes','Prévisions complètes','Températures, précipitations et vent heure par heure.','Températures et risque de précipitations par jour.','Au-delà de 14 jours, la prévision est indicative.','dans votre ville','Après-demain','mm','fr_FR'],
 pt:['Tempo','amanhã','depois de amanhã','para 7 dias','para 14 dias','para 30 dias','Usar a minha localização','Escolher uma cidade','Cidades populares','Períodos da previsão','Outros períodos','Previsão completa','Temperatura, precipitação e vento por hora.','Temperaturas e probabilidade de precipitação por dia.','A partir do 15.º dia, a previsão é indicativa.','na sua cidade','Depois de amanhã','mm','pt_PT'],
};
const periodKeys=Object.keys(periodPages);
const labelForPeriod=(slug,lang)=>periodStrings[lang][periodKeys.indexOf(slug)+1];
const landingPath=(slug,lang)=>'/'+lang+'/weather/'+slug+'/';
function tomorrowLink(lang, cityPath) {
  const title = l => pageLabels[l][3];
  const href = cityPath ? cityPath + 'tomorrow/' : landingPath('tomorrow',lang);
  const labels = cityPath ? '' : ' data-labels="' + E(json(Object.fromEntries(LANGS.map(l => [l,title(l)])))) + '"';
  return '<a class="mf-tomorrow-link" href="' + E(href) + '" data-day-offset="1" aria-current="false"' + labels + '>' + E(title(lang)) + '</a>';
}
const parsePeriodPage = path => {
  const match=path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/weather\/(?:[a-z0-9-]{1,100}-)?([1-9]\d{0,11})\/(tomorrow|day-after-tomorrow|7-days|14-days|30-days)\/?$/);
  return match && {lang:match[1],id:Number(match[2]),slug:match[3]};
};
const periodPagePaths=(place,monthly,lang='ru')=>periodKeys
  .filter(key=>key!=='30-days'||monthly).map(key=>pathFor(place,lang)+key+'/');
const periodLandingPaths=()=>LANGS.flatMap(lang=>periodKeys.map(slug=>landingPath(slug,lang)));
function renderPeriodLanding(home, slug, places, lang, subpageHead='') {
  const preset=periodPages[slug];
  const copy=periodStrings[lang], title=copy[0]+' '+labelForPeriod(slug,lang);
  const path=landingPath(slug,lang);
  const detail=preset.offset?copy[12]:copy[13]+(preset.days===30?' '+copy[14]:'');
  const description=title+' '+copy[15]+'. '+detail;
  const alternates=LANGS.map(l=>'<link rel="alternate" hreflang="'+l+'" href="'+ORIGIN+landingPath(slug,l)+'">').join('')+
    '<link rel="alternate" hreflang="x-default" href="'+ORIGIN+landingPath(slug,'en')+'">';
  const cities=places.map(p=>'<a href="'+E(pathFor(p,lang)+slug+'/')+'">'+E(nameFor(p,lang))+'</a>').join(' ');
  const alternatives=periodKeys.map(key=>'<a'+(key===slug?' aria-current="page"':'')+' href="'+landingPath(key,lang)+'">'+E(labelForPeriod(key,lang))+'</a>').join(' ');
  const section='<section class="mf-local-period" aria-labelledby="localPeriodTitle"><h1 id="localPeriodTitle">'+E(title)+'</h1>'+
    '<p>'+E(detail)+'</p><div class="mf-local-actions"><button type="button" id="localPeriodLocation" hidden>'+E(copy[6])+'</button>'+
    '<button type="button" id="localPeriodSearch" hidden>'+E(copy[7])+'</button></div><p id="localPeriodStatus" role="status" hidden></p>'+
    (cities?'<nav aria-label="'+E(copy[8])+'"><span>'+E(copy[8])+':</span> '+cities+'</nav>':'')+
    '<nav aria-label="'+E(copy[9])+'"><span>'+E(copy[10])+':</span> '+alternatives+'</nav>'+
    '<noscript><a href="/'+lang+'/places/">'+E(directoryLabel[lang])+'</a></noscript></section>';
  return home.replace(/<script type="application\/ld\+json">[^<]*<\/script>/,'')
    .replace(/<html lang="[^"]+">/,'<html lang="'+lang+'">')
    .replace('window.mfSeoEnabled=true;','window.mfSeoEnabled=true;window.mfLocalPeriod='+json({slug,lang,...preset})+';')
    .replace(/<title>[^<]*<\/title>/,'<title>'+E(title+' '+copy[15]+' | Meteofact')+'</title>')
    .replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+E(description)+'">')
    .replace(/<link rel="canonical" href="[^"]*">/,'<link rel="canonical" href="'+ORIGIN+path+'">')
    .replace(/<meta property="og:url" content="[^"]*">/,'<meta property="og:url" content="'+ORIGIN+path+'">')
    .replace(/<meta property="og:title" content="[^"]*">/,'<meta property="og:title" content="'+E(title+' | Meteofact')+'">')
    .replace(/<meta property="og:description" content="[^"]*">/,'<meta property="og:description" content="'+E(description)+'">')
    .replace(/<h1 class="brand">([\s\S]*?)<\/h1>/,'<div class="brand">$1</div>')
    .replace('<div class="city-block">',section+'<div class="city-block" id="landingCity" hidden>')
    .replace('<div id="skeleton" class="skeleton">','<div id="skeleton" class="skeleton" hidden>')
    .replace(/<noscript><p>Метеофакт показывает[\s\S]*?<\/noscript>/,'')
    .replace(/<meta property="og:locale" content="[^"]*">/,'<meta property="og:locale" content="'+copy[18]+'">')
    .replace('</head>',alternates+subpageHead+'</head>');
}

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

const commonWeatherWords={
 ru:['погода','прогноз погоды'],uk:['погода','прогноз погоди'],
 en:['weather','weather forecast','hourly weather','forecast'],de:['wetter','wettervorhersage','wetterbericht'],
 nl:['weer','het weer','weersverwachting'],es:['el tiempo','tiempo','clima','pronóstico del tiempo'],
 fr:['météo','la météo','prévisions météo'],pt:['tempo','o tempo','previsão do tempo'],
};
function searchLanding(input,lang) {
  const full=normalizeName(input);
  const day=searchDayOffset(full), duration=periodIntent(full);
  const slug=day===1?'tomorrow':day===2?'day-after-tomorrow':[7,14,30].includes(duration?.days)?duration.days+'-days':null;
  if(day!==0&&!slug)return null;
  const prefix=(day!==null?full.replace(relativeDays[day],''):duration.city)
    .trim().replace(/(?:^| )(?:на|for|für|voor|para|pour|de|por|à|the)$/u,'').trim();
  const candidates=[lang,...LANGS.filter(l=>l!==lang)].filter(l=>Object.hasOwn(commonWeatherWords,l));
  if(day===0){
    const locale=prefix?candidates.find(l=>commonWeatherWords[l].includes(prefix)):lang;
    return locale?{href:'/',name:periodStrings[locale][0]+' '+pageLabels[locale][2].toLocaleLowerCase(locale)}:null;
  }
  const offsetMatch=l=>normalizeName(labelForPeriod(slug,l))===full||
    (day>0&&normalizeName(labelForPeriod(slug,l)).endsWith(full));
  const locale=prefix?candidates.find(l=>commonWeatherWords[l].includes(prefix)):
    (candidates.find(offsetMatch)||lang);
  return locale?{href:landingPath(slug,locale),name:periodStrings[locale][0]+' '+labelForPeriod(slug,locale)}:null;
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
function metadata(p, l) {
  const n = nameFor(p, l);
  const where = [p.region, countryName(p.country, l)].filter(Boolean).join(', ');
  const heading = {
    ru: locative.has(n) ? 'Погода в ' + locative.get(n) : 'Погода: ' + n,
    en: 'Weather in ' + n, de: 'Wetter in ' + n, nl: 'Weer in ' + n, uk: 'Погода: ' + n, es:'Tiempo en ' + n, fr:'Météo à ' + n, pt:'Tempo em ' + n,
  }[l];
  const period = {
    ru: 'сегодня, завтра, на 7 и 14 дней', en: 'today, tomorrow, 7 and 14 days',
    de: 'heute, morgen, 7 und 14 Tage', nl: 'vandaag, morgen, 7 en 14 dagen', uk: 'сьогодні, завтра, на 7 і 14 днів', es:'hoy, mañana, 7 y 14 días',fr:'aujourd’hui, demain, 7 et 14 jours',pt:'hoje, amanhã, 7 e 14 dias',
  }[l];
  const description = {
    ru: 'Погода сегодня, завтра и послезавтра по часам, прогноз на неделю и 14 дней. Температура, вероятность осадков, ветер и влажность.',
    en: 'Hourly weather today, tomorrow and the day after, plus 7- and 14-day forecasts with temperatures, chance of rain, wind and humidity.',
    de: 'Wetter pro Stunde, für 7 und 14 Tage. Temperatur, Regenwahrscheinlichkeit, Wind und Luftfeuchtigkeit.',
    nl: 'Weer per uur, voor een week en 14 dagen. Temperatuur, neerslagkans, wind en luchtvochtigheid.',
    uk: 'Погода сьогодні, завтра та післязавтра за годинами, прогноз на тиждень і 14 днів. Температура, ймовірність опадів, вітер і вологість.',
    es:'Pronóstico por horas, a 7 y 14 días. Temperatura, probabilidad de precipitación, viento y humedad.',
    fr:'Prévisions horaires, à 7 et 14 jours. Température, probabilité de précipitations, vent et humidité.',
    pt:'Previsão horária, semanal, para 14 dias. Temperatura, probabilidade de precipitação, vento e humidade.',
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
  const pages = Object.fromEntries(LANGS.map(lang => [lang, localize(template,dict,lang)]));
  const translate = (lang, key) => Object.hasOwn(dict,key) ? dict[key][LANGS.indexOf(lang)-1] || key : key;
  return {pages, translate};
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

function renderPage({pages, translate}, p, l, c, eligible, related = [], pilot = null) {
  const m = metadata(p, l), n = nameFor(p, l);
  const preset=periodPages[pilot?.slug], offset=preset?.offset??0, count=preset?.days??14;
  if(preset){
    m.heading+=' '+labelForPeriod(pilot.slug,l);
    m.title=m.heading+(offset&&l==='ru'?' по часам':'')+' | Meteofact';
    m.description=m.heading+'. '+(offset?periodStrings[l][12]:periodStrings[l][13]+(count===30?' '+periodStrings[l][14]:''));
    m.canonical+=pilot.slug+'/';
    m.alternates=Object.fromEntries(INDEX_LANGS.map(lang=>[lang,ORIGIN+pathFor(p,lang)+pilot.slug+'/']));
  }
  let h = pages[l];
  const tr = key => translate(l,key);
  const patch = (re, value) => {
    if (!re.test(h)) throw Error('Template mismatch: ' + re);
    h = h.replace(re, () => value);
  };
  patch(/<html lang="[^"]+">/, '<html lang="' + l + '">');
  patch(/<title>[\s\S]*?<\/title>/, '<title>' + E(m.title) + '</title>');
  patch(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + E(m.description) + '">');
  patch(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + E(m.canonical) + '">');
  const alternatives = INDEX_LANGS.map(lang => '<link rel="alternate" hreflang="' + lang + '" href="' + E(m.alternates[lang]) + '">')
    .join('') + '<link rel="alternate" hreflang="x-default" href="' + E(m.alternates.en) + '">';
  for (const [k,v] of Object.entries({url:m.canonical,title:m.title,description:m.description,locale:{ru:'ru_RU',en:'en_GB',de:'de_DE',nl:'nl_NL',uk:'uk_UA',es:'es_ES',fr:'fr_FR',pt:'pt_PT'}[l]})) {
    patch(new RegExp('<meta property="og:'+k+'" content="[^"]*">'), '<meta property="og:'+k+'" content="'+E(v)+'">');
  }
  const boot = {
    lang: l, title: m.title, heading: m.heading, links: Object.fromEntries(LANGS.map(lang => [lang, pathFor(p, lang)+(preset?pilot.slug+'/':'')])),
    place: { id: p.id, name: n, latitude: p.latitude, longitude: p.longitude },
    forecast: c?.data, at: c?.at, expires: c?.expires,
    ...(preset?{dayOffset:offset,days:preset.days,extended:pilot.extended||undefined}:{}),
  };
  patch(/<head>/, '<head><script>window.mfSeoEnabled=true;window.mfPage=' + json(boot) + ';</script>' +
    (eligible ? (c ? alternatives : '') : '<meta name="robots" content="noindex,follow">'));
  patch(/<h1><button class="city-title" id="city"><\/button><\/h1>/,
    '<h1 class="mf-city-heading"><button class="city-title" id="city">' + E(m.heading) + '</button></h1>');
  patch(/<!-- MF_DIRECTORY -->/, footerSources);
  if(!preset){
    patch(/<!-- MF_TOMORROW --><button type="button" data-day-offset="1" aria-pressed="false">[^<]*<\/button>/,tomorrowLink(l,pathFor(p,l)));
    patch(/id="periodControls" hidden>/,'id="periodControls">');
  }
  if(preset){
    const base=pathFor(p,l);
    const links=periodKeys.map(k=>'<a href="'+E(base+k+'/')+'"'+(pilot?.slug===k?' aria-current="page"':'')+'>'+E(labelForPeriod(k,l))+'</a>');
    links.unshift('<a href="'+E(base)+'">'+E(periodStrings[l][11])+'</a>');
    h=h.replace('<div class="day-list" id="days"></div></section>','<div class="day-list" id="days"></div><nav aria-label="'+(l==='ru'?'Прогноз по периодам':E(periodStrings[l][9]))+'" style="display:flex;flex-wrap:wrap;gap:8px 14px;padding-block:12px">'+links.join('')+'</nav></section>');
  }
  if (related.length) {
    const title = pageLabels[l][8], country = countryName(p.country, l);
    const links = related.map(place => '<li><a href="' + E(pathFor(place,l)) + '">' +
      E([nameFor(place,l), place.region].filter(Boolean).join(' · ')) + '</a></li>').join('');
    patch(/<!-- MF_RELATED -->/, '<details class="mf-related"><summary>' + E(title) + '</summary><ul>' +
      links + '<li><a href="/' + l + '/places/' + p.country.toLowerCase() + '/">' + E(country) + '</a></li></ul></details>');
  }
  if (!c) {
    const unavailable = {ru:'Прогноз недоступен',en:'Forecast unavailable',de:'Vorhersage nicht verfügbar',nl:'Verwachting niet beschikbaar',uk:'Прогноз недоступний',es:'Pronóstico no disponible',fr:'Prévisions indisponibles',pt:'Previsão indisponível'};
    patch(/<div id="skeleton" class="skeleton">[^<]*<\/div>/,
      '<div id="skeleton" class="skeleton">' + E(unavailable[l]) + '</div>');
    return h;
  }
  const d = c.data, t = x => Number.isFinite(x) ? Math.round(x) + '°' : '—';
  const [feels, updated, today, tomorrow, humidity, wind, unit, fortnight] = pageLabels[l];
  const date = dateFormats[l];
  const stamp = new Date(c.at + d.utc_offset_seconds * 1000).toLocaleString(l, {
    timeZone:'UTC', dateStyle:'short', timeStyle:'short',
  });
  patch(/<div class="timestamp" id="timestamp" aria-live="polite">[^<]*<\/div>/,
    '<div class="timestamp" id="timestamp" aria-live="polite">' + E(updated + ' ' + stamp) + '</div>');
  patch(/<div id="skeleton" class="skeleton">[^<]*<\/div>/, '<div id="skeleton" class="skeleton" hidden></div>');
  patch(/<div class="weather-body" id="weatherBody" hidden>/, '<div class="weather-body" id="weatherBody">');
  patch(/<div class="primary-weather" id="current"><\/div>/,
    '<div class="primary-weather" id="current"><div class="temperature">' + t(offset?d.daily.temperature_2m_min[offset]:d.current.temperature_2m) +
    '</div><div class="feels">' + E(offset?offset===1?pageLabels[l][3]:periodStrings[l][16]:feels) + ' ' + t(offset?d.daily.temperature_2m_max[offset]:d.current.apparent_temperature) + '</div></div>');
  const afterTomorrow={ru:'Послезавтра',en:'Day after tomorrow',de:'Übermorgen',nl:'Overmorgen',uk:'Післязавтра',es:'Pasado mañana',fr:'Après-demain',pt:'Depois de amanhã'}[l];
  const days = d.daily.time.slice(0,count).map((value, i) =>
    '<div class="day-row mf-day"><time datetime="' + E(value) + '">' + E([today,tomorrow,afterTomorrow][i] ??
      date.format(new Date(value + 'T12:00Z'))) + '</time><span class="low">' + t(d.daily.temperature_2m_min[i]) +
    '</span><span class="high">' + t(d.daily.temperature_2m_max[i]) + '</span><span class="rain">' +
    percent(d.daily.precipitation_probability_max[i]) + '</span></div>');
  const extendedRows=count===30?(periodRows(c,pilot.extended,30,true)??[]).slice(14).map(row=>
    '<div class="day-row mf-day mf-extended"><time datetime="'+E(row.date)+'">'+E(date.format(new Date(row.date+'T12:00Z')))+'</time><span class="low">'+t(row.min)+'</span><span class="high">'+t(row.max)+'</span><span class="rain">'+E(numberFormats[l].format(row.rain)+' '+periodStrings[l][17])+'</span></div>'):[];
  patch(/<div class="day-list" id="days"><\/div>/,
    '<div class="day-list" id="days">' + (preset?.days?days.concat(extendedRows).join(''):days.slice(0,4).join('') +
    '<details class="mf-ssr-days"><summary>' + E(fortnight) + '</summary>' + days.slice(4).join('') + '</details>')+'</div>');
  const available = days.length + extendedRows.length;
  if(preset?.days)patch(/<span id="periodLabel"[^>]*>[^<]*<\/span>/, '<span id="periodLabel" class="mf-period-count">'+E(new Intl.NumberFormat(l,{style:'unit',unit:'day',unitDisplay:'long'}).format(available))+'</span>');
  if(count===30){
    const status = [
      available<count && tr('Доступно {n} из {total} дней.').replace('{n}',available).replace('{total}',count),
      available>14 && tr('После 14-го дня прогноз ориентировочный.'),
    ].filter(Boolean).join(' ');
    patch(/<p class="mf-period-status" id="periodStatus" role="status" hidden><\/p>/,
      '<p class="mf-period-status" id="periodStatus" role="status">'+E(status)+'</p>');
  }
  if(offset)patch(/<h2 id="hourTitle">[^<]*<\/h2><span class="sub" id="hourSubtitle">[^<]*<\/span>/,
    '<h2 id="hourTitle">'+E(offset===1?pageLabels[l][3]:periodStrings[l][16])+(l==='ru'?' по часам':'')+'</h2><span class="sub" id="hourSubtitle">'+E(date.format(new Date(d.daily.time[offset]+'T12:00Z')))+'</span>');
  const hour = new Date(c.at + d.utc_offset_seconds * 1000).toISOString().slice(0, 13);
  const start = Math.max(0, d.hourly.time.findIndex(value => offset?value.startsWith(d.daily.time[offset]):value >= hour + ':00'));
  const midday = offset ? d.hourly.time.indexOf(d.daily.time[offset]+'T12:00') : -1;
  const representative = midday >= 0 ? midday : start;
  const conditions = offset ? Object.fromEntries(['wind_speed_10m','relative_humidity_2m','pressure_msl','time']
    .map(key => [key, d.hourly[key][representative]])) : d.current;
  const windSpeed = Number.isFinite(conditions.wind_speed_10m) ? numberFormats[l].format(conditions.wind_speed_10m) + ' ' + unit : '—';
  const pressure = Number.isFinite(conditions.pressure_msl) ?
    numberFormats[l].format(Math.round(conditions.pressure_msl * 0.7500617)) + ' ' + tr('мм рт. ст.') : '—';
  const metrics = [[humidity, percent(conditions.relative_humidity_2m)], [wind, windSpeed],
    [tr('Давление на уровне моря') + ' · ' + conditions.time.slice(11,16), pressure]];
  patch(/<div class="metrics" id="metrics"><\/div>/, '<div class="metrics" id="metrics">' +
    metrics.map(([label,value]) => '<div class="metric-item"><div class="metric-label">' + E(label) +
      '</div><div class="metric-val">' + E(value) + '</div></div>').join('') + '</div>');
  const hourRows=offset?d.hourly.time.slice(start).slice(0,26).filter(v=>v.startsWith(d.daily.time[offset])):d.hourly.time.slice(start,start+24);
  patch(/<div class="hour-strip" id="hours"><\/div>/, '<div class="hour-strip" id="hours">' +
    hourRows.map((value, i) =>
      '<div class="hour"><time class="hour-time" datetime="' + E(value) + '">' + E(value.slice(11,16)) +
      '</time><div class="hour-value">' + t(d.hourly.temperature_2m[start + i]) + '</div><div class="hour-secondary">' +
      percent(d.hourly.precipitation_probability[start + i]) + '</div></div>').join('') + '</div>');
  return h;
}
const dateFormats = Object.fromEntries(LANGS.map(lang => [lang,
  new Intl.DateTimeFormat(lang, {timeZone:'UTC', weekday:'short', day:'numeric', month:'short'})]));
const numberFormats = Object.fromEntries(LANGS.map(lang => [lang, new Intl.NumberFormat(lang,{maximumFractionDigits:1})]));
const percent = value => Number.isFinite(value) ? Math.round(value) + '%' : '—';
const footerSources = '<a class="footer-credit" href="https://www.geonames.org/">GeoNames</a>' +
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
export { LANGS, INDEX_LANGS, ORIGIN, E, pathFor, parsePath, nameFor, metadata, validForecast, forecastExpiry, forecastDayEnd, forecastURL, forecastUnits, parsePeriodPage, periodPagePaths, periodLandingPaths, renderPeriodLanding, tomorrowLink,
  brandHome, prepareTemplates, renderPage, sitemapIndex, sitemap, searchTerms, searchDays, searchDayOffset, searchLanding, countryName, directoryLabel, footerSources };
