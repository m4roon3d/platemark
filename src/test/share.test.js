import { describe, expect, it } from 'vitest';
import { findIngredient, recipeTotals } from '../lib/recipes';
import { alreadyHave, codeIn, open, SITE, shareRecipe, shareWeek } from '../lib/share';
import { calendarFile, upcoming } from '../lib/reminders';
const ing = (name, grams, per100) => ({ name, line: `${grams} g ${name}`, grams, per100: per100 || findIngredient(name).per100 });
const R = { id: 'secret1', name: 'అమ్మ sambar 🍲', cuisine: 'Indian', serves: 4, oilTbsp: 2, cookedG: 1500, portionG: 150, steps: 'Cook.\nServe.', ingredients: [ing('Toor dal', 200), ing('Agathi', 50, { kcal: 90, protein: 8 })] };
const P = { d: '2026-12-24', e: '2026-12-25' };
const pizza = { id: 'x', meal: 'lunch', name: 'Pizza', cuisine: 'Italian', unit: 'slice', qty: 2, grams: 100, per: { kcal: 270 } }, plan = { [P.d]: [{ id: 'y', meal: 'dinner', name: R.name, qty: 1, recipeId: R.id, per: {} }, pizza], [P.e]: [{ id: 'z', meal: 'dinner', name: R.name, qty: 1, recipeId: R.id, per: {} }] };
describe('shared links', () => {
  it('carry a whole recipe, in any language, without the sender’s ids', async () => {
    const url = await shareRecipe(R); expect(url.startsWith(`${SITE}#/get/1`)).toBe(true); expect(url.endsWith('z')).toBe(true);
    const { recipe } = await open(codeIn(`Try this!\n${url}\nyum`)); expect(recipe.name).toBe(R.name); expect(recipe.id).toBe(''); expect(recipeTotals(recipe)).toEqual(recipeTotals(R)); expect(alreadyHave(recipe, [R])).toBe(R); expect(alreadyHave({ ...recipe, serves: 5 }, [R])).toBeNull();
  });
  it('carry a week with each recipe once', async () => { const { url } = await shareWeek(plan, [R], [P.d, P.e]); const w = await open(codeIn(url)); expect(w.recipes).toHaveLength(1); expect(w.days.map((d) => [d.date, d.meals.map((m) => m.name)])).toEqual([[P.d, [R.name, 'Pizza']], [P.e, [R.name]]]); expect(w.days[0].meals[1].per.kcal).toBe(270); });
  it('drop the methods before a week’s link gets too long', async () => { const rs = Array.from({ length: 5 }, (_, i) => ({ ...R, id: `r${i}`, name: `R${i}`, steps: Array.from({ length: 700 }, () => Math.random().toString(36).slice(2, 6)).join(' ') })); const r = await shareWeek({ [P.d]: rs.map((x) => ({ name: x.name, meal: 'dinner', qty: 1, recipeId: x.id })) }, rs, [P.d]); expect(r.short).toBe(true); expect(r.url.length).toBeLessThan(6000); expect((await open(codeIn(r.url))).noMethods).toBe(true); });
  it('refuse cut-off, junk and oversized links', async () => {
    const c = codeIn(await shareRecipe(R)); for (const x of ['', 'hello', c.slice(0, 60), `${c.slice(0, 60)}z`, '1AAAAAAAAz']) await expect(open(x)).rejects.toThrow(/incomplete/);
    const t = new CompressionStream('deflate-raw'), w = t.writable.getWriter(); w.write(new Uint8Array(5e6).fill(32)); w.close(); const b = Buffer.from(await new Response(t.readable).arrayBuffer()).toString('base64url'); await expect(open(`1${b}z`)).rejects.toThrow(/incomplete/);
  });
  it('are found in both forms', () => { expect(codeIn('platemark://get/1abcdefghz')).toBe('1abcdefghz'); expect(codeIn('https://m4roon3d.github.io/platemark/?v=2#/get/1abcdefghz')).toBe('1abcdefghz'); expect(codeIn('https://example.com/#/get/1abcdefghz')).toBeNull(); });
});
describe('reminders', () => {
  const now = new Date(2026, 11, 23, 12, 0), p = { id: 'a', name: 'Asha', remind: { lunch: { on: true, at: '14:00' }, breakfast: { on: true, at: '09:00' }, water: true } }, s = { people: [p], log: [], water: {} };
  it('cover a week, from now on', () => { const l = upcoming(s, now); expect(l.every((n) => n.at > now)).toBe(true); expect(l.filter((n) => /lunch/.test(n.body))).toHaveLength(7); expect(l.filter((n) => /breakfast/.test(n.body))).toHaveLength(6); expect(l.filter((n) => /water/.test(n.body))).toHaveLength(27); expect(new Set(l.map((n) => n.id)).size).toBe(l.length); });
  it('stay quiet once it’s done', () => { const l = upcoming({ ...s, log: [{ pid: 'a', date: '2026-12-23', meal: 'lunch' }], water: { a: { '2026-12-23': 8 } } }, now); expect(l.filter((n) => n.at.getDate() === 23)).toHaveLength(0); expect(l.filter((n) => /lunch/.test(n.body))).toHaveLength(6); });
  it('are off by default and only name people on a shared device', () => { expect(upcoming({ ...s, people: [{ id: 'a', name: 'Asha' }] }, now)).toEqual([]); expect(upcoming(s, now)[0].title).toBe('platemark'); expect(upcoming({ ...s, people: [p, { id: 'b', name: 'Bo' }] }, now)[0].title).toContain('Asha'); });
  it('make a calendar file with one daily event each', () => { const f = calendarFile(p, now); expect(f.match(/BEGIN:VEVENT/g)).toHaveLength(6); expect(f).toContain('DTSTART:20261223T140000\r\n'); expect(f.match(/RRULE:FREQ=DAILY/g)).toHaveLength(6); });
});
