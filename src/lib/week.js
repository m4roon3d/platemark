// Planning a big meal without cutting hard anywhere else.
// A planned feast is shared out over the other days of that week, from the day it was planned. The trim is
// small and capped, never goes below a safe floor, and only ever answers a PLANNED feast: eating more than
// planned is never "paid back".
import { addDays } from './nutrition';
export const weekOf = (date) => { const [y, m, d] = date.split('-').map(Number), k = (new Date(y, m - 1, d).getDay() + 6) % 7; return Array.from({ length: 7 }, (_, i) => addDays(date, i - k)); };
export const SIZES = [[0, 'Usual'], [0.15, 'Bigger'], [0.3, 'Feast']];
const r10 = (n) => Math.round(n / 10) * 10;
export function dayGoal(t, feasts = {}, date) {
  if (feasts[date]?.size) return r10(t.kcal * (1 + feasts[date].size));
  const days = weekOf(date);
  let trim = 0;
  for (const d of days) {
    const f = feasts[d];
    if (!f?.size || f.from > date) continue;
    const others = days.filter((x) => x >= f.from && !feasts[x]?.size).length;
    trim += (t.kcal * f.size) / others;
  }
  const most = t.canTrim ? Math.max(0, Math.min(t.kcal * 0.1, t.kcal - t.floor)) : 0;
  return trim ? Math.floor((t.kcal - Math.min(trim, most)) / 10) * 10 : t.kcal;
}
/** The day's full goals: protein, fat and fibre hold steady, carbs move with the calories. */
export const goalsFor = (t, feasts, date) => { const kcal = dayGoal(t, feasts, date); return { ...t, kcal, carbs: Math.round((t.carbs + (kcal - t.kcal) / 4) / 5) * 5 }; };
