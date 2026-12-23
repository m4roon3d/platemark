import React, { useEffect, useRef, useState } from 'react';
import { brief, ideasFromAi } from '../lib/adviser';
import { contains } from '../lib/avoid';
import { CUISINE_ART } from '../lib/foods';
import { addDays, dayKey, MEALS, num, show, totals } from '../lib/nutrition';
import { askGemini, recipeFromAi, shrink } from '../lib/online';
import { recipeDish, recipeTotals, searchIngredients, shoppingList } from '../lib/recipes';
import { asIngredient, foodsReady, loadFoods, searchFoods } from '../lib/fooddb';
import { addPlan, aiKey, countAi, dropPlan, dropRecipe, saveRecipe, setDraft, setFeast, setShop, updatePerson } from '../lib/store';
import { dayGoal, SIZES, weekOf } from '../lib/week';
import { artOf, Dish, go, Head, Note, Seg, Stepper } from '../ui';
import { Busy, NeedKey } from './Log';
import { useDay } from './Main';
import { shareText } from '../lib/phone';
import { codeIn, shareRecipe, shareWeek } from '../lib/share';

const long = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'long' });
const short = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'short' });

export function Plan({ s, person }) {
  const today = dayKey(), [start, setStart] = useState(today), [pick, setPick] = useState(null), day = useDay(s, person);
  const days = weekOf(start), feasts = s.feasts[person.id] || {}, base = day.base, goals = days.map((d) => dayGoal(base, feasts, d)), top = Math.max(...goals, base.kcal * 1.3);
  const eaten = (d) => totals(day.log.filter((e) => e.date === d)).sum.kcal || 0, sel = pick && pick >= today ? pick : null, [msg, setMsg] = useState('');
  const send = days.filter((d) => d >= today && s.plan[d]?.length);
  const share = async () => { try { const { url } = await shareWeek(s.plan, s.recipes, send); setMsg(await shareText(`Our meal plan on platemark:\n${url}`)); } catch { setMsg('That couldn’t be shared from this browser.'); } };
  const big = days.filter((d) => feasts[d]?.size), trimmed = Math.min(...days.filter((d) => !feasts[d]?.size).map((d) => dayGoal(base, feasts, d)));
  const text = !big.length ? 'Tap a day to plan a bigger meal.' : trimmed < base.kcal ? `${big.map(long).join(' and ')} ${big.length > 1 ? 'get' : 'gets'} more. Other days drop to ${show(trimmed, 'kcal')} at the lowest.` : `${big.map(long).join(' and ')} ${big.length > 1 ? 'get' : 'gets'} more. The other days stay as they are.`;
  return (
    <>
      <Head onBack={null} title={weekOf(today).includes(start) ? 'This week' : 'Next week'} sub={base.hasCalorieGoal ? text : 'Plan dinners, and shop once.'}>
        {base.hasCalorieGoal && <><div className="weekbars">{days.map((d, i) => <button key={d} aria-pressed={sel === d} disabled={d < today} aria-label={`${long(d)}, goal ${goals[i]}`} onClick={() => setPick(sel === d ? null : d)}><div className="col">{show(goals[i], 'kcal')}<i style={{ height: (goals[i] / top) * 78, background: feasts[d]?.size ? '#9C3B22' : d < today ? '#2A1438' : '#fff' }} /></div>{d === today ? 'Today' : short(d)}</button>)}</div>
          {sel && <div style={{ marginTop: 10 }}><Seg label={`How big is ${long(sel)}?`} options={SIZES} value={feasts[sel]?.size || 0} onChange={(v) => setFeast(sel, v)} /></div>}</>}
      </Head>
      <main>
        <div className="between"><button className="link" onClick={() => { setStart(addDays(start, weekOf(today).includes(start) ? 7 : -7)); setPick(null); }}>{weekOf(today).includes(start) ? 'Next week' : 'This week'}</button><button className="link" onClick={() => go('shopping')}>Shopping list</button></div>
        <button className="btn" onClick={() => go('chef')}>Plan my week for me</button>
        {days.filter((d) => d >= today).map((d) => (
          <section className="day" key={d}><div className="between"><h2>{d === today ? 'Today' : long(d)}</h2><button className="pill" aria-label={`Plan a meal for ${long(d)}`} onClick={() => go(`add/plan-${d}`)}>Plan</button></div>
            {(s.plan[d] || []).map((p) => <div className="row" key={p.id}><Dish kind={artOf(p)} size={42} /><span className="grow"><b>{p.name}</b><small>{MEALS[p.meal]}, about {show(p.per.kcal * p.qty, 'kcal')} kcal</small></span>{p.recipeId && <button className="link" onClick={() => go(`recipe/${p.recipeId}`)}>Recipe</button>}<button className="link danger" aria-label={`Remove ${p.name}`} onClick={() => dropPlan(d, p.id)}>Remove</button></div>)}
          </section>))}
        <button className="btn alt" onClick={() => go('ideas')}>What should I eat?</button>
        <button className="btn alt" onClick={() => go('recipes')}>My recipes</button>
        {send.length > 0 && <><button className="btn alt" onClick={share}>Share this plan</button><small role="status">{msg || 'Sends the meals and their recipes as a link. Your goals and food diary aren’t in it.'}</small></>}
        {s.people.length > 1 && <small>Meals are shared by everyone on this device. Big days are only for {person.name}.</small>}
      </main>
    </>
  );
}

export function Recipes({ s }) {
  return (
    <>
      <Head title="My recipes" sub="Add a family dish once, and it’s right every time." />
      <main>
        <div className="list">{s.recipes.map((r) => { const d = recipeDish(r); return <button className="row" key={r.id} onClick={() => go(`recipe/${r.id}`)}><Dish kind={artOf(d)} /><span className="grow"><b>{r.name}</b><small>{show(d.per.kcal, 'kcal')} kcal a {d.unit}</small></span></button>; })}</div>
        {!s.recipes.length && <p className="mut" style={{ margin: 0 }}>Photograph a handwritten card, paste one from a message, or build it from ingredients.</p>}
      </main>
      <div className="foot"><button className="btn" onClick={() => go('recipe/new')}>Add a recipe</button></div>
    </>
  );
}

const BLANK = { name: '', cuisine: 'Indian', serves: 4, oilTbsp: 0, cookedG: 0, portionG: 150, ingredients: [], steps: '' };
export function Recipe({ arg, s, person }) {
  const saved = s.recipes.find((r) => r.id === arg), [edit, setEdit] = useState(!saved), [r, setR] = useState(saved || null);
  if (!edit && saved) return <View r={saved} person={person} onEdit={() => { setR(saved); setEdit(true); }} />;
  if (!r) return <Import onDone={(x) => setR(x)} />;
  return <Edit r={r} setR={setR} person={person} onSave={() => { const { vague, ...x } = r, id = saveRecipe({ ...x, id: saved?.id, name: r.name.trim() }); setEdit(false); go(`recipe/${id}`, true); }} />;
}

function Import({ onDone }) {
  const [text, setText] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), file = useRef(), has = !!aiKey(), code = codeIn(text);
  const read = async (o) => { setErr(''); setBusy(true); try { const x = await askGemini({ mode: 'recipe', key: aiKey(), parse: recipeFromAi, ...o }); countAi(x.tokens); onDone({ ...BLANK, ...x.recipe, vague: x.oilVague, oilTbsp: x.oilVague ? 2 : 0 }); } catch (e) { setErr(e.message); setBusy(false); } };
  const photo = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; let p; try { p = await shrink(f); } catch { setErr('That photo couldn’t be opened. Try another one.'); return; } read({ photo: p }); };
  if (busy) return <Busy text="Reading the recipe" />;
  return (
    <>
      <Head title="Add a recipe" sub="Handwritten cards work too, in any language." />
      <main>
        {!has && <NeedKey what="Reading a recipe" />}{err && <Note tone="bad"><span role="alert">{err}</span></Note>}
        <button className="btn" disabled={!has} onClick={() => file.current.click()}>Photograph the recipe</button><input ref={file} hidden type="file" accept="image/*" onChange={photo} aria-label="Recipe photo" />
        <label className="f">Or paste it, or a platemark link from a friend<textarea rows="6" value={text} maxLength={20000} onChange={(e) => setText(e.target.value)} /></label>
        {code && <button className="btn" onClick={() => go(`get/${code}`)}>Open this platemark link</button>}
        <button className="btn alt" disabled={!has || !!code || text.trim().length < 15} onClick={() => read({ text })}>Read this text</button>
        <button className="link" onClick={() => onDone(BLANK)}>Build it from ingredients myself</button>
      </main>
    </>
  );
}

function Edit({ r, setR, onSave }) {
  const [ready, setReady] = useState(foodsReady()); useEffect(() => { if (!ready) loadFoods().then(() => setReady(true), () => {}); }, []);
  const [q, setQ] = useState(''), up = (x) => setR({ ...r, ...x }), all = recipeTotals(r), d = recipeDish(r);
  const ing = (i, x) => up({ ingredients: r.ingredients.map((y, j) => (j === i ? { ...y, ...x } : y)) }), missing = r.ingredients.filter((i) => !i.grams).length;
  const nf = (k, label) => <label className="f">{label}<input inputMode="decimal" value={r[k] || ''} onChange={(e) => up({ [k]: num(e.target.value) || 0 })} /></label>;
  const own = q ? searchIngredients(q) : [], hits = [...own, ...(q.trim().length > 1 ? searchFoods(q, { raw: true, max: 8 }).map(asIngredient) : [])].filter((x, i, a) => a.findIndex((y) => y.name === x.name) === i).slice(0, 10);
  const ok = r.name.trim() && r.ingredients.some((i) => i.grams > 0) && all.kcal > 0;
  return (
    <>
      <Head title={r.name.trim() || 'Your recipe'} sub={all.kcal ? `${show(all.kcal, 'kcal')} kcal in the whole pot.` : 'Add ingredients and their weights.'} />
      <main>
        <label className="f">Name<input value={r.name} maxLength={80} placeholder="Mum’s sambar" onChange={(e) => up({ name: e.target.value })} /></label>
        <label className="f">Cuisine<select value={r.cuisine} onChange={(e) => up({ cuisine: e.target.value })}>{[...new Set([...Object.keys(CUISINE_ART), 'Everyday', r.cuisine])].map((c) => <option key={c}>{c}</option>)}</select></label>
        <div className="between"><h2>Ingredients</h2><small>grams, raw or dry</small></div>
        <div>{r.ingredients.map((i, k) => <div className="ing" key={k}><span><b>{i.name}</b>{i.line && <small>{i.line}</small>}{!i.grams && <small style={{ color: '#9C3B22' }}> How much?</small>}</span><input className="in" inputMode="decimal" aria-label={`Grams of ${i.name}`} value={i.grams || ''} onChange={(e) => ing(k, { grams: num(e.target.value) || 0 })} /><button className="icon" style={{ width: 44 }} aria-label={`Remove ${i.name}`} onClick={() => up({ ingredients: r.ingredients.filter((_, j) => j !== k) })}>✕</button></div>)}</div>
        <label className="f">Add an ingredient<input type="search" value={q} placeholder="Toor dal, tomato, paneer" onChange={(e) => setQ(e.target.value)} /></label>
        {q && <div className="chips">{hits.map((i) => <button key={i.name} onClick={() => { up({ ingredients: [...r.ingredients, { name: i.name, line: '', grams: 0, per100: i.per100 }] }); setQ(''); }}>{i.name}</button>)}{!hits.length && <small>{ready ? 'Not in the food database. Try a simpler name.' : 'Getting the food database…'}</small>}</div>}
        {r.vague && <Note tone="warm"><b>The recipe doesn’t say how much oil.</b> Roughly, for the whole pot?</Note>}
        <div><h2>{r.vague ? 'Oil or ghee' : 'Extra oil or ghee'}</h2><div style={{ height: 6 }} /><Seg label="Oil or ghee" options={[[0, 'None'], [1, '1 tbsp'], [2, '2 tbsp'], [4, '4 tbsp'], [6, '6 tbsp']]} value={r.oilTbsp} onChange={(v) => up({ oilTbsp: v })} /></div>
        <div><h2>Portions</h2><small>Weigh the finished pot if you can. Water boils off, so cooked weight gives the truest portions.</small></div>
        <div className="grid3">{nf('serves', 'Serves')}{nf('cookedG', 'Cooked pot, g')}{nf('portionG', 'One portion, g')}</div>
        {all.kcal > 0 && <Note><b style={{ fontSize: 22 }}>{show(d.per.kcal, 'kcal')} kcal</b> in one {d.unit}{!r.cookedG && `, 1 of ${r.serves || 1}`}</Note>}
        {missing > 0 && <Note tone="warm">{missing} {missing === 1 ? 'ingredient has' : 'ingredients have'} no weight yet, so {missing === 1 ? 'it isn’t' : 'they aren’t'} counted.</Note>}
        <label className="f">Method<textarea rows="5" value={r.steps} maxLength={4000} onChange={(e) => up({ steps: e.target.value })} /></label>
      </main>
      <div className="foot"><button className="btn" disabled={!ok} onClick={onSave}>Save recipe</button></div>
    </>
  );
}

function View({ r, person, onEdit }) {
  const d = recipeDish(r), [n, setN] = useState(r.serves), [when, setWhen] = useState(false), [sure, setSure] = useState(false), k = n / r.serves, today = dayKey(), [msg, setMsg] = useState('');
  const share = async () => { try { setMsg(await shareText(`${r.name}, on platemark:\n${await shareRecipe(r)}`)); } catch { setMsg('That couldn’t be shared from this browser.'); } };
  const bad = contains([r.name, ...r.ingredients.map((i) => i.name)], person.avoid, { usual: false });
  return (
    <>
      <Head title={r.name} sub={`${r.cuisine}. One ${d.unit}:`} right={<button className="link" onClick={onEdit}>Edit</button>} />
      <main>
        {bad.length > 0 && <Note tone="bad"><b>Contains {bad.join(' and ').toLowerCase()},</b> which you avoid.</Note>}
        <div className="facts">{[['kcal', 'kcal', ''], ['protein', 'protein', ' g'], ['carbs', 'carbs', ' g'], ['fat', 'fat', ' g'], ['fibre', 'fibre', ' g']].map(([x, l, u]) => <span key={x}><b>{show(d.per[x], x)}{u}</b>{l}</span>)}</div>
        <div className="between"><h2>Ingredients</h2><Stepper name="people" value={n} unit={n === 1 ? 'person' : 'people'} step={1} onChange={(v) => setN(Math.max(1, v))} /></div>
        <div className="list">{r.ingredients.map((i, j) => <div className="row" style={{ minHeight: 42 }} key={j}><b className="grow">{i.name}</b><span>{i.grams ? `${show(i.grams * k, 'kcal')} g` : 'to taste'}</span></div>)}{r.oilTbsp > 0 && <div className="row" style={{ minHeight: 42 }}><b className="grow">Oil or ghee</b><span>{+(r.oilTbsp * k).toFixed(1)} tbsp</span></div>}</div>
        {r.steps && <><h2>Method</h2><p style={{ margin: 0, whiteSpace: 'pre-line' }}>{r.steps}</p></>}
        {when && <><h2>Which day?</h2><div className="chips">{Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((x) => <button key={x} onClick={() => { addPlan(x, [d]); go('plan', true); }}>{x === today ? 'Today' : long(x)}</button>)}</div></>}
        <button className="btn alt" onClick={share}>Share this recipe</button>{msg && <small role="status">{msg}</small>}
        {sure ? <Note tone="bad"><b>Delete this recipe?</b> Meals you’ve already logged stay.<div className="chips" style={{ marginTop: 8 }}><button onClick={() => { dropRecipe(r.id); go('recipes', true); }}>Delete</button><button onClick={() => setSure(false)}>Keep</button></div></Note> : <button className="link danger" onClick={() => setSure(true)}>Delete recipe</button>}
      </main>
      <div className="foot" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}><button className="btn alt" onClick={() => setWhen(!when)}>Plan it</button><button className="btn" onClick={() => { setDraft({ items: [d] }); go('check'); }}>I ate this</button></div>
    </>
  );
}

export function Shopping({ s }) {
  const today = dayKey(), days = Array.from({ length: 7 }, (_, i) => addDays(today, i)), [eaters, setEaters] = useState(s.people.length), [add, setAdd] = useState(''), [msg, setMsg] = useState('');
  const { items, without } = shoppingList(s.plan, s.recipes, days, eaters), all = [...items.map((i) => ({ k: i.name, t: i.grams ? `${i.name}, ${show(i.grams, 'kcal')} g` : i.name })), ...s.shop.extra.map((x) => ({ k: `+${x}`, t: x, x }))];
  const left = all.filter((i) => !s.shop.done.includes(i.k));
  const share = async () => setMsg(await shareText(`Shopping list\n${left.map((i) => `- ${i.t}`).join('\n')}`));
  return (
    <>
      <Head title="Shopping list" sub={all.length ? `${left.length} left, for the next 7 days.` : 'Fills itself from the meals you plan.'} />
      <main>
        <div className="between"><b style={{ fontWeight: 600 }}>Cooking for</b><Stepper name="people" value={eaters} unit={eaters === 1 ? 'person' : 'people'} step={1} onChange={(v) => setEaters(Math.max(1, v))} /></div>
        <div className="list">{all.map((i) => { const on = s.shop.done.includes(i.k); return <label className="row" style={{ cursor: 'pointer' }} key={i.k}><input type="checkbox" style={{ width: 24, height: 24, accentColor: '#2A1438' }} checked={on} onChange={() => setShop((x) => ({ done: on ? x.done.filter((y) => y !== i.k) : [...x.done, i.k] }))} /><span className="grow" style={{ textDecoration: on ? 'line-through' : 'none' }}>{i.t}</span>{i.x && <button className="link danger" onClick={() => setShop((x) => ({ extra: x.extra.filter((y) => y !== i.x), done: x.done.filter((y) => y !== i.k) }))}>Remove</button>}</label>; })}</div>
        <form className="between" onSubmit={(e) => { e.preventDefault(); const v = add.trim().slice(0, 60); if (v) setShop((x) => ({ extra: [...new Set([...x.extra, v])] })); setAdd(''); }}><label style={{ flex: 1 }}><span className="sr">Add something</span><input className="in" placeholder="Add something else" value={add} onChange={(e) => setAdd(e.target.value)} /></label><button className="pill" disabled={!add.trim()}>Add</button></form>
        {without.length > 0 && <Note>No recipe saved for {without.join(', ')}, so nothing is listed for {without.length === 1 ? 'it' : 'them'}.</Note>}
        {s.shop.done.length > 0 && <button className="link" onClick={() => setShop(() => ({ done: [] }))}>Untick everything</button>}{msg && <small role="status">{msg}</small>}
      </main>
      {left.length > 0 && <div className="foot"><button className="btn" onClick={share}>Share the list</button></div>}
    </>
  );
}

let kept = null; // the last ideas, so Back doesn't cost another call
export function Ideas({ s, person }) {
  const today = dayKey(), day = useDay(s, person), left = day.t.hasCalorieGoal ? day.t.kcal - (day.sum.kcal || 0) : null, has = !!aiKey();
  const [wish, setWish] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [res, setRes] = useState(kept?.pid === person.id && kept.day === today ? kept : null), [done, setDone] = useState('');
  const data = brief({ s, person, day, today, wish });
  const ask = async () => { setErr(''); setDone(''); setBusy(true); try { const x = await askGemini({ mode: 'ideas', key: aiKey(), data, parse: (d) => ideasFromAi(d, person.avoid, left) }); countAi(x.tokens); kept = { ...x, pid: person.id, day: today }; setRes(kept); } catch (e) { setErr(e.message); } setBusy(false); };
  if (busy) return <Busy text="Thinking about dinner" />;
  return (
    <>
      <Head title="What should I eat?" sub={left == null ? 'Three ideas, picked for your tastes.' : left > 0 ? `You have ${show(left, 'kcal')} kcal left today.` : 'You’ve reached today’s goal. Eat if you’re hungry.'} />
      <main>
        {!has && <NeedKey what="Getting ideas" />}{err && <Note tone="bad"><span role="alert">{err}</span></Note>}
        <label className="f">What do you feel like? (optional)<input value={wish} maxLength={200} placeholder="Something light and spicy, no rice" onChange={(e) => setWish(e.target.value)} /></label>
        <button className={`btn ${res ? 'alt' : ''}`} disabled={!has} onClick={ask}>{res ? 'Three more ideas' : 'Give me three ideas'}</button>
        {res?.ideas.map((i) => <article className="idea" key={i.name}><div style={{ display: 'flex', gap: 12, alignItems: 'center' }}><Dish kind={artOf(i)} size={64} /><div><h2>{i.name}</h2><small>{i.cuisine}, about {show(i.per.kcal, 'kcal')} kcal, protein {show(i.per.protein)} g</small></div></div><span>{i.why}</span>{i.fits === false && <small>A bit more than you have left today. That’s fine now and then.</small>}
          <div className="chips"><button style={{ background: '#fff' }} disabled={done === i.name} onClick={() => { addPlan(today, [i], new Date().getHours() < 15 ? 'lunch' : 'dinner'); setDone(i.name); }}>{done === i.name ? 'Planned for today' : 'Plan it for today'}</button><button style={{ background: '#fff' }} onClick={() => { setDraft({ items: [i] }); go('check'); }}>I’m having it</button></div></article>)}
        {res && <small>Ideas come from AI, and the numbers are estimates. {person.avoid?.length > 0 && `Ones that look like they have ${person.avoid.join(', ').toLowerCase()} are left out${res.dropped ? ` (${res.dropped} this time)` : ''}, but that check only sees the main ingredients. If it’s an allergy, always check the dish itself.`}</small>}
        {day.focus.length > 0 && <label className="row"><span className="grow"><b>Use food hints from medfolio</b><small>Sends a phrase such as “favour iron-rich food”. Never your results.</small></span><input type="checkbox" style={{ width: 26, height: 26, accentColor: '#2A1438' }} checked={!!person.hints} onChange={(e) => updatePerson(person.id, { hints: e.target.checked })} /></label>}
        <details><summary>See exactly what Gemini gets</summary><pre>{JSON.stringify(data, null, 1)}</pre></details>
      </main>
    </>
  );
}
