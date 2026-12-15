import { E, LANGS, INDEX_LANGS, ORIGIN, nameFor, countryName, pathFor } from './core.mjs';

export const widgetSizes = {
  compact:{ width:300, height:172 }, standard:{ width:420, height:212 }, wide:{ width:620, height:212 },
};
const copy = {
  es:{
    title:'Widget gratuito del tiempo para tu sitio web',description:'Muestra el tiempo actual y el pronóstico de tu ciudad. Elige idioma, tamaño y tema, y copia el código HTML.',
    terms:'Gratis para sitios no comerciales. Mantén visible la atribución de los datos.',
    city:'Ciudad',search:'Escribe el nombre de una ciudad',language:'Idioma',size:'Tamaño',compact:'Compacto',standard:'Estándar',wide:'Ancho',
    theme:'Tema',light:'Claro',dark:'Oscuro',preview:'Vista previa',html:'Código HTML',copy:'Copiar código',copied:'Código copiado',
    fallback:'Código seleccionado para copiar',select:'Selecciona una ciudad de la lista',none:'Ciudad no encontrada',error:'Búsqueda temporalmente no disponible',
    today:'Hoy',tomorrow:'Mañana',wind:'Viento',speed:'m/s',unavailable:'Pronóstico temporalmente no disponible. Recarga la página más tarde.',
  },
  fr:{
    title:'Widget météo gratuit pour votre site',description:'Affichez la météo actuelle et les prévisions de votre ville. Choisissez la langue, la taille et le thème, puis copiez le code HTML.',
    terms:'Gratuit pour les sites non commerciaux. Conservez la mention de la source des données.',
    city:'Ville',search:'Saisissez le nom d’une ville',language:'Langue',size:'Taille',compact:'Compact',standard:'Standard',wide:'Large',
    theme:'Thème',light:'Clair',dark:'Sombre',preview:'Aperçu',html:'Code HTML',copy:'Copier le code',copied:'Code copié',
    fallback:'Code sélectionné pour la copie',select:'Sélectionnez une ville dans la liste',none:'Ville introuvable',error:'Recherche temporairement indisponible',
    today:'Aujourd’hui',tomorrow:'Demain',wind:'Vent',speed:'m/s',unavailable:'Prévisions temporairement indisponibles. Rechargez la page plus tard.',
  },
  pt:{
    title:'Widget meteorológico gratuito para o seu site',description:'Apresente o tempo atual e a previsão da sua cidade. Escolha o idioma, o tamanho e o tema e copie o código HTML.',
    terms:'Gratuito para sites não comerciais. Mantenha visível a atribuição da fonte.',
    city:'Cidade',search:'Introduza o nome da cidade',language:'Idioma',size:'Tamanho',compact:'Compacto',standard:'Padrão',wide:'Largo',
    theme:'Tema',light:'Claro',dark:'Escuro',preview:'Pré-visualização',html:'Código HTML',copy:'Copiar código',copied:'Código copiado',
    fallback:'Código selecionado para copiar',select:'Selecione uma cidade da lista',none:'Cidade não encontrada',error:'Pesquisa temporariamente indisponível',
    today:'Hoje',tomorrow:'Amanhã',wind:'Vento',speed:'m/s',unavailable:'Previsão temporariamente indisponível. Recarregue a página mais tarde.',
  },
  uk:{
    title:'Безкоштовний віджет погоди для сайту', description:'Покажіть поточну погоду та прогноз для свого міста. Виберіть мову, розмір і тему, а потім скопіюйте HTML-код.',
    terms:'Безкоштовно для некомерційних сайтів. Зберігайте зазначення джерела прогнозу.',
    city:'Місто', search:'Введіть назву міста', language:'Мова', size:'Розмір', compact:'Компактний', standard:'Стандартний', wide:'Широкий',
    theme:'Тема', light:'Світла', dark:'Темна', preview:'Попередній перегляд', html:'HTML-код', copy:'Скопіювати код', copied:'Код скопійовано',
    fallback:'Код виділено для копіювання', select:'Виберіть місто зі списку', none:'Місто не знайдено', error:'Пошук тимчасово недоступний',
    today:'Сьогодні', tomorrow:'Завтра', wind:'Вітер', speed:'м/с', unavailable:'Прогноз тимчасово недоступний. Оновіть сторінку пізніше.',
  },
  ru:{
    title:'Бесплатный виджет погоды для сайта', description:'Покажите текущую погоду и прогноз для своего города. Выберите язык, размер и тему, затем скопируйте HTML-код.',
    terms:'Бесплатно для некоммерческих сайтов. Сохраняйте указание источника прогноза.',
    city:'Город', search:'Введите название города', language:'Язык', size:'Размер', compact:'Компактный', standard:'Стандартный', wide:'Широкий',
    theme:'Тема', light:'Светлая', dark:'Тёмная', preview:'Предпросмотр', html:'HTML-код', copy:'Скопировать код', copied:'Код скопирован',
    fallback:'Выделили код для копирования', select:'Выберите город из списка', none:'Город не найден', error:'Поиск временно недоступен',
    today:'Сегодня', tomorrow:'Завтра', wind:'Ветер', speed:'м/с', unavailable:'Прогноз временно недоступен. Обновите страницу позже.',
  },
  en:{
    title:'Free weather widget for your website', description:'Show current weather and a short forecast for your city. Choose a language, size and theme, then copy the HTML.',
    terms:'Free for non-commercial websites. Keep the forecast attribution visible.',
    city:'City', search:'Enter a city name', language:'Language', size:'Size', compact:'Compact', standard:'Standard', wide:'Wide',
    theme:'Theme', light:'Light', dark:'Dark', preview:'Preview', html:'HTML embed code', copy:'Copy code', copied:'Code copied',
    fallback:'Code selected for copying', select:'Choose a city from the list', none:'No matching city', error:'City search is temporarily unavailable',
    today:'Today', tomorrow:'Tomorrow', wind:'Wind', speed:'m/s', unavailable:'Forecast temporarily unavailable. Reload the page later.',
  },
  de:{
    title:'Kostenloses Wetter-Widget für Ihre Website', description:'Zeigen Sie das aktuelle Wetter und die Vorhersage für Ihren Ort an. Wählen Sie Sprache, Größe und Design und kopieren Sie den HTML-Code.',
    terms:'Kostenlos für nichtkommerzielle Websites. Bitte zeigen Sie die Quelle der Wetterdaten an.',
    city:'Ort', search:'Ortsnamen eingeben', language:'Sprache', size:'Größe', compact:'Kompakt', standard:'Standard', wide:'Breit',
    theme:'Design', light:'Hell', dark:'Dunkel', preview:'Vorschau', html:'HTML-Code', copy:'Code kopieren', copied:'Code kopiert',
    fallback:'Code zum Kopieren ausgewählt', select:'Wählen Sie einen Ort aus der Liste', none:'Kein Ort gefunden', error:'Ortssuche vorübergehend nicht verfügbar',
    today:'Heute', tomorrow:'Morgen', wind:'Wind', speed:'m/s', unavailable:'Vorhersage vorübergehend nicht verfügbar. Laden Sie die Seite später neu.',
  },
  nl:{
    title:'Gratis weerwidget voor je website', description:'Toon het huidige weer en de korte verwachting voor je plaats. Kies de taal, grootte en het thema en kopieer de HTML-code.',
    terms:'Gratis voor niet-commerciële websites. Laat de bron van de weersverwachting zichtbaar.',
    city:'Plaats', search:'Vul een plaatsnaam in', language:'Taal', size:'Grootte', compact:'Compact', standard:'Standaard', wide:'Breed',
    theme:'Thema', light:'Licht', dark:'Donker', preview:'Voorbeeld', html:'HTML-code', copy:'Code kopiëren', copied:'Code gekopieerd',
    fallback:'Code geselecteerd om te kopiëren', select:'Kies een plaats uit de lijst', none:'Geen plaats gevonden', error:'Zoeken is tijdelijk niet beschikbaar',
    today:'Vandaag', tomorrow:'Morgen', wind:'Wind', speed:'m/s', unavailable:'Verwachting tijdelijk niet beschikbaar. Vernieuw de pagina later.',
  },
};
export const languageNames = { ru:'Русский', en:'English', de:'Deutsch', nl:'Nederlands', uk:'Українська',es:'Español',fr:'Français',pt:'Português' };
export const builderPath = lang => '/' + lang + '/widget/';
export const framePath = (id,lang,theme,size) => '/embed/weather/' + id + '/' + lang + '/' + theme + '/' + size + '/';
export function parseFrame(path) {
  const match = path.match(/^\/embed\/weather\/([1-9][0-9]{0,11})\/(ru|en|de|nl|uk|es|fr|pt)\/(light|dark)\/(compact|standard|wide)\/$/);
  return match && { id:Number(match[1]), lang:match[2], theme:match[3], size:match[4] };
}
export const widgetLink = (lang,id = '') => '<a class="footer-credit" id="mfWidget" href="' + builderPath(lang) +
  (id ? '?city=' + id : '') + '">' + E(({ru:'Виджет погоды',en:'Weather widget',de:'Wetter-Widget',nl:'Weerwidget',uk:'Віджет погоди',es:'Widget del tiempo',fr:'Widget météo',pt:'Widget meteorológico'})[lang]) + '</a>';
const scriptData = value => JSON.stringify(value).replace(/</g,'\\u003c');

function embedCode(url, size, title) {
  return '<iframe src="' + E(url) + '" title="' + E(title) + '" width="' + size.width + '" height="' + size.height +
    '" style="display:block;width:100%;max-width:' + size.width + 'px;border:0" loading="lazy" referrerpolicy="no-referrer"></iframe>';
}
function option(value, label, selected = false) {
  return '<option value="' + value + '"' + (selected ? ' selected' : '') + '>' + E(label) + '</option>';
}
const builderCSS = `
:root{color:#1c2b39;background:#f5f8fb;font:16px/1.55 system-ui,sans-serif;color-scheme:light;--accent:#185e94;--line:#d4dee8}
*{box-sizing:border-box}body{margin:0}main{max-width:900px;margin:auto;padding:clamp(16px,5vw,44px)}
nav{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}a{color:var(--accent)}
.brand{font-weight:700;text-decoration:none;color:#21374b}.languages{display:flex;gap:12px;font-size:.85rem}.languages a[aria-current]{color:inherit;font-weight:650}
h1{font-size:clamp(1.65rem,4vw,2.55rem);line-height:1.12;margin:26px 0 10px;letter-spacing:-.025em}p{margin:0 0 16px}
.description{color:#4f6273;max-width:62ch}.settings{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 14px;background:#fff;padding:16px;border:1px solid var(--line);border-radius:14px}
.city{grid-column:1/-1}.field{display:grid;gap:5px;font-weight:600}
input,select,button,textarea{font:inherit}input,select,textarea{min-width:0;width:100%;border:1px solid var(--line);border-radius:8px;background:#fff;color:inherit;padding:8px 10px}
input,select,button{min-height:44px}:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
[hidden]{display:none!important}.results{margin:8px 0 0;padding:0;list-style:none}.results button{width:100%;font-weight:500;border:0;border-bottom:1px solid var(--line);border-radius:0;background:white;color:var(--accent);text-align:left;padding:6px 4px}
h2{font-size:1.1rem;margin:20px 0 10px}.preview{padding:12px;background:#e9eff5;border-radius:14px}.preview iframe{max-width:100%;border:0;display:block}
textarea{display:block;font-size:.86rem;resize:vertical}
button{background:#165b90;color:white;border:0;border-radius:8px;padding:8px 14px;cursor:pointer;font-weight:650}.copy{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:10px}
.status{font-size:.88rem;color:#475f72}.status:empty{display:none}.credit{font-size:.82rem;color:#566c80;margin-top:20px}
@media(max-width:480px){.settings{grid-template-columns:1fr}.preview{padding:8px}}
`;

export function builderPage(lang, place, asset) {
  const t = copy[lang], title = t.title + ' | Meteofact';
  const paths = INDEX_LANGS.includes(lang) ? INDEX_LANGS.map(l => '<link rel="alternate" hreflang="' + l + '" href="' + ORIGIN + builderPath(l) + '">').join('') + '<link rel="alternate" hreflang="x-default" href="' + ORIGIN + builderPath('en') + '">' : '<meta name="robots" content="noindex,follow">';
  const languages = LANGS.map(l => '<a href="' + builderPath(l) + (place.id === 701404 ? '' : '?city=' + place.id) +
    '" lang="' + l + '"' + (l === lang ? ' aria-current="page"' : '') + '>' + languageNames[l] + '</a>').join('');
  const cityName = [nameFor(place,lang),place.region,countryName(place.country,lang)].filter(Boolean).join(' · ');
  const src = framePath(place.id,lang,'light','standard'), frameTitle = 'Meteofact · ' + nameFor(place,lang);
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + E(title) + '</title><meta name="description" content="' + E(t.description) + '"><link rel="canonical" href="' +
    ORIGIN + builderPath(lang) + '">' + paths + '<style>' + builderCSS + '</style></head><body><main><nav><a class="brand" href="/">Meteofact</a><div class="languages">' + languages +
    '</div></nav><h1>' + E(t.title) + '</h1><p class="description">' + E(t.description) + '</p>' +
    '<section class="settings"><div class="city"><label class="field" for="widget-city">' + E(t.city) +
    '<input id="widget-city" type="search" autocomplete="off" maxlength="120" placeholder="' + E(t.search) + '" value="' + E(cityName) +
    '"></label><p id="widget-search-status" class="status" role="status"></p><ul id="widget-results" class="results" hidden></ul></div>' +
    '<label class="field">' + E(t.language) + '<select id="widget-language">' + LANGS.map(l => option(l,languageNames[l],l === lang)).join('') +
    '</select></label><label class="field">' + E(t.size) + '<select id="widget-size">' +
    Object.keys(widgetSizes).map(size => option(size,t[size],size === 'standard')).join('') +
    '</select></label><label class="field">' + E(t.theme) + '<select id="widget-theme">' +
    option('light',t.light) + option('dark',t.dark) + '</select></label></section><h2>' + E(t.preview) +
    '</h2><div class="preview">' + embedCode(src,widgetSizes.standard,frameTitle).replace('<iframe ', '<iframe id="widget-preview" ') +
    '</div><h2><label for="widget-code">' + E(t.html) + '</label></h2><textarea id="widget-code" readonly rows="4">' +
    E(embedCode(ORIGIN + src,widgetSizes.standard,frameTitle)) + '</textarea><div class="copy"><button type="button" id="widget-copy">' +
    E(t.copy) + '</button><span class="status" id="widget-copy-status" role="status"></span></div><p class="credit">' +
    E(t.terms) + ' <a href="https://open-meteo.com/en/terms">Open-Meteo</a> · <a href="https://www.geonames.org/">GeoNames</a> · ' +
    '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p></main>' +
    '<script type="application/json" id="widget-config">' + scriptData({
      origin:ORIGIN, lang, id:place.id, label:nameFor(place,lang), sizes:widgetSizes,
      text:{copied:t.copied,fallback:t.fallback,select:t.select,none:t.none,error:t.error},
    }) + '</script><script src="' + E(asset) + '" defer></script></body></html>';
}

const frameCSS = `
:root{font:14px/1.3 system-ui,sans-serif;color:#183044;background:transparent;--bg:#f6f9fc;--muted:#475f72;--line:#d7e3ec;--link:#165a8d}
:root.dark{color-scheme:dark;color:#edf4f9;--bg:#172837;--muted:#b9ccda;--line:#3b5365;--link:#a9ddff}
*{box-sizing:border-box}body{margin:0;padding:2px}.card{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
h1{font-size:1.06rem;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.now{font-size:2rem;line-height:1.1;font-weight:650;margin:3px 0}
.now small{font-size:.8rem;font-weight:500;color:var(--muted)}.wind,.place,.links{font-size:.78rem;color:var(--muted)}.place{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.forecast{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;border-top:1px solid var(--line);margin-top:6px;padding-top:6px;font-size:.8rem}
.forecast span,.forecast b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.forecast span{color:var(--muted)}
.links{display:flex;justify-content:space-between;gap:5px;flex-wrap:wrap;margin:6px 0 0}
a{color:var(--link)}.compact .wind,.compact .place,.compact .forecast>div:nth-child(3){display:none}.compact .forecast{grid-template-columns:1fr 1fr}
.wide .forecast{gap:12px}.unavailable{font-size:.9rem;margin:8px 0}
`;
const dateFormats = Object.fromEntries(LANGS.map(lang=>[lang,new Intl.DateTimeFormat(lang,{ timeZone:'UTC', weekday:'short' })]));
const windFormats = Object.fromEntries(LANGS.map(lang=>[lang,new Intl.NumberFormat(lang,{maximumFractionDigits:1})]));
const temp = value => Number.isFinite(value) ? Math.round(value) + '°' : '—';
const conditions = {
  es:['Despejado','Nuboso','Niebla','Llovizna','Lluvia','Nieve','Tormentas'],
  fr:['Dégagé','Nuageux','Brouillard','Bruine','Pluie','Neige','Orages'],
  pt:['Céu limpo','Nublado','Nevoeiro','Chuvisco','Chuva','Neve','Trovoadas'],
  uk:['Ясно','Хмарно','Туман','Мряка','Дощ','Сніг','Гроза'],
  ru:['Ясно','Облачно','Туман','Морось','Дождь','Снег','Гроза'],
  en:['Clear','Cloudy','Fog','Drizzle','Rain','Snow','Thunderstorms'],
  de:['Klar','Bewölkt','Nebel','Nieselregen','Regen','Schnee','Gewitter'],
  nl:['Helder','Bewolkt','Mist','Motregen','Regen','Sneeuw','Onweer'],
};
function condition(code, lang) {
  if (!Number.isInteger(code) || code < 0 || code > 99) return '';
  const index = code === 0 ? 0 : code <= 3 ? 1 : code <= 48 ? 2 : code <= 57 ? 3 :
    (code >= 71 && code <= 77) || (code >= 85 && code <= 86) ? 5 : code < 95 ? 4 : 6;
  return conditions[lang][index];
}
export function framePage(place,{lang,theme,size},forecast) {
  const t = copy[lang], city = nameFor(place,lang);
  const context = [place.region,countryName(place.country,lang)].filter(Boolean).join(' · ');
  let details = '<p class="unavailable">' + E(t.unavailable) + '</p>';
  if (forecast) {
    const { current,daily } = forecast.data;
    const wind = Number.isFinite(current.wind_speed_10m) ? windFormats[lang].format(current.wind_speed_10m) + ' ' + t.speed : '—';
    const days = daily.time.slice(0,size === 'compact' ? 2 : 3).map((day,i) => '<div><span>' + E([t.today,t.tomorrow][i] ??
      dateFormats[lang].format(new Date(day + 'T12:00Z'))) + '</span><b>' + temp(daily.temperature_2m_min[i]) + ' / ' +
      temp(daily.temperature_2m_max[i]) + '</b></div>');
    details = '<p class="now">' + temp(current.temperature_2m) + ' <small>' +
      E(condition(current.weather_code,lang)) + '</small></p><div class="wind">' + E(t.wind + ' ' + wind) +
      '</div><div class="forecast">' + days.join('') + '</div>';
  }
  return '<!doctype html><html lang="' + lang + '" class="' + theme + ' ' + size + '"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>Meteofact · ' +
    E(city) + '</title><style>' + frameCSS + '</style></head><body><main class="card"><h1>' + E(city) +
    '</h1><div class="place">' + E(context) + '</div>' + details + '<p class="links"><a href="' + E(ORIGIN + pathFor(place,lang)) +
    '" target="_blank" rel="nofollow noopener noreferrer">Meteofact</a><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>' +
    '</p></main></body></html>';
}
