import { forecastUnits } from './core.mjs';

export const minute = 60_000;
export const limits = [[1, 200], [60, 2000], [1440, 9000], [31 * 1440, 270000]];
export const backgroundShare = 0.45;
const day = 1440 * minute;
const steps = [40, 60, 80, 100, 150, 250, 500, 1000, 2000, 5000, 10_000];

export function nextCohort({ floor, ceiling, active, measuredFor, observedDays, foregroundDay, foregroundMonth,
  coverage, last429, time }) {
  if (ceiling <= floor) return floor;
  if (last429 && time - last429 < day) return floor;
  if (measuredFor < 7 * day || observedDays < 7) return active;
  // Observations use a 15-minute clock. Include a rollover at local midnight,
  // one retry per day and extra reserve for variation between cities.
  const unitsPerCityDay = forecastUnits * 16;
  const available = Math.min(
    limits[2][1] * backgroundShare,
    limits[3][1] * backgroundShare / 31,
    limits[2][1] - foregroundDay * 2,
    (limits[3][1] - foregroundMonth * 2) / 31,
  ) * 0.85 - forecastUnits * 90; // Leave room for the separate widget allowance.
  const capacity = Math.max(floor, Math.min(ceiling, Math.floor(available / unitsPerCityDay)));
  if (active > capacity) return capacity;
  if (coverage < 0.95) return active;
  const next = steps.find(step => step > active);
  // A partial step is useful when the next round number exceeds the safe budget.
  return next ? Math.min(next, capacity) : active;
}
