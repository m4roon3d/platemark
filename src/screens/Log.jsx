import React, { useEffect, useRef, useState } from 'react';
import { FOODS, searchDishes } from '../lib/foods';
import { asFood, foodInfo, foodsReady, loadFoods, matchFood, searchFoods, SOURCES } from '../lib/fooddb';
import { dayKey, mealNow, MEALS, show, totals } from '../lib/nutrition';
import { askGemini, isBarcode, lookupBarcode, searchPackaged, shrink } from '../lib/online';
import { addDish, addEntries, addMeal, addPlan, aiKey, countAi, dropMeal, dropPlan, getDraft, setDraft } from '../lib/store';
import { mealItems, mealKcal } from '../lib/again';
import { ownPortions, wareHint, wareOf } from '../lib/portion';
import { canListen, listen } from '../lib/voice';
import { contains } from '../lib/avoid';
import { recipeDish } from '../lib/recipes';
import { artOf, back, Dish, go, Head, I, Icon, Note, Seg, Stepper } from '../ui';
import { useDay } from './Main';

const asItem = (p) => ({ name: p.brand ? `${p.name}, ${p.brand}` : p.name, cuisine: 'Everyday', unit: 'serving', qty: 1, liquid: p.liquid, grams: p.servingG, per: Object.fromEntries(Object.entries(p.per100).map(([k, v]) => [k, (v * p.servingG) / 100])), source: 'barcode' });
/** Runs one Gemini call, counts it, and moves on. Returns the error text, if any. */
export async function run(opts, next, date) {
  try { const r = await askGemini({ ...opts, key: aiKey() }); countAi(r.tokens); setDraft({ items: r.items, note: r.note, photo: opts.photo, date }); go(next, true); return ''; } catch (e) { return e.message; }
}
export const Busy = ({ text }) => <main className="spin" role="status"><Dish kind="thali" size={120} /><b style={{ fontSize: 20 }}>{text}</b><span className="mut">Usually under 15 seconds.</span></main>;
export const NeedKey = ({ what }) => <Note tone="warm"><b>{what} needs your Gemini key.</b> It takes two minutes to set up, and it stays on this device.<br /><button className="link" onClick={() => go('key')}>Add my key</button></Note>;

export function Scan({ arg, person }) {
  const [mode, setMode] = useState(['plate', 'menu', 'label'].includes(arg) ? arg : 'plate'), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [photo, setPhoto] = useState(null), [hint, setHint] = useState('');
  const has = !!aiKey(), cam = useRef(), pick = useRef();
  const choose = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErr(''); try { setPhoto(await shrink(f)); } catch { setErr('That photo couldn’t be opened. Try another one.'); } };
  const send = async () => { setBusy(true); const m = await run({ mode, photo, text: hint, data: mode === 'plate' ? { your_tableware: wareHint(wareOf(person)) } : undefined }, mode === 'menu' ? 'menu' : 'check', dayKey()); setErr(m); if (m) setBusy(false); };
  if (busy) return <Busy text={{ plate: 'Looking at your plate', menu: 'Reading the menu', label: 'Reading the label' }[mode]} />;
  const T = { plate: ['What’s on the plate?', 'Shoot from above, in your own plate or katori if you can.'], menu: ['Read a menu', 'Get close, keep it flat, one page at a time.'], label: ['Read a nutrition label', 'Fit the whole table in the frame.'] }[mode];
  return (
    <>
      <Head title={T[0]} sub={T[1]}><div style={{ height: 14 }} /><Seg label="What to scan" options={[['plate', 'Plate'], ['menu', 'Menu'], ['label', 'Label'], ['code', 'Barcode']]} value={mode} onChange={(m) => (m === 'code' ? go('barcode') : (setMode(m), setErr('')))} /></Head>
      <main>
        {!has && <NeedKey what="Reading photos" />}
        {err && <Note tone="bad"><span role="alert">{err}</span></Note>}
        {photo ? <><img className="shot" src={photo} alt="The photo you took" />{mode === 'plate' && <label className="f">Anything the camera can’t see? (optional)<input value={hint} maxLength={200} placeholder="Cooked in butter, half eaten" onChange={(e) => setHint(e.target.value)} /></label>}<button className="btn" disabled={!has} onClick={send}>Read this photo</button><button className="btn alt" onClick={() => setPhoto(null)}>Choose another</button><small>The photo goes to Google Gemini to be read{mode === 'plate' ? ', with the sizes of your katori, plate and glass' : ''}. platemark doesn’t keep it.</small></>
          : <><button className="btn" onClick={() => cam.current.click()}>Take a photo</button><button className="btn alt" onClick={() => pick.current.click()}>Choose from gallery</button><button className="link" onClick={() => go('add')}>Type, say or search instead</button></>}
        <input ref={cam} hidden type="file" accept="image/*" capture="environment" onChange={choose} aria-label="Take a photo" /><input ref={pick} hidden type="file" accept="image/*" onChange={choose} aria-label="Choose a photo" />
      </main>
    </>
  );
}

export function Check({ person }) {
  const d = getDraft();
  const [items, setItems] = useState(d?.items || []), [meal, setMeal] = useState(d?.meal || mealNow()), [oil, setOil] = useState(0), [keep, setKeep] = useState(false), [name, setName] = useState(''), [asMeal, setAsMeal] = useState(false), [mealName, setMealName] = useState('');
  const ware = wareOf(person);
  if (!d) return <><Head title="Nothing to check" /><main><button className="btn" onClick={() => go('scan', true)}>Scan something</button></main></>;
  const up = (i, x) => setItems(items.map((it, j) => (j === i ? { ...it, ...x } : it)));
  const eaten = items.filter((i) => i.qty > 0);
  // Oil the camera can't see: a tablespoon is about 14 g of fat.
  const all = oil ? [...eaten, { name: 'Extra oil or butter', cuisine: 'Everyday', unit: 'tbsp', qty: oil, grams: 14, per: { kcal: 124, fat: 14, protein: 0, carbs: 0, fibre: 0, sodium: 0 }, source: d.items[0]?.source }] : eaten;
  const { sum } = totals(all);
  const swap = async (i, n) => { const ours = matchFood([n]); up(i, ours ? { ...ours, qty: items[i].qty, maybe: [] } : { name: n, maybe: [], renamed: true }); };
  const save = () => { if (asMeal && mealName.trim()) addMeal(mealName.trim().slice(0, 60), all); if (keep && name.trim()) { addDish({ name: name.trim().slice(0, 80), cuisine: eaten[0]?.cuisine || 'Everyday', unit: 'serving', grams: null, per: Object.fromEntries(Object.entries(sum).filter(([, v]) => v != null)) }); } addEntries(all, { date: d.date || dayKey(), meal }); if (d.planId) dropPlan(d.date, d.planId); setDraft(null); go('', true); };
  return (
    <>
      <Head title={`${show(sum.kcal || 0, 'kcal')} kcal`} sub={`Protein ${show(sum.protein || 0)} g, carbs ${show(sum.carbs || 0)} g, fat ${show(sum.fat || 0)} g, fibre ${show(sum.fibre)} g`} />
      <main>
        {d.photo && <img className="shot" style={{ maxHeight: 160 }} src={d.photo} alt="Your photo" />}
        {d.note && <Note>{d.note}</Note>}
        <div className="list">{items.map((it, i) => (
          <div key={i} style={{ opacity: it.qty ? 1 : 0.5 }}><div className="row"><Dish kind={artOf(it)} size={42} /><span className="grow"><b>{it.name}</b><small>{show(it.per.kcal * it.qty, 'kcal')} kcal{it.checked ? `, from ${SOURCES[it.src ?? 3].replace(/^a standard.*/, 'our recipes')}` : ['plate', 'text', 'menu', 'idea'].includes(it.source) ? ', AI estimate' : ''}</small></span><Stepper name={it.name} value={it.qty} unit={it.unit} step={/piece|slice|taco|egg/.test(it.unit) ? 1 : 0.5} onChange={(qty) => up(i, { qty })} /></div>
            {it.maybe?.length > 0 && <Note tone="warm">Is this right?<div className="chips" style={{ marginTop: 6 }}><button style={{ background: '#fff' }} onClick={() => up(i, { maybe: [] })}>Yes, {it.name}</button>{it.maybe.map((n) => <button key={n} style={{ background: '#fff' }} onClick={() => swap(i, n)}>{n}</button>)}</div></Note>}
            {(() => { const own = ownPortions(it, ware); return own && <div className="chips" role="group" aria-label={`${it.name} in your own sizes`}>{own.map((o) => <button key={o.label} type="button" aria-pressed={Math.abs(it.qty - o.qty) < 0.01} onClick={() => up(i, { qty: o.qty })}>{o.label}</button>)}</div>; })()}
            {it.renamed && <small>Renamed. The numbers are still from the first guess, so adjust the amount if it looks off.</small>}</div>))}</div>
        {items.some((i) => i.source === 'plate') && <><h2>Extra oil or butter you know about</h2><Seg label="Extra oil" options={[[0, 'None'], [0.5, 'Half tbsp'], [1, '1 tbsp'], [2, '2 tbsp']]} value={oil} onChange={setOil} /></>}
        {contains(eaten.flatMap((i) => [i.name, i.made || '']), person.avoid).length > 0 && <Note tone="bad"><b>Looks like it has {contains(eaten.flatMap((i) => [i.name, i.made || '']), person.avoid).join(' and ').toLowerCase()},</b> which you avoid.</Note>}
        {person.avoid?.length > 0 && items.some((i) => ['plate', 'menu', 'text', 'platemark', 'idea', 'database'].includes(i.source)) && <small>platemark can’t tell whether a dish contains {person.avoid.join(', ').toLowerCase()}. Ask, or check the recipe.</small>}
        <h2>Meal</h2><Seg label="Meal" options={Object.entries(MEALS)} value={meal} onChange={setMeal} />
        <label className="row"><span className="grow"><b>Save as my dish</b><small>Add it in one tap next time</small></span><input type="checkbox" style={{ width: 26, height: 26, accentColor: '#2A1438' }} checked={keep} onChange={(e) => { setKeep(e.target.checked); if (!name) setName(eaten[0]?.name || ''); }} /></label>
        {keep && <label className="f">Dish name<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>}
        {eaten.length > 1 && <label className="row"><span className="grow"><b>Save as a meal</b><small>Keeps these {eaten.length} foods and amounts, to log together next time</small></span><input type="checkbox" style={{ width: 26, height: 26, accentColor: '#2A1438' }} checked={asMeal} onChange={(e) => { setAsMeal(e.target.checked); if (!mealName) setMealName(`My ${MEALS[meal].toLowerCase()}`); }} /></label>}
        {asMeal && eaten.length > 1 && <label className="f">Meal name<input value={mealName} maxLength={60} placeholder="Weekday breakfast" onChange={(e) => setMealName(e.target.value)} /></label>}
      </main>
      <div className="foot"><button className="btn" disabled={!all.length} onClick={save}>Add to {MEALS[meal].toLowerCase()}</button></div>
    </>
  );
}

export function Menu({ s, person }) {
  const d = getDraft(), day = useDay(s, person), left = day.t.kcal - (day.sum.kcal || 0);
  const [by, setBy] = useState('fit'), [got, setGot] = useState([]);
  if (!d) return <><Head title="No menu yet" /><main><button className="btn" onClick={() => go('scan/menu', true)}>Scan a menu</button></main></>;
  const list = [...d.items].sort((a, b) => (by === 'protein' ? (b.per.protein || 0) / b.per.kcal - (a.per.protein || 0) / a.per.kcal : by === 'light' ? a.per.kcal - b.per.kcal : 0));
  const kcal = got.reduce((n, i) => n + i.per.kcal, 0);
  return (
    <>
      <Head title={day.t.hasCalorieGoal ? (left > 0 ? `You have ${show(left, 'kcal')} kcal left today` : 'You’re at your goal for today') : 'From the menu'} sub="Yellow ones fit. Going over now and then is fine."><div style={{ height: 14 }} /><Seg label="Sort by" options={[['fit', 'Menu order'], ['protein', 'Most protein'], ['light', 'Lightest']]} value={by} onChange={setBy} /></Head>
      <main><div className="list">{list.map((i) => { const on = got.includes(i); return <div className="row" key={i.name}><Dish kind={artOf(i)} size={42} /><span className="grow"><b>{i.name}</b><small style={{ background: left >= i.per.kcal ? '#F7B917' : '#EEF2F5', color: '#2A1438', padding: '1px 6px', borderRadius: 5 }}>about {show(i.per.kcal, 'kcal')} kcal, protein {show(i.per.protein)} g</small></span><button className="pill" aria-pressed={on} aria-label={`Choose ${i.name}`} onClick={() => setGot(on ? got.filter((x) => x !== i) : [...got, i])}>{on ? 'Chosen' : 'Choose'}</button></div>; })}</div><small>Read by AI from your photo. Restaurant portions vary, so treat these as rough, and ask the staff about allergies.</small></main>
      <div className="foot"><button className="btn" disabled={!got.length} onClick={() => { setDraft({ items: got, date: dayKey() }); go('check', true); }}>{got.length ? `I’m having this, ${show(kcal, 'kcal')} kcal` : 'Choose what you ordered'}</button></div>
    </>
  );
}

export function Add({ s, person, arg }) {
  const plan = (arg || '').startsWith('plan-'), given = (arg || '').replace('plan-', ''), date = /^\d{4}-\d{2}-\d{2}$/.test(given) ? given : dayKey();
  const [meal, setMeal] = useState('dinner'), mine = [...s.recipes.map(recipeDish), ...s.dishes];
  const [q, setQ] = useState(''), [got, setGot] = useState([]), [pack, setPack] = useState(null), [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const [ready, setReady] = useState(foodsReady()); useEffect(() => { if (!ready) loadFoods().then(() => setReady(true), () => {}); }, []);
  const [mic, setMic] = useState(false); useEffect(() => { canListen().then(setMic, () => {}); }, []);
  const recent = [], seen = new Set();
  for (const e of [...s.log].reverse()) if (e.pid === person.id && !seen.has(e.name) && e.unit !== 'tbsp') { seen.add(e.name); recent.push({ ...e, qty: 1 }); if (recent.length >= 12) break; }
  const pool = [...mine, ...recent.filter((r) => !mine.some((d) => d.name === r.name)), ...FOODS.filter((f) => !seen.has(f.name))];
  const list = (q.trim() ? searchDishes(q, pool) : [...mine, ...recent.filter((r) => !mine.some((d) => d.name === r.name)), ...(recent.length < 8 ? FOODS.filter((f, i) => i % 7 === 3 && !seen.has(f.name)) : [])]).slice(0, 30);
  const names = new Set(list.map((f) => f.name.toLowerCase())), found = q.trim().length > 1 ? searchFoods(q).filter((f) => !names.has(f.name.toLowerCase())).map((f) => asFood(f)) : [];
  const open = (f) => { setDraft({ product: f.food ? foodInfo(f.food) : null, date, withItems: got, plan: plan ? meal : null }); go('product'); };
  const pickIt = (f) => setGot(got.some((x) => x.name === f.name) ? got.filter((x) => x.name !== f.name) : [...got, { ...f, qty: 1, maybe: [] }]);
  const line = (f) => { const on = got.some((x) => x.name === f.name); return <div className="row" key={f.name}><Dish kind={artOf(f)} /><span className="grow" {...(f.food ? { role: 'button', tabIndex: 0, onClick: () => open(f), onKeyDown: (e) => e.key === 'Enter' && open(f) } : {})}><b>{f.name}</b><small>1 {f.unit}{f.food ? ` (${show(f.grams, 'kcal')} g)` : ''}{f.cuisine && f.cuisine !== 'Everyday' ? `, ${f.cuisine}` : ''}, {show(f.per.kcal, 'kcal')} kcal</small></span><button className="pill" aria-pressed={on} aria-label={`Add ${f.name}`} onClick={() => pickIt(f)}>{on ? 'Added' : 'Add'}</button></div>; };
  const packaged = async () => { setErr(''); setBusy('Searching packaged foods'); try { setPack(await searchPackaged(q)); } catch (e) { setErr(e.message); } setBusy(''); };
  const ai = async (text = q) => { setErr(''); setBusy('Working that out'); const m = await run({ mode: 'text', text }, 'check', date); setErr(m); setBusy(''); };
  // Said out loud: with a Gemini key it goes straight to Check, where nothing is saved until the person agrees.
  const say = async () => { setErr(''); setBusy('Listening'); try { const t = await listen(); setBusy(''); if (!t) return; setQ(t); setPack(null); if (!plan && aiKey()) ai(t); } catch (e) { setBusy(''); setErr(e.message); } };
  return (
    <>
      <Head title={plan ? `Plan ${new Date(`${date}T12:00`).toLocaleDateString('en-IN', { weekday: 'long' })}` : 'Add food'}><label style={{ display: 'block', marginTop: 12 }}><span className="sr">Search or describe food</span><span className="say"><input className="in" type="search" style={{ border: 0, borderRadius: 26, minHeight: 52 }} placeholder="Any dish, or “two dosas and a coffee”" value={q} onChange={(e) => { setQ(e.target.value); setPack(null); }} />{mic && <button type="button" className="icon" aria-label="Say what you ate" disabled={!!busy} onClick={say}><Icon d={I.say} /></button>}</span></label>
        {plan ? <div style={{ marginTop: 12 }}><Seg label="Meal" options={Object.entries(MEALS)} value={meal} onChange={setMeal} /></div> : <div className="ways" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}><button onClick={() => go('scan/plate')}><Icon d={I.photo} />Plate</button><button onClick={() => go('barcode')}><Icon d={I.code} />Barcode</button><button onClick={() => go('scan/menu')}><Icon d={I.menu} />Menu</button></div>}</Head>
      <main>
        {busy && <Note><span role="status">{busy}…</span></Note>}{err && <Note tone="bad"><span role="alert">{err}</span></Note>}
        {!q.trim() && !plan && s.meals.length > 0 && <div className="list"><h2>My meals</h2>{s.meals.map((m) => <div className="row" key={m.id}><Dish kind={artOf(m.items[0])} /><span className="grow"><b>{m.name}</b><small>{m.items.map((i) => i.name).join(', ')}, {show(mealKcal(m), 'kcal')} kcal</small></span><button className="pill" aria-label={`Add ${m.name}`} onClick={() => { setDraft({ items: [...got, ...mealItems(m)], date }); go('check'); }}>Add</button><button className="icon" aria-label={`Forget ${m.name}`} onClick={() => dropMeal(m.id)}><Icon d={I.x} size={18} /></button></div>)}</div>}
        <div className="list">{list.slice(0, q.trim() ? 8 : 30).map(line)}{found.map(line)}</div>
        {q.trim().length > 1 && !ready && <small role="status">Getting the food database…</small>}{found.length > 0 && <small>Tap a name to change the portion or see where the numbers come from.</small>}
        {q.trim().length > 1 && !plan && <>{!list.length && !found.length && ready && <p className="mut" style={{ margin: 0 }}>That isn’t in the food database. Try a simpler name, or:</p>}
          {aiKey() ? <button className="btn alt" disabled={!!busy} onClick={ai}>Work it out with AI</button> : <NeedKey what="Describing a meal" />}
          <button className="btn alt" disabled={!!busy} onClick={packaged}>Search packaged foods</button>
          {pack && (pack.length ? <div className="list">{pack.map((p, i) => <button className="row" key={i} onClick={() => { setDraft({ product: p, date }); go('product'); }}><Dish kind={artOf({ name: p.name, source: 'barcode', liquid: p.liquid })} /><span className="grow"><b>{p.name}</b><small>{p.brand ? `${p.brand}, ` : ''}{show(p.per100.kcal, 'kcal')} kcal per 100 {p.liquid ? 'ml' : 'g'}</small></span></button>)}</div> : <p className="mut">No packaged food by that name.</p>)}</>}
        {plan && ready && !list.length && !found.length && <Note>That isn’t in your dishes yet. Add it as a recipe first, and it will show up here.</Note>}
        <button className="link" style={{ alignSelf: 'start' }} onClick={() => go('recipe/new')}>Add a family recipe</button>
        {!q && !plan && <small>{mic ? 'Tap the microphone to say it, like “two chapatis and a katori of dal”.' : 'Tip: tap the microphone on your keyboard to say it instead.'}</small>}
      </main>
      {got.length > 0 && <div className="foot">{plan ? <button className="btn" onClick={() => { addPlan(date, got, meal); go('plan', true); }}>Plan {got.length === 1 ? 'this' : `these ${got.length}`} for {MEALS[meal].toLowerCase()}</button> : <button className="btn" onClick={() => { setDraft({ items: got, date }); go('check'); }}>Check {got.length} {got.length === 1 ? 'food' : 'foods'}</button>}</div>}
    </>
  );
}

export function Barcode() {
  const vid = useRef(), [state, setState] = useState('starting'), [typed, setTyped] = useState(''), [err, setErr] = useState('');
  const found = useRef(false);
  const look = async (code) => { setErr(''); setState('looking'); try { const p = await lookupBarcode(code); if (!p) { setErr('That product isn’t in the food database yet. Scan its nutrition label instead.'); setState('missing'); found.current = false; return; } setDraft({ product: p }); go('product', true); } catch (e) { setErr(e.message); setState('typed'); found.current = false; } };
  useEffect(() => {
    let stream, timer, zx, off = false;
    const hit = (c) => { if (!found.current && isBarcode(c)) { found.current = true; navigator.vibrate?.(60); look(c); } };
    (async () => {
      try {
        const video = { facingMode: { ideal: 'environment' } };
        if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('ean_13')) {
          stream = await navigator.mediaDevices.getUserMedia({ video }); if (off) return stream.getTracks().forEach((t) => t.stop());
          vid.current.srcObject = stream; await vid.current.play(); setState('scanning');
          const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
          const tick = async () => { if (off) return; if (!found.current) { try { const r = await det.detect(vid.current); if (r[0]) hit(r[0].rawValue); } catch { /* frame not ready */ } } timer = setTimeout(tick, 200); }; tick();
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser'); if (off) return;
          zx = await new BrowserMultiFormatReader().decodeFromConstraints({ video }, vid.current, (r) => r && hit(r.getText())); if (off) zx.stop(); else setState('scanning');
        }
      } catch { if (!off) setState('nocam'); }
    })();
    return () => { off = true; clearTimeout(timer); zx?.stop(); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return (
    <>
      <Head title="Line up the barcode" />
      <div className="vid" hidden={state === 'nocam'}><video ref={vid} muted playsInline aria-label="Camera view" />{state === 'scanning' && <i />}</div>
      <main>
        {state === 'nocam' && <Note tone="warm">The camera isn’t available. Allow it in your settings, or type the number under the barcode.</Note>}
        {state === 'looking' && <Note><span role="status">Looking it up…</span></Note>}
        {err && <Note tone="bad"><span role="alert">{err}</span></Note>}
        {state === 'missing' && <button className="btn" onClick={() => go('scan/label', true)}>Scan the label</button>}
        <form className="between" onSubmit={(e) => { e.preventDefault(); if (isBarcode(typed)) look(typed); }}><label style={{ flex: 1 }}><span className="sr">Barcode number</span><input className="in" inputMode="numeric" placeholder="Or type the number" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, '').slice(0, 14))} /></label><button className="pill" disabled={!isBarcode(typed)}>Look up</button></form>
      </main>
    </>
  );
}

const ALLERGY = { Milk: /milk/, Gluten: /gluten|wheat|barley|rye/, Peanuts: /peanut/, Nuts: /^nuts|almond|cashew|hazelnut|walnut|pistachio/, Eggs: /egg/, Fish: /^fish/, Shellfish: /crustacean|mollusc/, Soy: /soy/, Sesame: /sesame/ };
export const clashes = (p, avoid = []) => avoid.filter((a) => ALLERGY[a] && p.allergens.some((x) => ALLERGY[a].test(x)));
export function Product({ person }) {
  const p = getDraft()?.product, d = getDraft(), [g, setG] = useState(p?.servingG || p?.portions?.[0]?.[1] || null), u = p?.liquid ? 'ml' : 'g';
  if (!p) return <><Head title="No product yet" /><main><button className="btn" onClick={() => go('barcode', true)}>Scan a barcode</button></main></>;
  const sizes = p.portions ? [...p.portions.map(([l, v]) => [`1 ${l}, ${show(v)} g`, v]), ['100 g', 100]].filter(([, v], i, a) => a.findIndex((x) => x[1] === v) === i) : [p.servingG && ['1 serving', p.servingG], ...(p.liquid ? [['Small glass, 150 ml', 150], ['Glass, 250 ml', 250], ['Can, 330 ml', 330]] : [['1 tsp, 5 g', 5], ['1 tbsp, 15 g', 15], ['Handful, 30 g', 30], ['100 g', 100]]), p.packG && [`Whole pack, ${p.packG} ${u}`, p.packG]].filter(Boolean);
  const bad = p.portions ? contains([p.name, p.alt, p.made || ''], person.avoid) : clashes(p, person.avoid), at = (k) => (p.per100[k] == null ? null : (p.per100[k] * g) / 100);
  const rows = [['protein', 'Protein', 'g'], ['carbs', 'Carbs', 'g'], ['sugars', 'Sugar', 'g'], ['fat', 'Fat', 'g'], ['satFat', 'Saturated fat', 'g'], ['fibre', 'Fibre', 'g'], ['sodium', 'Sodium', 'mg'], ['iron', 'Iron', 'mg'], ['calcium', 'Calcium', 'mg']].filter(([k]) => p.per100[k] != null);
  return (
    <>
      <Head title={p.name} sub={p.brand} />
      <main>
        {bad.length > 0 && <Note tone="bad"><b>{p.portions ? 'Usually has' : 'Contains'} {bad.join(' and ').toLowerCase()}.</b> You asked to avoid this.{!p.portions && ' Check the pack.'}</Note>}
        <h2>How much did you have?</h2>
        <div className="chips">{sizes.map(([l, v]) => <button key={l} type="button" aria-pressed={g === v} onClick={() => setG(v)}>{l}</button>)}</div>
        {g ? <div className="between"><b style={{ fontSize: 40, lineHeight: 1 }}>{show(at('kcal'), 'kcal')} kcal</b><Stepper name={u} value={g} unit={u} step={5} onChange={(v) => setG(Math.max(5, v))} /></div> : <p className="mut" style={{ margin: 0 }}>The database doesn’t give a serving size, so pick the closest one. You can fine-tune it after. It has {show(p.per100.kcal, 'kcal')} kcal per 100 {u}.</p>}
        {p.per100.satFat > 5 && <Note tone="warm"><b>High in saturated fat.</b> {show(p.per100.satFat)} g in every 100 g.</Note>}
        {p.per100.sugars > 22.5 && <Note tone="warm"><b>High in sugar.</b> {show(p.per100.sugars)} g in every 100 g.</Note>}
        {g > 0 && <div className="list">{rows.map(([k, l, u]) => <div className="row" style={{ minHeight: 40 }} key={k}><b className="grow">{l}</b><span>{show(at(k), k)} {u}</span></div>)}</div>}
        {p.portions ? <><small>Numbers from {SOURCES[p.src]}{p.src === 2 ? ', with frying oil and water loss adjusted by us' : ''}. {p.src === 2 || p.src === 3 ? 'Home and restaurant versions vary, mostly in oil and portion size.' : ''}</small>{p.made && <small>Made with {p.made}.</small>}<button className="link" style={{ alignSelf: 'start' }} onClick={() => go('sources')}>About the food database</button></> : <small>{p.allergens.length ? `Listed allergens: ${p.allergens.join(', ')}. ` : 'No allergens are listed, which doesn’t mean there are none. '}From Open Food Facts, which anyone can edit. The pack is always right.</small>}
      </main>
      <div className="foot"><button className="btn" disabled={!g} onClick={() => {
        const own = p.portions?.find(([, v]) => v === g), item = p.portions ? { name: p.name, cuisine: p.cuisine, unit: own ? own[0] : `portion (${g} g)`, qty: 1, grams: g, per: Object.fromEntries(Object.entries(p.per100).map(([k, v]) => [k, (v * g) / 100])), maybe: [], source: 'database', src: p.src, made: p.made } : { ...asItem({ ...p, servingG: g }), unit: `portion (${g} ${u})` };
        const all = [...(d?.withItems || []).filter((x) => x.name !== item.name), item];
        if (d?.plan) { addPlan(d.date, all, d.plan); go('plan', true); return; }
        setDraft({ items: all, date: getDraft()?.date || dayKey() }); go('check', true); }}>{!g ? 'Choose an amount' : d?.plan ? `Plan for ${MEALS[d.plan].toLowerCase()}` : 'Continue'}</button></div>
    </>
  );
}
