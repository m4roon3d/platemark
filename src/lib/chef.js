// The chef agent. Gemini proposes a week, code checks every meal (avoided foods, repeats, missing days, size),
// sends back only what's wrong, and repeats, at most three calls. Gemini never decides that something is safe or adds up
// calories, and nothing is saved until the person says so.
import { contains } from './avoid';
import { artFor } from './foods';
import { addDays, cleanPer, MEALS, num, totals } from './nutrition';
import { ground } from './online';
import { findIngredient, recipeDish } from './recipes';
import { HINT } from './adviser';
export const MAX_CALLS = 3;
const dayName = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'long' });
const low = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();

/** Everything Gemini gets. No names, ages, weights or results. `people` are the ones eating. */
export function chefBrief({ s, person, people, slots, wish, day, today, keep = [] }) {
  const ids = new Set(people.map((p) => p.id)), log = s.log.filter((e) => ids.has(e.pid)), n = {};
  for (const e of log) if (e.cuisine && e.cuisine !== 'Everyday') n[e.cuisine] = (n[e.cuisine] || 0) + 1;
  return {
    wish: String(wish || '').slice(0, 400), meals_to_plan: slots.map(({ date, meal }) => ({ date, weekday: dayName(date), meal })),
    must_not_contain: [...new Set(people.flatMap((p) => p.avoid || []))],
    ...(day.t.hasCalorieGoal ? { kcal_per_meal_about: Math.round((day.base.kcal * 0.35) / 50) * 50 } : {}),
    own_recipes: s.recipes.map((r) => r.name).slice(0, 40), cuisines_enjoyed: Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c),
    eaten_lately: [...new Set(log.filter((e) => e.date > addDays(today, -7)).map((e) => e.name))].slice(0, 25), ...(keep.length ? { already_planned: keep } : {}),
    ...(person.hints ? { food_hints: [...new Set(day.focus.map((f) => HINT[f.nutrient]).filter(Boolean))] } : {}),
  };
}

function dishFromAi(d, recipes) {
  const name = String(d?.name || '').trim().slice(0, 80); if (!name) return null;
  const mine = recipes.find((r) => low(r.name) === low(name)), qty = Math.min(6, num(d?.qty) || 1);
  if (mine) return { ...recipeDish(mine), qty, own: true, words: [mine.name, ...mine.ingredients.map((i) => i.name)] };
  const buy = (Array.isArray(d?.ingredients) ? d.ingredients : []).slice(0, 20).map((i) => ({ name: findIngredient(i?.name || '')?.name || String(i?.name || '').slice(0, 40), grams: Math.min(1000, num(i?.grams) || 0) })).filter((i) => i.name);
  const item = ground({ name, cuisine: String(d?.cuisine || 'Everyday').slice(0, 20), unit: String(d?.unit || 'serving').slice(0, 20), qty, grams: num(d?.grams_per_unit), per: cleanPer(d?.per_unit), source: 'idea' }, (Array.isArray(d?.other_names) ? d.other_names : []).map(String).slice(0, 3));
  if (!(item.per.kcal > 0 && item.per.kcal < 2500)) return null;
  return { ...item, art: artFor(item.cuisine), buy, words: [name, item.name, item.made || '', ...buy.map((i) => i.name)] };
}
export const mealKcal = (m) => totals(m.dishes).sum.kcal || 0;

/** Turns an answer into meals and a list of what's wrong with it. */
export function checkPlan(answer, { slots, avoid, recipes, target = null, taken = [] }) {
  const key = (d, m) => `${d} ${m}`, want = new Map(slots.map((x) => [key(x.date, x.meal), x])), good = new Map(), wrong = new Map(), used = new Set(taken.map(low));
  for (const m of (Array.isArray(answer?.meals) ? answer.meals : []).slice(0, 30)) {
    const k = key(m?.date, low(m?.meal || slots[0].meal)), slot = want.get(k); if (!slot || good.has(k)) continue;
    const dishes = (Array.isArray(m.dishes) ? m.dishes : []).slice(0, 4).map((d) => dishFromAi(d, recipes)).filter(Boolean);
    if (!dishes.length) { wrong.set(k, 'had no usable dish'); continue; }
    const bad = [...new Set(dishes.flatMap((d) => contains(d.words, avoid, { usual: !d.own })))];
    if (bad.length) { wrong.set(k, `${dishes.map((d) => d.name).join(' with ')} contains ${bad.join(' and ')}, which is not allowed`); continue; }
    const main = low(dishes[0].name); if (used.has(main)) { wrong.set(k, `${dishes[0].name} is already in this week`); continue; }
    const meal = { ...slot, why: String(m.why || '').slice(0, 140), feast: !!m.big_meal, dishes: dishes.map(({ words, own, ...d }) => d) };
    if (target && !meal.feast && mealKcal(meal) > target * 1.8) { wrong.set(k, `it comes to about ${Math.round(mealKcal(meal))} kcal, much more than ${target}. Use smaller portions or a lighter dish`); meal.heavy = true; meal.main = main; good.set(`~${k}`, meal); continue; }
    used.add(main); good.set(k, meal);
  }
  for (const [k] of want) if (!good.has(k) && !wrong.has(k)) wrong.set(k, 'was missing from the answer');
  return { good, wrong };
}

/** `ask(data)` makes one Gemini call and resolves to its JSON. */
export async function runChef({ ask, data, slots, avoid, recipes, target, taken = [], onStep = () => {} }) {
  const done = new Map(), heavy = new Map(); let left = slots, calls = 0, why = new Map(), send = data;
  while (left.length && calls < MAX_CALLS) {
    onStep(calls ? `Fixing ${left.length} ${left.length === 1 ? 'meal' : 'meals'}` : 'Choosing meals'); calls++;
    let answer; try { answer = await ask(send); } catch (e) { if (!done.size && !heavy.size) throw e; break; }
    onStep('Checking every dish');
    const { good, wrong } = checkPlan(answer, { slots: left, avoid, recipes, target, taken: [...taken, ...[...done.values()].map((m) => m.dishes[0].name)] });
    for (const [k, m] of good) if (k[0] === '~') heavy.set(k.slice(1), m); else done.set(k, m);
    why = wrong; left = left.filter((x) => !done.has(`${x.date} ${x.meal}`));
    send = { ...data, meals_to_plan: data.meals_to_plan.filter((x) => left.some((y) => y.date === x.date && y.meal === x.meal)), already_planned: [...(data.already_planned || []), ...[...done.values()].map((m) => m.dishes.map((d) => d.name).join(' with '))], problems_with_your_last_answer: left.map((x) => `${x.date} ${x.meal}: ${wrong.get(`${x.date} ${x.meal}`)}`) };
  }
  // Too big is a matter of taste, so it's shown and labelled. An avoided food never is.
  const used = new Set([...done.values()].map((m) => low(m.dishes[0].name)));
  for (const x of left) { const k = `${x.date} ${x.meal}`, m = heavy.get(k); if (m && !used.has(m.main)) { used.add(m.main); done.set(k, m); } }
  return { meals: slots.map((x) => done.get(`${x.date} ${x.meal}`) || { ...x, dishes: [], problem: /not allowed/.test(why.get(`${x.date} ${x.meal}`) || '') ? 'Every idea had something you avoid.' : 'No good idea came back.' }), calls };
}
export const slotsFor = (dates, meals, plan) => dates.flatMap((date) => meals.filter((m) => !(plan[date] || []).some((p) => p.meal === m)).map((meal) => ({ date, meal })));
export const mealWord = (m) => MEALS[m].toLowerCase();
