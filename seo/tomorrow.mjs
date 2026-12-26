// Fixed GeoNames identities, never a name lookup or a replacement for the publication queue.
export const pilot = new Map([
  [701404, 'Мелитополе'], [524901, 'Москве'], [703448, 'Киеве'], [625144, 'Минске'],
  [2950159, 'Берлине'], [2988507, 'Париже'], [2643743, 'Лондоне'], [683506, 'Бухаресте'],
  [3054643, 'Будапеште'], [3169070, 'Риме'],
]);

const calendars = new Map();
const displayDate = new Intl.DateTimeFormat('ru', {day:'numeric', month:'long', timeZone:'UTC'});

export function localDay(timezone, now = Date.now()) {
  if (!calendars.has(timezone)) {
    try {
      calendars.set(timezone, new Intl.DateTimeFormat('sv-SE', {timeZone:timezone}));
    } catch { return null; }
  }
  return calendars.get(timezone).format(now);
}

// Open-Meteo timestamps are local wall-clock labels. Never add 24 hours to the
// current instant or take the next 24 entries relative to the observation.
export function tomorrowData(forecast, now = Date.now()) {
  if (!forecast || forecast.expires <= now) return null;
  const {timezone, daily, hourly} = forecast.data;
  const today = localDay(timezone, now);
  if (!today) return null;
  const next = new Date(today + 'T00:00:00Z');
  next.setUTCDate(next.getUTCDate() + 1);
  const date = next.toISOString().slice(0,10);
  if (daily.time[0] !== today || daily.time[1] !== date) return null;
  const start = hourly.time.indexOf(date + 'T00:00');
  const end = hourly.time.lastIndexOf(date + 'T23:00') + 1;
  if (start < 0 || end - start < 23 || end - start > 25) return null;
  // Some provider series use 24 fixed labels on DST days. For a variable
  // length day, verify the actual local clock sequence in the pilot's zones.
  let localClock;
  if (end-start !== 24) {
    localClock = new Intl.DateTimeFormat('sv-SE', {timeZone:timezone,hour:'2-digit',minute:'2-digit'});
  }
  for (let i = start; i < end; i++) {
    const hour = i-start;
    const label = localClock ? localClock.format(next.getTime()-forecast.data.utc_offset_seconds*1000+hour*3600000)
      : String(hour).padStart(2,'0') + ':00';
    if (hourly.time[i] !== date+'T'+label || !Number.isFinite(hourly.temperature_2m[i]) ||
        !Number.isFinite(hourly.wind_speed_10m[i]) || !Number.isFinite(hourly.precipitation_probability[i])) return null;
  }
  return {date, label:displayDate.format(next), start, end};
}

function distance(a,b) {
  const rad = Math.PI / 180;
  const h = Math.sin((a.latitude-b.latitude)*rad/2)**2 +
    Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((a.longitude-b.longitude)*rad/2)**2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// Bounded to ten candidates. Reading nearby forecasts must never trigger a fetch.
export function nearestPilot(place, candidates, available) {
  const nearby = candidates.filter(p => p.id !== place.id && pilot.has(p.id))
    .map(p => ({p, km:distance(place,p)})).filter(item => item.km <= 1100)
    .sort((a,b) => a.km-b.km);
  const results = [];
  for (const {p} of nearby) {
    if (available(p)) results.push(p);
    if (results.length === 2) break;
  }
  return results;
}
