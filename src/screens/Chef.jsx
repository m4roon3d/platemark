import React, { useState } from 'react';
import { ruledOut } from '../lib/avoid';
import { chefBrief, mealKcal, mealWord, runChef, slotsFor } from '../lib/chef';
import { loadFoods } from '../lib/fooddb';
import { addDays, amount, dayKey, MEALS, show } from '../lib/nutrition';
import { askGemini } from '../lib/online';
import { addPlan, aiKey, countAi, setFeast, updatePerson } from '../lib/store';
import { artOf, Dish, go, Head, Note, Seg } from '../ui';
import { Busy, NeedKey } from './Log';
import { useDay } from './Main';

const long = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'long' });
let kept = null; // the draft, so leaving the screen doesn't throw it away
export function Chef({ s, person }) {
  const today = dayKey(), first = new Date().getHours() >= 20 ? addDays(today, 1) : today, all = Array.from({ length: 7 }, (_, i) => addDays(first, i)), day = useDay(s, person), has = !!aiKey();
  const old = kept?.pid === person.id && kept.today === today ? kept : null;
  const [wish, setWish] = useState(old?.wish || ''), [meals, setMeals] = useState(old?.meals || 'dinner'), [dates, setDates] = useState(old?.dates || all), [eat, setEat] = useState(old?.eat || s.people.map((p) => p.id));
  const [draft, setDraft] = useState(old?.draft || null), [step, setStep] = useState(''), [err, setErr] = useState(''), [feasts, setFeasts] = useState(old?.feasts || {}), [gone, setGone] = useState(old?.gone || []);
  const people = s.people.filter((p) => eat.includes(p.id)), avoid = [...new Set([...people.flatMap((p) => p.avoid || []), ...ruledOut(wish)])], kinds = meals === 'both' ? ['lunch', 'dinner'] : [meals];
  const slots = slotsFor(all.filter((d) => dates.includes(d)), kinds, s.plan), full = all.filter((d) => dates.includes(d)).length * kinds.length - slots.length;
  const keep = (x) => { kept = { pid: person.id, today, wish, meals, dates, eat, draft, feasts, gone, ...x }; };
  const data = (list, extra = {}) => ({ ...chefBrief({ s, person, people, slots: list, wish, day, today, ...extra }), must_not_contain: avoid });
  const target = day.t.hasCalorieGoal ? data(slots).kcal_per_meal_about : null;
  const call = async (list, extra, taken) => {
    setErr(''); await loadFoods().catch(() => {});
    return runChef({ slots: list, data: data(list, extra), avoid, recipes: s.recipes, target, taken, onStep: setStep, ask: async (d) => { const x = await askGemini({ mode: 'chef', key: aiKey(), data: d, parse: (j) => ({ j }) }); countAi(x.tokens); return x.j; } });
  };
  const start = async () => { try { const r = await call(slots); setDraft(r.meals); setFeasts({}); setGone([]); keep({ draft: r.meals, feasts: {}, gone: [] }); window.scrollTo(0, 0); } catch (e) { setErr(e.message); } setStep(''); };
  const swap = async (i) => {
    const m = draft[i], others = draft.filter((x, j) => j !== i && x.dishes.length).map((x) => x.dishes[0].name), out = [...gone, ...m.dishes.slice(0, 1).map((d) => d.name)];
    try { const r = await call([{ date: m.date, meal: m.meal }], { keep: [...others, ...out] }, [...others, ...out]); const next = draft.map((x, j) => (j === i ? r.meals[0] : x)); setDraft(next); setGone(out); keep({ draft: next, gone: out }); } catch (e) { setErr(e.message); }
    setStep('');
  };
  const drop = (i, k) => { const next = draft.map((m, j) => (j === i ? { ...m, dishes: m.dishes.filter((_, n) => n !== k) } : m)); setDraft(next); keep({ draft: next }); };
  const good = (draft || []).filter((m) => m.dishes.length);
  const save = () => { for (const m of good) { addPlan(m.date, m.dishes, m.meal); if (feasts[m.date]) setFeast(m.date, 0.3); } kept = null; go('plan', true); };
  if (step) return <Busy text={step} />;
  if (draft) return (
    <>
      <Head title="Your week" sub="Nothing is saved yet. Swap or remove anything first." onBack={() => { setDraft(null); keep({ draft: null }); }} />
      <main>
        {err && <Note tone="bad"><span role="alert">{err}</span></Note>}
        {draft.map((m, i) => (
          <section className="day" key={`${m.date}${m.meal}`}>
            <div className="between"><div><h2>{m.date === today ? 'Today' : long(m.date)}{kinds.length > 1 ? `, ${mealWord(m.meal)}` : ''}</h2>{m.dishes.length > 0 && <small>about {show(mealKcal(m), 'kcal')} kcal each{m.heavy ? ', on the big side' : ''}</small>}</div><button className="pill" aria-label={`Swap ${long(m.date)} ${mealWord(m.meal)}`} onClick={() => swap(i)}>{m.dishes.length ? 'Swap' : 'Try again'}</button></div>
            {m.dishes.map((d, k) => <div className="row" key={k}><Dish kind={artOf(d)} size={42} /><span className="grow"><b>{d.name}</b><small>{amount(d.qty, d.unit)}, {show(d.per.kcal * d.qty, 'kcal')} kcal{d.source === 'recipe' ? ', your recipe' : d.checked ? '' : ', AI estimate'}</small></span><button className="icon" style={{ width: 44 }} aria-label={`Remove ${d.name}`} onClick={() => drop(i, k)}>✕</button></div>)}
            {!m.dishes.length && <p className="mut" style={{ margin: 0 }}>{m.problem || 'Nothing planned.'}</p>}
            {m.why && m.dishes.length > 0 && <small>{m.why}</small>}
            {day.base.hasCalorieGoal && m.dishes.length > 0 && (m.feast || m.heavy) && !(s.feasts[person.id] || {})[m.date]?.size && <label className="row"><span className="grow"><b>Make it a feast day</b><small>{person.name} gets more that day, and other days ease a little</small></span><input type="checkbox" style={{ width: 26, height: 26, accentColor: '#2A1438' }} checked={!!feasts[m.date]} onChange={(e) => { const f = { ...feasts, [m.date]: e.target.checked }; setFeasts(f); keep({ feasts: f }); }} /></label>}
          </section>))}
        <small>{avoid.length > 0 ? `Dishes that look like they have ${avoid.join(', ').toLowerCase()} are left out, but that check only sees the main ingredients. If it’s an allergy, always check the food itself.` : 'The numbers are estimates.'}</small>
      </main>
      <div className="foot"><button className="btn" disabled={!good.length} onClick={save}>Add {good.length} {good.length === 1 ? 'meal' : 'meals'} to my plan</button></div>
    </>
  );
  return (
    <>
      <Head title="Plan my week" sub="Say what you feel like, and check it before it’s saved." />
      <main>
        {!has && <NeedKey what="Planning a week" />}{err && <Note tone="bad"><span role="alert">{err}</span></Note>}
        <label className="f">What would you like?<textarea rows="3" maxLength={400} value={wish} placeholder="Light and quick on weekdays, biryani on Saturday, something Thai" onChange={(e) => setWish(e.target.value)} /></label>
        <div><h2>Meals</h2><div style={{ height: 6 }} /><Seg label="Meals" options={[['dinner', 'Dinners'], ['lunch', 'Lunches'], ['both', 'Both']]} value={meals} onChange={setMeals} /></div>
        <div><h2>Days</h2><div className="chips" style={{ marginTop: 6 }}>{all.map((d) => <button key={d} aria-pressed={dates.includes(d)} onClick={() => setDates(dates.includes(d) ? dates.filter((x) => x !== d) : [...dates, d])}>{d === today ? 'Today' : long(d)}</button>)}</div></div>
        {s.people.length > 1 && <div><h2>Who’s eating?</h2><div className="chips" style={{ marginTop: 6 }}>{s.people.map((p) => <button key={p.id} aria-pressed={eat.includes(p.id)} onClick={() => setEat(eat.includes(p.id) ? eat.filter((x) => x !== p.id) : [...eat, p.id])}>{p.name}</button>)}</div></div>}
        <Note>{avoid.length ? <><b>Leaving out:</b> {avoid.join(', ').toLowerCase()}.</> : <>Nothing to leave out. Add foods to avoid under <b>Details and goal</b>. For an allergy, set it there rather than typing it above.</>}</Note>
        {full > 0 && <small>{full} {full === 1 ? 'meal is' : 'meals are'} already planned, and will stay as {full === 1 ? 'it is' : 'they are'}.</small>}
        {day.focus.length > 0 && <label className="row"><span className="grow"><b>Use food hints from medfolio</b><small>Sends a phrase such as “favour iron-rich food”. Never your results.</small></span><input type="checkbox" style={{ width: 26, height: 26, accentColor: '#2A1438' }} checked={!!person.hints} onChange={(e) => updatePerson(person.id, { hints: e.target.checked })} /></label>}
        <small>Uses your Gemini key, up to 3 times for a week and usually once for a swap.</small>
        <details><summary>See exactly what Gemini gets</summary><pre>{JSON.stringify(data(slots), null, 1)}</pre></details>
      </main>
      <div className="foot"><button className="btn" disabled={!has || !slots.length || !people.length} onClick={start}>{slots.length ? `Plan ${slots.length} ${slots.length === 1 ? 'meal' : 'meals'}` : 'Nothing left to plan'}</button></div>
    </>
  );
}
