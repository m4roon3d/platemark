// The adviser: builds the smallest useful request, and checks every answer with code before showing it.
import { artFor } from './foods';
import { addDays, cleanPer, num } from './nutrition';
import { ground } from './online';
import { contains } from './avoid';
export const HINT = { vitD: 'favour foods with vitamin D', b12: 'favour foods with vitamin B12', folate: 'favour leafy greens and pulses', iron: 'favour iron-rich food', sugars: 'keep added sugar low', satFat: 'keep saturated fat low', sodium: 'keep salt low', zinc: 'favour foods with zinc', magnesium: 'favour nuts, seeds and whole grains' };
/** Everything Gemini gets. No name, age, weight, or lab values; food hints only if the person switched them on. */
export function brief({ s, person, day, today, wish }) {
  const mine = s.log.filter((e) => e.pid === person.id), n = {};
  for (const e of mine) if (e.cuisine && e.cuisine !== 'Everyday') n[e.cuisine] = (n[e.cuisine] || 0) + 1;
  const left = (k) => Math.max(0, Math.round(day.t[k] - (day.sum[k] || 0)));
  return {
    wish: String(wish || '').slice(0, 200), ...(day.t.hasCalorieGoal ? { room_left_today: { kcal: left('kcal'), protein_g: left('protein'), fibre_g: left('fibre') } } : {}),
    must_not_contain: person.avoid || [], cuisines_enjoyed: Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c),
    eaten_in_last_3_days: [...new Set(mine.filter((e) => e.date > addDays(today, -3)).map((e) => e.name))].slice(0, 20), own_recipes: s.recipes.map((r) => r.name).slice(0, 30),
    trained_today: !!day.workout, ...(person.hints ? { food_hints: [...new Set(day.focus.map((f) => HINT[f.nutrient]).filter(Boolean))] } : {}),
  };
}
export function ideasFromAi(d, avoid = [], left = null) {
  const seen = new Set();
  const all = (Array.isArray(d?.ideas) ? d.ideas : []).slice(0, 8).map((i) => ({
    ...ground({ name: String(i?.name || '').slice(0, 80), cuisine: String(i?.cuisine || 'Everyday').slice(0, 20), unit: String(i?.unit || 'serving').slice(0, 20), qty: 1, grams: num(i?.grams_per_unit), per: cleanPer(i?.per_unit), source: 'idea', maybe: [] }, (Array.isArray(i?.other_names) ? i.other_names : []).map(String)),
    why: String(i?.why || '').slice(0, 140), ingredients: (Array.isArray(i?.main_ingredients) ? i.main_ingredients : []).map(String).slice(0, 20),
  })).filter((i) => i.name && i.per.kcal > 0 && i.per.kcal < 3000 && !seen.has(i.name) && seen.add(i.name));
  const safe = all.filter((i) => !contains([i.name, i.made || '', ...i.ingredients], avoid).length);
  if (!safe.length) throw new Error(all.length ? 'Every idea had something you avoid, so none are shown. Try asking for something more specific.' : 'No ideas came back. Try again.');
  return { ideas: safe.slice(0, 3).map((i) => ({ ...i, art: artFor(i.cuisine), fits: left == null ? null : i.per.kcal <= left })), dropped: all.length - safe.length };
}
/** Last 7 finished days, in plain facts. No AI, so it's free and private. */
export function review({ log, days, goalOf, t }) {
  const by = days.map((d) => ({ d, es: log.filter((e) => e.date === d) })).filter((x) => x.es.length);
  if (by.length < 3) return null;
  const sum = (es, k) => es.reduce((a, e) => a + (e.per[k] || 0) * e.qty, 0);
  const good = [], next = [], days_ = `${by.length} days`;
  const near = by.filter((x) => Math.abs(sum(x.es, 'kcal') - goalOf(x.d)) <= goalOf(x.d) * 0.1).length, prot = by.filter((x) => sum(x.es, 'protein') >= t.protein * 0.9).length;
  const fibre = by.reduce((a, x) => a + sum(x.es, 'fibre'), 0) / by.length, before = new Set(log.filter((e) => e.date < days[0]).map((e) => e.cuisine));
  const fresh = [...new Set(by.flatMap((x) => x.es.map((e) => e.cuisine)))].filter((c) => c && c !== 'Everyday' && !before.has(c));
  if (t.hasCalorieGoal && near) good.push(`Close to your calories on ${near} of ${days_}.`);
  if (prot) good.push(`Enough protein on ${prot} of ${days_}.`);
  if (!before.size) fresh.length = 0; // nothing earlier to compare with
  if (fresh.length) good.push(`New for you: ${fresh.join(', ')}.`);
  if (!good.length) good.push(`You kept a record on ${days_}. That’s the habit that matters.`);
  if (fibre < t.fibre * 0.8) next.push(`Fibre averaged ${Math.round(fibre)} of ${t.fibre} g. A katori of dal or chana adds 5 to 7.`);
  else if (prot < by.length / 2) next.push('Add curd, eggs, dal or fish at breakfast to lift protein early.');
  else if (!fresh.length) next.push('Try one cuisine you haven’t had yet. There’s a badge waiting.');
  else next.push('Keep going just like this.');
  return { good, next: next[0] };
}
