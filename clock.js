'use strict';
let cityClockTimer, rolloverAttempt;
const clockFormats=new Map();
function clockFormat(zone,kind){
  const k=(zone||'device')+'|'+kind;
  if(!clockFormats.has(k)){
    const opt=kind==='time'?{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}:kind==='offset'?{timeZoneName:'shortOffset'}:kind==='short'?{timeZoneName:'short'}:kind==='day'?{year:'numeric',month:'2-digit',day:'2-digit'}:{weekday:'short',day:'numeric',month:'long'};
    clockFormats.set(k,new Intl.DateTimeFormat(kind==='short'||kind==='offset'?'en-GB':mfLocale(),{...opt,...(zone?{timeZone:zone}:{})}));
  }
  return clockFormats.get(k);
}
function clockZone(){
  for(const z of [data?.timezone,place?.timezone,key(place)===key(def)?'Europe/Moscow':null]){
    if(z){try{clockFormat(z,'time');return z}catch{}}
  }
  return undefined;
}
function clockPart(zone,kind,now){try{return clockFormat(zone,kind).formatToParts(now).find(x=>x.type==='timeZoneName')?.value||''}catch{if(kind==='offset'){try{const parts=new Intl.DateTimeFormat('en-GB',{...(zone?{timeZone:zone}:{}),year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);const v=Object.fromEntries(parts.map(x=>[x.type,x.value]));const minutes=Math.round((Date.UTC(+v.year,+v.month-1,+v.day,+v.hour%24,+v.minute)-Math.floor(now.getTime()/60000)*60000)/60000);const m=Math.abs(minutes);return 'GMT'+(minutes<0?'-':'+')+Math.floor(m/60)+(m%60?':'+String(m%60).padStart(2,'0'):'')}catch{}}return ''}}
function updateCityClock(){
  const now=new Date(),zone=clockZone(),time=$('city-time'),label=$('city-clock-label'),tz=$('city-timezone'),dateEl=$('city-clock-date');
  time.textContent=clockFormat(zone,'time').format(now);time.dateTime=now.toISOString();
  label.textContent=zone?mfT("Местное время"):mfT("Время устройства");
  let offset=clockPart(zone,'offset',now).replace(/^GMT/,'UTC'),short=clockPart(zone,'short',now);
  if(zone==='Europe/Moscow')short='MSK';
  if(zone==='Europe/Amsterdam')short=offset==='UTC+2'?'CEST':'CET';
  tz.textContent=zone?(short&&!/^GMT|^UTC/.test(short)?short+' · ':'')+offset:'';
  dateEl.hidden=!zone||clockFormat(zone,'day').format(now)===clockFormat(undefined,'day').format(now);
  if(!dateEl.hidden)dateEl.textContent=clockFormat(zone,'date').format(now);
  // Reuse the minute tick. One refresh per expired forecast, only in a visible
  // period tab when the city's calendar day has actually changed.
  if((window.mfPage?.dayOffset || window.mfPage?.days) && data && zone && !document.hidden && navigator.onLine!==false &&
     !$('refresh').disabled && forecastExpires<=now.getTime() && rolloverAttempt!==loadedAt &&
     clockFormat(zone,'day').format(loadedAt)!==clockFormat(zone,'day').format(now)){
    rolloverAttempt=loadedAt;
    void load(place,true);
  }
  const updated=$('weather-updated');
  if(updated&&Number.isFinite(loadedAt)&&loadedAt>0){
    const age=Math.max(0,Math.floor((now.getTime()-loadedAt)/60000)),cached=updated.dataset.cached==='true';
    const ago=age===0?mfT("только что"):age<60?age+mfT(" мин назад"):age<1440?Math.floor(age/60)+mfT(" ч назад"):Math.floor(age/1440)+mfT(" дн назад");
    const text=cached?mfT("Сохранённый прогноз · ")+ago:mfT("Обновлено ")+ago;
    if(updated.textContent!==text)updated.textContent=text;
    updated.title=mfT("Получено: ")+clockFormat(zone,'time').format(new Date(loadedAt));
  }
}
function scheduleCityClock(){clearTimeout(cityClockTimer);updateCityClock();cityClockTimer=setTimeout(scheduleCityClock,60000-Date.now()%60000+80)}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleCityClock()});
window.addEventListener('pageshow',scheduleCityClock);
scheduleCityClock();
