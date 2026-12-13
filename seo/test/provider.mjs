import { appendFileSync, existsSync, readFileSync } from 'node:fs';

export function forecastResponse(url, now) {
  const time = new Date(now).toISOString().slice(0, 10);
  const timestamp = new Date(now).toISOString().slice(0, 16);
  const daily = Array.from({length:14}, (_, i) =>
    new Date(Date.parse(time) + i * 86400000).toISOString().slice(0,10));
  const hourly = daily.flatMap(d => Array.from({length:24}, (_, h) => d + 'T' + String(h).padStart(2,'0') + ':00'));
  const fields = (section, value) => Object.fromEntries(url.searchParams.get(section).split(',').map(key => [key, value]));
  return Response.json({
    utc_offset_seconds:0, timezone:'GMT',
    current:{ time:timestamp, ...fields('current', 20) },
    hourly:{ time:hourly, ...fields('hourly', hourly.map(() => 20)) },
    daily:{ time:daily, ...fields('daily', daily.map(() => 20)) },
  });
}
const clock = process.env.MF_TEST_CLOCK;
if (clock) {
  Date.now = () => Number(readFileSync(clock, 'utf8'));
  globalThis.fetch = async url => {
    appendFileSync(clock + '.calls', url.hostname + '\n');
    if (existsSync(clock + '.outage')) return new Response('',{status:503});
    if (url.searchParams.get('latitude') === '11') {
      return new Response('', { status:429, headers:{ 'Retry-After':'240' } });
    }
    if (url.searchParams.get('latitude') === '12') return Response.json({});
    return forecastResponse(url, Date.now());
  };
}
