import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

export async function testPeriods({dir,paths,get,at,initial,countCalls,map,cities}) {
  const before = countCalls();
  const titles = new Set(), descriptions = new Set(), headings = new Set();
  const short = ['tomorrow/', 'day-after-tomorrow/', '7-days/', '10-days/', '14-days/'];
  const all = [...short, '30-days/'];
  const getManual = path => get(path,{redirect:'manual'});
  const checkMap = async slugs => {
    const locs = [...(await map('ru')).matchAll(/<loc>https:\/\/meteofact.ru([^<]+)<\/loc>/g)].map(m=>m[1]);
    assert.deepEqual(locs.sort(),paths.flatMap(p=>[p,...slugs.map(s=>p+s)]).sort());
    for (const lang of ['en','de','nl']) assert.doesNotMatch(await map(lang),/tomorrow|\d-days/);
  };
  await checkMap(short);
  for (const base of paths) {
    const cold = await getManual(base+'30-days/');
    assert.equal(cold.status,302);
    assert.equal(cold.headers.get('location'),base+'#days=30');
    const body = await (await get(base)).text();
    assert.ok(!body.includes('href="'+base+'30-days/"'));
    for (const slug of short) assert.ok(body.includes('href="'+base+slug+'"'));
  }
  assert.equal(countCalls(),before,'reading seasonal availability never reserves API units');
  // Simulate ordinary on-demand UI use. The SEO routes can reuse, never start, EC46.
  for (const [id] of cities) {
    const api = '/api/forecast/extended?id='+id;
    const pair = await Promise.all([get(api),get(api)]);
    for (const r of pair) assert.equal(r.status,200);
  }
  assert.equal(countCalls(),before+10);
  await checkMap(all);
  for (const base of paths) {
    for (const slug of all) {
      const url = base+slug;
      const response = await getManual(url);
      assert.equal(response.status,200,url);
      assert.equal(response.headers.get('x-robots-tag'),null);
      assert.equal((await get(url,{method:'HEAD',redirect:'manual'})).status,200);
      const body = await response.text();
      assert.equal(body.match(/rel="canonical"/g)?.length,1);
      assert.ok(body.includes('rel="canonical" href="https://meteofact.ru'+url+'"'));
      assert.doesNotMatch(body,/hreflang=|name="robots" content="noindex/);
      assert.ok(body.includes('href="'+base+'"'));
      for (const other of all) if (other!==slug) assert.ok(body.includes('href="'+base+other+'"'),url+other);
      const offset = slug==='tomorrow/' ? 1 : slug==='day-after-tomorrow/' ? 2 : 0;
      const days = offset ? 14 : parseInt(slug);
      const label = offset===1?'завтра':offset===2?'послезавтра':days+' дней';
      for (const [set,re] of [[titles,/<title>([^<]+)<\/title>/],[descriptions,/name="description" content="([^"]+)"/],
        [headings,/<h1[^>]*><button[^>]*><span>([^<]+)<\/span>/]]) {
        const value = body.match(re)[1];
        assert.ok(value.toLowerCase().includes(label),value);
        set.add(value);
      }
      const boot = JSON.parse(body.match(/window\.mfPage=(.+?);<\/script>/)[1]);
      const fragment = offset ? '#dayOffset='+offset : '#days='+days;
      assert.equal(boot.links.en,base.replace('/ru/','/en/')+fragment);
      assert.equal(boot.days,offset?undefined:days);
      assert.equal(boot.dayOffset,offset||undefined);
      assert.equal(Boolean(boot.extended),days===30);
      const stamps = [...body.matchAll(/<time class="hour-time" datetime="([^"]+)"/g)].map(m=>m[1]);
      assert.equal(stamps.length,24);
      if (offset) {
        const expected = offset===1?'2026-12-31':'2027-01-01';
        assert.ok(stamps.every((stamp,i)=>stamp===expected+'T'+String(i).padStart(2,'0')+':00'));
        if (offset===2) assert.match(body,/id="hourTitle">Послезавтра, 1 января/);
      } else {
        assert.ok(body.includes('<option value="'+days+'" selected>'));
        assert.ok(body.includes('Температура и осадки на '+days+' дней'));
      }
      const rows = [...body.matchAll(/class="day-row mf-day"><time datetime="([^"]+)">.*?<span class="rain">([^<]+)<\/span>/g)];
      assert.equal(rows.length,days);
      for (const [i,row] of rows.entries()) {
        assert.equal(row[1],new Date(Date.UTC(2026,11,30+i)).toISOString().slice(0,10));
        assert.equal(row[2],i<14?'20%':'30 мм');
      }
      if (days===30) assert.match(body,/id="periodStatus" role="status">После 14-го дня прогноз ориентировочный/);
    }
  }
  for (const set of [titles,descriptions,headings]) assert.equal(set.size,60);
  assert.equal(countCalls(),before+10,'period GET/HEAD, links and sitemap trigger no extra calls');
  const db = new DatabaseSync(join(dir,'weather.sqlite'));
  const load = db.prepare('SELECT * FROM forecasts WHERE key=?');
  const write = db.prepare('UPDATE forecasts SET at=?,payload=?,expires=? WHERE key=?');
  const key = cities[0].slice(4,6).join(',');
  const base = paths[0];
  try {
    for (const [k,field,index,absent,present] of [
      [key,'hourly.temperature_2m',54,'day-after-tomorrow/','tomorrow/'],
      [key,'daily.precipitation_probability_max',9,'10-days/','7-days/'],
      ['ec46-v1:'+key,'daily.temperature_2m_max',29,'30-days/','14-days/'],
      ['ec46-v1:'+key,'daily.time',26,'30-days/','14-days/'],
    ]) {
      const row = load.get(k);
      const broken = JSON.parse(gunzipSync(row.payload));
      const [part,name] = field.split('.');
      broken[part][name][index] = null;
      write.run(row.at+1,gzipSync(JSON.stringify(broken)),row.expires,k);
      const xml = await map('ru');
      assert.ok(!xml.includes(base+absent) && xml.includes(base+present));
      assert.ok(!(await (await get(base)).text()).includes('href="'+base+absent+'"'));
      const res = await getManual(base+absent);
      assert.equal(res.status,absent==='30-days/'?302:503);
      if (res.status===503) assert.match(res.headers.get('x-robots-tag'),/noindex/);
      write.run(row.at,row.payload,row.expires,k);
      assert.ok((await map('ru')).includes(base+absent));
    }
    const long = load.get('ec46-v1:'+key);
    // Expiry must invalidate the XML even when neither SQLite connection writes.
    write.run(long.at,long.payload,initial+1000,long.key);
    assert.ok((await map('ru')).includes(base+'30-days/'));
    at(initial+1000);
    assert.ok(!(await map('ru')).includes(base+'30-days/'));
    assert.equal((await getManual(base+'30-days/')).status,302);
    assert.equal(countCalls(),before+10);
  } finally { at(initial); db.close(); }
  console.log('Passed 60 complete RU period pages, cold/partial/expired EC46, reciprocal links, dates and API counts');
}
