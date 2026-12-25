import { appendFileSync, existsSync, readFileSync } from 'node:fs';

export function forecastResponse(url, now) {
  const time = new Date(now).toISOString().slice(0, 10);
  const timestamp = new Date(now).toISOString().slice(0, 16);
  const seasonal=url.hostname==='seasonal-api.open-meteo.com';
  const daily = Array.from({length:seasonal?46:14}, (_, i) =>
    new Date(Date.parse(time) + i * 86400000).toISOString().slice(0,10));
  const hourly = daily.flatMap(d => Array.from({length:24}, (_, h) => d + 'T' + String(h).padStart(2,'0') + ':00'));
  const fields = (section, value) => Object.fromEntries(url.searchParams.get(section).split(',').map(key => [key, value]));
  if(seasonal) {
    if(url.searchParams.get('models')!=='ecmwf_ec46_ensemble_mean')throw Error('wrong seasonal model');
    return Response.json({utc_offset_seconds:0,timezone:'GMT',daily:{time:daily,...fields('daily',daily.map(()=>30))}});
  }
  return Response.json({
    utc_offset_seconds:0, timezone:'GMT',
    current:{ time:timestamp, ...fields('current', 20) },
    hourly:{ time:hourly, ...fields('hourly', hourly.map(() => 20)) },
    daily:{ time:daily, ...fields('daily', daily.map(() => 20)),
      sunrise:daily.map(day => day + 'T07:15'), sunset:daily.map(day => day + 'T16:30') },
  });
}
const clock = process.env.MF_TEST_CLOCK;
if (clock) {
  const zones = JSON.parse(process.env.MF_TEST_ZONES || '{}');
  Date.now = () => Number(readFileSync(clock, 'utf8'));
  globalThis.fetch = async url => {
    appendFileSync(clock + '.calls', url.hostname + '\n');
    if (existsSync(clock + '.outage')) return new Response('',{status:503});
    if (url.searchParams.get('latitude') === '11') {
      return new Response('', { status:429, headers:{ 'Retry-After':'240' } });
    }
    if (url.searchParams.get('latitude') === '12') return Response.json({});
    const zone = zones[url.searchParams.get('latitude')];
    if (zone) {
      const [timezone,offset] = zone;
      const data = await forecastResponse(url,Date.now()+offset*3600000).json();
      return Response.json({...data,timezone,utc_offset_seconds:offset*3600});
    }
    return forecastResponse(url, Date.now());
  };
}
