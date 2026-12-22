export const SHORT_DAYS = 14;
export const MAX_DAYS = 46;
const fields = ['temperature_2m_min','temperature_2m_max','precipitation_sum'];
export const seasonalUnits = 4; // ceil(46 / 14), one model, fewer than ten variables.
const dayMs = 86400000;
export function seasonalURL(place) {
  const u = new URL('https://seasonal-api.open-meteo.com/v1/seasonal');
  u.search = new URLSearchParams({latitude:place.latitude,longitude:place.longitude,
    models:'ecmwf_ec46_ensemble_mean',daily:fields.join(','),forecast_days:String(MAX_DAYS),timezone:'auto'});
  return u;
}
export function localDate(now, offset) {
  return new Date(now + offset * 1000).toISOString().slice(0,10);
}
const addDays = (date, n) => new Date(Date.parse(date+'T00:00:00Z') + n * dayMs).toISOString().slice(0,10);
export function seasonalExpiry(data, now) {
  const d = data?.daily, offset = data?.utc_offset_seconds;
  if (!Number.isInteger(offset) || Math.abs(offset)>14*3600 || !Array.isArray(d?.time) ||
      d.time.length < 15 || d.time.length > MAX_DAYS ||
      d.time[0] !== localDate(now,offset) ||
      !d.time.every((date,i)=>date===addDays(d.time[0],i)) ||
      !fields.every(k=>Array.isArray(d[k]) && d[k].length===d.time.length)) return 0;
  // Nulls at the end of a model run are not treated as actual predictions.
  const available = d.time.findIndex((_,i)=>!fields.every(k=>Number.isFinite(d[k][i])) ||
    d.temperature_2m_min[i]>d.temperature_2m_max[i] || d.precipitation_sum[i]<0);
  if (available>=0 && available<15) return 0;
  if (available>=0) for (const k of ['time',...fields]) d[k]=d[k].slice(0,available);
  return Math.min(now+12*3600000, Date.parse(addDays(d.time[0],1)+'T00:00:00Z')-offset*1000);
}
export function parsePeriod(path) {
  const m=path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/weather\/(?:[a-z0-9-]{1,100}-)?([1-9]\d{0,11})\/(?:([1-9]|[1-3]\d|4[0-6])-days|forecast)\/?$/);
  return m ? {lang:m[1],id:Number(m[2]),days:m[3]?Number(m[3]):null} : null;
}

export function parsePeriodRedirect(path, searchParams) {
  const period = parsePeriod(path);
  const dated = path.match(/^\/(ru|en|de|nl|uk|es|fr|pt)\/weather\/(?:(?:[a-z0-9-]{1,100}-)?([1-9]\d{0,11})\/)?(tomorrow|day-after-tomorrow|7-days|14-days|30-days)\/?$/);
  if (!period && (!dated || (dated[2] && dated[3].endsWith('-days')))) return null;

  const lang = period?.lang ?? dated[1];
  const id = period?.id ?? Number(dated[2] || 0);
  const query = new URLSearchParams(searchParams);
  const filters = new URLSearchParams();
  if (!id) filters.set('mf-once-lang', lang);
  if (period) {
    const days = period.days ?? Number(query.get('days'));
    if (Number.isInteger(days) && days >= 1 && days <= MAX_DAYS) filters.set('days', days);
    query.delete('days');
  } else if (dated[3].endsWith('-days')) {
    filters.set('days', parseInt(dated[3], 10));
  } else {
    filters.set('dayOffset', dated[3] === 'tomorrow' ? '1' : '2');
  }
  return {lang, id, filters, query};
}
export function periodRows(short,long,days,allowPartial=false) {
  const a=short?.data?.daily, b=long?.data?.daily;
  if (!a || a.time.length<Math.min(days,SHORT_DAYS)) return null;
  const rows=[];
  for(let i=0;i<days;i++) {
    const date=addDays(a.time[0],i), extended=i>=SHORT_DAYS;
    const d=extended?b:a, j=d?.time.indexOf(date)??-1;
    if(j<0||!Number.isFinite(d.temperature_2m_min[j])||!Number.isFinite(d.temperature_2m_max[j]))return allowPartial&&extended&&rows.length>SHORT_DAYS?rows:null;
    const rain=extended?d.precipitation_sum[j]:d.precipitation_probability_max[j];
    if(extended&&!Number.isFinite(rain))return allowPartial&&rows.length>SHORT_DAYS?rows:null;
    rows.push({date,min:d.temperature_2m_min[j],max:d.temperature_2m_max[j],rain,extended});
  }
  return rows;
}
