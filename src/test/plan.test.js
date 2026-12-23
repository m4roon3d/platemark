import { describe, expect, it } from 'vitest';
import { contains } from '../lib/avoid';
import { brief, ideasFromAi, review } from '../lib/adviser';
import { addDays, targets } from '../lib/nutrition';
import { productFromOff, recipeFromAi } from '../lib/online';
import { findIngredient, recipeDish, recipeTotals, shoppingList } from '../lib/recipes';
import { dayGoal, goalsFor, weekOf } from '../lib/week';
const P = { goal: 'lose', sex: 'male', age: 34, heightCm: 172, weightKg: 78, activity: 1 }, t = targets(P);
describe('week', () => {
  const sat = '2026-12-26', f = { [sat]: { size: 0.3, from: '2026-12-23' } };
  it('starts on Monday', () => { expect(weekOf('2026-12-27')[0]).toBe('2026-12-21'); expect(weekOf('2026-12-21')[6]).toBe('2026-12-27'); });
  it('shares a feast over the days from when it was planned, by at most a tenth', () => {
    expect(dayGoal(t, f, sat)).toBeGreaterThan(t.kcal * 1.29); expect(dayGoal(t, f, '2026-12-22')).toBe(t.kcal);
    for (const d of ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-27']) { const g = dayGoal(t, f, d); expect(g).toBeLessThan(t.kcal); expect(g).toBeGreaterThanOrEqual(Math.floor(t.kcal * 0.09) * 10); }
    expect(dayGoal(t, f, '2026-12-28')).toBe(t.kcal);
  });
  it('never goes below the floor, and never trims when it shouldn’t', () => {
    const many = Object.fromEntries(weekOf(sat).slice(1).map((d) => [d, { size: 0.3, from: '2026-12-21' }])); expect(dayGoal(t, many, '2026-12-21')).toBeGreaterThanOrEqual(t.floor - 10);
    for (const x of [{ age: 16 }, { sex: 'female', pregnant: true }, { weightKg: 55 }, { goal: 'track' }]) { const q = targets({ ...P, ...x }); expect(dayGoal(q, f, '2026-12-24')).toBe(q.kcal); }
  });
  it('keeps protein steady', () => expect(goalsFor(t, f, '2026-12-24').protein).toBe(t.protein));
});
describe('recipes', () => {
  const ai = { is_food: true, name: 'Sambar', cuisine: 'Indian', serves: 4, oil_is_vague: true, ingredients: [{ line: '1 cup toor dal', name: 'Toor Dal', grams: 200, per_100g: { kcal: 9 } }, { line: '3 tomatoes', name: 'tomatoes', grams: 300 }, { line: 'odd leaf', name: 'Agathi', grams: 50, per_100g: { kcal: 90, protein: 8 } }, { line: 'salt to taste', name: 'salt', grams: null }] };
  it('uses our ingredient numbers and flags vague oil', () => { const { recipe: r, oilVague } = recipeFromAi(ai); expect(oilVague).toBe(true); expect(r.ingredients[0].per100.kcal).toBe(343); expect(r.ingredients[1].name).toBe('Tomato'); expect(recipeTotals(r).kcal).toBeCloseTo(686 + 54 + 45); });
  it('portions by cooked weight when known, else by servings, and counts oil', () => { const { recipe: r } = recipeFromAi(ai); expect(recipeDish(r).per.kcal).toBeCloseTo(785 / 4); const w = recipeDish({ ...r, oilTbsp: 2, cookedG: 1500, portionG: 150 }); expect(w.per.kcal).toBeCloseTo((785 + 247.52) / 10); expect(w.unit).toBe('portion (150 g)'); });
  it('finds plurals and local names', () => { for (const [a, b] of [['Onions', 'Onion'], ['potatoes', 'Potato'], ['Bhindi', 'Okra'], ['eggs', 'Egg'], ['olive oil', 'Cooking oil'], ['chickpeas', 'Chickpeas']]) expect(findIngredient(a)?.name, a).toBe(b); expect(findIngredient('unicorn')).toBeNull(); });
  it('adds up shopping for everyone, once', () => { const r = { ...recipeFromAi(ai).recipe, id: 'r1' }, d = '2026-12-24'; const l = shoppingList({ [d]: [{ name: 'Sambar', recipeId: 'r1', qty: 1 }], '2026-12-25': [{ name: 'Sambar', recipeId: 'r1', qty: 1 }, { name: 'Pizza', qty: 1 }] }, [r], [d, '2026-12-25'], 2); expect(l.items.find((i) => i.name === 'Toor dal').grams).toBe(200); expect(l.items.some((i) => i.name === 'Salt')).toBe(false); expect(l.without).toEqual(['Pizza']); });
});
describe('avoided foods', () => {
  it('are spotted by name', () => { expect(contains('Paneer butter masala', ['Milk', 'Eggs'])).toEqual(['Milk']); expect(contains(['Pad thai', 'shrimp', 'crushed peanuts'], ['Shellfish', 'Peanuts', 'Nuts'])).toEqual(['Shellfish', 'Peanuts']); });
  it('don’t raise false alarms', () => { expect(contains('Coconut milk curry with aubergine (eggplant)', ['Milk', 'Eggs', 'Nuts'])).toEqual([]); expect(contains('Gram flour pancake', ['Gluten'])).toEqual([]); expect(contains('Peanut butter toast', ['Milk'])).toEqual([]); });
});
describe('adviser', () => {
  const idea = (name, kcal, ing) => ({ name, cuisine: 'Thai', why: 'fresh', main_ingredients: ing, unit: 'bowl', grams_per_unit: 300, per_unit: { kcal, protein: 20, carbs: 20, fat: 10 } });
  it('drops anything with an avoided food', () => { const r = ideasFromAi({ ideas: [idea('Creamy soup', 300, ['cream']), idea('Larb', 350, ['chicken', 'lime']), idea('Big bowl', 900, ['rice'])] }, ['Milk'], 500); expect(r.ideas.map((i) => [i.name, i.fits])).toEqual([['Larb', true], ['Big bowl', false]]); expect(r.dropped).toBe(1); expect(() => ideasFromAi({ ideas: [idea('x', 300, ['milk'])] }, ['Milk'])).toThrow(/avoid/); });
  it('never sends name, body details or lab values', () => {
    const person = { id: 'a', name: 'Zebedee', weightKg: 78.4, age: 34, avoid: ['Milk'], hints: false }, day = { t: { ...t }, sum: { kcal: 500 }, workout: null, focus: [{ nutrient: 'iron', value: '8 ng/mL', title: 'Iron stores were low' }] }, s = { log: [], recipes: [] };
    const off = JSON.stringify(brief({ s, person, day, today: '2026-12-23', wish: '' })), on = JSON.stringify(brief({ s, person: { ...person, hints: true }, day, today: '2026-12-23', wish: '' }));
    for (const x of ['Zebedee', '78.4', 'ng/mL', 'stores', '"age"']) { expect(off).not.toContain(x); expect(on).not.toContain(x); } expect(off).not.toContain('iron'); expect(on).toContain('favour iron-rich food');
  });
  it('reviews the week only when there’s enough to go on', () => { const days = Array.from({ length: 7 }, (_, i) => addDays('2026-12-16', i)), log = days.slice(0, 4).map((date) => ({ date, cuisine: 'Thai', qty: 1, per: { kcal: t.kcal, protein: 150, fibre: 5 } })); log.push({ date: '2026-12-01', cuisine: 'Indian', qty: 1, per: {} }); const r = review({ log, days, goalOf: () => t.kcal, t }); expect(r.good.join(' ')).toMatch(/4 of 4 days.*New for you: Thai/); expect(r.next).toMatch(/Fibre/); expect(review({ log: log.slice(0, 4), days, goalOf: () => t.kcal, t }).good.join(' ')).not.toMatch(/New for you/); expect(review({ log: log.slice(0, 2), days, goalOf: () => t.kcal, t })).toBeNull(); });
});
it('a product without a serving size says so', () => { const p = productFromOff({ product_name: 'Spread', nutriments: { 'energy-kcal_100g': 539 }, product_quantity: 400, product_quantity_unit: 'g' }); expect(p.servingG).toBeNull(); expect(p.packG).toBe(400); expect(p.liquid).toBe(false); });
