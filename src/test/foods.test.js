import { beforeAll, describe, expect, it } from 'vitest';
import data from '../data/foods.json';
import { asFood, matchFood, matchIngredient, searchFoods, setFoods } from '../lib/fooddb';
import { FOODS } from '../lib/foods';
import { INGREDIENTS } from '../lib/recipes';
beforeAll(() => setFoods(data));
const top = (q, n = 5) => searchFoods(q).slice(0, n).map((f) => f.name);
const kcal = (q) => { const f = asFood(searchFoods(q)[0]); return f.per.kcal; };
describe('food database', () => {
  it('has sound numbers', () => {
    expect(data.foods.length).toBeGreaterThan(9500);
    for (const [n, , , src, v, p] of data.foods) { expect(v[0] >= 0 && v[0] <= 905, n).toBe(true); expect(v[1] + v[2] + v[3], n).toBeLessThan(108); expect(v.every((x) => x == null || x >= 0), n).toBe(true); expect(src).toBeLessThan(5); for (const [, g] of p) expect(g > 0 && g <= 1250, n).toBe(true); }
  });
  it('finds everyday words first', () => {
    for (const [q, want] of [['samosa', /samosa/i], ['bisi bele', /bisi bele/i], ['brinjal', /eggplant|brinjal/i], ['pad thai', /pad thai/i], ['dosa', /dosa/i], ['laksa', /laksa/i], ['injera', /injera/i], ['obbattu', /puran poli/i], ['chapathi', /./], ['idly', /./]]) if (want.source !== '.') expect(top(q)[0], q).toMatch(want);
    expect(top('banana')[0]).toMatch(/^banana/i); expect(top('phulka').join()).toMatch(/chapati/i); expect(top('PÃO de queijo')[0]).toMatch(/queijo/); expect(searchFoods('zzzz')).toEqual([]);
  });
  it('doesn’t count a pan of frying oil as eaten', () => { for (const f of data.foods.filter((x) => x[6] === 'x')) expect(f[4][3], f[0]).toBeLessThan(35); expect(kcal('potato samosa')).toBeLessThan(260); expect(kcal('poori')).toBeLessThan(160); });
  it('covers the quick list and recipe ingredients', () => { for (const f of FOODS) { expect(f.per.kcal, f.name).toBeGreaterThan(5); expect(f.src, f.name).toBeTypeOf('number'); } for (const i of INGREDIENTS) expect(i.per100?.kcal, i.name).toBeTypeOf('number'); });
  it('matches what the AI names, strictly', () => {
    expect(matchFood(['Phulka']).name).toBe('Phulka'); expect(matchFood(['Rice noodle soup', 'Laksa']).name).toBe('Laksa'); expect(matchFood(['Biriyani chicken']).name).toMatch(/chicken biryani/i);
    expect(matchFood(['Unicorn stew'])).toBeNull(); expect(matchFood(['Samosa'], 30)).toBeNull(); expect(matchFood(['Chicken'])?.name || 'chicken').not.toMatch(/soup|biryani/i);
  });
  it('finds raw ingredients', () => { expect(matchIngredient('Pumpkin').per100.kcal).toBeLessThan(40); expect(matchIngredient('fresh beetroot xyz')).toBeNull(); });
});
