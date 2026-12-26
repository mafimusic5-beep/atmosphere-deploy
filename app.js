'use strict';
const $=id=>document.getElementById(id),def={name:mfT("Санкт-Петербург"),latitude:59.9343,longitude:30.3351,country:mfT("Россия")},NS='http://www.w3.org/2000/svg';
const icons={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',loc:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',chev:'<path d="m6 9 6 6 6-6"/>',left:'<path d="m15 6-6 6 6 6"/>',right:'<path d="m9 6 6 6-6 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',refresh:'<path d="M20 11a8 8 0 1 0-2 6m2-13v7h-7"/>',drop:'<path d="M12 3C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-12Z"/>',wind:'<path d="M3 8h13a3 3 0 1 0-3-3M3 12h17a2.5 2.5 0 1 1-2.5 2.5M3 16h10a3 3 0 1 1-3 3"/>',pressure:'<path d="M5 19a9 9 0 1 1 14 0H5Z M12 14l4-5"/><circle cx="12" cy="14" r="1"/>',thermo:'<path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0Z M12 8v9"/>'};
function svg(name,size=20){let s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('width',size);s.setAttribute('height',size);s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.65');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');s.innerHTML=icons[name]||'';return s}
// Meteofact soft-volume weather icons. Unique paint IDs per rendered icon.
const wxPalette={
 sun:[['0%','#fff4b9'],['38%','#ffdc70'],['76%','#ffc24d'],['100%','#e99a22']],
 ray:[['0%','#ffe6a0'],['100%','#ffc050']],
 moon:[['0%','#fff6d5'],['48%','#ffe39a'],['82%','#ffd16c'],['100%','#f0b547']],
 light:[['0%','#f7fbff'],['35%','#e5f1fc'],['73%','#bfd8ef'],['100%','#94bde2']],
 back:[['0%','#ecf6ff'],['48%','#bfd7ed'],['100%','#83a9cd']],
 night:[['0%','#e5eefb'],['43%','#bbcde7'],['100%','#8fa7ca']],
 storm:[['0%','#d5e6f5'],['33%','#9fbed8'],['72%','#7397b8'],['100%','#506e94']],
 shine:[['0%','#ffffff',.65],['70%','#ffffff',0]],
 cloudShade:[['0%','#6d9ec9',.26],['100%','#6d9ec9',0]],
 warmShade:[['0%','#f5bb45',.22],['100%','#f5bb45',0]],
 drop:[['0%','#a6e8ff'],['40%','#58c7f7'],['80%','#249ce4'],['100%','#1674be']],
 ice:[['0%','#effcff'],['48%','#b4e9fa'],['100%','#58a5d0']],
 flake:[['0%','#bce9ff'],['45%','#77c7ef'],['100%','#4098cd']],
 bolt:[['0%','#fff4ad'],['45%','#ffdf69'],['100%','#ffb62c']],
 star:[['0%','#d4e7f8'],['100%','#83a9ce']]
};
const wxPaint=name=>'url(#@'+name+')';
function wxDefs(art){
 const names=new Set(Array.from(art.matchAll(/url\(#@([a-zA-Z][a-zA-Z0-9]*)\)/g),m=>m[1]));
 return '<defs>'+Array.from(names,name=>{
 if(name==='fog')return '<linearGradient id="@fog" x1="0%" x2="100%" y1="0%" y2="20%"><stop stop-color="#b3d2ea"/><stop offset=".48" stop-color="#e5f1fc"/><stop offset="1" stop-color="#afcfe8"/></linearGradient>';
 const attrs=name.endsWith('Shade')?'cx="50%" cy="50%" r="50%"':name==='shine'?'cx="32%" cy="21%" r="68%"':'cx="30%" cy="22%" r="92%"';
 return '<radialGradient id="@'+name+'" '+attrs+'>'+wxPalette[name].map(([offset,color,opacity])=>'<stop offset="'+offset+'" stop-color="'+color+'"'+(opacity==null?'':' stop-opacity="'+opacity+'"')+'/>').join('')+'</radialGradient>';
 }).join('')+'</defs>';
}
const wxShadow=(cx=24,cy=37,rx=19,ry=4,warm=false)=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="'+wxPaint(warm?'warmShade':'cloudShade')+'"/>';
const wxCloudPath='M12 33C5.7 33 2.5 29.2 2.5 24.4c0-5.3 4.1-9.4 9.5-10 2.6-7.3 9.2-11.3 16-10.2 6.5 1 10.7 5.6 12.4 11.1 5.1 1 7.1 5.6 6 10.3C45.4 30.1 41.1 33 35.6 33Z';
const wxCloud=(tone='light')=>wxShadow(24,34.5,22,5)+'<path d="'+wxCloudPath+'" fill="'+wxPaint(tone)+'"/><path d="'+wxCloudPath+'" fill="'+wxPaint('shine')+'" opacity=".68"/>';
const wxSun=wxShadow(24,44,16,3,true)+'<g fill="'+wxPaint('ray')+'">'+Array.from({length:8},(_,i)=>'<rect x="22.3" y="2.5" width="3.4" height="7.4" rx="1.7" transform="rotate('+(i*45)+' 24 24)"/>').join('')+'</g><circle cx="24" cy="24" r="12.3" fill="'+wxPaint('sun')+'"/>';
const wxStar=(x,y,r)=>'<path d="M0 '+(-r)+' Q'+(r*.2)+' '+(-r*.2)+' '+r+' 0 Q'+(r*.2)+' '+(r*.2)+' 0 '+r+' Q'+(-r*.2)+' '+(r*.2)+' '+(-r)+' 0 Q'+(-r*.2)+' '+(-r*.2)+' 0 '+(-r)+'Z" transform="translate('+x+' '+y+')" fill="'+wxPaint('star')+'"/>';
const wxMoon=wxShadow(23,43,18,4)+'<path d="M26.6 4.5C13.1 3.9 4.2 13.2 4.2 24.1 4.2 36.1 14 44 25.4 42.1c9.7-1.7 15.4-8.4 16.4-16.8-5 5.2-13 7.1-19.2 2.7-8.4-5.9-6-17.9 4-23.5Z" fill="'+wxPaint('moon')+'"/>'+wxStar(39,9,3.1)+wxStar(32,18,2.5);
const wxFair=day=>day?wxSun:wxMoon;
const wxPartial=(day,more=false)=>'<g transform="translate(15 -1) scale(.69)">'+wxFair(day)+'</g><g transform="translate(0 9) scale(.96)">'+wxCloud(day?(more?'back':'light'):'night')+'</g>';
const wxOvercast=()=>'<g transform="translate(11 2) scale(.76)">'+wxCloud('back')+'</g><g transform="translate(-.5 10) scale(.93)">'+wxCloud()+'</g>';
const wxPrecipCloud=(tone,shower=false,day=true)=>(shower?'<g transform="translate(17 -1) scale(.57)">'+wxFair(day)+'</g>':'')+'<g transform="translate(1 '+(shower?5:2)+') scale(.94 .79)">'+wxCloud(tone)+'</g>';
const wxDrop=(x,y,scale=1,freeze=false)=>'<g transform="translate('+x+' '+y+') scale('+scale+')"><path d="M2.9 -5.8C3.8-1.4 3.8 2.9.8 4.6-1.9 6.1-5 3.8-4.2.8-3.7-1.3-.7-4.3 2.9-5.8Z" fill="'+wxPaint(freeze?'ice':'drop')+'"/></g>';
const wxFlake=(x,y,r=4.3)=>'<g transform="translate('+x+' '+y+') scale('+r/4.3+')" stroke="'+wxPaint('flake')+'" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+[0,60,120].map(i=>'<g transform="rotate('+i+')"><path d="M0-4.3V4.3M-1.6-3.1 0-1.7 1.6-3.1M-1.6 3.1 0 1.7 1.6 3.1" fill="none"/></g>').join('')+'</g>';
const wxRain=(level,shower=false,freeze=false,day=true,drizzle=false)=>{
 const positions=level===1?[[16,36],[31,39]]:level===2?[[12,35],[24,40],[36,35]]:[[8,35],[19,41],[30,35],[40,41]];
 return wxPrecipCloud(level===3?'back':'light',shower,day)+positions.map(([x,y])=>wxDrop(x,y,drizzle ? .62 : level===1 ? .83 : .94,freeze)).join('')+(freeze?wxFlake(24,32,3):'');
};
const wxSnow=(level=2,shower=false,day=true,grains=false)=>{
 const positions=level===1?[[17,35],[31,41]]:level===2?[[12,35],[24,41],[36,35]]:[[8,35],[19,41],[30,35],[40,41]];
 return wxPrecipCloud('light',shower,day)+positions.map(([x,y])=>grains?'<circle cx="'+x+'" cy="'+y+'" r="2.3" fill="'+wxPaint('ice')+'"/>':wxFlake(x,y,level===3?3.4:4.1)).join('');
};
const wxFog=(rime=false)=>'<g transform="translate(1 3) scale(.94 .83)">'+wxCloud()+'</g><g fill="'+wxPaint(rime?'ice':'fog')+'"><rect x="11" y="25" width="27" height="3.4" rx="1.7"/><rect x="3" y="32" width="19" height="3.4" rx="1.7"/><rect x="25" y="32" width="20" height="3.4" rx="1.7"/><rect x="13" y="39" width="25" height="3.4" rx="1.7"/></g>';
const wxStorm=(hail=false,heavy=false)=>wxPrecipCloud('storm')+'<path d="M25 23Q26 22 28 22h4q1.3 0 .5 1.5L27.8 31h5.7q1.1 0 .5 1.2L20.4 46q-1.5 1.1-.8-.8L23.3 35h-5.5q-1.2 0-.5-1.3Z" fill="'+wxPaint('bolt')+'"/>'+(hail?'<g fill="'+wxPaint('ice')+'"><circle cx="9" cy="36" r="2.8"/><circle cx="39" cy="35" r="2.8"/><circle cx="34" cy="43" r="'+(heavy?2.8:1.8)+'"/></g>':wxDrop(10,37,.83)+wxDrop(39,36,.83)+wxDrop(34,43,.56));
let wxSequence=0;
function weather(c,day=1){
 const isDay=day!==0;
 switch(c){
 case 0:return[isDay?mfT("Ясно"):mfT("Ясная ночь"),wxFair(isDay)];
 case 1:return[mfT("Малооблачно"),wxPartial(isDay)];
 case 2:return[mfT("Переменная облачность"),wxPartial(isDay,true)];
 case 3:return[mfT("Пасмурно"),wxOvercast()];
 case 45:return[mfT("Туман"),wxFog()];
 case 48:return[mfT("Изморозь и туман"),wxFog(true)];
 case 51:return[mfT("Слабая морось"),wxRain(1,false,false,isDay,true)];
 case 53:return[mfT("Морось"),wxRain(2,false,false,isDay,true)];
 case 55:return[mfT("Сильная морось"),wxRain(3,false,false,isDay,true)];
 case 56:return[mfT("Слабая ледяная морось"),wxRain(1,false,true,isDay,true)];
 case 57:return[mfT("Ледяная морось"),wxRain(2,false,true,isDay,true)];
 case 61:return[mfT("Небольшой дождь"),wxRain(1)];
 case 63:return[mfT("Дождь"),wxRain(2)];
 case 65:return[mfT("Сильный дождь"),wxRain(3)];
 case 66:return[mfT("Слабый ледяной дождь"),wxRain(1,false,true)];
 case 67:return[mfT("Сильный ледяной дождь"),wxRain(3,false,true)];
 case 71:return[mfT("Небольшой снег"),wxSnow(1)];
 case 73:return[mfT("Снег"),wxSnow(2)];
 case 75:return[mfT("Сильный снег"),wxSnow(3)];
 case 77:return[mfT("Снежные зёрна"),wxSnow(2,false,isDay,true)];
 case 80:return[mfT("Небольшой ливень"),wxRain(1,true,false,isDay)];
 case 81:return[mfT("Ливень"),wxRain(2,true,false,isDay)];
 case 82:return[mfT("Сильный ливень"),wxRain(3,true,false,isDay)];
 case 85:return[mfT("Снежный заряд"),wxSnow(2,true,isDay)];
 case 86:return[mfT("Сильный снежный заряд"),wxSnow(3,true,isDay)];
 case 95:return[mfT("Гроза"),wxStorm()];
 case 96:return[mfT("Гроза с градом"),wxStorm(true)];
 case 99:return[mfT("Гроза с сильным градом"),wxStorm(true,true)];
 default:return[mfT("Нет данных"),'<circle cx="24" cy="24" r="14" stroke="#B3C1CD" stroke-dasharray="3 4"/><path d="M18 24h12" stroke="#8495A5"/>'];
 }
}
function wi(c,d=1,large=false){const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 48 48');s.setAttribute('fill','none');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('role','img');const [label,art]=weather(c,d);s.setAttribute('aria-label',label);if(large)s.classList.add('big-icon');const prefix='mf-wx-'+(++wxSequence)+'-';s.innerHTML=(wxDefs(art)+art).replace(/@([a-zA-Z][a-zA-Z0-9]*)/g,(_,id)=>prefix+id);return s}
function n(tag,cls='',txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el}
function setup(id,ic,label){$(id).replaceChildren(svg(ic),...(label?[n('span','',label)]:[]))}
setup('loc','loc',mfT("Мой город"));setup('dialogLoc','loc',mfT("Моё местоположение"));setup('closeSearch','close');setup('searchIcon','search');setup('refresh','refresh',mfT("Обновить"));setup('prev','left');setup('next','right');
const num=(v,d=0)=>Number.isFinite(v)?Number(v.toFixed(d)).toLocaleString(mfLocale(),{maximumFractionDigits:d}):'—',t=v=>Number.isFinite(v)?(Math.round(v)>0?'+':'')+Math.round(v)+'°':'—',pct=v=>Number.isFinite(v)?Math.round(v)+'%':'—',unit=(v,u,d=0)=>Number.isFinite(v)?num(v,d)+' '+u:'—',press=v=>Number.isFinite(v)?num(v*.7500617):'—';
function date(s,opts){return new Intl.DateTimeFormat(mfLocale(),{...opts,timeZone:'UTC'}).format(new Date(s.slice(0,10)+'T12:00:00Z'))}
const clock=(s)=>s?.slice(11,16)||'—', cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function storage(k,v){try{if(arguments.length>1){localStorage.setItem(k,JSON.stringify(v));return}return JSON.parse(localStorage.getItem(k)||'null')}catch{return null}}
let place=def,data=null,selected=0,mode='temp',details=false,request=0,locRequest=0,loadedAt=0,pendingPlace=def,locationHint='',forecastExpires=0;
const key=p=>window.mfSeoEnabled?'atmosphere.forecast.v4.'+[p.latitude,p.longitude].join(','):
 'atmosphere.forecast.v3.'+Number(p.latitude).toFixed(2)+','+Number(p.longitude).toFixed(2);
const validPlace=p=>p&&typeof p.name==='string'&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude);
function cleanPlace({days,dayOffset,weekday,metric,...p}){return p}
const lastStored=storage('atmosphere.place'),last=validPlace(lastStored)?cleanPlace(lastStored):null;
if(validPlace(window.mfPage?.place))place=window.mfPage.place;else if(last)place=last;
function timeFmt(ms,withDate=false){try{return new Intl.DateTimeFormat(mfLocale(),{timeZone:data?.timezone||'Europe/Moscow',...(withDate?{day:'numeric',month:'short'}:{}),hour:'2-digit',minute:'2-digit'}).format(new Date(ms))}catch{return '—'}}
function title(){
 const page=window.mfPage;
 const heading=page?.tomorrow&&data&&selected!==1?page.cityHeading:page?.heading;
 const city=$('city'),label=heading||mfT(place.name);
 if(!city.firstElementChild)city.replaceChildren(n('span','',label),svg('chev',19));
 else{
  if(city.firstElementChild.textContent!==label)city.firstElementChild.textContent=label;
  if(!city.lastElementChild.matches('svg'))city.append(svg('chev',19));
 }
 if(page){
  if(document.title!==page.title)document.title=page.title;
 }else if(!window.mfSeoEnabled)document.title=mfT(place.name)+mfT(" — погода | meteofact.ru");
}
title();
function notice(txt,retry=true){$('noticeText').textContent=txt;$('notice').hidden=!txt;$('retry').hidden=!retry}
function stamp(cached=false){const updated=n('span','',cached?mfT("Сохранённый прогноз"):mfT("Обновлено ")+timeFmt(loadedAt));updated.id='weather-updated';updated.dataset.cached=String(cached);const a=[updated];if(locationHint)a.push(n('span','dot'),n('span','',locationHint));$('timestamp').replaceChildren(...a);if(typeof updateCityClock==='function')updateCityClock()}
async function get(url,timeout=12000){const c=new AbortController(),tm=setTimeout(()=>c.abort(),timeout);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(tm)}}
function forecastURL(p){
 if(window.mfSeoEnabled){
  const params=p.href||window.mfPage?.place===p?{id:p.id}:{latitude:p.latitude,longitude:p.longitude};
  if($('forecastOverview'))params.lang='ru';
  return '/api/forecast?'+new URLSearchParams(params);
 }
 return 'https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:p.latitude,longitude:p.longitude,current:'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m,pressure_msl,wind_direction_10m',hourly:'temperature_2m,weather_code,is_day,apparent_temperature,pressure_msl,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation_probability',daily:'weather_code,temperature_2m_min,temperature_2m_max,sunrise,sunset,precipitation_probability_max',forecast_days:14,timezone:'auto',wind_speed_unit:'ms'})}
// Interruptible motion. Never delays rendering or input.
const mfMotionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const mfRunningMotion=new WeakMap();
function mfReveal(el,duration=240,offset=4){
 if(!el||el.hidden||mfMotionPreference.matches||typeof el.animate!=='function')return;
 const previous=mfRunningMotion.get(el);if(previous)previous.cancel();
 const anim=el.animate([{opacity:.65,transform:'translateY('+offset+'px)'},{opacity:1,transform:'translateY(0)'}],{duration,easing:'cubic-bezier(.2,.75,.25,1)'});
 mfRunningMotion.set(el,anim);anim.onfinish=()=>{if(mfRunningMotion.get(el)===anim)mfRunningMotion.delete(el)};
}
// The selected local day must remain within the displayed list.
function savedPeriod(){try{const n=Number(sessionStorage.getItem('meteofact.period'));return Number.isInteger(n)&&n>=1&&n<=46?n:14}catch{return 14}}
let period=savedPeriod(),periodToken=0,extendedForecast=null,extendedPending=false,extendedFailed=false;
function rememberPeriod(value){try{sessionStorage.setItem('meteofact.period',String(value))}catch{}}
const hourlyModes=new Set(['temp','rain','wind']);
const detailMetrics=new Set(['pressure','humidity','feels']);
function forecastIntent(values){
 const {days,dayOffset,weekday,metric}=values||{},intent={};
 if(Number.isInteger(days)&&days>=1&&days<=46)intent.days=days;
 if(Number.isInteger(dayOffset)&&dayOffset>=0&&dayOffset<14)intent.dayOffset=dayOffset;
 if(Number.isInteger(weekday)&&weekday>=0&&weekday<=6)intent.weekday=weekday;
 if(hourlyModes.has(metric)||detailMetrics.has(metric)||metric==='sun')intent.metric=metric;
 return intent;
}
function locationIntent(){
 const params=new URLSearchParams(location.hash.slice(1));
 if([...params.keys()].some(key=>!['days','dayOffset','weekday','metric'].includes(key)))return {};
 const number=name=>/^\d{1,2}$/.test(params.get(name))?Number(params.get(name)):undefined;
 const intent=forecastIntent({days:number('days'),dayOffset:number('dayOffset'),weekday:number('weekday'),metric:params.get('metric')});
 if(Object.keys(intent).length)history.replaceState(history.state,'',location.pathname+location.search);
 return intent;
}
function samePlace(a,b){return Number.isSafeInteger(a.id)&&Number.isSafeInteger(b.id)?a.id===b.id:key(a)===key(b)}
let pendingIntent={intent:locationIntent()};
function setForecastPeriod(days){
 period=days;
 rememberPeriod(days);
 if(selected>=period)selected=0;
}
function setSelectedDay(index){
 if(index>=period)setForecastPeriod(index+1);
 selected=index;
}
function updateForecastIntent(intent){
 if(intent.days!==undefined)setForecastPeriod(intent.days);
 const offset=intent.dayOffset??(intent.weekday===undefined?undefined:
  data.daily.time.findIndex(date=>new Date(date+'T12:00:00Z').getUTCDay()===intent.weekday));
 if(offset>=0&&offset<data.daily.time.length)setSelectedDay(offset);
 if(hourlyModes.has(intent.metric)||detailMetrics.has(intent.metric))$('hourOptions').open=true;
 if(hourlyModes.has(intent.metric))mode=intent.metric;
 if(detailMetrics.has(intent.metric))details=true;
}
function revealForecastIntent({metric,days,dayOffset,weekday}){
 const behavior=mfMotionPreference.matches?'instant':'smooth';
 if(detailMetrics.has(metric)){
  const label=$('detailTable').querySelector(`[data-metric="${metric}"] th`);
  label?.focus({preventScroll:true});
  label?.scrollIntoView({block:'nearest',inline:'start',behavior});
 }else if(metric==='sun')$('sun').scrollIntoView({block:'start',behavior});
 else if(metric)$('hourSection').scrollIntoView({block:'start',behavior});
 else if(days!==undefined)$('forecastDays').scrollIntoView({block:'start',behavior});
 else if(dayOffset!==undefined||weekday!==undefined)$('hourSection').scrollIntoView({block:'start',behavior});
}
function applyForecastIntent(intent){
 if(!Object.keys(intent).length)return;
 if(!data||(!samePlace(place,pendingPlace)&&$('main').classList.contains('loading'))){
  pendingIntent={place:request?pendingPlace:place,intent};
  if(!request)void load(place);
  return;
 }
 updateForecastIntent(intent);
 render();
 void maybeExtended(intent.days!==undefined);
 revealForecastIntent(intent);
}

// A daily fog code can refer to an hour earlier in the day. Only adjust
// today's summary when the remaining hourly forecast is complete and clear of fog.
function dailyDisplayCode(forecast,index){
 const daily=forecast.daily,code=daily.weather_code[index],current=forecast.current,h=forecast.hourly;
 const isFog=c=>c===45||c===48;
 if(index!==0||!isFog(code)||!current||isFog(current.weather_code)||!Number.isInteger(current.weather_code))return code;
 const day=daily.time[index],hour=current.time?.slice(0,13);
 if(!day||!hour||!hour.startsWith(day+'T')||!Array.isArray(h?.time)||!Array.isArray(h.weather_code))return code;
 const from=Number(hour.slice(11,13));
 if(!Number.isInteger(from)||from<0||from>23)return code;
 const remaining=[current.weather_code];
 for(let k=from;k<24;k++){
  const stamp=day+'T'+String(k).padStart(2,'0')+':00',i=h.time.indexOf(stamp);
  if(i<0||!Number.isInteger(h.weather_code[i]))return code;
  remaining.push(h.weather_code[i]);
 }
 if(remaining.some(isFog))return code;
 return Math.max(...remaining);
}

function periodDisplayRows(d,extra,count){
 const rows=[];
 for(let i=0;i<count;i++){
  const day=new Date(Date.parse(d.time[0]+'T00:00:00Z')+i*86400000).toISOString().slice(0,10),long=i>=14;
  const source=long?extra:d,j=source?.time.indexOf(day)??-1;
  if(j<0||!Number.isFinite(source.temperature_2m_min[j])||!Number.isFinite(source.temperature_2m_max[j]))break;
  const rain=long?source.precipitation_sum[j]:source.precipitation_probability_max[j];
  if(long&&!Number.isFinite(rain))break;
  rows.push({day,lo:source.temperature_2m_min[j],hi:source.temperature_2m_max[j],rain,long,code:long?null:source.weather_code[j],index:j});
 }
 return rows;
}
function resetExtended(){++periodToken;extendedForecast=null;extendedPending=false;extendedFailed=false}
function currentExtended(){return extendedForecast?.expires>Date.now()&&extendedForecast.data.daily.time[0]===data?.daily?.time[0]?extendedForecast.data.daily:null}
function extendedURL(p){return forecastURL(p).replace('/api/forecast?','/api/forecast/extended?')}
async function maybeExtended(retry=false){
 if(!data||period<=14||extendedPending||currentExtended()||(!retry&&extendedFailed))return;
 if(!window.mfSeoEnabled){extendedFailed=true;renderDays();return}
 const seq=++periodToken,date=data.daily.time[0],location=key(place);
 extendedPending=true;extendedFailed=false;renderDays();
 try{
  const result=await get(extendedURL(place));
  if(seq!==periodToken||key(place)!==location||data?.daily?.time[0]!==date)return;
  if(!result?.data?.daily?.time?.length||result.data.daily.time[0]!==date||!(result.expires>Date.now()))throw Error('Missing extended forecast');
  extendedForecast=result;
 }catch{if(seq===periodToken)extendedFailed=true}
 finally{if(seq===periodToken){extendedPending=false;if(data)renderDays()}}
}
function choosePeriod(value){
 const n=Number(value);if(!Number.isInteger(n)||n<1||n>46)return;
 const previous=selected;
 setForecastPeriod(n);
 if(!data)return;
 if(previous!==selected)render();else renderDays();
 void maybeExtended(true);
 $('forecastDays')?.scrollIntoView({block:'start',behavior:mfMotionPreference.matches?'instant':'smooth'});
}
function periodControls(rows){
 // A previously loaded page may still have the older forecast markup.
 if(!['periodControls','periodSelect','periodStatus','periodRetry'].every(id=>$(id)))return;
 $('periodControls').hidden=false;
 const dropdown=$('periodSelect');
 if(!dropdown.dataset.localized){
  const format=new Intl.NumberFormat(mfLocale(),{style:'unit',unit:'day',unitDisplay:'long'});
  for(const option of dropdown.options)option.textContent=format.format(Number(option.value));
  dropdown.dataset.localized='true';
 }
 dropdown.value=String(period);
 document.querySelectorAll('#periodControls [data-day-offset]').forEach(b=>b.setAttribute(b.tagName==='A'?'aria-current':'aria-pressed',String(Number(b.dataset.dayOffset)===selected)));
 $('periodSelect').dataset.custom=String(![7,14,30].includes(period));
 document.querySelectorAll('#periodControls [data-days]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.days)===period)));
 const status=$('periodStatus');let messages=[];
 if(period>14){
  if(extendedPending)messages.push(mfT("Загружаем долгосрочный прогноз…"));
  else if(extendedFailed)messages.push(mfT("Долгосрочный прогноз временно недоступен."));
  else if(rows.length<period)messages.push(mfT("Доступно {n} из {total} дней.").replace('{n}',rows.length).replace('{total}',period));
  if(rows.length>14)messages.push(mfT("После 14-го дня прогноз ориентировочный (ECMWF EC46), осадки в мм вместо вероятности."));
 }
 status.textContent=messages.join(' ');status.hidden=!messages.length;
 $('periodRetry').hidden=!(period>14&&extendedFailed);
}
function chooseDay(index,scroll=false){
 const i=Number(index);if(!data||!Number.isInteger(i)||i<0||i>=Math.min(14,data.daily.time.length))return;
 setSelectedDay(i);render();mfReveal($('current'),180,2);mfReveal($('hours'),180,2);
 if(scroll)$('hourSection').scrollIntoView({block:'start',behavior:mfMotionPreference.matches?'instant':'smooth'});
}
$('periodControls')?.addEventListener('click',e=>{
 const day=e.target.closest('[data-day-offset]'),b=e.target.closest('[data-days]');
 if(day){
  if(day.tagName==='A'){
   if(!data||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
   e.preventDefault();
  }
  chooseDay(day.dataset.dayOffset);
 }else if(b)choosePeriod(b.dataset.days);
});
$('periodSelect')?.addEventListener('change',e=>choosePeriod(e.target.value));
$('periodRetry')?.addEventListener('click',()=>void maybeExtended(true));
function use(p,d,at,cached=false){
 const first=!data,change=!samePlace(place,p);
 if(change||data?.daily?.time?.[0]!==d.daily.time[0])resetExtended();
 if(window.mfPage?.tomorrow && data && data.daily.time[1]!==d.daily.time[1]){
  const label=day=>date(day,{day:'numeric',month:'long'});
  const update=value=>value.replace(label(data.daily.time[1]),label(d.daily.time[1]));
  window.mfPage.title=update(window.mfPage.title);
  for(const meta of document.querySelectorAll('meta[name="description"],meta[property="og:title"],meta[property="og:description"]')){
   meta.content=update(meta.content);
  }
 }
 place=p;data=d;loadedAt=at;
 const overview=$('forecastOverview');
 if(overview){
  overview.hidden=!d.overview?.length;
  overview.querySelector('div').replaceChildren(...(d.overview||[]).map(line=>n('p','',line)));
 }
 if(change){selected=0;mode='temp'}
 const intent=pendingIntent&&(!pendingIntent.place||samePlace(pendingIntent.place,p))?pendingIntent.intent:null;
 pendingIntent=null;
 // A direct visit opens tomorrow without consuming a hash or auto-scrolling.
 if(first&&window.mfPage?.tomorrow){
  period=Math.max(period,2);
  selected=1;
 }
 if(intent)updateForecastIntent(intent);
 if(!window.mfPage?.tomorrow)title();
 stamp(cached);$('skeleton').hidden=true;$('weatherBody').hidden=false;render();
 if(first||change){mfReveal($('current'),280,5);mfReveal($('hourSection'),280,3);mfReveal($('days'),260,3)}
 if(!window.mfPage)storage('atmosphere.place',p);
 if(intent)revealForecastIntent(intent);
 void maybeExtended();
}
async function load(p,force=false){if(!validPlace(p))return;pendingPlace=p;const id=++request;notice('');const c=storage(key(p));if(c?.data?.daily?.time?.length&&Number.isFinite(c.at)&&(!window.mfSeoEnabled||c.expires>Date.now())){forecastExpires=c.expires;use(p,c.data,c.at,Date.now()-c.at>900000);if(!force&&Date.now()-c.at<900000){$('main').classList.remove('loading');$('refresh').disabled=false;return}}$('main').classList.add('loading');$('refresh').disabled=true;if(!data){$('skeleton').hidden=false;$('timestamp').textContent=mfT("Загружаем прогноз…")}else $('timestamp').textContent=mfT("Обновляем прогноз…");try{const response=await get(forecastURL(p));if(id!==request)return;const d=window.mfSeoEnabled?response.data:response;if(!d.current||typeof d.current.time!=='string'||!d.hourly?.time?.length||!d.daily?.time?.length)throw Error('missing data');const at=window.mfSeoEnabled?response.at:Date.now();storage(key(p),{data:d,at,expires:response.expires});forecastExpires=response.expires;use(p,d,at);notice('')}catch(e){if(id!==request)return;if(data&&(!window.mfSeoEnabled||forecastExpires>Date.now())){stamp(true);notice(mfT("Не удалось обновить ")+p.name+mfT(". Показан прогноз для ")+place.name+mfT(" от ")+timeFmt(loadedAt,true)+'.')}else{data=null;$('weatherBody').hidden=true;$('skeleton').hidden=true;$('timestamp').textContent=mfT("Прогноз недоступен");notice(mfT("Не удалось получить прогноз. Проверьте подключение."))}}finally{if(id===request){$('main').classList.remove('loading');$('refresh').disabled=false}}}
function currentIndex(){const v=data.current.time.slice(0,13);const i=data.hourly.time.findIndex(x=>x.startsWith(v));return Math.max(0,i)}
function dayIndices(day){return data.hourly.time.map((x,i)=>x.startsWith(day)?i:-1).filter(x=>x>=0)}
function hourIndices(){const h=data.hourly;if(selected===0){const first=currentIndex();return Array.from({length:Math.min(24,h.time.length-first)},(_,i)=>first+i)}return dayIndices(data.daily.time[selected])}
function peak(a){const v=a.filter(Number.isFinite);return v.length?Math.max(...v):null}
function weatherBrief(indices){const h=data.hourly;const near=indices.slice(0,12);const wet=near.find(i=>Number.isFinite(h.precipitation_probability[i])&&h.precipitation_probability[i]>=50);const w=peak(near.map(i=>h.wind_speed_10m[i]));const p=peak(near.map(i=>h.precipitation_probability[i]));let s=wet!==undefined?mfT("Осадки вероятны ")+(wet===currentIndex()?mfT("в ближайшее время"):mfT("около ")+clock(h.time[wet]))+'.':p!=null&&p<30?mfT("В ближайшие часы осадки маловероятны."):p!=null?mfT("Вероятность осадков до ")+pct(p)+'.':mfT("Нет данных о вероятности осадков.");if(w!=null)s+=mfT(" Ветер до ")+unit(w,mfT("м/с"),1)+'.';return s}
function dayName(i,day){return i===0?mfT("Сегодня"):i===1?mfT("Завтра"):i===2?mfT("Послезавтра"):cap(date(day,{weekday:'short'}))}
function renderCurrent(){
 if(window.mfPage?.tomorrow)title();
 const c=data.current,d=data.daily,i=selected,meta=n('div'),today=i===0,code=today?c.weather_code:d.weather_code[i],isDay=today?c.is_day:1;
 meta.append(n('div','condition',weather(code,isDay)[0]),n('div','feels',today?mfT("Ощущается ")+t(c.apparent_temperature):mfT("Максимум")),n('div','today-range',dayName(i,d.time[i])+' '+t(d.temperature_2m_min[i])+' / '+t(d.temperature_2m_max[i])));
 // Retain the painted SSR temperature when hydrating the same forecast.
 const current=$('current'),value=t(today?c.temperature_2m:d.temperature_2m_max[i]);
 const temperature=current.firstElementChild;
 if(temperature?.classList.contains('temperature')&&temperature.textContent===value){
  while(current.lastElementChild!==temperature)current.lastElementChild.remove();
  current.append(wi(code,isDay,true),meta);
 }else current.replaceChildren(n('div','temperature',value),wi(code,isDay,true),meta);
 const section=$('current').closest('section');section?.setAttribute('aria-label',today?mfT("Текущая погода"):dayName(i,d.time[i]));
 $('brief').textContent=today?weatherBrief(Array.from({length:Math.min(12,data.hourly.time.length-currentIndex())},(_,i)=>currentIndex()+i)):'';
 const outlook=$('brief').closest('.weather-outlook');if(outlook)outlook.hidden=!today;
}
function hourLabel(i){return selected===0&&i===currentIndex()?mfT("Сейчас"):clock(data.hourly.time[i])}
function renderHours(reset=true){const h=data.hourly,idx=hourIndices(),day=data.daily.time[selected];$('hourTitle').textContent=selected===0?mfT("По часам"):cap(date(day,{weekday:'long',day:'numeric',month:'long'}));$('hourSubtitle').textContent=selected===0?mfT("Ближайшие 24 часа"):mfT("Прогноз на выбранный день");const strip=$('hours');strip.replaceChildren();let prevDate='';for(const i of idx){const dayKey=h.time[i].slice(0,10),active=selected===0&&i===currentIndex();const col=n('div','hour'+(active?' active':''));const time=n('div','hour-time',hourLabel(i));const label=dayKey!==prevDate&&prevDate?date(dayKey,{day:'numeric',month:'short'}):'';prevDate=dayKey;let val=mode==='temp'?t(h.temperature_2m[i]):mode==='rain'?pct(h.precipitation_probability[i]):unit(h.wind_speed_10m[i],mfT("м/с"),1);const secondary=mode==='temp'?pct(h.precipitation_probability[i]):mode==='rain'?t(h.temperature_2m[i]):'';col.append(time,wi(h.weather_code[i],h.is_day[i]),n('div','hour-value'+(mode==='temp'?'':' metric'),val),n('div','hour-secondary',secondary),n('div','hour-date',label));strip.append(col)}if(reset)$('hourScroll').scrollLeft=0;renderDetail(idx,reset);scrollControls()}
function renderDetail(idx,reset){
 $('details').hidden=!details;
 $('detailsToggle').setAttribute('aria-expanded',String(details));
 $('detailsToggle').replaceChildren(n('span','',details?mfT("Свернуть"):mfT("Подробнее")),svg('chev',16));
 if(!details)return;
 const h=data.hourly,thead=n('thead'),tbody=n('tbody'),row=n('tr');
 row.append(n('th','',mfT("Местное время")));
 for(const i of idx)row.append(n('th',i===currentIndex()?'active':'',hourLabel(i)));
 thead.append(row);
 const rows=[
  ['temp',mfT("Температура"),i=>t(h.temperature_2m[i])],
  ['feels',mfT("Ощущается"),i=>t(h.apparent_temperature[i])],
  ['pressure',mfT("Давление, мм рт. ст."),i=>press(h.pressure_msl[i])],
  ['humidity',mfT("Влажность, %"),i=>num(h.relative_humidity_2m[i])],
  ['wind',mfT("Ветер, м/с"),i=>num(h.wind_speed_10m[i],1)],
  ['rain',mfT("Осадки, %"),i=>num(h.precipitation_probability[i])],
 ];
 for(const [metric,label,read] of rows){
  const r=n('tr'),th=n('th','',label);
  r.dataset.metric=metric;th.scope='row';
  if(detailMetrics.has(metric))th.tabIndex=-1;
  r.append(th);
  for(const i of idx)r.append(n('td',i===currentIndex()?'active':'',read(i)));
  tbody.append(r);
 }
 $('detailTable').replaceChildren(thead,tbody);
 if(reset)$('details').scrollLeft=0;
}
function renderDays(){
 const rows=periodDisplayRows(data.daily,currentExtended(),period);
 const min=rows.length?Math.min(...rows.map(r=>r.lo)):0,max=rows.length?Math.max(...rows.map(r=>r.hi)):1,range=Math.max(max-min,1);
 $('days').replaceChildren();
 for(const [i,r] of rows.entries()){
  const b=n(r.long?'div':'button','day-row'+(r.long?' mf-extended':''));
  if(!r.long){b.type='button';b.setAttribute('aria-pressed',String(i===selected))}
  const name=n('div','day-name',dayName(i,r.day));
  name.append(n('span','day-date',date(r.day,{day:'numeric',month:'short'})));
  const bar=n('span','range'),fill=n('i');fill.style.left=100*(r.lo-min)/range+'%';fill.style.width=Math.max(3,100*(r.hi-r.lo)/range)+'%';fill.style.background=r.hi<0?'#84aacb':r.lo>8?'#d8a66e':'#8fa6ba';bar.append(fill);
  const code=r.long?null:dailyDisplayCode(data,r.index);
  const desc=r.long?mfT("Ориентировочно"):weather(code)[0];
  const precipitation=r.long?unit(r.rain,mfT("мм"),1):pct(r.rain);
  b.append(name,r.long?n('span'):wi(code),n('span','day-condition',desc),n('span','low',t(r.lo)),bar,n('span','high',t(r.hi)),n('span','rain',precipitation));
  b.setAttribute('aria-label',name.textContent+', '+desc+mfT(", минимум ")+t(r.lo)+mfT(", максимум ")+t(r.hi)+', '+precipitation);
  if(!r.long)b.onclick=()=>{if(window.mfPage?.tomorrow)return chooseDay(i,true);selected=i;renderHours();renderDays();renderSide();mfReveal($('hours'),200,2);$('hourSection').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})};
  $('days').append(b)
 }
 periodControls(rows);
}
function renderSide(){const d=data.daily,h=data.hourly,c=data.current,day=d.time[selected],idx=dayIndices(day);const representative=selected===0?currentIndex():idx.find(i=>clock(h.time[i])==='12:00')??idx[0];const val=selected===0?c:Object.fromEntries(['apparent_temperature','relative_humidity_2m','pressure_msl','wind_speed_10m'].map(k=>[k,h[k][representative]]));$('metricTitle').textContent=selected===0?mfT("Сейчас в деталях"):mfT("Около 12:00 · ")+date(day,{day:'numeric',month:'short'});$('metrics').replaceChildren();for(const [label,ic,value] of [[mfT("Ощущается"),'thermo',t(val.apparent_temperature)],[mfT("Влажность"),'drop',pct(val.relative_humidity_2m)],[mfT("Давление"),'pressure',press(val.pressure_msl)+mfT(" мм")],[mfT("Ветер"),'wind',unit(val.wind_speed_10m,mfT("м/с"),1)]]){let box=n('div','metric-item'),l=n('div','metric-label');l.append(svg(ic,16),n('span','',label));box.append(l,n('div','metric-val',value));$('metrics').append(box)}
$('summaryTitle').textContent=selected===0?mfT("Сегодня"):cap(date(day,{weekday:'long',day:'numeric',month:'long'}));const w=peak(idx.map(i=>h.wind_speed_10m[i])),p=d.precipitation_probability_max[selected];$('summary').textContent=weather(dailyDisplayCode(data,selected))[0]+mfT(". Температура от ")+t(d.temperature_2m_min[selected])+mfT(" до ")+t(d.temperature_2m_max[selected])+'. '+(p==null?'': mfT("Вероятность осадков до ")+pct(p)+'. ')+(w==null?'':mfT("Ветер до ")+unit(w,mfT("м/с"),1)+'.');
const rise=d.sunrise[selected],set=d.sunset[selected],toM=s=>s?+s.slice(11,13)*60 + +s.slice(14,16):NaN,rm=toM(rise),sm=toM(set),duration=sm-rm;const labels=n('div','sun-labels');for(const [label,v] of [[mfT("Восход"),clock(rise)],[mfT("Закат"),clock(set)]]){const x=n('div');x.append(n('span','',label),n('b','',v));labels.append(x)}const track=n('div','sun-track');if(Number.isFinite(duration)&&duration>=0){let bar=n('i');bar.style.left=100*rm/1440+'%';bar.style.width=100*duration/1440+'%';track.append(bar);if(selected===0){const now=toM(c.time);if(Number.isFinite(now)){let dot=n('em');dot.style.left=100*now/1440+'%';track.append(dot)}}}$('sun').replaceChildren(labels,track,n('p','sun-caption',Number.isFinite(duration)&&duration>=0?mfT("Световой день ")+Math.floor(duration/60)+mfT(" ч ")+duration%60+mfT(" мин"):mfT("Время светового дня недоступно")))}
// Meteorological winter in each hemisphere; no forced winter in the tropics.
function mfIsWinter(latitude,month){
 return Number.isFinite(latitude)&&Number.isInteger(month)&&month>=1&&month<=12&&
 (latitude>=23.5?[12,1,2].includes(month):latitude<=-23.5?[6,7,8].includes(month):false);
}
function mfIsSnow(code){return [71,73,75,77,85,86].includes(code)}
let mfSeasonTimer;
function mfApplySeason(){
 clearTimeout(mfSeasonTimer);
 const root=document.documentElement;
 let month=Number(data?.current?.time?.slice(5,7));
 try{if(data?.timezone)month=Number(new Intl.DateTimeFormat('en-US',{timeZone:data.timezone,month:'numeric'}).format(new Date()))}catch{}
 if(mfIsWinter(place.latitude,month))root.dataset.mfSeason='winter';
 else delete root.dataset.mfSeason;
 const remaining=900000-(Date.now()-loadedAt);
 if(remaining>0&&mfIsSnow(data?.current?.weather_code)){
  root.dataset.mfSnow='true';
  mfSeasonTimer=setTimeout(()=>delete root.dataset.mfSnow,remaining);
 }else delete root.dataset.mfSnow;
}
function render(){mfApplySeason();renderCurrent();renderHours();renderDays();renderSide();document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))}
function scrollControls(){let el=$('hourScroll');$('prev').disabled=el.scrollLeft<2;$('next').disabled=el.scrollLeft+el.clientWidth>=el.scrollWidth-2}
$('hourScroll').addEventListener('scroll',scrollControls,{passive:true});addEventListener('resize',scrollControls);if(window.visualViewport)window.visualViewport.addEventListener('resize',scrollControls,{passive:true});for(const [id,d] of [['prev',-1],['next',1]])$(id).onclick=()=>{$('hourScroll').scrollBy({left:d*Math.max(160,$('hourScroll').clientWidth*.8),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})};
$('tabs').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(!b||!data)return;mode=b.dataset.mode;document.querySelectorAll('.tab').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderHours(false);mfReveal($('hours'),180,2)});$('detailsToggle').onclick=()=>{if(!data)return;details=!details;renderDetail(hourIndices(),false)};$('refresh').onclick=()=>load(place,true);$('retry').onclick=()=>load(pendingPlace,true);
function addRecent(p){let list=storage('atmosphere.recent')||[];if(!Array.isArray(list))list=[];list=[p,...list.filter(x=>validPlace(x)&&key(x)!==key(p))].slice(0,5);storage('atmosphere.recent',list)}
function select(p,intent={}){
 ++locRequest;
 locationHint='';
 p=cleanPlace(p);
 addRecent(p);
 if($('dialog').open)$('dialog').close();
 if(window.mfPage&&samePlace(window.mfPage.place,p)){
  applyForecastIntent(intent);
  return;
 }
 const next=window.mfSeoEnabled&&p.href?p.href:window.mfPage?'/':'';
 if(next){
  const filters=new URLSearchParams(intent).toString();
  storage('atmosphere.place',p);
  location.assign(next+(filters?'#'+filters:''));
  return;
 }
 pendingIntent={place:p,intent};
 void load(p);
}
function selectSearchResult({place:city,intent,current}){
 if(current){
  ++locRequest;
  if($('dialog').open)$('dialog').close();
  applyForecastIntent(intent);
 }else select(city,intent);
}
function recentPlaces(){
 const a=storage('atmosphere.recent'),list=Array.isArray(a)?a.filter(validPlace).map(cleanPlace):[];
 const cities=list.length?list:[def,{name:mfT("Москва"),latitude:55.7558,longitude:37.6176,country:mfT("Россия")},{name:mfT("Амстердам"),latitude:52.3676,longitude:4.9041,country:mfT("Нидерланды")}];
 return {list:cities.map(place=>({place})),label:list.length?mfT("Недавние"):mfT("Популярные города")};
}
function findCities(q){if(window.mfSeoEnabled)return get('/api/places?'+new URLSearchParams({q,lang:mfLang}),8500);return get('https://geocoding-api.open-meteo.com/v1/search?'+new URLSearchParams({name:q,count:8,language:mfLang,format:'json'}),8000)}

const searchClarification={
 ru:['Уточните день или период','Уточните погодный показатель','Укажите город','Уточните страну или регион','Город в указанном регионе не найден'],
 en:['Specify a day or forecast period','Specify a weather measure','Specify a city','Check the country or region','No city found in the specified area'],
 de:['Tag oder Zeitraum angeben','Wetterwert angeben','Stadt angeben','Land oder Region prüfen','Kein Ort im angegebenen Gebiet gefunden'],
 nl:['Geef een dag of periode op','Geef een weerwaarde op','Geef een plaats op','Controleer het land of de regio','Geen plaats gevonden in het opgegeven gebied'],
 uk:['Уточніть день або період','Уточніть погодний показник','Укажіть місто','Уточніть країну або регіон','Місто в указаному регіоні не знайдено'],
 es:['Indica un día o un periodo','Indica una variable meteorológica','Indica una ciudad','Comprueba el país o la región','No se encontró una ciudad en la zona indicada'],
 fr:['Précisez le jour ou la période','Précisez la donnée météo','Indiquez une ville','Vérifiez le pays ou la région','Aucune ville trouvée dans la zone indiquée'],
 pt:['Indique um dia ou período','Indique um indicador meteorológico','Indique uma cidade','Confirme o país ou a região','Nenhuma cidade encontrada na zona indicada'],
};
function searchStatus(reply,list){
 const [period,metric,city,area,unknownArea]=searchClarification[mfLang]||searchClarification.en;
 const fields=[...(reply.conflicts||[]),...(reply.blocked||[])];
 const messages=[];
 if(reply.locationIssue==='chooseCity'){
  const names=[...new Set((reply.areas||[]).map(({region,country})=>[region,country].filter(Boolean).join(', ')))];
  messages.push(names.length?city+' ('+names.join(' / ')+')':city);
 }else if(reply.locationIssue==='conflictingAreas')messages.push(area);
 else if(reply.locationIssue==='unknownPlaceInArea')messages.push(unknownArea);
 else if(reply.ambiguous)messages.push(list.length?mfT("Выберите город"):city);
 if(fields.some(field=>field!=='metric'))messages.push(period);
 if(fields.includes('metric'))messages.push(metric);
 return messages.join(' · ')||mfT(list.length?"Результаты":"Город не найден");
}
const placeArea=(p,translate=value=>value)=>[...new Set([p.admin2,p.admin1,p.country].filter(Boolean).map(translate))].join(' · ');

function forecastSearch(input,show,choose){
 if(window.mfSeoEnabled){
  const prompt={ru:'Город или погода',en:'City or weather',de:'Stadt oder Wetter',nl:'Plaats of weer',uk:'Місто або погода',es:'Ciudad o tiempo',fr:'Ville ou météo',pt:'Cidade ou meteorologia'}[mfLang];
  input.placeholder=prompt;
  input.setAttribute('aria-label',prompt);
 }
 let sequence=0,wait,query='',response,requested=false,submitted=false,composing=false;
 function cancel(){++sequence;clearTimeout(wait);query='';response=null;requested=false;submitted=false}
 const searching=()=>show([],mfT("Ищем города…"));
 function commit(index=-1){
  const choice=response.list[index]??(response.auto?response.list[0]:null);
  if(choice)choose(choice);
  return Boolean(choice);
 }
 async function run(id){
  if(id!==sequence)return;
  requested=true;
  try{
   const r=await findCities(query);
   if(id!==sequence)return;
   const intent=forecastIntent(r.intent);
   const list=(r.results||[]).filter(validPlace).map(place=>({place,intent:{...forecastIntent(place),...intent}}));
   if(!list.length&&r.cityRequested===false&&Object.keys(intent).length)list.push({place,intent,current:true});
   if(r.currentIntent)list.push({place:{...place,name:mfT("Мой город")},intent:forecastIntent(r.currentIntent),current:true});
   const safe=!(r.ambiguous||r.locationIssue||r.conflicts?.length||r.blocked?.length);
   response={list,auto:safe&&list.length===1&&(list[0].current||r.exact||!window.mfSeoEnabled)};
   if(submitted&&commit())return;
   show(list,searchStatus(r,list));
  }catch{
   if(id!==sequence)return;
   requested=false;
   show([],mfT("Поиск недоступен. Попробуйте ещё раз."));
  }
 }
 function update(){
  cancel();
  query=input.value.trim();
  if(query.length<2){const r=recentPlaces();show(r.list,r.label);return}
  searching();
  const id=sequence;
  wait=setTimeout(()=>void run(id),300);
 }
 function submit(index=-1){
  if(composing)return;
  if(input.value.trim()!==query){update();index=-1}
  if(query.length<2)return;
  if(response){commit(index);return}
  submitted=true;
  clearTimeout(wait);
  if(!requested){searching();void run(sequence)}
 }
 input.addEventListener('input',()=>{if(!composing)update()});
 input.addEventListener('compositionstart',()=>{composing=true;cancel();show([],'')});
 input.addEventListener('compositionend',()=>{composing=false;update()});
 return {cancel,update,submit};
}

const dialogSearch=forecastSearch($('query'),(list,label)=>{
 const out=$('results');
 out.replaceChildren(n('div','results-label',label));
 for(const result of list){
  const p=result.place,b=n('button','result');
  b.type='button';
  b.append(n('strong','',p.name),n('small','',placeArea(p)));
  b.onclick=()=>selectSearchResult(result);
  out.append(b);
 }
},selectSearchResult);
function openSearch(event){$('query').value='';$('locationNote').textContent=isSecureContext?mfT("Геолокация используется для прогноза погоды."):mfT("На HTTP город приблизительно определяется по IP через ipapi.co. Для точных координат нужен HTTPS.");dialogSearch.update();const dialog=$('dialog');if(!dialog.open)dialog.showModal();const touch=matchMedia('(pointer:coarse)').matches;if(!touch||event?.currentTarget?.id!=='city'){$('query').focus({preventScroll:true})}else{$('closeSearch').focus({preventScroll:true})}}
$('city').onclick=openSearch;$('closeSearch').onclick=()=>$('dialog').close();$('dialog').addEventListener('close',dialogSearch.cancel);$('dialog').addEventListener('click',e=>{if(e.target===$('dialog')){const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close()}});
$('searchForm').onsubmit=e=>{e.preventDefault();dialogSearch.submit()};

(function initHeaderSearch(){
 const form=$('headerSearchForm'),input=$('headerQuery'),popup=$('headerSuggestions'),out=$('headerResults'),status=$('headerStatus'),clear=$('headerClear');
 let items=[],active=-1;
 function setActive(index){active=index;const children=Array.from(out.children);children.forEach((el,i)=>el.setAttribute('aria-selected',String(i===active)));if(active>=0&&children[active]){input.setAttribute('aria-activedescendant',children[active].id);children[active].scrollIntoView({block:'nearest'})}else input.removeAttribute('aria-activedescendant')}
 function show(list,label){items=list;out.replaceChildren();status.textContent=label;clear.hidden=!input.value;list.forEach((result,i)=>{const p=result.place,item=n('div','header-suggestion');item.id='header-option-'+i;item.setAttribute('role','option');item.setAttribute('aria-selected','false');item.append(n('strong','',mfT(p.name)),n('small','',placeArea(p,mfT)));item.addEventListener('click',()=>choose(result));out.append(item)});setActive(-1);popup.hidden=false;input.setAttribute('aria-expanded','true')}
 function close(){search.cancel();popup.hidden=true;items=[];out.replaceChildren();setActive(-1);input.setAttribute('aria-expanded','false')}
 function choose(result){input.value='';clear.hidden=true;close();input.blur();selectSearchResult(result)}
 const search=forecastSearch(input,show,choose);
 input.addEventListener('focus',search.update);
 clear.addEventListener('click',()=>{input.value='';input.focus();search.update()});
 $('headerLoc').addEventListener('click',()=>{close();input.value='';clear.hidden=true;input.blur();locate()});
 form.addEventListener('submit',e=>{e.preventDefault();if(input.value.trim().length<2&&items[active])choose(items[active]);else search.submit(active)});
 input.addEventListener('keydown',e=>{if(e.isComposing)return;if(e.key==='Escape'){close();return}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(popup.hidden){search.update();return}if(items.length)setActive((active+(e.key==='ArrowDown'?1:active<0?0:-1)+items.length)%items.length)}if(e.key==='Tab')close()});
 document.addEventListener('pointerdown',e=>{if(!form.contains(e.target)&&!popup.contains(e.target))close()});
})();
async function locate(quiet=false){const id=++locRequest;if(!quiet){$('loc').disabled=true;$('dialogLoc').disabled=true;$('headerLoc').disabled=true;$('headerLoc').setAttribute('aria-busy','true');$('locationNote').textContent=mfT("Определяем местоположение…")}try{let p;if(isSecureContext&&navigator.geolocation){const x=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{timeout:8500,maximumAge:300000,enableHighAccuracy:false}));p={name:mfT("Моё местоположение"),latitude:+x.coords.latitude.toFixed(3),longitude:+x.coords.longitude.toFixed(3)};locationHint=mfT("По геолокации устройства")}else{if(quiet)return;const x=await get('https://ipapi.co/json/',4500);if(!Number.isFinite(x.latitude)||!Number.isFinite(x.longitude))throw Error();p={name:x.city||mfT("Моё местоположение"),latitude:x.latitude,longitude:x.longitude,country:x.country_name};locationHint=mfT("Приблизительно по IP")}if(id!==locRequest)return;if($('dialog').open)$('dialog').close();if(window.mfPage){storage('atmosphere.place',p);location.assign('/');return}load(p)}catch{if(id===locRequest&&quiet)return load(place);if(id===locRequest){$('locationNote').textContent=mfT("Не удалось определить город. Выберите его через поиск.");if(!$('dialog').open)notice(mfT("Геолокация недоступна. Выберите город через поиск."),false)}}finally{if(!quiet){$('loc').disabled=false;$('dialogLoc').disabled=false;$('headerLoc').disabled=false;$('headerLoc').removeAttribute('aria-busy')}}}
$('loc').onclick=()=>locate();$('dialogLoc').onclick=()=>locate();window.addEventListener('online',()=>{if(!$('refresh').disabled&&(!loadedAt||Date.now()-loadedAt>900000))load(pendingPlace,true)});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!$('refresh').disabled&&loadedAt&&Date.now()-loadedAt>900000&&navigator.onLine!==false)load(pendingPlace,true)});if(window.mfPage?.forecast&&Number.isFinite(window.mfPage.at)){
 const p=window.mfPage.place,d=window.mfPage.forecast,at=window.mfPage.at;
 pendingPlace=p;forecastExpires=window.mfPage.expires;storage(key(p),{data:d,at,expires:forecastExpires});use(p,d,at)
}else if(!window.mfPage&&!validPlace(last)&&isSecureContext&&navigator.geolocation&&navigator.permissions){
 const initialLocationRequest=locRequest;
 const start=p=>{
  if(request||locRequest!==initialLocationRequest)return;
  if(p?.state==='granted')locate(true);else load(place)
 };
 navigator.permissions.query({name:'geolocation'}).then(start,()=>start())
}else load(place);
