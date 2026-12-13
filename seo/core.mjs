const LANGS=['ru','en','de','nl'],ORIGIN='https://meteofact.ru',MAX_AGE=12*3600000;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=s=>JSON.stringify(s).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const slug=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100).replace(/-+$/,'')||'city';
const pathFor=(p,l)=>'/'+l+'/weather/'+slug(p.ascii_name||p.name)+'-'+p.id+'/';
const parsePath=s=>{const m=s.match(/^\/(ru|en|de|nl)\/weather\/(?:[a-z0-9-]+-)?([1-9][0-9]{0,11})\/?$/);return m?{lang:m[1],id:Number(m[2])}:null};
const nameFor=(p,l)=>p['name_'+l]||p.name||p.ascii_name;
const locative={'Мелитополь':'Мелитополе','Москва':'Москве','Санкт-Петербург':'Санкт-Петербурге','Берлин':'Берлине','Лондон':'Лондоне','Амстердам':'Амстердаме','Париж':'Париже','Киев':'Киеве','Минск':'Минске'};
function metadata(p,l){
 const n=nameFor(p,l),ru=Object.hasOwn(locative,n)?'Погода в '+locative[n]:'Погода: '+n;
 return {title:{ru:ru+' — сегодня, завтра и на 14 дней',en:'Weather in '+n+' — today, tomorrow and 14 days',de:'Wetter in '+n+' — heute, morgen und 14 Tage',nl:'Weer in '+n+' — vandaag, morgen en 14 dagen'}[l]+' | Meteofact',
 description:{ru:'Погода: '+n+'. Почасовой прогноз и прогноз на 14 дней, температура, осадки, ветер.',en:'Weather for '+n+'. Hourly and 14-day forecast, temperature, precipitation and wind.',de:'Wetter für '+n+'. Stunden- und 14-Tage-Prognose, Temperatur, Niederschlag und Wind.',nl:'Weer voor '+n+'. Uurlijkse en 14-daagse verwachting, temperatuur, neerslag en wind.'}[l],
 canonical:ORIGIN+pathFor(p,l),alternates:Object.fromEntries(LANGS.map(x=>[x,ORIGIN+pathFor(p,x)]))};
}
const current=['temperature_2m','apparent_temperature','weather_code','is_day','wind_speed_10m','relative_humidity_2m','pressure_msl','wind_direction_10m'];
const hourly=['temperature_2m','weather_code','is_day','apparent_temperature','pressure_msl','relative_humidity_2m','wind_speed_10m','wind_direction_10m','precipitation_probability'];
const daily=['weather_code','temperature_2m_min','temperature_2m_max','sunrise','sunset','precipitation_probability_max'];
function validForecast(d){if(!d||typeof d.timezone!=='string'||typeof d.current?.time!=='string'||!Number.isFinite(d.current.temperature_2m)||!current.every(k=>Object.hasOwn(d.current,k)))return false;return [['hourly',hourly,24],['daily',daily,14]].every(([k,fields,min])=>Array.isArray(d[k]?.time)&&d[k].time.length>=min&&d[k].time.every(x=>typeof x==='string')&&fields.every(f=>Array.isArray(d[k][f])&&d[k][f].length===d[k].time.length))&&d.daily.temperature_2m_min.every(Number.isFinite)&&d.daily.temperature_2m_max.every(Number.isFinite)}
const fresh=(c,now=Date.now())=>!!c&&Number.isFinite(c.at)&&c.at<=now&&now-c.at<MAX_AGE&&validForecast(c.data);
function forecastURL(p){const u=new URL('https://api.open-meteo.com/v1/forecast');for(const [k,v] of Object.entries({latitude:p.latitude,longitude:p.longitude,current:current.join(','),hourly:hourly.join(','),daily:daily.join(','),forecast_days:14,timezone:'auto',wind_speed_unit:'ms'}))u.searchParams.set(k,String(v));return u}
function localize(h,dict,l){const i=LANGS.indexOf(l)-1;if(i<0)return h;const tr=s=>{const k=s.trim();return Object.hasOwn(dict,k)&&dict[k]?.[i]?s.replace(k,()=>E(dict[k][i])):s};return h.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/gi).map((p,i)=>i%2?p:p.replace(/>([^<>]+)(?=<)/g,(_,s)=>'>'+tr(s)).replace(/\b(aria-label|title|placeholder)="([^"]*)"/g,(_,k,v)=>k+'="'+tr(v)+'"')).join('')}
function renderPage(template,p,l,c,now=Date.now()){
 const m=metadata(p,l),ready=fresh(c,now),n=nameFor(p,l),dict=JSON.parse(template.match(/window\.mfDict=(\{[^\n]*\});/)[1]);
 let h=localize(template,dict,l);const patch=(re,v)=>{if(!re.test(h))throw Error('Template mismatch: '+re);h=h.replace(re,()=>v)};
 patch(/<html lang="[^"]+">/,'<html lang="'+l+'">');
 patch(/<title>[\s\S]*?<\/title>/,'<title>'+E(m.title)+'</title>');
 patch(/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+E(m.description)+'">');
 patch(/<link rel="canonical" href="[^"]*">/,'<link rel="canonical" href="'+E(m.canonical)+'">'+LANGS.map(x=>'<link rel="alternate" hreflang="'+x+'" href="'+E(m.alternates[x])+'">').join('')+'<link rel="alternate" hreflang="x-default" href="'+E(m.alternates.en)+'">');
 for(const [k,v] of Object.entries({url:m.canonical,title:m.title,description:m.description}))patch(new RegExp('<meta property="og:'+k+'" content="[^"]*">'),'<meta property="og:'+k+'" content="'+E(v)+'">');
 const boot={lang:l,title:m.title,links:Object.fromEntries(LANGS.map(x=>[x,pathFor(p,x)])),place:{id:p.id,name:n,latitude:p.latitude,longitude:p.longitude},forecast:ready?c.data:null,at:ready?c.at:0};
 patch(/<head>/,'<head><script>window.mfSeoEnabled=true;window.mfPage='+json(boot)+';</script>'+(ready?'':'<meta name="robots" content="noindex,follow">'));
 patch(/<button class="city-title" id="city"><\/button>/,'<button class="city-title" id="city">'+E(n)+'</button>');
 if(ready){
  const d=c.data,t=x=>Number.isFinite(x)?Math.round(x)+'°':'—',labels={ru:['Ощущается','Обновлено'],en:['Feels like','Updated'],de:['Gefühlt','Aktualisiert'],nl:['Gevoelstemperatuur','Bijgewerkt']}[l];
  let stamp;try{stamp=new Intl.DateTimeFormat(l,{timeZone:d.timezone,dateStyle:'short',timeStyle:'short'}).format(c.at)}catch{stamp=new Date(c.at).toISOString()}
  patch(/<div class="timestamp" id="timestamp" aria-live="polite">[^<]*<\/div>/,'<div class="timestamp" id="timestamp" aria-live="polite">'+E(labels[1]+' '+stamp)+'</div>');
  patch(/<div id="skeleton" class="skeleton">[^<]*<\/div>/,'<div id="skeleton" class="skeleton" hidden></div>');
  patch(/<div class="weather-body" id="weatherBody" hidden>/,'<div class="weather-body" id="weatherBody">');
  patch(/<div class="primary-weather" id="current"><\/div>/,'<div class="primary-weather" id="current"><div class="temperature">'+t(d.current.temperature_2m)+'</div><div><div class="feels">'+E(labels[0])+' '+t(d.current.apparent_temperature)+'</div><div class="today-range">'+t(d.daily.temperature_2m_min[0])+' / '+t(d.daily.temperature_2m_max[0])+'</div></div></div>');
  patch(/<div class="day-list" id="days"><\/div>/,'<div class="day-list" id="days">'+d.daily.time.slice(0,4).map((v,i)=>'<div class="day-row" style="grid-template-columns:1fr auto auto"><span>'+E(v)+'</span><span class="low">'+t(d.daily.temperature_2m_min[i])+'</span><span class="high">'+t(d.daily.temperature_2m_max[i])+'</span></div>').join('')+'</div>');
  const start=Math.max(0,d.hourly.time.findIndex(x=>x>=d.current.time.slice(0,13)+':00'));
  patch(/<div class="hour-strip" id="hours"><\/div>/,'<div class="hour-strip" id="hours">'+d.hourly.time.slice(start,start+24).map((v,i)=>'<div class="hour"><div class="hour-time">'+E(v.slice(11,16))+'</div><div class="hour-value">'+t(d.hourly.temperature_2m[start+i])+'</div><div class="hour-secondary">'+(Number.isFinite(d.hourly.precipitation_probability[start+i])?Math.round(d.hourly.precipitation_probability[start+i])+'%':'—')+'</div></div>').join('')+'</div>');
 }
 return h;
}
const xml='<?xml version="1.0" encoding="UTF-8"?>';
const sitemapIndex=count=>xml+'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+LANGS.flatMap(l=>Array.from({length:count},(_,i)=>'<sitemap><loc>'+ORIGIN+'/sitemaps/'+l+'-'+(i+1)+'.xml</loc></sitemap>')).join('')+'</sitemapindex>';
function sitemap(rows,l){if(rows.length>10000)throw Error('Sitemap limit');return xml+'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+rows.map(p=>'<url><loc>'+E(ORIGIN+pathFor(p,l))+'</loc></url>').join('')+'</urlset>'}
export {LANGS,ORIGIN,E,slug,pathFor,parsePath,nameFor,metadata,validForecast,fresh,forecastURL,renderPage,sitemapIndex,sitemap};