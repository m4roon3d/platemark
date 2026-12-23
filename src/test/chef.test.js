import { beforeAll, describe, expect, it, vi } from 'vitest';
import data from '../data/foods.json';
import { contains, ruledOut } from '../lib/avoid';
import { chefBrief, runChef, slotsFor } from '../lib/chef';
import { setFoods } from '../lib/fooddb';
import { shoppingList } from '../lib/recipes';
beforeAll(() => setFoods(data));
const dish = (name, ingredients = ['rice'], kcal = 450, more = {}) => ({ name, cuisine: 'Indian', unit: 'plate', qty: 1, grams_per_unit: 350, per_unit: { kcal, protein: 15, carbs: 60, fat: 10 }, ingredients: ingredients.map((n) => ({ name: n, grams: 50 })), ...more });
const D = ['2026-12-24', '2026-12-25', '2026-12-26'], slots = D.map((date) => ({ date, meal: 'dinner' })), base = { slots, data: { meals_to_plan: slots }, avoid: ['Milk'], recipes: [], target: 700 };
const say = (...days) => ({ meals: days.map(([date, ...dishes]) => ({ date, meal: 'dinner', why: 'w', dishes })) });
const script = (...answers) => { const ask = vi.fn(async () => { const a = answers.shift(); if (a instanceof Error) throw a; return a; }); return ask; };
describe('chef agent', () => {
  it('sends back only what’s wrong, and says why', async () => {
    const ask = script(say([D[0], dish('Zeera pilaf')], [D[1], dish('Creamy thing', ['cream'])], [D[2], dish('Zeera pilaf')]), say([D[1], dish('Lemon rice bowl')], [D[2], dish('Bean stew', ['kidney beans'])]));
    const r = await runChef({ ...base, ask }); expect(r.calls).toBe(2); expect(r.meals.map((m) => m.dishes[0].name)).toEqual(['Zeera pilaf', 'Lemon rice bowl', 'Bean stew']);
    const second = ask.mock.calls[1][0]; expect(second.meals_to_plan.map((x) => x.date)).toEqual([D[1], D[2]]); expect(second.problems_with_your_last_answer.join()).toMatch(/contains Milk.*already in this week/); expect(second.already_planned).toEqual(['Zeera pilaf']);
  });
  it('never shows an avoided food, however often it’s offered', async () => {
    const r = await runChef({ ...base, ask: script(...Array(5).fill(say([D[0], dish('Paneer tikka')], [D[1], dish('Plain dal')], [D[2], dish('Rice', ['ghee'])]))) });
    expect(r.calls).toBe(3); expect(r.meals[0]).toMatchObject({ dishes: [], problem: 'Every idea had something you avoid.' }); expect(r.meals[1].dishes).toHaveLength(1); expect(r.meals[2].dishes).toEqual([]);
  });
  it('catches an avoided food in a known dish the AI didn’t list', async () => { const r = await runChef({ ...base, slots: slots.slice(0, 1), avoid: ['Shellfish'], ask: script(...Array(3).fill(say([D[0], dish('Laksa', ['rice noodles'], 700, { grams_per_unit: 600 })]))) }); expect(r.meals[0].dishes).toEqual([]); });
  it('asks for smaller meals, then shows a big one with a label', async () => { const big = say([D[0], dish('Giant feast platter', ['rice'], 1900)]); const ask = script(big, big, big), r = await runChef({ ...base, slots: slots.slice(0, 1), ask }); expect(ask.mock.calls[1][0].problems_with_your_last_answer[0]).toMatch(/1900 kcal/); expect(r.meals[0].heavy).toBe(true); });
  it('allows a big meal when it was asked for', async () => { const a = say([D[0], dish('Giant feast platter', ['rice'], 1900)]); a.meals[0].big_meal = true; const r = await runChef({ ...base, slots: slots.slice(0, 1), ask: script(a) }); expect(r.calls).toBe(1); expect(r.meals[0].feast).toBe(true); });
  it('uses family recipes and sourced numbers', async () => {
    const recipe = { id: 'r1', name: 'Mum’s Sambar', cuisine: 'Indian', serves: 4, oilTbsp: 0, cookedG: 0, portionG: 150, steps: '', ingredients: [{ name: 'Toor dal', grams: 200, per100: { kcal: 343 } }] };
    const r = await runChef({ ...base, slots: slots.slice(0, 1), recipes: [recipe], ask: script(say([D[0], dish('mums sambar'), dish('Phulka', ['wheat flour'], 90, { qty: 3, unit: 'piece', grams_per_unit: 35 })])) });
    expect(r.meals[0].dishes[0]).toMatchObject({ recipeId: 'r1', source: 'recipe' }); expect(r.meals[0].dishes[1]).toMatchObject({ checked: true, qty: 3 });
  });
  it('keeps what it has if the connection drops, and fails clearly if it has nothing', async () => {
    const r = await runChef({ ...base, ask: script(say([D[0], dish('Zeera pilaf')]), new Error('Offline')) }); expect(r.meals[0].dishes).toHaveLength(1); expect(r.meals[1].dishes).toEqual([]);
    await expect(runChef({ ...base, ask: script(new Error('Offline')) })).rejects.toThrow('Offline'); await expect(runChef({ ...base, ask: script(null, {}, { meals: 'x' }) })).resolves.toBeTruthy();
  });
  it('covers everyone eating, without saying who they are', () => {
    const a = { id: 'a', name: 'Zebedee', weightKg: 78.4, age: 34, avoid: ['Milk'], hints: true }, b = { id: 'b', name: 'Florence', avoid: ['Peanuts'] }, s = { log: [{ pid: 'b', cuisine: 'Thai', name: 'Larb', date: D[0] }], recipes: [] };
    const t = JSON.stringify(chefBrief({ s, person: a, people: [a, b], slots, wish: 'x', today: D[0], day: { t: { hasCalorieGoal: true }, base: { kcal: 2010 }, focus: [{ nutrient: 'iron', value: '8 ng/mL' }] } }));
    for (const x of ['Milk', 'Peanuts', 'Larb', 'Thai', 'iron-rich']) expect(t).toContain(x); for (const x of ['Zebedee', 'Florence', '78.4', 'ng/mL', '2010']) expect(t).not.toContain(x);
  });
  it('knows what famous dishes are usually made with', () => {
    for (const [d, a] of [['Chicken biryani', 'Milk'], ['Pad thai', 'Eggs'], ['Pad thai', 'Peanuts'], ['Laksa', 'Shellfish'], ['Naan', 'Gluten'], ['Butter chicken', 'Nuts'], ['Tiramisu', 'Eggs'], ['Beef pho', 'Fish'], ['Hummus', 'Sesame'], ['Spaghetti carbonara', 'Pork'], ['Margherita pizza', 'Milk'], ['Mapo tofu', 'Soy'], ['Kimchi', 'Shellfish']]) expect(contains(d, [a]), `${d} ${a}`).toEqual([a]);
    for (const [d, a] of [['Dal tadka', 'Eggs'], ['Steamed rice', 'Gluten'], ['Vegetable burger', 'Beef'], ['Vegan pad thai', 'Eggs'], ['Idli', 'Milk'], ['Chana masala', 'Meat'], ['Rice noodle salad', 'Eggs'], ['Fruit platter', 'Milk'], ['Gram flour pancake', 'Gluten']]) expect(contains(d, [a]), `${d} ${a}`).toEqual([]);
    expect(contains(['Naan', 'wheat flour', 'oil'], ['Milk'], { usual: false })).toEqual([]);
  });
  it('doesn’t offer biryani when milk is out, even if the AI lists no milk', async () => { const r = await runChef({ ...base, slots: slots.slice(0, 1), ask: script(...Array(3).fill(say([D[0], dish('Chicken biryani', ['rice', 'chicken'])]))) }); expect(r.meals[0].dishes).toEqual([]); });
  it('takes “no milk” literally', () => { expect(ruledOut('Plan our dinners, no milk or eggs, biryani on Saturday').sort()).toEqual(['Eggs', 'Milk']); expect(ruledOut('no meat on Friday, no rice')).toEqual([]); expect(ruledOut('peanut noodles without coconut milk')).toEqual([]); });
  it('leaves planned meals alone and fills the shopping list', () => {
    expect(slotsFor(D, ['dinner'], { [D[0]]: [{ meal: 'dinner' }] })).toHaveLength(2);
    const l = shoppingList({ [D[0]]: [{ name: 'Pilaf', qty: 1, buy: [{ name: 'onions', grams: 40 }, { name: 'salt', grams: 2 }] }], [D[1]]: [{ name: 'Stew', qty: 2, buy: [{ name: 'Onion', grams: 10 }] }] }, [], D, 2); expect(l).toEqual({ items: [{ name: 'Onion', grams: 120 }], without: [] });
  });
});
