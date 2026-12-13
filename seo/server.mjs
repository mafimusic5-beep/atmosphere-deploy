import {createServer} from 'node:http';
import {readFileSync,readdirSync,mkdirSync,statSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {ORIGIN,parsePath,pathFor,fresh,renderPage,sitemapIndex,sitemap} from './core.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),data=resolve(process.env.MF_DATA||'/var/lib/meteofact'),dir=resolve(data,'forecasts');
mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(resolve(data,'places.sqlite'),{readOnly:true}),get=db.prepare('SELECT * FROM places WHERE id=?');
const template=readFileSync(resolve(root,'index.html'),'utf8'),home=template.replace('<head>','<head><script>window.mfSeoEnabled=true;</script>');
const assets=new Map([['/app.js','application/javascript'],['/clock.js','application/javascript'],['/clock.css','text/css'],['/manifest.webmanifest','application/manifest+json'],['/icon-192.png','image/png'],['/icon-512.png','image/png']]);
function cache(id){try{const f=resolve(dir,id+'.json');if(statSync(f).size>2e6)return null;return JSON.parse(readFileSync(f,'utf8'))}catch{return null}}
let inventory=[],checked=0;
function indexed(){const now=Date.now();if(now-checked<60000)return inventory;const rows=[];for(const f of readdirSync(dir,{withFileTypes:true})){if(!f.isFile()||!/^[1-9]\d{0,11}\.json$/.test(f.name))continue;const id=Number(f.name.slice(0,-5));if(fresh(cache(id),now)){const p=get.get(id);if(p)rows.push(p)}}inventory=rows.sort((a,b)=>a.id-b.id);checked=now;return inventory}
const HT='text/html; charset=utf-8',TXT='text/plain; charset=utf-8',XML='application/xml; charset=utf-8';
function send(req,res,status,type,body,headers={}){res.writeHead(status,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache',...headers});res.end(req.method==='HEAD'?undefined:body)}
const labels={ru:'Город не найден',en:'City not found',de:'Ort nicht gefunden',nl:'Plaats niet gevonden'};
const server=createServer((req,res)=>{try{
 if(!['GET','HEAD'].includes(req.method))return send(req,res,405,TXT,'Method not allowed',{Allow:'GET, HEAD'});
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/')return send(req,res,200,HT,home);
 if(assets.has(path)){try{return send(req,res,200,assets.get(path),readFileSync(resolve(root,path.slice(1))),{'Cache-Control':'public,max-age=300'})}catch{return send(req,res,404,TXT,'Not found')}}
 if(path==='/robots.txt')return send(req,res,200,TXT,'User-agent: *\nAllow: /\nSitemap: '+ORIGIN+'/sitemap.xml\n');
 if(path==='/sitemap.xml')return send(req,res,200,XML,sitemapIndex(Math.ceil(indexed().length/10000)));
 const sm=path.match(/^\/sitemaps\/(ru|en|de|nl)-([1-9]\d{0,5})\.xml$/);
 if(sm){const rows=indexed(),i=Number(sm[2]);return i<=Math.ceil(rows.length/10000)?send(req,res,200,XML,sitemap(rows.slice((i-1)*10000,i*10000),sm[1])):send(req,res,404,TXT,'Not found')}
 const route=parsePath(path);
 if(route){const p=get.get(route.id);if(!p)return send(req,res,404,HT,'<!doctype html><html lang="'+route.lang+'"><meta charset="utf-8"><title>'+labels[route.lang]+'</title><h1>'+labels[route.lang]+'</h1><a href="/">Meteofact</a>',{'X-Robots-Tag':'noindex'});
 const canonical=pathFor(p,route.lang);if(path!==canonical)return send(req,res,301,TXT,'Moved',{Location:canonical});
 const c=cache(p.id);return send(req,res,200,HT,renderPage(template,p,route.lang,c),fresh(c)?{}:{'X-Robots-Tag':'noindex, follow'})}
 return send(req,res,404,TXT,'Not found',{'X-Robots-Tag':'noindex'})
 }catch(e){console.error(e.message);return send(req,res,503,TXT,'Temporarily unavailable',{'Retry-After':'60','X-Robots-Tag':'noindex'})}});
server.requestTimeout=15000;
server.listen(Number(process.env.PORT||8787),'127.0.0.1',()=>console.log('SEO preview: loopback only'));
