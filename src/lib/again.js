// Logging a meal again: yesterday's breakfast, or a saved meal, in one tap. Everything still goes through Check.
import { addDays, MEALS } from './nutrition';

const asItem = (e) => ({ name: e.name, cuisine: e.cuisine || '', unit: e.unit, qty: e.qty, grams: e.grams ?? null, per: e.per, source: e.source, src: e.src, made: e.made, checked: e.checked, maybe: [] });
/** Meals this person had the day before `date` and hasn't logged on `date` yet, breakfast first. */
export function repeatable(log, pid, date) {
  const prev = addDays(date, -1), mine = log.filter((e) => e.pid === pid);
  return Object.keys(MEALS).flatMap((meal) => {
    if (mine.some((e) => e.date === date && e.meal === meal)) return [];
    const items = mine.filter((e) => e.date === prev && e.meal === meal).map(asItem);
    return items.length ? [{ meal, items, kcal: items.reduce((n, i) => n + i.per.kcal * i.qty, 0) }] : [];
  });
}
/** A saved meal, ready for the Check screen. */
export const mealItems = (m) => m.items.map((i) => ({ ...asItem(i), maybe: [] }));
export const mealKcal = (m) => m.items.reduce((n, i) => n + i.per.kcal * i.qty, 0);
