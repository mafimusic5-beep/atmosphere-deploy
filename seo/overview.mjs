// Use the provider's city-local dates. No extra API calls, including for the
// optional seasonal model. Keep the same text on initial load and refresh.
const date = new Intl.DateTimeFormat('ru', {day:'numeric', month:'long', timeZone:'UTC'});
const number = new Intl.NumberFormat('ru', {maximumFractionDigits:1});
const formatDay = iso => date.format(new Date(iso + 'T12:00Z'));

export function russianOverview({daily, hourly}) {
  const {temperature_2m_min:low, temperature_2m_max:high, precipitation_probability_max:rain} = daily;
  const lines = ['Сегодня', 'Завтра', 'Послезавтра'].map((label, i) => {
    const day = daily.time[i];
    const winds = hourly.wind_speed_10m.filter((speed, j) =>
      Number.isFinite(speed) && hourly.time[j]?.startsWith(day));
    const details = [label + ', ' + formatDay(day), 'от ' + Math.round(low[i]) + ' до ' + Math.round(high[i]) + ' °C'];
    if (Number.isFinite(rain[i])) details.push('вероятность осадков до ' + Math.round(rain[i]) + '%');
    if (winds.length) details.push('ветер до ' + number.format(Math.max(...winds)) + ' м/с');
    return details.join(', ') + '.';
  });
  const range = days => 'от ' + Math.round(Math.min(...low.slice(0,days))) +
    ' до ' + Math.round(Math.max(...high.slice(0,days))) + ' °C';
  lines.push('За ближайшую неделю температура составит ' + range(7) +
    ', за 14 дней — ' + range(14) + '.');
  lines.push('В прогнозе на 30 дней значения с 15-го дня ориентировочные. Они загружаются при выборе периода.');
  return lines;
}
