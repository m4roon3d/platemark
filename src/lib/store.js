// Everything platemark knows, kept on this device. The Gemini key is stored apart and never leaves in a backup.
import { useSyncExternalStore } from 'react';
import { addDays, cleanPer, dayKey } from './nutrition';
import { cleanBuy, cleanRecipe } from './recipes';
const KEY = 'platemark.v1', AI = 'platemark.gemini.key';
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const EMPTY = () => ({ v: 1, people: [], active: null, log: [], water: {}, weights: {}, links: {}, dishes: [], recipes: [], plan: {}, feasts: {}, shop: { done: [], extra: [] }, ai: { calls: 0, in: 0, out: 0 }, meals: [], health: null, look: { ...LOOK } });
/** How the app looks on this device: one of four themes, food photos on or off, and a dark Ledger. */
export const LOOK = { theme: 'classic', photos: true, dark: false };
export const THEMES = ['classic', 'thali', 'passport', 'ledger'];
const cleanLook = (l) => ({ theme: THEMES.includes(l?.theme) ? l.theme : LOOK.theme, photos: l?.photos !== false, dark: l?.dark === true });
const str = (v, n) => String(v ?? '').slice(0, n);
const arr = (v) => (Array.isArray(v) ? v : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/** A saved meal: a few foods logged together, kept with their amounts so they can be logged again in one tap. */
const cleanItem = (i) => ({ name: str(i?.name, 80), cuisine: str(i?.cuisine, 20), unit: str(i?.unit || 'serving', 30), qty: Number(i?.qty), grams: Number(i?.grams) > 0 ? Number(i.grams) : null, per: cleanPer(i?.per), source: str(i?.source, 20), src: i?.src, made: i?.made ? str(i.made, 200) : undefined });
export function cleanMeal(m) {
  if (!m?.id || !m?.name) return null;
  const items = arr(m.items).map(cleanItem).filter((i) => i.name && i.qty > 0 && i.per.kcal != null).slice(0, 12);
  return items.length ? { id: str(m.id, 20), name: str(m.name, 60), items } : null;
}
/** What Health Connect said, for the one person on this device it belongs to. Day by day, the last 30 days. */
function cleanHealth(h, ids) {
  if (!h || !ids.has(h.pid)) return null;
  const days = Object.fromEntries(Object.entries(obj(h.days)).filter(([d]) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort(([a], [b]) => b.localeCompare(a)).slice(0, 30)
    .map(([d, v]) => [d, { steps: Number(v?.steps) >= 0 ? Math.round(Number(v.steps)) : null, workouts: arr(v?.workouts).slice(0, 10).map((w) => ({ title: str(w?.title, 40), minutes: Math.max(0, Math.round(Number(w?.minutes) || 0)), kcal: Number(w?.kcal) > 0 ? Math.round(Number(w.kcal)) : null })) }]));
  return { pid: h.pid, at: str(h.at, 40), days };
}
export function clean(raw) {
  const r = obj(raw), out = EMPTY();
  out.people = arr(r.people).filter((p) => p?.id && p?.name).slice(0, 8).map((p) => ({ ...p, id: str(p.id, 20), name: str(p.name, 30), link: obj(p.link) }));
  const ids = new Set(out.people.map((p) => p.id));
  out.active = ids.has(r.active) ? r.active : out.people[0]?.id ?? null;
  out.log = arr(r.log).filter((e) => e?.id && ids.has(e.pid) && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.name && Number(e.qty) > 0).map((e) => ({ ...e, name: str(e.name, 80), qty: Number(e.qty), per: cleanPer(e.per) })).filter((e) => e.per.kcal != null).slice(-20000);
  out.water = obj(r.water); out.weights = obj(r.weights); out.links = obj(r.links);
  out.recipes = arr(r.recipes).map(cleanRecipe).filter((x) => x?.id).slice(0, 300);
  out.plan = Object.fromEntries(Object.entries(obj(r.plan)).filter(([d]) => /^\d{4}-\d{2}-\d{2}$/.test(d)).map(([d, l]) => [d, arr(l).filter((x) => x?.id && x?.name && x?.per?.kcal != null).slice(0, 12).map((x) => ({ ...x, buy: cleanBuy(x.buy) }))]));
  out.feasts = obj(r.feasts); out.shop = { done: arr(r.shop?.done).map(String), extra: arr(r.shop?.extra).map(String).slice(0, 100) };
  out.ai = { calls: Number(r.ai?.calls) || 0, in: Number(r.ai?.in) || 0, out: Number(r.ai?.out) || 0 };
  out.meals = arr(r.meals).map(cleanMeal).filter(Boolean).slice(0, 100);
  out.health = cleanHealth(r.health, ids);
  out.look = cleanLook(r.look);
  out.dishes = arr(r.dishes).filter((d) => d?.name).slice(0, 300).map((d) => ({ ...d, name: str(d.name, 80), per: cleanPer(d.per) })).filter((d) => d.per.kcal != null);
  return out;
}
let state, failed = false; const subs = new Set();
const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return EMPTY(); } };
export const get = () => (state ??= load());
export function set(fn) {
  state = { ...get(), ...fn(get()) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); failed = false; } catch { failed = true; }
  subs.forEach((f) => f());
}
export const saveFailed = () => failed;
export const reload = () => { state = load(); subs.forEach((f) => f()); };
// Two tabs open: pick up what the other one saved.
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === KEY) reload(); });
export const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, get);

export const updatePerson = (id, patch) => set((s) => ({ people: s.people.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
export const addPerson = (p) => { const id = uid(); set((s) => ({ people: [...s.people, { link: {}, ...p, id }], active: id })); return id; };
export const removePerson = (id) => set((s) => { const drop = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== id)); const people = s.people.filter((p) => p.id !== id); return { people, active: s.active === id ? people[0]?.id ?? null : s.active, log: s.log.filter((e) => e.pid !== id), water: drop(s.water), weights: drop(s.weights), feasts: drop(s.feasts), health: s.health?.pid === id ? null : s.health }; });
export const addEntries = (items, { date = dayKey(), meal }) => set((s) => ({ log: [...s.log, ...items.map((i, k) => ({ id: uid(), pid: s.active, date, ts: Date.now() + k, meal, name: i.name, cuisine: i.cuisine || '', unit: i.unit, qty: i.qty, grams: i.grams ?? null, per: cleanPer(i.per), source: i.source }))] }));
export const removeEntry = (id) => set((s) => ({ log: s.log.filter((e) => e.id !== id) }));
export const setWater = (date, n) => set((s) => ({ water: { ...s.water, [s.active]: { ...s.water[s.active], [date]: n } } }));
export const addWeight = (date, kg) => set((s) => ({ weights: { ...s.weights, [s.active]: [...(s.weights[s.active] || []).filter((w) => w.date !== date), { date, kg }].sort((a, b) => a.date.localeCompare(b.date)) } }));
export const saveLink = (app, data) => set((s) => ({ links: { ...s.links, [app]: { ...data, at: new Date().toISOString() } } }));
export const dropLink = (app) => set((s) => ({ links: Object.fromEntries(Object.entries(s.links).filter(([k]) => k !== app)), people: s.people.map((p) => ({ ...p, link: { ...p.link, [app]: undefined } })) }));
export const linked = (s, person, app) => s.links[app]?.people?.find((x) => x.id === person?.link?.[app]) || null;

export const aiKey = () => { try { return localStorage.getItem(AI) || ''; } catch { return ''; } };
export const saveAiKey = (k) => { try { k ? localStorage.setItem(AI, k.trim()) : localStorage.removeItem(AI); } catch { /* private mode */ } };
// Blood results stay in medfolio, and steps in Health Connect: a platemark backup leaves the connections out.
export const exportJson = () => JSON.stringify({ app: 'platemark', exported: new Date().toISOString(), ...get(), links: {}, health: null }, null, 1);
export function importJson(text) {
  let d; try { d = JSON.parse(text); } catch { d = null; }
  if (d?.app !== 'platemark') throw new Error('That isn’t a platemark backup.');
  const c = clean(d); if (!c.people.length) throw new Error('That backup is empty.');
  set((s) => ({ ...c, links: s.links, health: s.health }));
}
export const addDish = (d) => set((s) => ({ dishes: [{ ...d, id: uid(), source: 'mine' }, ...s.dishes.filter((x) => x.name !== d.name)] }));
export const dropDish = (id) => set((s) => ({ dishes: s.dishes.filter((d) => d.id !== id) }));
export const countAi = (t) => set((s) => ({ ai: { calls: s.ai.calls + 1, in: s.ai.in + t.in, out: s.ai.out + t.out } }));
// What the camera or search just found, on its way to the "check" screen. Not saved.
let draft = null;
export const setDraft = (d) => { draft = d; };
export const getDraft = () => draft;
export const saveRecipe = (r) => { const id = r.id || uid(); set((s) => ({ recipes: [{ ...r, id }, ...s.recipes.filter((x) => x.id !== id)] })); return id; };
export const dropRecipe = (id) => set((s) => ({ recipes: s.recipes.filter((r) => r.id !== id) }));
// The meal plan is shared by everyone on the device. Weeks that are long gone are cleared out.
export const addPlan = (date, items, meal = 'dinner') => set((s) => { const old = addDays(dayKey(), -14); return { plan: { ...Object.fromEntries(Object.entries(s.plan).filter(([d]) => d >= old)), [date]: [...(s.plan[date] || []), ...items.map((i) => ({ id: uid(), meal, name: i.name, cuisine: i.cuisine || '', unit: i.unit, qty: i.qty || 1, grams: i.grams ?? null, per: cleanPer(i.per), recipeId: i.recipeId, source: i.source, src: i.src, made: i.made, checked: i.checked, buy: i.recipeId ? undefined : cleanBuy(i.buy) }))] } }; });
export const dropPlan = (date, id) => set((s) => ({ plan: { ...s.plan, [date]: (s.plan[date] || []).filter((p) => p.id !== id) } }));
export const setFeast = (date, size) => set((s) => { const mine = { ...s.feasts[s.active] }; if (size) mine[date] = { size, from: dayKey() < date ? dayKey() : date }; else delete mine[date]; return { feasts: { ...s.feasts, [s.active]: mine } }; });
export const setShop = (fn) => set((s) => ({ shop: { ...s.shop, ...fn(s.shop) } }));
export const addMeal = (name, items) => { const id = uid(); set((s) => ({ meals: [cleanMeal({ id, name, items }), ...s.meals.filter((m) => m.name !== name)].filter(Boolean) })); return id; };
export const dropMeal = (id) => set((s) => ({ meals: s.meals.filter((m) => m.id !== id) }));
export const setLook = (patch) => set((s) => ({ look: cleanLook({ ...s.look, ...patch }) }));
export const saveHealth = (h) => set((s) => ({ health: cleanHealth(h, new Set(s.people.map((p) => p.id))) }));
export const dropHealth = () => set(() => ({ health: null }));
