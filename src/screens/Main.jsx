import React, { useState } from 'react';
import { CUISINE_ART } from '../lib/foods';
import { avoidedIn, foodFocus, latestWeight, trainsRegularly } from '../lib/links';
import { addDays, amount, dayKey, MEALS, MICROS, NUTRIENTS, num, show, targets, totals } from '../lib/nutrition';
import { addWeight, linked, removeEntry, set, setDraft, setWater } from '../lib/store';
import { review } from '../lib/adviser';
import { dayGoal, goalsFor } from '../lib/week';
import { repeatable } from '../lib/again';
import { loggedDays, streak } from '../lib/streak';
import { trainsByHealth, workoutBonus } from '../lib/health';
import { artOf, Badge, Bar, Dish, go, Head, I, Icon, Note, Thumb } from '../ui';
import { cuisinePhoto, stockFor } from '../lib/photos';

export function useDay(s, person, date = dayKey()) {
  const rep = linked(s, person, 'repwise'), med = linked(s, person, 'medfolio');
  const own = s.weights[person.id] || [];
  const weights = [...(rep?.weights || []), ...own].sort((a, b) => a.date.localeCompare(b.date));
  const kg = weights.at(-1)?.kg ?? person.weightKg ?? latestWeight(rep);
  const health = s.health?.pid === person.id ? s.health.days : null, moved = health?.[date];
  const base = targets(person, { weightKg: kg, trains: trainsRegularly(rep, dayKey()) || (!!health && trainsByHealth(health, dayKey())) });
  const log = s.log.filter((e) => e.pid === person.id), entries = log.filter((e) => e.date === date);
  // Recorded workouts add a little to the day's goal, and only to carbs: protein and fat hold steady.
  const day = goalsFor(base, s.feasts[person.id], date), bonus = base.hasCalorieGoal ? workoutBonus(moved) : 0;
  const t = bonus ? { ...day, kcal: day.kcal + bonus, carbs: Math.round((day.carbs + bonus / 4) / 5) * 5 } : day;
  return { rep, med, weights, kg, log, entries, ...totals(entries), base, t, bonus, moved, workout: rep?.workouts.find((w) => w.date === date), focus: foodFocus(med?.markers) };
}
const POS = [[52, 243, 38], [147, 287, 38], [243, 287, 38], [338, 243, 38]];
const COL = ['#5B2A86', '#E39B00', '#C8371F', '#2E7D4F'];
const nice = (d) => { const t = dayKey(); return d === t ? 'Today' : d === addDays(t, -1) ? 'Yesterday' : new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };

const MAC = [['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat'], ['fibre', 'Fibre']];
const share = (d, m) => Math.min(1, (d.sum[m] || 0) / d.t[m]);
const macroLabel = (d) => MAC.map(([m]) => `${m} ${show(d.sum[m] || 0)} of ${d.t[m]} grams`).join(', ');
const CODE = { Indian: 'IND', Italian: 'ITA', Japanese: 'JPN', Mexican: 'MEX', Thai: 'THA', Lebanese: 'LBN', Chinese: 'CHN', Greek: 'GRC', Vietnamese: 'VNM', Korean: 'KOR', Ethiopian: 'ETH', Spanish: 'ESP' };
const INK = ['#B23A2B', '#5B2A86', '#1F6F78', '#B87800'];
const clock = (ts) => (ts ? new Date(ts).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).replace(/\s?[ap]m$/i, '') : '');

/** The top of Today, drawn four ways. Every one says the same numbers. */
function Top({ look, d, s, person, headline }) {
  const who = <>{s.people.length > 1 && <div className="me l"><button aria-label={`Showing ${person.name}. Switch person`} style={{ padding: '0 16px' }} onClick={() => { const i = s.people.findIndex((p) => p.id === person.id); set(() => ({ active: s.people[(i + 1) % s.people.length].id })); }}>{person.name}</button></div>}
    <div className="me r"><button aria-label="You and settings" onClick={() => go('you')}><Icon d={I.user} /></button></div></>;
  if (look === 'thali') return (
    <div className="top thali">{who}
      <div className="big"><b>{headline[0]}</b>{headline[1]}</div>
      <div className="katoris" role="img" aria-label={macroLabel(d)}>{MAC.map(([m, t], i) => <div key={m}><svg aria-hidden="true" width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="34" r="29" fill="#E3D9C6" /><circle cx="32" cy="32" r="29" fill="#fff" /><circle cx="32" cy="32" r="24" fill="#EEE6D6" /><circle cx="32" cy="32" r={24 * Math.sqrt(share(d, m))} fill={COL[i]} /></svg><b>{t}</b><small>{show(d.sum[m] || 0)} of {d.t[m]} g</small></div>)}</div>
    </div>);
  if (look === 'passport' || look === 'ledger') return (
    <div className={`top ${look}`}>{who}
      <div className="big"><b>{headline[0]}</b>{headline[1]}</div>
      <div className="macros" role="img" aria-label={macroLabel(d)}>{MAC.map(([m, t], i) => <div key={m}><div className="between"><b>{t}</b><small>{show(d.sum[m] || 0)}/{d.t[m]} g</small></div><div className="track"><div style={{ width: `${share(d, m) * 100}%`, background: look === 'ledger' ? COL[i] : '#F7B917' }} /></div></div>)}</div>
    </div>);
  return (
    <div className="plate">
      <svg className="steel" viewBox="0 0 390 424" role="img" aria-label={macroLabel(d)}>
        <circle cx="195" cy="152" r="262" fill="#D99A00" /><circle cx="195" cy="146" r="262" fill="#C3CCD3" /><circle cx="195" cy="146" r="256" fill="#F4F7F9" /><circle cx="195" cy="146" r="246" fill="#CFD7DD" /><circle cx="195" cy="148" r="243" fill="#E4EAEE" />
        {POS.map(([x, y, r], i) => { const v = share(d, MAC[i][0]); return (
          <g key={x}><circle cx={x} cy={y + 3} r={r + 5} fill="#AEB9C1" /><circle cx={x} cy={y} r={r + 4} fill="#FBFCFD" /><circle cx={x} cy={y} r={r - 1} fill="#C6D0D7" /><circle cx={x} cy={y} r={(r - 1) * Math.sqrt(v)} fill={COL[i]} />
            <g textAnchor="middle" fill="#2A1438"><text x={x} y={y + 61} fontSize="16" fontWeight="700">{MAC[i][1]}</text><text x={x} y={y + 79} fontSize="14">{show(d.sum[MAC[i][0]] || 0)} of {d.t[MAC[i][0]]} g</text></g></g>); })}
      </svg>
      {who}
      <div className="big" style={{ pointerEvents: 'none', top: s.people.length ? undefined : 0, paddingTop: 34 }}><b>{headline[0]}</b>{headline[1]}</div>
    </div>);
}

/** One food, tap to see its macros and remove it. */
function Item({ e, label, thumb, open, setOpen, time }) {
  return (
    <div><button className="row" aria-expanded={open === e.id} onClick={() => setOpen(open === e.id ? null : e.id)}>{time !== undefined && <span className="time">{time}</span>}{thumb}<span className="grow"><b>{e.name}</b><small>{label}, {amount(e.qty, e.unit)}</small></span><span className="num">{show(e.per.kcal * e.qty, 'kcal')}</span></button>
      {open === e.id && <div className="between"><small>{['protein', 'carbs', 'fat'].map((k) => `${k} ${show(e.per[k] == null ? null : e.per[k] * e.qty)} g`).join(', ')}</small><button className="link danger" onClick={() => removeEntry(e.id)}>Remove</button></div>}</div>);
}

/** The day's food, drawn the way the chosen look draws it. */
function Meals({ look, photos, entries, open, setOpen }) {
  const meals = Object.entries(MEALS).map(([m, label]) => ({ m, label, items: entries.filter((e) => e.meal === m) })).filter((x) => x.items.length);
  const kcal = (items) => show(items.reduce((a, e) => a + e.per.kcal * e.qty, 0), 'kcal');
  if (!entries.length) return <p className="mut">Nothing on the plate yet. Scan it, say it or search for it.</p>;
  if (look === 'ledger') return <div className="list ledger">{[...entries].sort((a, b) => (a.ts || 0) - (b.ts || 0)).map((e) => <Item key={e.id} e={e} label={MEALS[e.meal]} time={clock(e.ts)} thumb={<Thumb e={e} photos={photos} size={36} shape="square" />} open={open} setOpen={setOpen} />)}</div>;
  if (look === 'thali') return meals.map(({ m, label, items }) => { const p = photos ? (items.map((e) => stockFor(e)).find(Boolean) || items.map((e) => stockFor(e, { loose: true })).find(Boolean)) : null; return (
    <section key={m} className="mealcard">{p ? <div className="banner"><img src={p.src} alt={p.alt} loading="lazy" /><div><b>{label}</b><span>{kcal(items)} kcal</span></div></div> : <div className="between mealhead"><h2>{label}</h2><b>{kcal(items)} kcal</b></div>}
      <div className="list">{items.map((e) => <Item key={e.id} e={e} label={label} thumb={<Thumb e={e} photos={false} size={36} />} open={open} setOpen={setOpen} />)}</div></section>); });
  if (look === 'passport') return meals.map(({ m, label, items }, n) => { const p = photos ? (items.map((e) => stockFor(e)).find(Boolean) || items.map((e) => stockFor(e, { loose: true })).find(Boolean)) : null, c = [...new Set(items.map((e) => e.cuisine).filter((x) => CODE[x]))], ink = INK[n % INK.length]; return (
    <section key={m} className="ticket"><div className="stub">{p ? <img src={p.src} alt={p.alt} loading="lazy" /> : <Dish kind={artOf(items[0])} size={64} />}<span className="stamp" style={{ background: ink }}>{c.length === 1 ? CODE[c[0]] : c.length ? 'MIX' : label.slice(0, 3).toUpperCase()}</span></div>
      <div className="body"><span className="kind">{label.toUpperCase()} · {kcal(items)} KCAL</span>{items.map((e) => <Item key={e.id} e={e} label={label} thumb={null} open={open} setOpen={setOpen} />)}</div></section>); });
  return <div className="list">{meals.flatMap(({ label, items }) => items.map((e) => <Item key={e.id} e={e} label={label} thumb={<Thumb e={e} photos={photos} size={42} />} open={open} setOpen={setOpen} />))}</div>;
}

export function Today({ s, person }) {
  const [date, setDate] = useState(dayKey()), [open, setOpen] = useState(null);
  const d = useDay(s, person, date), left = d.t.kcal - (d.sum.kcal || 0), glasses = s.water[person.id]?.[date] || 0;
  const again = date === dayKey() ? repeatable(s.log, person.id, date) : [], run = streak(loggedDays(s.log, person.id), dayKey());
  const look = s.look?.theme || 'classic', photos = s.look?.photos !== false;
  const headline = d.t.hasCalorieGoal ? [show(Math.abs(left), 'kcal'), left >= 0 ? `kcal left of ${show(d.t.kcal, 'kcal')}` : 'kcal over today'] : [show(d.sum.kcal || 0, 'kcal'), 'kcal so far'];
  return (
    <>
      <Top look={look} d={d} s={s} person={person} headline={headline} />
      <main>
        <div className="between"><button className="link" onClick={() => setDate(addDays(date, -1))}>Earlier</button><h2>{nice(date)}</h2><button className="link" disabled={date >= dayKey()} onClick={() => setDate(addDays(date, 1))}>Later</button></div>
        {d.workout && <Note tone="warm"><b>{d.workout.title}</b> in Repwise, {d.workout.sets} sets. Spread your protein across the rest of the day.</Note>}
        {d.moved && (d.moved.steps != null || d.moved.workouts.length > 0) && <Note><b>{[d.moved.steps != null && `${show(d.moved.steps, 'kcal')} steps`, ...d.moved.workouts.map((w) => `${w.title}, ${w.minutes} min`)].filter(Boolean).join(', ')}</b>, from Health Connect.{d.bonus > 0 && ` ${d.bonus} kcal added to the day’s goal, half of what the workout burned.`}</Note>}
        <Meals look={look} photos={photos} entries={d.entries} open={open} setOpen={setOpen} />
        {again.length > 0 && <div className="list"><h2>Same as yesterday?</h2><div className="chips">{again.map((a) => <button key={a.meal} aria-label={`Log yesterday’s ${MEALS[a.meal].toLowerCase()} again: ${a.items.map((i) => i.name).join(', ')}`} onClick={() => { setDraft({ items: a.items, date, meal: a.meal }); go('check'); }}>{MEALS[a.meal]}, {show(a.kcal, 'kcal')} kcal</button>)}</div><small>Opens Check, so you can change amounts before it’s added.</small></div>}
        {(s.plan[date] || []).length > 0 && <div className="list"><h2>Planned</h2>{s.plan[date].map((p) => <div className="row" key={p.id}><Thumb e={p} photos={photos} size={look === 'classic' ? 42 : 56} shape={look === 'classic' ? 'round' : 'square'} /><span className="grow"><b>{p.name}</b><small>{MEALS[p.meal]}, about {show(p.per.kcal * p.qty, 'kcal')} kcal</small></span><button className="pill" aria-label={`I ate ${p.name}`} onClick={() => { setDraft({ items: [p], date, meal: p.meal, planId: p.id }); go('check'); }}>Ate it</button></div>)}</div>}
        <button className="btn alt" onClick={() => go(`add/${date}`)}>Add food</button>
        {date === dayKey() && <button className="btn" onClick={() => go('ideas')}>What should I eat?</button>}
        <button className="row" onClick={() => go('nutrients')}><b className="grow">Vitamins and minerals</b><span className="mut">See today</span></button>
        {run.thisWeek > 0 && <div className="streak"><div className="between"><h2>{run.run > 1 ? `${run.run} days logged in a row` : 'Logging this week'}</h2><small>{run.thisWeek} of the last 7 days</small></div><div className="dots" role="img" aria-label={run.week.map((x) => `${nice(x.date)} ${x.logged ? 'logged' : 'not logged'}`).join(', ')}>{run.week.map((x) => <i key={x.date} className={x.logged ? 'on' : ''} />)}</div><small>One missed day never breaks the run.</small></div>}
        <div className="between"><h2>Water</h2><small>{glasses} of 8 glasses</small></div>
        <div className="glasses">{Array.from({ length: 8 }, (_, i) => <button key={i} aria-label={`Glass ${i + 1}`} aria-pressed={i < glasses} onClick={() => setWater(date, glasses === i + 1 ? i : i + 1)}><svg aria-hidden="true" width="32" height="52" viewBox="0 0 38 62"><path d="M3 3h32l-4 56H7z" fill="#fff" stroke="#2A1438" strokeWidth="2.5" strokeLinejoin="round" />{i < glasses && <path d="M5.500 18h27l-2.600 38.500H8.200z" fill="#2F7FA3" />}</svg></button>)}</div>
      </main>
    </>
  );
}

export function Nutrients({ s, person }) {
  const d = useDay(s, person), by = Object.fromEntries(NUTRIENTS.map((n) => [n.id, n]));
  const first = d.focus.map((f) => f.nutrient).filter((n) => MICROS.includes(n));
  const order = [...new Set([...first, ...MICROS])];
  const line = (id) => { const n = by[id], v = d.sum[id], miss = d.count - d.known[id]; return (
    <div key={id}><div className="between"><b style={{ fontWeight: 600 }}>{n.label}{n.max ? ', stay under' : ''}</b><span className="mut">{show(v, id)} of {show(d.t[id], id)} {n.unit}</span></div><Bar value={v} goal={d.t[id]} max={n.max} />{miss > 0 && d.count > 0 && <small>Not known for {miss} of {d.count} foods</small>}</div>); };
  return (
    <>
      <Head title="Vitamins and minerals" sub="Today, from the foods you’ve added." />
      <main>
        {d.focus.map((f) => <Note key={f.id} tone="warm"><b>{f.title}</b> ({f.value}, {new Date(`${f.date}T12:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}). {f.text}{avoidedIn(f.text, person.avoid).length > 0 && ` Skip the ${avoidedIn(f.text, person.avoid).join(' and ')}, which you avoid.`}</Note>)}
        {d.focus.length > 0 && <small>From your medfolio results. Food tips only, not medical advice.</small>}
        {order.map(line)}
        <h2>Go easy on</h2>{['sodium', 'sugars', 'satFat'].map(line)}
        <small>Daily amounts follow Indian (ICMR-NIN) guidance for adults, rounded.</small>
      </main>
    </>
  );
}

/** A cuisine's badge: its photo when photos are on (grey until earned), otherwise the drawn badge. */
function Stamp({ cuisine, earned, photos }) {
  const p = photos ? cuisinePhoto(cuisine) : null;
  return p ? <img className={`stampphoto${earned ? '' : ' not'}`} src={p.src} alt="" width="92" height="92" loading="lazy" /> : <Badge cuisine={cuisine} earned={earned} />;
}

export function Passport({ s, person }) {
  const photos = s.look?.photos !== false;
  const by = new Map();
  for (const e of s.log) if (e.pid === person.id && e.cuisine && e.cuisine !== 'Everyday') { if (!by.has(e.cuisine)) by.set(e.cuisine, new Set()); by.get(e.cuisine).add(e.name); }
  const mine = [...by].sort((a, b) => b[1].size - a[1].size), rest = Object.keys(CUISINE_ART).filter((c) => !by.has(c));
  const dishes = mine.reduce((n, [, x]) => n + x.size, 0);
  return (
    <>
      <Head onBack={null} title={mine.length ? `${mine.length} ${mine.length === 1 ? 'cuisine' : 'cuisines'} so far` : 'Collect a badge for every cuisine'} sub={mine.length ? `${dishes} different ${dishes === 1 ? 'dish' : 'dishes'}.` : 'Your first dish from each one earns it.'} />
      <main><div className="badges">{mine.map(([c, x]) => <div key={c}><Stamp cuisine={c} earned photos={photos} /><b>{c}</b><small>{x.size} {x.size === 1 ? 'dish' : 'dishes'}</small></div>)}{rest.map((c) => <div key={c}><Stamp cuisine={c} photos={photos} /><b>{c}</b><small>Not yet</small></div>)}</div></main>
    </>
  );
}

export function Trends({ s, person }) {
  const today = dayKey(), d = useDay(s, person), [kg, setKg] = useState('');
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((k) => ({ k, v: totals(d.log.filter((e) => e.date === k)).sum.kcal || 0 }));
  const done = days.filter((x) => x.v && x.k !== today), avg = done.length ? done.reduce((a, x) => a + x.v, 0) / done.length : null, top = Math.max(1, ...days.map((x) => x.v));
  const past = Array.from({ length: 7 }, (_, i) => addDays(today, i - 7)), rev = review({ log: d.log, days: past, goalOf: (x) => dayGoal(d.base, s.feasts[person.id], x), t: d.base });
  const w = d.weights.slice(-12), lo = Math.min(...w.map((x) => x.kg)) - 0.5, hi = Math.max(...w.map((x) => x.kg)) + 0.5;
  const X = (i) => 24 + (i * 296) / Math.max(1, w.length - 1), Y = (v) => 20 + ((hi - v) / (hi - lo)) * 90, v = num(kg);
  const short = (k) => new Date(`${k}T12:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <>
      <Head onBack={null} title="Trends" sub={avg ? `Average ${show(avg, 'kcal')} kcal a day${d.t.hasCalorieGoal ? `, goal ${show(d.t.kcal, 'kcal')}` : ''}.` : 'Your week shows up here as you add food.'} />
      <main>
        <h2>Calories, last 7 days</h2>
        <div className="bars">{days.map((x) => <div key={x.k}><div className="col">{x.v > 0 && show(x.v, 'kcal')}<i style={{ height: (x.v / top) * 92, background: x.k === today ? '#C9A6E3' : undefined }} /></div>{x.k === today ? 'Today' : new Date(`${x.k}T12:00`).toLocaleDateString('en-IN', { weekday: 'short' })}</div>)}</div>
        {rev && <Note><b>Your last 7 days</b><br />{rev.good.join(' ')}<br /><b>Next:</b> {rev.next}</Note>}
        <h2>Weight, kg</h2>
        {w.length > 1 ? <svg viewBox="0 0 344 142" role="img" aria-label={`Weight from ${w[0].kg} kg on ${short(w[0].date)} to ${w.at(-1).kg} kg on ${short(w.at(-1).date)}`}><path d={`M${w.map((x, i) => `${X(i)} ${Y(x.kg)}`).join('L')}`} fill="none" stroke="#5B2A86" strokeWidth="2.5" />{w.map((x, i) => <circle key={x.date + i} cx={X(i)} cy={Y(x.kg)} r="5" fill="#5B2A86" stroke="#fff" strokeWidth="2"><title>{`${short(x.date)}: ${x.kg} kg`}</title></circle>)}<g fontSize="14" fill="#2A1438" fontWeight="700"><text x={X(0)} y={Y(w[0].kg) - 11} textAnchor="middle">{w[0].kg}</text><text x={X(w.length - 1)} y={Y(w.at(-1).kg) - 11} textAnchor="middle">{w.at(-1).kg}</text></g><g fontSize="13" fill="#5D5068"><text x="4" y="138">{short(w[0].date)}</text><text x="340" y="138" textAnchor="end">{short(w.at(-1).date)}</text></g></svg> : <p className="mut" style={{ margin: 0 }}>{w.length ? `${w[0].kg} kg on ${short(w[0].date)}. ` : ''}Two weigh-ins make a line.</p>}
        <form className="between" onSubmit={(e) => { e.preventDefault(); if (v >= 25 && v <= 350) { addWeight(today, v); setKg(''); } }}><label style={{ flex: 1 }}><span className="sr">Today’s weight in kg</span><input className="in" inputMode="decimal" placeholder="Today’s weight, kg" value={kg} onChange={(e) => setKg(e.target.value)} /></label><button className="pill" disabled={!(v >= 25 && v <= 350)}>Save</button></form>
        {d.rep?.weights.length > 0 && <small>Includes body scans from Repwise.</small>}
      </main>
    </>
  );
}
