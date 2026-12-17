'use strict';
(() => {
 const root=document.documentElement;
 let snowTimer;
 function isWinter(lat,month){
  return Number.isFinite(lat)&&Number.isInteger(month)&&month>=1&&month<=12&&
   (lat>=23.5?[12,1,2].includes(month):lat<=-23.5?[6,7,8].includes(month):false);
 }
 function apply(lat,{month,zone,code,at}={}){
  clearTimeout(snowTimer);
  if(zone){try{month=Number(new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'numeric'}).format(new Date()))}catch{}}
  if(!month)month=new Date().getMonth()+1;
  if(isWinter(lat,month))root.dataset.mfSeason='winter';
  else delete root.dataset.mfSeason;
  const remaining=900000-(Date.now()-at);
  if(remaining>0&&[71,73,75,77,85,86].includes(code)){
   root.dataset.mfSnow='true';
   snowTimer=setTimeout(()=>delete root.dataset.mfSnow,remaining);
  }else delete root.dataset.mfSnow;
 }
 function latitudeHint(zone){
  // Use conservative climate bands only when a forecast place is unavailable.
  if(/^(Europe\/|Asia\/(Tokyo|Seoul|Beijing|Shanghai|Taipei|Tbilisi|Almaty|Tashkent|Yerevan|Istanbul|Jerusalem|Tehran|Kabul|Karachi|Kathmandu|Yakutsk|Vladivostok|Krasnoyarsk|Novosibirsk)$|America\/(New_York|Chicago|Denver|Los_Angeles|Vancouver|Toronto|Montreal|Anchorage|Halifax|Winnipeg|Edmonton|Detroit|Phoenix|Indiana\/Indianapolis|Mexico_City)$)/.test(zone))return 45;
  if(/^(Australia\/(Sydney|Melbourne|Perth|Adelaide|Hobart|Brisbane|Canberra)|Pacific\/(Auckland|Chatham)|America\/(Santiago|Buenos_Aires|Argentina\/|Montevideo|Sao_Paulo)|Africa\/(Johannesburg|Maseru))/.test(zone))return -35;
  return NaN;
 }
 const page=window.mfPage;
 let lat=page?.place?.latitude;
 if(!Number.isFinite(lat)){
  try{lat=JSON.parse(localStorage.getItem('atmosphere.place')||'null')?.latitude}catch{}
 }
 if(!Number.isFinite(lat))lat=latitudeHint(Intl.DateTimeFormat().resolvedOptions().timeZone||'');
 const current=page?.forecast?.current;
 apply(lat,{month:Number(current?.time?.slice(5,7)),zone:page?.forecast?.timezone,code:current?.weather_code,at:page?.at});
 window.mfSeason={apply};
})();
