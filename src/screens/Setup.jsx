import React, { useState } from 'react';
import { STACKED } from '../lib/brand';
import { dayKey, GOALS, num, show, targets } from '../lib/nutrition';
import { addPerson, addWeight, get, updatePerson } from '../lib/store';
import { afterSetup, Art, back, Chips, go, Head, Note, Seg } from '../ui';

export const AVOID = ['Meat', 'Pork', 'Beef', 'Fish', 'Eggs', 'Milk', 'Gluten', 'Peanuts', 'Nuts', 'Shellfish', 'Soy', 'Sesame'];
export default function Setup({ first, arg }) {
  const old = arg && arg !== 'new' ? get().people.find((p) => p.id === arg) : null;
  const [step, setStep] = useState(first ? 0 : 1);
  const [p, setP] = useState(old || { name: '', goal: 'lose', sex: '', activity: 1, weightKg: '', heightCm: '', age: '', avoid: [], pregnant: false });
  const f = (k) => (v) => setP({ ...p, [k]: v?.target ? v.target.value : v });
  const prev = () => (step === 1 && !first ? back() : setStep(step - 1));
  if (step === 0) return (
    <main style={{ justifyContent: 'center', gap: 20, background: '#fff' }}>
      <Art className="logo" html={STACKED} label="platemark" />
      <h1 style={{ margin: 0, fontSize: 30, lineHeight: 1.1, textAlign: 'center' }}>Eat everything. Know what’s in it.</h1>
      <p style={{ margin: 0, textAlign: 'center' }} className="mut">Your food stays on this device. There’s no account.</p>
      <button className="btn" onClick={() => setStep(1)}>Set up my plate</button>
    </main>
  );
  const ok = p.name.trim() && num(p.weightKg) >= 25 && num(p.weightKg) <= 350 && num(p.heightCm) >= 100 && num(p.heightCm) <= 230 && num(p.age) >= 5 && num(p.age) <= 110;
  const inp = (k, label, mode = 'decimal') => <label className="f">{label}<input inputMode={mode} value={p[k]} onChange={f(k)} /></label>;
  if (step === 1) return (
    <>
      <Head title={old ? 'Your details' : 'About you'} onBack={prev} />
      <main>
        <label className="f">Name<input value={p.name} maxLength={30} autoComplete="given-name" onChange={f('name')} /></label>
        <div className="grid3">{inp('weightKg', 'Weight, kg')}{inp('heightCm', 'Height, cm')}{inp('age', 'Age', 'numeric')}</div>
        <h2>Body, for the calorie formula</h2>
        <Seg label="Body" options={[['female', 'Female'], ['male', 'Male'], ['', 'Skip']]} value={p.sex} onChange={f('sex')} />
        {p.sex !== 'male' && <label className="row"><span className="grow"><b>Pregnant or breastfeeding</b></span><input type="checkbox" style={{ width: 26, height: 26, accentColor: '#2A1438' }} checked={!!p.pregnant} onChange={(e) => setP({ ...p, pregnant: e.target.checked })} /></label>}
        <h2>A normal day</h2>
        <Seg label="Activity" options={[[0, 'Sitting'], [1, 'On and off'], [2, 'On my feet']]} value={p.activity} onChange={f('activity')} />
        <h2>Leave these out</h2>
        <Chips options={AVOID} value={p.avoid || []} onChange={f('avoid')} />
      </main>
      <div className="foot"><button className="btn" disabled={!ok} onClick={() => setStep(2)}>{ok ? 'Continue' : 'Fill in name, weight, height and age'}</button></div>
    </>
  );
  const q = { ...p, name: p.name.trim(), weightKg: num(p.weightKg), heightCm: num(p.heightCm), age: num(p.age), pregnant: p.sex !== 'male' && !!p.pregnant }, t = targets(q);
  const save = () => { if (old) updatePerson(old.id, q); else addPerson(q); if (old?.weightKg !== q.weightKg) addWeight(dayKey(), q.weightKg); go(afterSetup.to, true); afterSetup.to = ''; };
  return (
    <>
      <Head title="What do you want from food?" onBack={prev} />
      <main>
        {GOALS.map((g) => <button key={g.id} className="card" aria-pressed={p.goal === g.id} onClick={() => setP({ ...p, goal: g.id })}><b>{g.title}</b>{g.text}</button>)}
        {t.hasCalorieGoal && <Note><b style={{ fontSize: 26 }}>{show(t.kcal, 'kcal')} kcal a day</b><br />You use about {show(t.uses, 'kcal')}.{t.perWeek > 0 && ` That should bring your weight down by about ${t.perWeek} kg a week.`} Protein {t.protein} g, carbs {t.carbs} g, fat {t.fat} g, fibre {t.fibre} g.</Note>}
        {t.notes.map((n) => <Note key={n} tone="warm">{n}</Note>)}
        <p className="mut" style={{ margin: 0 }}>These are estimates. If you’re managing a health condition, set your numbers with a doctor or dietitian.</p>
      </main>
      <div className="foot"><button className="btn" onClick={save}>{old ? 'Save' : 'Start eating'}</button></div>
    </>
  );
}
