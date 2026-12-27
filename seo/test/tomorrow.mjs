import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { availablePeriods } from '../pilot-periods.mjs';
import { testPeriods } from './pilot-periods.mjs';

const cities = [
  [701404,'Melitopol','Мелитополь','UA',46.85,35.38,'Europe/Kyiv',2],
  [524901,'Moscow','Москва','RU',55.75,37.62,'Europe/Moscow',3],
  [703448,'Kyiv','Киев','UA',50.45,30.52,'Europe/Kyiv',2],
  [625144,'Minsk','Минск','BY',53.90,27.56,'Europe/Minsk',3],
  [2950159,'Berlin','Берлин','DE',52.52,13.41,'Europe/Berlin',1],
  [2988507,'Paris','Париж','FR',48.85,2.35,'Europe/Paris',1],
  [2643743,'London','Лондон','GB',51.50,-0.13,'Europe/London',0],
  [683506,'Bucharest','Бухарест','RO',44.43,26.10,'Europe/Bucharest',2],
  [3054643,'Budapest','Будапешт','HU',47.50,19.04,'Europe/Budapest',1],
  [3169070,'Rome','Рим','IT',41.89,12.51,'Europe/Rome',1],
];

export async function testTomorrow({dir, start, stop, get, at, countCalls}) {
  // Replace only the disposable integration catalogue after the existing search cases.
  const db = new DatabaseSync(join(dir,'places.sqlite'));
  const zones = {};
  const paths = [];
  db.exec('UPDATE places SET rank=rank+100 WHERE rank IS NOT NULL');
  const insert = db.prepare(`INSERT OR REPLACE INTO places
    (id,name,ascii_name,name_ru,country,latitude,longitude,admin1,population,feature,rank)
    VALUES (?,?,?,?,?,?,?,'01',500000,'PPLC',?)`);
  for (const [id,slug,name,cc,lat,lon,zone,offset] of cities) {
    insert.run(id,slug,slug,name,cc,lat,lon,paths.length+1);
    zones[lat] = [zone,offset];
    paths.push('/ru/weather/'+slug.toLowerCase()+'-'+id+'/');
  }
  db.close();
  const settings = {MF_INDEX_LIMIT:'10',MF_INDEX_MAX:'10',MF_TEST_ZONES:JSON.stringify(zones)};
  const midnight = Date.UTC(2026,11,31);
  const initial = midnight-3*3600000-60000;
  at(initial);
  await start(settings);
  const before = countCalls();
  assert.equal((await get(paths[0]+'tomorrow/',{method:'HEAD'})).status,503);
  assert.equal(countCalls(),before);
  const unique = [new Set(),new Set(),new Set()];
  for (const path of paths) {
    const target = path+'tomorrow/';
    const [base,response] = await Promise.all([get(path),get(target,{redirect:'manual'})]);
    assert.equal(response.status,200);
    assert.equal(response.headers.get('x-robots-tag'),null);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.ok((await base.text()).includes('href="'+target+'"'));
    const body = await response.text();
    assert.ok(body.includes('href="'+path+'"'));
    assert.ok(body.includes('rel="canonical" href="https://meteofact.ru'+target+'"'));
    assert.doesNotMatch(body,/hreflang=|name="robots" content="noindex/);
    const tags = [/<title>([^<]+)<\/title>/, /name="description" content="([^"]+)"/, /<h1[^>]*><button[^>]*><span>([^<]+)<\/span>/];
    tags.forEach((re,i) => {
      const value = body.match(re)[1];
      assert.match(value,/завтра/i);
      unique[i].add(value);
    });
    const stamps = [...body.matchAll(/<time class="hour-time" datetime="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(stamps,Array.from({length:24},(_,i)=>'2026-12-31T'+String(i).padStart(2,'0')+':00'));
    assert.match(body,/id="hourTitle">Завтра, 31 декабря/);
    assert.match(body, /class="temperature">\+20°<\/div>/);
    assert.equal((await get(target,{method:'HEAD'})).status,200);
  }
  for (const values of unique) assert.equal(values.size,10);
  const map = async lang => (await get('/sitemaps/'+lang+'-1.xml')).text();
  const ru = await map('ru');
  assert.equal(ru.match(/<loc>/g).length,60);
  assert.equal(ru.match(/\/tomorrow\//g).length,10);
  for (const lang of ['en','de','nl']) assert.doesNotMatch(await map(lang),/tomorrow/);
  for (const path of paths) {
    const text = await (await get(path+'tomorrow/')).text();
    const links = [...text.matchAll(/<a href="([^"]+\/tomorrow\/)"/g)].map(m=>m[1]);
    assert.ok(links.length && links.length<=2);
    for (const href of links) assert.ok(ru.includes(href) && href !== path+'tomorrow/');
    assert.doesNotMatch(text,/melitopol-3\//);
  }
  assert.equal(countCalls()-before,10,'all heads, links, sitemaps and city pairs share ten forecasts');
  // A warm XML hit must not outlive a forecast change or a membership change.
  assert.equal(await map('ru'),ru);
  assert.equal(await map('ru'),ru);
  const weather = new DatabaseSync(join(dir,'weather.sqlite'));
  const key = cities[1].slice(4,6).join(',');
  const row = weather.prepare('SELECT at,payload FROM forecasts WHERE key=?').get(key);
  const write = weather.prepare('UPDATE forecasts SET at=?,payload=? WHERE key=?');
  const incomplete = JSON.parse(gunzipSync(row.payload));
  incomplete.hourly.temperature_2m[30] = null;
  const target = paths[1]+'tomorrow/';
  try {
    write.run(row.at+1, gzipSync(JSON.stringify(incomplete)), key);
    const changed = await map('ru');
    assert.ok(changed.includes(paths[1]) && !changed.includes(target));
    assert.ok(!(await (await get(paths[3]+'tomorrow/')).text()).includes(target));
    const unavailable = await get(target);
    assert.equal(unavailable.status,503);
    assert.equal(unavailable.headers.get('retry-after'),'60');
    assert.match(unavailable.headers.get('x-robots-tag'),/noindex/);
    write.run(row.at+2, row.payload, key);
    assert.equal(await map('ru'),ru);
    const ready = weather.prepare('SELECT * FROM readiness WHERE id=?').get(cities[1][0]);
    weather.prepare('DELETE FROM readiness WHERE id=?').run(ready.id);
    assert.ok(!(await map('ru')).includes(paths[1]));
    weather.prepare('INSERT INTO readiness VALUES(?,?,?,?)').run(ready.id,ready.rank,ready.country,ready.expires);
    assert.equal(await map('ru'),ru);
    assert.equal(countCalls()-before,10);
  } finally {
    weather.close();
  }
  await testPeriods({dir,paths,get,at,initial,countCalls,map,cities});
  const cached = await (await get('/api/forecast?id=701404')).json();
  cached.data.hourly.temperature_2m[30]=null;
  assert.ok(!availablePeriods(cached,null,initial).has('tomorrow/'));
  // The provider may emit a 23-hour or 25-hour local day at a DST boundary.
  for (const [today,day,offset,labels] of [
    ['2027-03-27','2027-03-28',1,[0,1,3]],
    ['2027-10-30','2027-10-31',2,[0,1,2,2,3]],
  ]) {
    const hours = [...labels,...Array.from({length:20},(_,i)=>i+4)];
    const time = hours.map(i=>day+'T'+String(i).padStart(2,'0')+':00');
    const data = {timezone:'Europe/Berlin',utc_offset_seconds:offset*3600,daily:{time:[today,day]},
      hourly:{time,temperature_2m:hours,wind_speed_10m:hours,precipitation_probability:hours}};
    const forecast = {data,expires:Date.parse(day)};
    assert.equal(availablePeriods(forecast,null,Date.parse(today)).get('tomorrow/').day.end,hours.length);
    time[5] = time[4];
    assert.ok(!availablePeriods(forecast,null,Date.parse(today)).has('tomorrow/'));
  }
  for (const offset of [3,2,1,0]) {
    const boundary = midnight-offset*3600000;
    for (const delta of [-1000,1000]) {
      at(boundary+delta);
      for (const [i,city] of cities.entries()) {
        if (city[7]!==offset) continue;
        const body = await (await get(paths[i]+'tomorrow/')).text();
        const date = delta<0 ? '2026-12-31' : '2027-01-01';
        assert.ok(body.includes('class="hour-time" datetime="'+date+'T00:00"'),paths[i]+date);
        assert.ok(body.includes('class="hour-time" datetime="'+date+'T23:00"'));
        const next = delta < 0 ? '2027-01-01' : '2027-01-02';
        const after = await (await get(paths[i]+'day-after-tomorrow/')).text();
        assert.ok(after.includes('class="hour-time" datetime="'+next+'T00:00"'));
        const week = await (await get(paths[i]+'7-days/')).text();
        assert.ok(week.includes('<time datetime="'+(delta<0?'2026-12-30':'2026-12-31')+'">Сегодня'));
        if (delta>0) assert.ok(!(await map('ru')).includes(paths[i]+'30-days/'));
      }
    }
  }
  await stop();
  await start({...settings,MF_INDEX_LIMIT:'1',MF_INDEX_MAX:'1'});
  const excluded = await get(paths[1]+'tomorrow/',{redirect:'manual'});
  assert.equal(excluded.headers.get('location'),paths[1]+'#dayOffset=1');
  for (const slug of ['day-after-tomorrow/','7-days/','10-days/','14-days/','30-days/']) {
    const res = await get(paths[1]+slug,{redirect:'manual'});
    assert.equal(res.status,301);
    assert.equal(res.headers.get('location'),paths[1]+(slug.startsWith('day')?'#dayOffset=2':'#days='+parseInt(slug)));
  }
  assert.doesNotMatch(await map('ru'),/moscow/);
  assert.doesNotMatch(await (await get(paths[0]+'tomorrow/')).text(),/href="[^"]+moscow/);
  console.log('Passed ten RU tomorrow routes, local year rollover, links, cache and cohort gate');
}
