import { E, LANGS, INDEX_LANGS, ORIGIN, nameFor, countryName, pathFor, directoryLabel, footerPeriodLink } from './core.mjs';

export const widgetSizes = {
  compact:{ width:300, height:172 }, standard:{ width:420, height:212 }, wide:{ width:620, height:212 }, extended:{ width:420, height:330 },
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
const studio = {"ru":["Виджеты погоды для сайта","Создайте свой виджет","Настроить","Авто","Голубая","Прозрачная","Расширенный","Температура","Углы","Скруглённые","Прямые","Подробный прогноз","Скопируйте HTML и вставьте в HTML-блок своего сайта."],"en":["Weather widgets for your website","Customize your widget","Create","Automatic","Blue","Transparent","Extended","Temperature","Corners","Rounded","Square","Full forecast","Copy the HTML and paste it into your website's HTML block."],"de":["Wetter-Widgets für Ihre Website","Widget anpassen","Erstellen","Automatisch","Blau","Transparent","Erweitert","Temperatur","Ecken","Abgerundet","Eckig","Vorhersage","HTML kopieren und in einen HTML-Block einfügen."],"nl":["Weerwidgets voor je website","Pas je widget aan","Maken","Automatisch","Blauw","Transparant","Uitgebreid","Temperatuur","Hoeken","Afgerond","Recht","Volledige verwachting","Kopieer de HTML naar een HTML-blok op je site."],"uk":["Віджети погоди для сайту","Налаштуйте свій віджет","Створити","Авто","Блакитна","Прозора","Розширений","Температура","Кути","Заокруглені","Прямі","Детальний прогноз","Скопіюйте HTML і вставте в HTML-блок сайту."],"es":["Widgets del tiempo para tu web","Personaliza tu widget","Crear","Automático","Azul","Transparente","Ampliado","Temperatura","Esquinas","Redondeadas","Rectas","Pronóstico completo","Copia el HTML y pégalo en un bloque HTML de tu web."],"fr":["Widgets météo pour votre site","Personnalisez votre widget","Créer","Automatique","Bleu","Transparent","Étendu","Température","Coins","Arrondis","Carrés","Prévisions complètes","Copiez le HTML dans un bloc HTML de votre site."],"pt":["Widgets meteorológicos para o seu site","Personalize o widget","Criar","Automático","Azul","Transparente","Expandido","Temperatura","Cantos","Arredondados","Retos","Previsão completa","Copie o HTML para um bloco HTML do seu site."]};
const brandMark = '<svg aria-hidden="true" viewBox="0 0 28 28" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M4 19c4-8 7-10 10-10s6 2 10 10M4 24h20M14 3v2"/></svg>';
export const languageNames = { ru:'Русский', en:'English', de:'Deutsch', nl:'Nederlands', uk:'Українська',es:'Español',fr:'Français',pt:'Português' };
export const builderPath = lang => '/' + lang + '/widget/';
export const framePath = (id,lang,theme,size) => '/embed/weather/' + id + '/' + lang + '/' + theme + '/' + size + '/';
export function parseFrame(path) {
  const match = path.match(/^\/embed\/weather\/([1-9][0-9]{0,11})\/(ru|en|de|nl|uk|es|fr|pt)\/(light|dark|auto|blue|transparent)\/(compact|standard|wide|extended)\/(?:([cf])\/(round|square)\/)?$/);
  return match && { id:Number(match[1]), lang:match[2], theme:match[3], size:match[4], unit:match[5] || 'c', shape:match[6] || 'round' };
}
export const widgetLink = (lang,id = '') => '<a class="footer-credit" id="mfWidget" href="' + builderPath(lang) +
  (id ? '?city=' + id : '') + '">' + E(({ru:'Виджеты погоды',en:'Weather widgets',de:'Wetter-Widgets',nl:'Weerwidgets',uk:'Віджети погоди',es:'Widgets del tiempo',fr:'Widgets météo',pt:'Widgets meteorológicos'})[lang]) + '</a>';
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
main{max-width:1060px}.brand{display:inline-flex;align-items:center;gap:7px;color:#245d90;font-size:1.15rem;letter-spacing:-.04em}.languages{flex-wrap:wrap;gap:8px 12px}.studio-layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);gap:22px;align-items:start}.settings{grid-template-columns:repeat(2,minmax(0,1fr));border-radius:18px;padding:20px;box-shadow:0 10px 28px #203b5510}.preview{display:grid;place-items:center;min-height:250px;padding:12px;background:linear-gradient(145deg,#e8f1fa,#f3f6fa);border:1px solid #dce5ef;border-radius:20px}.studio-result h2:first-child{margin-top:0}.copy button{width:100%;border-radius:11px;background:#2365a3}textarea{background:#f9fbfd}.description{margin-bottom:24px}.install{padding:14px;background:white;border-radius:12px;margin:20px 0;border:1px solid var(--line)}
@media(max-width:740px){.studio-layout{grid-template-columns:1fr;gap:16px}.settings{padding:14px}.preview{padding:8px}}@media(max-width:350px){.settings{grid-template-columns:1fr}}
`;

export function builderPage(lang, place, asset, seasonHead='', seasonalBrand=brandMark, subpageHead='') {
  const t = copy[lang], x = studio[lang], title = t.title + ' | Meteofact';
  const paths = INDEX_LANGS.includes(lang) ? INDEX_LANGS.map(l => '<link rel="alternate" hreflang="' + l + '" href="' + ORIGIN + builderPath(l) + '">').join('') + '<link rel="alternate" hreflang="x-default" href="' + ORIGIN + builderPath('en') + '">' : '<meta name="robots" content="noindex,follow">';
  const languages = LANGS.map(l => '<a href="' + builderPath(l) + (place.id === 701404 ? '' : '?city=' + place.id) +
    '" lang="' + l + '"' + (l === lang ? ' aria-current="page"' : '') + '>' + languageNames[l] + '</a>').join('');
  const cityName = [nameFor(place,lang),place.region,countryName(place.country,lang)].filter(Boolean).join(' · ');
  const src = framePath(place.id,lang,'light','standard'), frameTitle = 'Meteofact · ' + nameFor(place,lang);
  return '<!doctype html><html lang="' + lang + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + E(title) + '</title><meta name="description" content="' + E(t.description) + '"><link rel="canonical" href="' +
    ORIGIN + builderPath(lang) + '">' + paths + '<style>' + builderCSS + '</style>' + seasonHead + subpageHead + '<link rel="icon" href="/favicon.ico"></head><body class="mf-subpage"><main class="mf-page-shell"><nav class="mf-page-bar"><a class="brand" href="/">' + seasonalBrand + 'meteofact.ru</a><div class="languages">' + languages +
    '</div></nav><h1 class="mf-page-title">' + E(t.title) + '</h1><p class="description">' + E(t.description) + '</p>' +
    '<div class="studio-layout"><section class="settings"><div class="city"><label class="field" for="widget-city">' + E(t.city) +
    '<input id="widget-city" type="search" autocomplete="off" maxlength="120" placeholder="' + E(t.search) + '" value="' + E(cityName) +
    '"></label><p id="widget-search-status" class="status" role="status"></p><ul id="widget-results" class="results" hidden></ul></div>' +
    '<label class="field">' + E(t.language) + '<select id="widget-language">' + LANGS.map(l => option(l,languageNames[l],l === lang)).join('') +
    '</select></label><label class="field">' + E(t.size) + '<select id="widget-size">' +
    Object.keys(widgetSizes).map(size => option(size,t[size] || x[6],size === 'standard')).join('') +
    '</select></label><label class="field">' + E(t.theme) + '<select id="widget-theme">' +
    option('light',t.light) + option('dark',t.dark) + option('auto',x[3]) + option('blue',x[4]) + option('transparent',x[5]) +
    '</select></label><label class="field">' + E(x[7]) + '<select id="widget-unit">' + option('c','°C') + option('f','°F') +
    '</select></label><label class="field">' + E(x[8]) + '<select id="widget-shape">' + option('round',x[9]) + option('square',x[10]) +
    '</select></label></section><section class="studio-result"><h2>' + E(t.preview) +
    '</h2><div class="preview">' + embedCode(src,widgetSizes.standard,frameTitle).replace('<iframe ', '<iframe id="widget-preview" ') +
    '</div><h2><label for="widget-code">' + E(t.html) + '</label></h2><textarea id="widget-code" readonly rows="4">' +
    E(embedCode(ORIGIN + src,widgetSizes.standard,frameTitle)) + '</textarea><div class="copy"><button type="button" id="widget-copy">' +
    E(t.copy) + '</button><span class="status" id="widget-copy-status" role="status"></span></div></section></div><p class="install">' + E(x[12]) + '</p><p class="credit">' +
    E(t.terms) + ' <a href="https://open-meteo.com/en/terms">Open-Meteo</a> · <a href="https://www.geonames.org/">GeoNames</a> · ' +
    '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p><footer class="mf-page-nav"><a href="/' + lang + '/places/">' + E(directoryLabel[lang]) + '</a>' + footerPeriodLink(lang) + '</footer></main>' +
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
:root{--bg:#fff;--line:#d8e5f1;--link:#2268a5}.card{border-radius:14px;padding:9px 12px}.blue{--bg:#e8f3ff;--line:#b8d5ef}.transparent{--bg:transparent}.square .card{border-radius:0}
@media(prefers-color-scheme:dark){:root.auto{color-scheme:dark;color:#edf4f9;--bg:#172837;--muted:#b9ccda;--line:#3b5365;--link:#a9ddff}}
.now{display:flex;align-items:center;gap:6px;min-height:38px;letter-spacing:-.04em}.temp-unit{font-size:.52em;font-weight:600;align-self:center;margin-left:-5px}.now small{letter-spacing:0;line-height:1.15}.weather-icon{width:36px;height:36px;flex-shrink:0}.forecast .weather-icon{width:21px;height:21px;display:block;margin:2px 0}.forecast b{font-weight:600}.links{align-items:center;margin-top:5px;font-size:.72rem}.links a:first-child{display:inline-flex;align-items:center;gap:3px;text-decoration:none;font-weight:650}.links a:first-child svg{width:14px;height:14px}.links a:last-child{text-decoration:none}.full-label{font-weight:400}.compact .full-label{display:none}.extended .forecast{grid-template-columns:1fr;gap:0}.extended .forecast>div{display:grid;grid-template-columns:minmax(0,1fr) 25px auto;align-items:center;gap:6px;border-bottom:1px solid var(--line);min-height:31px}.extended .forecast>div:last-child{border-bottom:0}.extended .now{font-size:2.6rem;min-height:48px}.extended .now .weather-icon{width:48px;height:48px}
/* Winter treatment keeps the selected color mode and transparent background. */
:root[data-mf-season="winter"]{--line:#9cc6e8}
:root[data-mf-season="winter"]:not(.transparent) .card{background:linear-gradient(140deg,#98cfff26,transparent 80px),var(--bg)}
:root[data-mf-season="winter"].dark{--line:#5b88ac}
@media(prefers-color-scheme:dark){:root[data-mf-season="winter"].auto{--line:#5b88ac}}
.mf-snow-particles{display:none}
@media(max-width:260px){.full-label{display:none}.card{padding:8px}.now{font-size:1.65rem}.links{font-size:.68rem}}
`;
const dateFormats = Object.fromEntries(LANGS.map(lang=>[lang,new Intl.DateTimeFormat(lang,{ timeZone:'UTC', weekday:'short' })]));
const windFormats = Object.fromEntries(LANGS.map(lang=>[lang,new Intl.NumberFormat(lang,{maximumFractionDigits:1})]));
const temp = (value,unit='c') => Number.isFinite(value) ? Math.round(unit==='f' ? value*9/5+32 : value) + '°' : '—';
function weatherIcon(code) {
  const snow=(code>=71&&code<=77)||code===85||code===86;
  const rain=(code>=51&&code<=67)||(code>=80&&code<=82)||code>=95;
  const fog=code===45||code===48;
  const sun='<circle cx="23" cy="12" r="8" fill="#ffca55" stroke="#e9a43c" stroke-width="1"/>';
  const cloud='<path d="M9 29a7 7 0 1 1 1-14 10 10 0 0 1 19 3 6 6 0 1 1 0 12Z" fill="#b9d5ec" stroke="#8baecb" stroke-width="1.2"/>';
  const marks=snow?'<g fill="#579fd5"><circle cx="12" cy="34" r="1.8"/><circle cx="21" cy="36" r="1.8"/><circle cx="29" cy="34" r="1.8"/></g>':rain?'<path d="m13 32-2 5m10-5-2 5m10-5-2 5" stroke="#438ed2" stroke-width="2" stroke-linecap="round"/>':fog?'<path d="M9 32h22M13 36h17" stroke="#91a9be" stroke-width="1.8" stroke-linecap="round"/>':'';
  return '<svg class="weather-icon" viewBox="0 0 40 40" aria-hidden="true" fill="none">' + (code===0?'<circle cx="20" cy="20" r="11" fill="#ffce55" stroke="#e9a43c" stroke-width="1.2"/><path d="M20 3v4m0 26v4M3 20h4m26 0h4M8 8l3 3m18 18 3 3M8 32l3-3m18-18 3-3" stroke="#eab14d" stroke-width="2" stroke-linecap="round"/>':(code===1||code===2?sun:'')+cloud+marks) + '</svg>';
}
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
export function framePage(place,{lang,theme,size,unit='c',shape='round'},forecast,seasonalBrand=brandMark,now=Date.now()) {
  const t = copy[lang], city = nameFor(place,lang);
  const date = new Date(now);
  let month = date.getUTCMonth()+1;
  const zone = forecast?.data?.timezone || place.timezone;
  if(zone){try{month=Number(new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'numeric'}).format(date))}catch{}}
  const winter = place.latitude>=23.5?[12,1,2].includes(month):place.latitude<=-23.5?[6,7,8].includes(month):false;
  const context = [place.region,countryName(place.country,lang)].filter(Boolean).join(' · ');
  let details = '<p class="unavailable">' + E(t.unavailable) + '</p>';
  if (forecast) {
    const { current,daily } = forecast.data;
    const wind = Number.isFinite(current.wind_speed_10m) ? windFormats[lang].format(current.wind_speed_10m) + ' ' + t.speed : '—';
    const days = daily.time.slice(0,size === 'compact' ? 2 : size === 'extended' ? 5 : 3).map((day,i) => '<div><span>' + E([t.today,t.tomorrow][i] ??
      dateFormats[lang].format(new Date(day + 'T12:00Z'))) + '</span>' + weatherIcon(daily.weather_code?.[i]) + '<b>' + temp(daily.temperature_2m_min[i],unit) + ' / ' +
      temp(daily.temperature_2m_max[i],unit) + '</b></div>');
    details = '<p class="now">' + temp(current.temperature_2m,unit) + '<span class="temp-unit">' + (unit==='f'?'F':'C') + '</span>' + weatherIcon(current.weather_code) + ' <small>' +
      E(condition(current.weather_code,lang)) + '</small></p><div class="wind">' + E(t.wind + ' ' + wind) +
      '</div><div class="forecast">' + days.join('') + '</div>';
  }
  return '<!doctype html><html lang="' + lang + '" class="' + theme + ' ' + size + (shape==='square'?' square':'') + '"' + (winter?' data-mf-season="winter"':'') + '><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>Meteofact · ' +
    E(city) + '</title><style>' + frameCSS + '</style></head><body><main class="card"><h1>' + E(city) +
    '</h1><div class="place">' + E(context) + '</div>' + details + '<p class="links"><a href="' + E(ORIGIN + pathFor(place,lang)) +
    '" target="_blank" rel="nofollow noopener noreferrer">' + (winter?seasonalBrand:brandMark) + 'Meteofact <span class="full-label">· ' + E(studio[lang][11]) + '</span></a><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>' +
    '</p></main></body></html>';
}
