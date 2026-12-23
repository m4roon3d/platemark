import { beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import { FOODS, searchDishes } from '../lib/foods';
import { foodFocus, readBackupFile, readMedfolio, readRepwise, trainsRegularly } from '../lib/links';
import { targets, totals } from '../lib/nutrition';
import { askGemini, ground, itemsFromAi, productFromOff } from '../lib/online';
import { clashes } from '../screens/Log';
// Made by Repwise's own code, so these break if we misread its format.
const fx = (n) => fs.readFileSync(`src/test/fixtures/${n}.json`, 'utf8');
const med = { app: 'medfolio', version: 2, people: [{ id: 'me', name: 'Test A' }, { id: 'p2', name: 'Test B' }], reports: [
  { id: '1', date: '2026-03-01', personId: 'me', kind: 'lab', added: 1, results: [{ name: 'Vitamin D (25-OH)', cat: 'Vitamins', unit: 'ng/mL', lo: 30, hi: 100, value: 12 }, { name: 'LDL Cholesterol', cat: 'Lipids', unit: 'mg/dL', lo: null, hi: 100, value: 90 }] },
  { id: '2', date: '2026-11-01', personId: 'me', kind: 'lab', added: 2, results: [{ name: 'Vitamin D (25-OH)', cat: 'Vitamins', unit: 'ng/mL', lo: 30, hi: 100, value: 41 }, { name: 'LDL Cholesterol', cat: 'Lipids', unit: 'mg/dL', lo: null, hi: 100, value: 131 }, { name: 'LDL/HDL Ratio', cat: 'Lipids', unit: '', lo: null, hi: 3, value: 9 }, { name: 'Vitamin B12', cat: 'Vitamins', unit: 'pg/mL', lo: 211, hi: 911, value: 150 }] },
  { id: '3', date: '2026-11-02', personId: 'p2', kind: 'lab', added: 3, results: [{ name: 'Ferritin', cat: 'Iron', unit: 'ng/mL', lo: 15, hi: 150, value: 8 }] }] };

describe('dishes', () => {
  it('have calories that agree with their macros', () => { for (const f of FOODS) { const k = f.per.protein * 4 + f.per.carbs * 4 + f.per.fat * 9; expect(Math.abs(k - f.per.kcal), `${f.name} ${k}`).toBeLessThan(Math.max(14, f.per.kcal * 0.13)); } });
  it('are found by name, cuisine and without accents', () => { expect(searchDishes('pho')[0].name).toBe('Beef pho'); expect(searchDishes('ethiopian')).toHaveLength(2); expect(searchDishes('phó')).toHaveLength(1); });
});
describe('goals', () => {
  const p = { goal: 'lose', sex: 'male', age: 34, heightCm: 172, weightKg: 78, activity: 1 };
  it('cut calories gently', () => { const t = targets(p); expect(t.uses - t.kcal).toBeLessThanOrEqual(505); expect(t.perWeek).toBeLessThanOrEqual(0.5); });
  it('never cut for under-18s, pregnancy or low weight', () => { for (const x of [{ age: 16 }, { pregnant: true, sex: 'female' }, { weightKg: 55 }]) { const t = targets({ ...p, ...x }); expect(t.kcal).toBeGreaterThanOrEqual(t.uses - 5); expect(t.notes).toHaveLength(1); } });
  it('raise protein with regular training', () => expect(targets(p, { trains: true }).protein).toBeGreaterThan(targets(p).protein));
});
it('unknown nutrients stay unknown', () => { const t = totals([{ qty: 2, per: { kcal: 100, iron: 1 } }, { qty: 1, per: { kcal: 50 } }]); expect(t.sum.iron).toBe(2); expect(t.known.iron).toBe(1); expect(t.sum.zinc).toBeNull(); });
describe('Repwise', () => {
  it('reads both people from an automatic backup and from the browser', () => {
    const r = readBackupFile(fx('repwise-snapshot')); expect(r.people.map((p) => p.name)).toEqual(['Test A', 'Test B']);
    expect(r.people[0].weights.at(-1)).toEqual({ date: '2026-12-18', kg: 78 }); expect(r.people[0].workouts).toHaveLength(10); expect(r.people[0].workouts.at(-1)).toMatchObject({ title: 'Leg day', sets: 2 }); expect(r.people[1].workouts).toHaveLength(0);
    const keys = JSON.parse(fx('repwise-snapshot')).keys; expect(readRepwise((k) => keys[k] ?? null)).toEqual(r);
    expect(trainsRegularly(r.people[0], '2026-12-23')).toBe(true); expect(trainsRegularly(r.people[1], '2026-12-23')).toBe(false);
  });
  it('reads a manual export', () => expect(readBackupFile(fx('repwise-manual')).people[0].sex).toBe('male'));
  it('finds nothing in an empty browser', () => expect(readRepwise(() => null)).toBeNull());
});
describe('medfolio', () => {
  it('uses the newest value of each marker, per person', () => {
    const r = readBackupFile(JSON.stringify(med)); expect(foodFocus(r.people[0].markers).map((f) => f.id)).toEqual(['b12', 'ldl']); expect(r.people[0].markers.ldl.value).toBe(131); expect(foodFocus(r.people[1].markers)[0].nutrient).toBe('iron');
  });
  it('reads Flutter web storage', () => { const st = { 'flutter.mf.reports.v1': JSON.stringify(JSON.stringify(med.reports)), 'flutter.mf.people.v1': JSON.stringify(JSON.stringify(med.people)) }; expect(readMedfolio((k) => st[k] ?? null).people[1].name).toBe('Test B'); });
  it('refuses other files', () => { for (const t of ['x', '{}', '{"app":"other"}']) expect(() => readBackupFile(t)).toThrow(/isn’t a Repwise or medfolio backup/); });
});
describe('AI', () => {
  it('swaps in our numbers for dishes we know, at the size seen', () => { const g = ground({ name: 'Dal Tadka', qty: 1, grams: 300, per: { kcal: 999, zinc: 2 } }); expect(g.per.kcal).toBeCloseTo(2 * FOODS.find((f) => f.name === 'Dal tadka').per.kcal); expect(g.per.zinc).toBeGreaterThan(0); expect(g.checked).toBe(true); });
  it('drops junk and refuses non-food', () => { expect(() => itemsFromAi({ is_food: false })).toThrow(/No food/); expect(() => itemsFromAi({ items: [{ name: 'x', per_unit: { kcal: 'lots' } }] })).toThrow(); });
  it('sends the key in a header, never in the address, and explains a bad key', async () => { const f = vi.fn(async () => ({ ok: false, status: 400, json: async () => ({}) })); vi.stubGlobal('fetch', f); await expect(askGemini({ mode: 'text', text: 'egg', key: 'SECRET' })).rejects.toThrow(/didn’t accept your key/); expect(f.mock.calls[0][0]).not.toContain('SECRET'); expect(f.mock.calls[0][1].headers['x-goog-api-key']).toBe('SECRET'); vi.unstubAllGlobals(); });
});
it('packaged food: converts units and spots allergens', () => { const p = productFromOff({ product_name: 'Biscuit', nutriments: { energy_100g: 2000, salt_100g: 1, iron_100g: 0.003 }, allergens_tags: ['en:milk', 'en:gluten'] }); expect(Math.round(p.per100.kcal)).toBe(478); expect(p.per100.sodium).toBe(400); expect(p.per100.iron).toBeCloseTo(3); expect(clashes(p, ['Milk', 'Peanuts'])).toEqual(['Milk']); });
describe('storage', () => {
  beforeEach(() => { localStorage.clear(); vi.resetModules(); });
  it('keeps people apart, and backups leave out the key and health links', async () => {
    const S = await import('../lib/store'); const a = S.addPerson({ name: 'A' }); S.addEntries([{ name: 'Egg', unit: 'egg', qty: 1, per: { kcal: 75 } }], { meal: 'lunch' }); S.addPerson({ name: 'B' }); S.saveAiKey('SECRETKEY'); S.saveLink('medfolio', readBackupFile(JSON.stringify(med)));
    const out = S.exportJson(); expect(out).not.toContain('SECRETKEY'); expect(out).not.toContain('Ferritin'); expect(S.get().log[0].pid).toBe(a);
    S.removePerson(a); expect(S.get().log).toHaveLength(0); S.importJson(out); expect(S.get().log).toHaveLength(1); expect(S.get().links.medfolio).toBeTruthy(); expect(() => S.importJson('{}')).toThrow(/isn’t a platemark backup/);
  });
  it('survives damaged data', async () => { localStorage.setItem('platemark.v1', '{"people":"x","log":[1,null]}'); const S = await import('../lib/store'); expect(S.get().people).toEqual([]); });
});
it('words amounts properly', async () => { const { amount } = await import('../lib/nutrition'); expect([amount(2, 'piece'), amount(1, 'bowl'), amount(2, 'tbsp'), amount(3, 'sandwich'), amount(2, 'portion (30 g)'), amount(0.5, 'katori')]).toEqual(['2 pieces', '1 bowl', '2 tbsp', '3 sandwiches', '2 portion (30 g)', '0.5 katori']); });
it('warns when a tip names a food the person avoids', async () => { const { avoidedIn } = await import('../lib/links'); expect(avoidedIn('Fish, eggs, milk, curd and paneer have it.', ['Milk', 'Peanuts'])).toEqual(['milk']); });
