import { LANGS, INDEX_LANGS, ORIGIN, E, pathFor, nameFor, metadata } from './core.mjs';

export const SHORT_DAYS = 14;
export const MAX_DAYS = 46;
export const popularDays = [3,5,7,10,30];
const maxPopularRank = 100;
const fields = ['temperature_2m_min','temperature_2m_max','precipitation_sum'];
export const seasonalUnits = 4; // ceil(46 / 14), one model, fewer than ten variables.
const dayMs = 86400000;
export function seasonalURL(place) {
  const u = new URL('https://seasonal-api.open-meteo.com/v1/seasonal');
  u.search = new URLSearchParams({latitude:place.latitude,longitude:place.longitude,
    models:'ecmwf_ec46_ensemble_mean',daily:fields.join(','),forecast_days:String(MAX_DAYS),timezone:'auto'});
  return u;
}
export function localDate(now, offset) {
  return new Date(now + offset * 1000).toISOString().slice(0,10);
}
const addDays = (date, n) => new Date(Date.parse(date+'T00:00:00Z') + n * dayMs).toISOString().slice(0,10);
export function seasonalExpiry(data, now) {
  const d = data?.daily, offset = data?.utc_offset_seconds;
  if (!Number.isInteger(offset) || Math.abs(offset)>14*3600 || !Array.isArray(d?.time) ||
      d.time.length < 15 || d.time.length > MAX_DAYS ||
      d.time[0] !== localDate(now,offset) ||
      !d.time.every((date,i)=>date===addDays(d.time[0],i)) ||
      !fields.every(k=>Array.isArray(d[k]) && d[k].length===d.time.length)) return 0;
  // Nulls at the end of a model run are not treated as actual predictions.
  const available = d.time.findIndex((_,i)=>!fields.every(k=>Number.isFinite(d[k][i])) ||
    d.temperature_2m_min[i]>d.temperature_2m_max[i] || d.precipitation_sum[i]<0);
  if (available>=0 && available<15) return 0;
  if (available>=0) for (const k of ['time',...fields]) d[k]=d[k].slice(0,available);
  return Math.min(now+12*3600000, Date.parse(addDays(d.time[0],1)+'T00:00:00Z')-offset*1000);
}
export function periodPath(place,lang,days) {
  return pathFor(place,lang)+(days===SHORT_DAYS?'':days+'-days/');
}
export function parsePeriod(path) {
  const m=path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/weather\/(?:[a-z0-9-]{1,100}-)?([1-9]\d{0,11})\/(?:([1-9]|[1-3]\d|4[0-6])-days|forecast)\/?$/);
  return m ? {lang:m[1],id:Number(m[2]),days:m[3]?Number(m[3]):null} : null;
}
export function demandMap(rows) {
  if (!Array.isArray(rows) || rows.length>200) throw Error('Period demand must contain at most 200 entries');
  const map=new Map();
  for(const entry of rows) {
    const {id,days}=entry;
    if(!Number.isSafeInteger(id)||id<1||id>999999999999||!Number.isInteger(days)||days<1||days>MAX_DAYS||days===SHORT_DAYS)
      throw Error('Invalid period demand entry');
    if(!map.has(id))map.set(id,new Set());
    map.get(id).add(days);
  }
  return map;
}
export function indexPeriods(place,indexLimit,demand) {
  if (!place.rank || !indexLimit) return [];
  return [...new Set([...(place.rank<=Math.min(indexLimit,maxPopularRank)?popularDays:[]),...(demand.get(place.id)||[])])].sort((a,b)=>a-b);
}
export function periodRows(short,long,days,allowPartial=false) {
  const a=short?.data?.daily, b=long?.data?.daily;
  if (!a || a.time.length<Math.min(days,SHORT_DAYS)) return null;
  const rows=[];
  for(let i=0;i<days;i++) {
    const date=addDays(a.time[0],i), extended=i>=SHORT_DAYS;
    const d=extended?b:a, j=d?.time.indexOf(date)??-1;
    if(j<0||!Number.isFinite(d.temperature_2m_min[j])||!Number.isFinite(d.temperature_2m_max[j]))return allowPartial&&extended&&rows.length>SHORT_DAYS?rows:null;
    const rain=extended?d.precipitation_sum[j]:d.precipitation_probability_max[j];
    if(extended&&!Number.isFinite(rain))return allowPartial&&rows.length>SHORT_DAYS?rows:null;
    rows.push({date,min:d.temperature_2m_min[j],max:d.temperature_2m_max[j],rain,extended});
  }
  return rows;
}

// Every locale uses its own natural period label and uncertainty notice.
const copy={
 ru:['на {n} {unit}','день','дня','дней','Период прогноза','Дней','Показать','Прогноз погоды','Дата','Мин.','Макс.','Осадки','После 14-го дня — ориентировочный региональный прогноз ECMWF EC46 (среднее ансамбля); точность отдельных дней низкая. Осадки указаны в мм вместо вероятности.','Прогноз временно недоступен. Попробуйте позже.','Температура и осадки по дням.','Другой период'],
 en:['for {n} {unit}','day','days','days','Forecast period','Days','Show','Weather forecast','Date','Low','High','Precipitation','After day 14: approximate regional ECMWF EC46 ensemble mean; individual days have low confidence. Precipitation is given in mm rather than probability.','Forecast temporarily unavailable. Try again later.','Daily temperatures and precipitation.','Other period'],
 de:['für {n} {unit}','Tag','Tage','Tage','Vorhersagezeitraum','Tage','Anzeigen','Wettervorhersage','Datum','Min.','Max.','Niederschlag','Ab Tag 15: grobe regionale ECMWF-EC46-Ensembleprognose; einzelne Tage sind unsicher. Niederschlag in mm statt Wahrscheinlichkeit.','Vorhersage vorübergehend nicht verfügbar.','Temperatur und Niederschlag pro Tag.','Anderer Zeitraum'],
 nl:['voor {n} {unit}','dag','dagen','dagen','Voorspellingsperiode','Dagen','Tonen','Weersverwachting','Datum','Min.','Max.','Neerslag','Na dag 14: indicatieve regionale ECMWF EC46-ensembleverwachting; lage zekerheid per dag. Neerslag in mm in plaats van kans.','Verwachting tijdelijk niet beschikbaar.','Temperatuur en neerslag per dag.','Andere periode'],
 uk:['на {n} {unit}','день','дні','днів','Період прогнозу','Днів','Показати','Прогноз погоди','Дата','Мін.','Макс.','Опади','Після 14-го дня — орієнтовний регіональний прогноз ECMWF EC46 (середнє ансамблю); точність окремих днів низька. Опади в мм замість імовірності.','Прогноз тимчасово недоступний.','Температура й опади за днями.','Інший період'],
 es:['para {n} {unit}','día','días','días','Período del pronóstico','Días','Mostrar','Pronóstico del tiempo','Fecha','Mín.','Máx.','Precipitación','Después del día 14: estimación regional ECMWF EC46; baja confianza diaria. Precipitación en mm en vez de probabilidad.','Pronóstico temporalmente no disponible.','Temperatura y precipitación diarias.','Otro período'],
 fr:['à {n} {unit}','jour','jours','jours','Période de prévision','Jours','Afficher','Prévisions météo','Date','Min.','Max.','Précipitations','Après le jour 14 : estimation régionale ECMWF EC46, faible fiabilité quotidienne. Précipitations en mm plutôt qu’en probabilité.','Prévisions temporairement indisponibles.','Températures et précipitations quotidiennes.','Autre période'],
 pt:['para {n} {unit}','dia','dias','dias','Período da previsão','Dias','Mostrar','Previsão do tempo','Data','Mín.','Máx.','Precipitação','Após o dia 14: estimativa regional ECMWF EC46, baixa confiança diária. Precipitação em mm em vez de probabilidade.','Previsão temporariamente indisponível.','Temperatura e precipitação diárias.','Outro período'],
};
function unitIndex(lang,days) {
  if (lang==='ru'||lang==='uk') return days%100>=11&&days%100<=14?3:days%10===1?1:days%10>=2&&days%10<=4?2:3;
  return days===1?1:2;
}
export function periodLabel(l,n) {
  return copy[l][0].replace('{n}',n).replace('{unit}',copy[l][unitIndex(l,n)]);
}
export function periodNav(p,l,days=SHORT_DAYS,extra=[]) {
  const c=copy[l], options=[...new Set([...popularDays,SHORT_DAYS,...extra,days])].sort((a,b)=>a-b);
  return '<nav class="mf-period-nav" aria-label="'+E(c[4])+'"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:14px 0">'+
    options.map(n=>'<a style="border:1px solid #e7eaee;border-radius:8px;padding:8px 12px;color:#1769e0;text-decoration:none"'+(n===days?' aria-current="page"':'')+' href="'+E(periodPath(p,l,n))+'">'+E(n+' '+c[unitIndex(l,n)])+'</a>').join('')+
    '<form action="'+E(pathFor(p,l)+'forecast/')+'" method="get" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><label>'+E(c[15])+' <input style="width:5em;padding:8px;border:1px solid #e7eaee;border-radius:8px" name="days" type="number" min="1" max="46" required value="'+days+'"></label><button style="padding:8px;border:1px solid #e7eaee;border-radius:8px;background:#fff;color:#1769e0" type="submit">'+E(c[6])+'</button></form></div></nav>';
}
const partialCopy={ru:'Доступен прогноз только на {n} из {total} дней: модель пока не предоставила остальные данные.',en:'Only {n} of {total} days are available from the model.',de:'Nur {n} von {total} Tagen sind vom Modell verfügbar.',nl:'Het model geeft slechts {n} van {total} dagen.',uk:'Модель надала прогноз лише на {n} із {total} днів.',es:'Solo hay datos para {n} de {total} días.',fr:'Le modèle ne fournit que {n} jours sur {total}.',pt:'O modelo só fornece {n} de {total} dias.'};
export function periodPage(p,l,days,rows,eligible,extra=[]) {
  const c=copy[l], m=metadata(p,l), heading=m.heading+' '+periodLabel(l,days);
  const title=heading+' | Meteofact', description=heading+'. '+c[14], canonical=ORIGIN+periodPath(p,l,days);
  const alternates=eligible&&rows?.length===days?INDEX_LANGS.map(lang=>'<link rel="alternate" hreflang="'+lang+'" href="'+E(ORIGIN+periodPath(p,lang,days))+'">').join('')+
    '<link rel="alternate" hreflang="x-default" href="'+E(ORIGIN+periodPath(p,'en',days))+'">':eligible?'':'<meta name="robots" content="noindex,follow">';
  const df=new Intl.DateTimeFormat(l,{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'});
  const fmt=new Intl.NumberFormat(l,{maximumFractionDigits:1});
  const table=rows?'<table><thead><tr>'+[c[8],c[9],c[10],c[11]].map(x=>'<th scope="col">'+E(x)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(r=>'<tr'+(r.extended?' class="extended"':'')+'><th scope="row"><time datetime="'+E(r.date)+'">'+E(df.format(new Date(r.date+'T12:00Z')))+'</time></th><td>'+Math.round(r.min)+'°</td><td>'+Math.round(r.max)+'°</td><td>'+E(Number.isFinite(r.rain)?fmt.format(r.rain)+(r.extended?' mm':'%'):'—')+'</td></tr>').join('')+'</tbody></table>':'<p role="status">'+E(c[13])+'</p>';
  return '<!doctype html><html lang="'+l+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+E(title)+'</title><meta name="description" content="'+E(description)+'"><link rel="canonical" href="'+E(canonical)+'">'+alternates+
    '<meta property="og:url" content="'+E(canonical)+'"><meta property="og:title" content="'+E(title)+'"><meta property="og:description" content="'+E(description)+'"><link rel="icon" href="/icon-192.png"><style>:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;color:#15181c;background:#fff;font:15px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}header{border-bottom:1px solid #e7eaee;padding:16px max(16px,calc((100% - 900px)/2))}main,footer{max-width:932px;margin:auto;padding:20px 16px}a{color:#1769e0}header a{color:inherit;text-decoration:none;font-size:20px;font-weight:650}h1{font-size:clamp(23px,4vw,36px);line-height:1.2;margin:16px 0 4px}p{color:#68717d}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{text-align:right;border-bottom:1px solid #e7eaee;padding:12px 6px}th:first-child{text-align:left}tbody th{font-weight:500}.extended{background:#f6f8fa}footer{font-size:13px;border-top:1px solid #e7eaee}footer nav{display:flex;gap:12px;flex-wrap:wrap}</style></head><body><header><a href="/">meteofact.ru</a></header><main><a href="'+E(pathFor(p,l))+'">'+E(c[7]+' · '+nameFor(p,l))+'</a><h1>'+E(heading)+'</h1><p>'+E(m.where)+'</p>'+periodNav(p,l,days,extra)+(days>SHORT_DAYS?'<p>'+E(c[12])+'</p>':'')+(rows&&rows.length<days?'<p role="status">'+E(partialCopy[l].replace('{n}',rows.length).replace('{total}',days))+'</p>':'')+table+
    '</main><footer><nav>'+LANGS.map(lang=>'<a hreflang="'+lang+'" href="'+E(periodPath(p,lang,days))+'">'+lang.toUpperCase()+'</a>').join('')+'</nav><p><a href="https://open-meteo.com/">Open-Meteo</a> · <a href="https://www.ecmwf.int/">ECMWF</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p></footer></body></html>';
}
