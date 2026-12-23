import React, { useEffect, useState } from 'react';
import { contains } from '../lib/avoid';
import { dayKey, MEALS, show } from '../lib/nutrition';
import { askOnTime, askToNotify, canNotify, native, onTime, testIn } from '../lib/phone';
import { calendarFile, anyOn, settings, upcoming, WATER } from '../lib/reminders';
import { recipeDish } from '../lib/recipes';
import { addPlan, saveRecipe, updatePerson } from '../lib/store';
import { alreadyHave, open } from '../lib/share';
import { artOf, Dish, go, Head, Note } from '../ui';
import { download } from './You';

const long = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
/** Something a friend sent. Nothing is saved until the button is pressed, and it works before setup too. */
export function Get({ arg, s, person, onSetup }) {
  const [x, setX] = useState(null), [err, setErr] = useState(''), today = dayKey();
  useEffect(() => { let on = true; open(arg || '').then((r) => on && setX(r), (e) => on && setErr(e.message)); return () => { on = false; }; }, [arg]);
  const home = () => go('', true);
  if (err) return <><Head title="Can’t open this" onBack={home} /><main><Note tone="bad"><span role="alert">{err}</span></Note></main></>;
  if (!x) return <><Head title="Opening" onBack={home} /><main /></>;
  const android = !native() && /Android/i.test(navigator.userAgent) && <a className="link" style={{ alignSelf: 'center' }} href={`intent://get/${arg}#Intent;scheme=platemark;package=com.m4roon3d.platemark;S.browser_fallback_url=${encodeURIComponent('https://github.com/m4roon3d/platemark/releases/tag/android-latest')};end`}>Open in the Android app</a>;
  const foot = (label, act) => <div className="foot"><button className="btn" onClick={person ? act : onSetup}>{person ? label : 'Set up platemark to add this'}</button></div>;
  const keep = (r) => alreadyHave(r, s.recipes)?.id || saveRecipe({ ...r, id: undefined });
  const warn = (words, usual = true) => { const bad = contains(words, person?.avoid, { usual }); return bad.length > 0 && <Note tone="bad"><b>Contains {bad.join(' and ').toLowerCase()},</b> which you avoid.</Note>; };
  if (x.type === 'recipe') {
    const r = x.recipe, d = recipeDish(r), mine = alreadyHave(r, s.recipes);
    return (
      <>
        <Head title={r.name} sub="A recipe someone shared with you." onBack={home} />
        <main>
          {warn([r.name, ...r.ingredients.map((i) => i.name)], false)}
          <div className="facts">{[['kcal', 'kcal', ''], ['protein', 'protein', ' g'], ['carbs', 'carbs', ' g'], ['fat', 'fat', ' g'], ['fibre', 'fibre', ' g']].map(([k, l, u]) => <span key={k}><b>{show(d.per[k], k)}{u}</b>{l}</span>)}</div>
          <small>For one {d.unit}, as they worked it out.</small>
          <div className="between"><h2>Ingredients</h2><small>serves {r.serves}</small></div>
          <div className="list">{r.ingredients.map((i, j) => <div className="row" style={{ minHeight: 42 }} key={j}><b className="grow">{i.name}</b><span>{i.grams ? `${show(i.grams, 'kcal')} g` : 'to taste'}</span></div>)}{r.oilTbsp > 0 && <div className="row" style={{ minHeight: 42 }}><b className="grow">Oil or ghee</b><span>{r.oilTbsp} tbsp</span></div>}</div>
          {r.steps && <><h2>Method</h2><p style={{ margin: 0, whiteSpace: 'pre-line' }}>{r.steps}</p></>}{android}
        </main>
        {foot(mine ? 'You have this one. Open it' : 'Add to my recipes', () => go(`recipe/${keep(r)}`, true))}
      </>
    );
  }
  const days = x.days.filter((d) => d.date >= today), have = (d, m) => (s.plan[d] || []).some((p) => p.name === m.name && p.meal === m.meal), fresh = days.flatMap((d) => d.meals.filter((m) => !have(d.date, m))).length;
  const add = () => {
    const ids = {};
    for (const d of days) for (const m of d.meals) if (!have(d.date, m)) {
      const { recipe, meal, ...item } = m; if (recipe != null) item.recipeId = ids[recipe] ??= keep(x.recipes[recipe]);
      addPlan(d.date, [item], meal);
    }
    go('plan', true);
  };
  const words = days.flatMap((d) => d.meals.flatMap((m) => [m.name, ...(m.recipe != null ? x.recipes[m.recipe].ingredients.map((i) => i.name) : [])]));
  return (
    <>
      <Head title="A meal plan for you" sub="Someone shared their week." onBack={home} />
      <main>
        {warn(words)}
        {!days.length && <Note tone="warm">This plan is for days that have already passed.</Note>}
        {days.map((d) => <section className="day" key={d.date}><h2>{long(d.date)}</h2>{d.meals.map((m, i) => <div className="row" key={i}><Dish kind={artOf(m)} size={42} /><span className="grow"><b>{m.name}</b><small>{MEALS[m.meal]}, about {show(m.per.kcal * m.qty, 'kcal')} kcal{person && have(d.date, m) ? ', already planned' : ''}</small></span></div>)}</section>)}
        {x.noMethods && <small>The cooking methods were left out to keep the link short.</small>}
        {days.length > 0 && <small>The recipes come with it. Your own plans stay as they are.</small>}{android}
      </main>
      {days.length > 0 && (fresh || !person ? foot(`Add ${fresh} ${fresh === 1 ? 'meal' : 'meals'} to my plan`, add) : foot('Already in your plan. Open it', () => go('plan', true)))}
    </>
  );
}

const Tick = ({ label, on, onChange }) => <input type="checkbox" aria-label={label} style={{ width: 26, height: 26, accentColor: '#2A1438' }} checked={on} onChange={(e) => onChange(e.target.checked)} />;
const clock = (d) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
export function Reminders({ s, person }) {
  const r = settings(person), [denied, setDenied] = useState(false), [failed, setFailed] = useState(false), app = native(), [exact, setExact] = useState(true), [test, setTest] = useState('');
  const next = app && !denied && upcoming({ ...s, people: [person] })[0];
  const tryIt = async () => { setFailed(false); try { if (!(await askToNotify())) { setDenied(true); return; } setDenied(false); await testIn(60); setTest(`Coming at about ${clock(new Date(Date.now() + 60000))}. Lock your phone or go to your Home screen now, and wait for it.`); } catch { setFailed(true); } };
  useEffect(() => { if (app) onTime().then(setExact, () => {}); if (app && anyOn(person)) canNotify().then((ok) => setDenied(!ok), () => setFailed(true)); }, []);
  const put = async (patch, turningOn) => {
    if (app && turningOn) { let ok; setFailed(false); try { ok = await askToNotify(); } catch { setFailed(true); return; } setDenied(!ok); if (!ok) return; }
    updatePerson(person.id, { remind: { ...person.remind, ...patch } });
  };
  return (
    <>
      <Head title="Reminders" sub={app ? 'Quiet if you’ve already added the meal.' : 'Pick your times, then add them to your calendar.'} />
      <main>
        {failed && <Note tone="bad"><span role="alert">Your phone didn’t answer, so nothing was changed. Close platemark, open it again and retry.</span></Note>}
        {denied && <Note tone="bad"><b>Notifications are off for platemark.</b> Turn them on in your phone’s Settings, under Apps, then platemark.</Note>}
        {!exact && !denied && <Note tone="warm"><b>Reminders could be up to an hour late.</b> To get them on time, allow alarms for platemark.<br /><button className="link" onClick={() => askOnTime().then(setExact, () => setFailed(true))}>Allow on-time reminders</button></Note>}
        <div className="list">
          {Object.entries(r.meals).map(([m, v]) => <div className="row" key={m}><b className="grow">{MEALS[m]}</b><input className="in" type="time" aria-label={`${MEALS[m]} time`} style={{ width: 124, margin: 0, minHeight: 44, padding: '0 8px' }} value={v.at} onChange={(e) => e.target.value && put({ [m]: { ...v, at: e.target.value } })} /><Tick label={`Remind me about ${m}`} on={v.on} onChange={(on) => put({ [m]: { ...v, on } }, on)} /></div>)}
          <div className="row"><span className="grow"><b>Water</b><small>{WATER.length} times between {WATER[0]} and {WATER.at(-1)}{app ? ', until you’ve had 8 glasses' : ''}</small></span><Tick label="Remind me to drink water" on={r.water} onChange={(on) => put({ water: on }, on)} /></div>
        </div>
        {app ? <>{next && <Note><b>Next one:</b> {next.at.toDateString() === new Date().toDateString() ? 'today' : next.at.toLocaleDateString('en-IN', { weekday: 'long' })} at {clock(next.at)}</Note>}
          <button className="btn alt" onClick={tryIt}>Test it in one minute</button>{test && <small role="status">{test}</small>}
          <small>If you don’t open platemark for a week, reminders stop until you do.</small>
          <details><summary>Not arriving?</summary><div style={{ display: 'grid', gap: 8 }}><span>Some phones, such as vivo, Xiaomi, Oppo and OnePlus, stop apps in the background. Search your phone’s Settings for these, and allow platemark in each one it has:</span><ul style={{ margin: 0, paddingLeft: 20 }}><li>Autostart</li><li>Background power consumption</li></ul><span>Then run the test again.</span></div></details></>
          : <><button className="btn" disabled={!anyOn(person)} onClick={() => download('platemark-reminders.ics', calendarFile(person), 'text/calendar')}>Add to my calendar</button><small>A website can’t remind you while it’s closed, so this makes daily events for your phone’s calendar. They won’t know what you’ve already added. To change or stop them, edit them in the calendar. The Android app has reminders built in.</small></>}
      </main>
    </>
  );
}
