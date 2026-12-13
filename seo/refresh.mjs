import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {fresh,validForecast,forecastURL} from './core.mjs';
const root=resolve(process.env.MF_DATA||'/var/lib/meteofact'),dir=resolve(root,'forecasts');mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(resolve(root,'places.sqlite'),{readOnly:true});
const limit=Number(process.env.MF_REFRESH_LIMIT||10),ids=process.argv.slice(2);
if(!Number.isInteger(limit)||limit<1||limit>20||ids.length>limit||ids.some(x=>!/^[1-9]\d{0,11}$/.test(x)))throw Error('Limit 1–20 and valid IDs required');
const rows=ids.length?ids.map(x=>db.prepare('SELECT * FROM places WHERE id=?').get(Number(x))).filter(Boolean):db.prepare('SELECT * FROM places ORDER BY population DESC,id LIMIT ?').all(limit);
let requests=0;
for(const p of rows){
 const dest=resolve(dir,p.id+'.json');let old;try{old=JSON.parse(readFileSync(dest,'utf8'))}catch{}
 if(fresh(old)&&Date.now()-old.at<3600000)continue;
 if(requests>=limit)break;requests++;
 try{const r=await fetch(forecastURL(p),{signal:AbortSignal.timeout(15000)});if(r.status===429){console.error('Quota reached; stopped');break}if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();if(!validForecast(d))throw Error('Incomplete forecast');const tmp=dest+'.'+process.pid+'.tmp';writeFileSync(tmp,JSON.stringify({at:Date.now(),data:d}),{mode:0o640});renameSync(tmp,dest);console.log('Cached',p.id,p.name)}catch(e){console.error(p.id,e.message)}
 await new Promise(r=>setTimeout(r,2000));
}
console.log('HTTP requests:',requests);
