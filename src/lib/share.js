// Sharing without a server: the recipe or plan is packed into the link itself, after the #, which browsers
// never send to the website. What arrives was made by someone else, so everything is checked again.
import { addDays, cleanPer, MEALS } from './nutrition';
import { cleanBuy, cleanRecipe, findIngredient, recipeDish } from './recipes';
export const SITE = 'https://m4roon3d.github.io/platemark/';
const MAX_LINK = 6000, MAX_IN = 60000, MAX_OUT = 300000;
const BAD = 'This link is incomplete or damaged. Ask for it again, and copy all of it.';
const toText = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function drain(stream, max = Infinity) {
  const r = stream.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel().catch(() => {}); throw new Error(BAD); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}
const pipe = (bytes, t) => { const w = t.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {}); return t.readable; };
// The last letter is always "z", because some chat apps drop a trailing - or _ from links.
const pack = async (o) => `1${toText(await drain(pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw'))))}z`;
async function unpack(code) {
  if (!/^1[\w-]+z$/.test(code) || code.length > MAX_IN) throw new Error(BAD);
  if (typeof DecompressionStream === 'undefined') throw new Error('Update your browser to open shared links.');
  try { return JSON.parse(new TextDecoder().decode(await drain(pipe(toBytes(code.slice(1, -1)), new DecompressionStream('deflate-raw')), MAX_OUT))); } catch { throw new Error(BAD); }
}
export const codeIn = (text) => String(text).match(/(?:platemark\/(?:\?[^#\s]*)?#\/|platemark:\/\/)get\/([\w-]{8,})/)?.[1] || null;
const link = (code) => `${SITE}#/get/${code}`;

const slim = (r) => ({ n: r.name, c: r.cuisine, s: r.serves, o: r.oilTbsp, w: r.cookedG, p: r.portionG, m: r.steps, i: r.ingredients.map((i) => ({ n: i.name, l: i.line, g: i.grams, ...(findIngredient(i.name)?.old ? {} : { v: i.per100 }) })) });
const sane = (per) => Object.fromEntries(Object.entries(cleanPer(per)).filter(([, v]) => v >= 0 && v < 100000));
const full = (r) => { const x = cleanRecipe({ name: r?.n, cuisine: r?.c, serves: r?.s, oilTbsp: r?.o, cookedG: r?.w, portionG: r?.p, steps: r?.m, ingredients: (Array.isArray(r?.i) ? r.i : []).filter((i) => i?.n).map((i) => ({ name: i.n, line: i.l, grams: i.g, per100: i.v ? sane(i.v) : findIngredient(i.n)?.per100 || {} })) }); return x?.ingredients.length ? x : null; };

export const shareRecipe = async (r) => link(await pack({ t: 'recipe', r: slim(r) }));
/** `days` are the dates to send. Goals, feast days, names and what anyone ate are never included. */
export async function shareWeek(plan, recipes, days) {
  const used = [], rows = days.filter((d) => plan[d]?.length).map((d) => [d, plan[d].map((p) => { const r = recipes.find((x) => x.id === p.recipeId); if (r && !used.includes(r)) used.push(r); return { m: p.meal, q: p.qty, ...(r ? { r: used.indexOf(r) } : { n: p.name, c: p.cuisine, u: p.unit, g: p.grams, v: p.per, ...(p.buy ? { b: p.buy.map((i) => [i.name, i.grams]) } : {}) }) }; })]);
  const body = { t: 'week', d: rows, r: used.map(slim) }, whole = link(await pack(body));
  if (whole.length <= MAX_LINK) return { url: whole, short: false };
  return { url: link(await pack({ ...body, x: 1, r: body.r.map((r) => ({ ...r, m: '' })) })), short: true };
}
export async function open(code) {
  const d = await unpack(code);
  if (d?.t === 'recipe') { const recipe = full(d.r); if (!recipe) throw new Error(BAD); return { type: 'recipe', recipe }; }
  if (d?.t !== 'week' || !Array.isArray(d.d)) throw new Error(BAD);
  const recipes = (Array.isArray(d.r) ? d.r : []).slice(0, 60).map(full);
  const days = d.d.slice(0, 14).filter((x) => Array.isArray(x) && /^\d{4}-\d{2}-\d{2}$/.test(x[0]) && addDays(x[0], 0) === x[0] && Array.isArray(x[1])).map(([date, l]) => ({ date, meals: l.slice(0, 12).map((p) => {
    const meal = MEALS[p?.m] && Object.hasOwn(MEALS, p.m) ? p.m : 'dinner', qty = Number(p?.q) > 0 && Number(p.q) <= 50 ? Number(p.q) : 1, r = Number.isInteger(p?.r) ? recipes[p.r] : null;
    if (r) return { ...recipeDish(r), qty, meal, recipe: p.r };
    const per = sane(p?.v); return p?.n && per.kcal != null ? { name: String(p.n).slice(0, 80), cuisine: String(p.c || '').slice(0, 20), unit: String(p.u || 'serving').slice(0, 40), qty, grams: Number(p.g) > 0 ? Number(p.g) : null, per, meal, source: 'shared', buy: cleanBuy((Array.isArray(p.b) ? p.b : []).map((x) => ({ name: x?.[0], grams: x?.[1] }))) } : null;
  }).filter(Boolean) })).filter((x) => x.meals.length).sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) throw new Error(BAD);
  return { type: 'week', days, recipes, noMethods: !!d.x };
}
const same = (a, b) => JSON.stringify(slim(a)) === JSON.stringify(slim(b));
export const alreadyHave = (r, mine) => mine.find((x) => same(x, r)) || null;
