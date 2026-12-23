// The food database: about 10,000 foods, kept in the app, so search is instant and works offline.
// Built by scripts/build-foods.py. Every value is per 100 g; a missing one is unknown, never zero.
import { NUTRIENTS } from './nutrition';
import { artFor, FOODS } from './foods';
export const SOURCES = ['USDA', 'USDA food survey', 'Indian Nutrient Databank', 'a standard recipe, using USDA ingredients', 'typical food labels'];
export const fold = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9% ]+/g, ' ').replace(/\s+/g, ' ').trim();
const one = (w) => (w.length > 4 && w.endsWith('oes') ? w.slice(0, -2) : w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const words = (s) => fold(s).split(' ').filter(Boolean).map(one);
// Words people use here, and the word the sources use.
const SAME = [['brinjal', 'baingan', 'aubergine', 'eggplant'], ['bhindi', 'ladyfinger', 'okra'], ['curd', 'dahi', 'yogurt', 'yoghurt'], ['aloo', 'potato'], ['gobi', 'gobhi', 'cauliflower'], ['palak', 'spinach'], ['chana', 'chole', 'chickpea', 'garbanzo'], ['prawn', 'shrimp'], ['roti', 'chapati', 'phulka', 'chappathi'], ['chai', 'tea'], ['kaapi', 'coffee'], ['murgh', 'chicken'], ['gosht', 'mutton', 'lamb', 'goat'], ['anda', 'egg'], ['machli', 'meen', 'fish'], ['chawal', 'rice'], ['capsicum', 'pepper'], ['coriander', 'cilantro', 'dhania'], ['groundnut', 'peanut'], ['pudina', 'mint'], ['jeera', 'cumin'], ['haldi', 'turmeric'], ['matar', 'pea'], ['gajar', 'carrot'], ['pyaz', 'onion'], ['kela', 'banana'], ['aam', 'mango'], ['doodh', 'milk'], ['makhan', 'butter'], ['chips', 'crisp'], ['fries', 'fry'], ['poori', 'puri'], ['biryani', 'biriyani'], ['sweetcorn', 'corn'], ['whiskey', 'whisky'], ['paratha', 'parantha', 'parotta'], ['idli', 'idly'], ['vada', 'vade', 'vadai'], ['dosa', 'dosai', 'dose'], ['noodle', 'noodles'], ['beet', 'beetroot'], ['donut', 'doughnut'], ['lauki', 'gourd'], ['ragi', 'nachni'], ['laddu', 'ladoo', 'laddoo'], ['kabab', 'kebab']];
const alike = new Map(); for (const g of SAME) for (const w of g) alike.set(one(w), g.map(one));

let db = null, busy = null;
export const foodsReady = () => !!db;
export function setFoods({ foods }) {
  db = foods.map(([name, alt, cuisine, src, v, portions, kind, made]) => ({ name, alt, cuisine: cuisine || 'Everyday', src, v, portions, kind, made, n: words(name), a: words(`${alt} ${cuisine}`), len: name.length }));
  return db;
}
export const loadFoods = () => (busy ??= import('../data/foods.json').then((m) => setFoods(m.default || m)).catch((e) => { busy = null; throw e; }));

const per100 = (f) => Object.fromEntries(NUTRIENTS.map((n, i) => [n.id, f.v[i]]).filter(([, v]) => v != null));
/** A food as a log item, in its usual portion. */
export function asFood(f, i = 0) {
  const [unit, grams] = f.portions[i] || ['100 g', 100], p = per100(f);
  return { name: f.name, cuisine: f.cuisine, unit, grams, qty: 1, per: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v * grams) / 100])), art: artFor(f.cuisine), source: 'database', src: f.src, made: f.made, food: f };
}
export const asIngredient = (f) => ({ name: f.name.length > 60 ? `${f.name.slice(0, 59)}…` : f.name, per100: per100(f) });
export const foodInfo = (f) => ({ name: f.name, per100: per100(f), portions: f.portions, cuisine: f.cuisine, src: f.src, alt: f.alt, made: f.made });

const hit = (list, w, last) => list.some((x) => x === w || (last && x.startsWith(w)));
export function searchFoods(q, { raw = false, max = 40 } = {}) {
  const qs = words(q); if (!db || !qs.length) return [];
  const last = !/\s$/.test(q), whole = fold(q), out = [];
  for (const f of db) {
    let score = 0, ok = true;
    for (let i = 0; i < qs.length; i++) {
      const w = qs[i], pre = last && i === qs.length - 1 && w.length > 1;
      if (hit(f.n, w, pre)) score += f.n[0] === w ? 0 : 1; else if (hit(f.a, w, pre)) score += 2;
      else if (alike.get(w)?.some((x) => f.n.includes(x) || f.a.includes(x))) score += 2.5; else { ok = false; break; }
    }
    if (!ok) continue;
    const name = fold(f.name);
    if (name === whole) score -= 6; else if (name.startsWith(whole)) score -= 1.5; else if (fold(f.alt).split(' ').join(' ').includes(whole) && whole.length > 3) score -= 1.5;
    score += f.len / 28 + (raw ? (f.kind === 'i' ? 0 : f.kind === 's' ? 1 : 3) : f.kind === 's' ? -2.2 : f.kind === 'i' ? 3.5 : f.kind === 'f' ? 1 : 0) + (f.src === 3 ? -0.8 : 0);
    out.push([score, f]);
  }
  // Nothing has every word: "butter naan" should still find naan.
  if (!out.length && qs.length > 1) for (const drop of qs.keys()) { const l = searchFoods(qs.filter((_, i) => i !== drop).join(' ') + ' ', { raw, max: 8 }); if (l.length) return l; }
  return out.sort((a, b) => a[0] - b[0] || a[1].len - b[1].len).slice(0, max).map(([, f]) => f);
}

const FILL = new Set(['with', 'and', 'in', 'of', 'the', 'a', 'style', 'fresh', 'homemade', 'plain', 'indian', 'cooked', 'curry', 'bowl', 'plate']);
const keyOf = (s) => { const all = words(s).map((w) => alike.get(w)?.[0] || w), few = all.filter((w) => !FILL.has(w)); return [...new Set(few.length ? few : all)].sort().join(' '); };
let keys = null, keysFor = null;
/** Finds a dish the AI named. Strict: the same words, whatever their order, and a believable energy density. */
export function matchFood(names, density = null) {
  const list = names.filter(Boolean);
  const near = (d) => !density || (d / density < 1.9 && density / d < 1.9);
  for (const n of list) { const f = FOODS.find((x) => fold(x.name) === fold(n) || words(x.name).join(' ') === words(n).join(' ')); if (f) return f; }
  if (!db) return null;
  if (keysFor !== db) { keys = new Map(); keysFor = db; const put = (s, f) => { const k = keyOf(s); if (!k) return; const l = keys.get(k); if (l) l.push(f); else keys.set(k, [f]); }; for (const f of db) if (f.kind !== 'i') { put(f.name, f); for (const a of f.alt.split(',')) if (a.trim()) put(a, f); } }
  for (const n of list) {
    const l = (keys.get(keyOf(n)) || []).filter((f) => near(f.v[0]));
    if (l.length) return asFood(l.sort((a, b) => (fold(b.name) === fold(n)) - (fold(a.name) === fold(n)) || (b.src === 3) - (a.src === 3) || a.len - b.len)[0]);
  }
  return null;
}
/** A raw ingredient by plain name, such as "drumstick leaves" or "ricotta". Null when nothing is clearly right. */
export function matchIngredient(name) {
  const w = words(name).filter((x) => !['fresh', 'chopped', 'sliced', 'raw', 'dry', 'dried', 'ground', 'whole', 'large', 'small', 'powder'].includes(x)); if (!db || !w.length) return null;
  const same = (list, x) => list.includes(x) || alike.get(x)?.some((y) => list.includes(y));
  const l = db.filter((f) => { if (!((f.src === 0 && f.kind !== 'f') || f.kind === 's' || (f.src === 0 && GROUP.has(f.n[0])))) return false; const n = f.n.filter((x) => !GROUP.has(x)); return (same(n.slice(0, 1), w[0]) || fold(f.alt).split(' ').some((x) => one(x) === w[0])) && w.every((x) => same(f.n, x) || f.a.includes(x)); });
  return l.length ? asIngredient(l.sort((a, b) => (/\b(cooked|boiled|roasted|fried|canned|grilled)/i.test(a.name) - /\b(cooked|boiled|roasted|fried|canned|grilled)/i.test(b.name)) || a.len - b.len)[0]) : null;
}
const GROUP = new Set(['spice', 'cheese', 'nut', 'seed', 'fish', 'oil', 'crustacean', 'mollusk', 'mushroom', 'pepper', 'squash', 'bean']);
