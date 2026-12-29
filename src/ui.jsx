import React from 'react';
import { ART } from './lib/art';
import { CUTLERY } from './lib/brand';
import { artFor, CUISINE_ART, FOODS } from './lib/foods';
import { stockFor } from './lib/photos';

export const go = (r, replace) => { if (replace) location.replace(`#/${r}`); else location.hash = `/${r}`; };
export const afterSetup = { to: '' }; // where a new person was headed, such as a shared recipe
export const back = () => (history.length > 1 ? history.back() : go(''));
const raw = (h) => ({ dangerouslySetInnerHTML: { __html: h } }); // only ever our own artwork
export const Art = ({ html, className, label }) => <span className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...raw(html)} />;
export const Dish = ({ kind, size = 46 }) => <svg className="dish" aria-hidden="true" width={size} height={size} viewBox="0 0 100 100" {...raw(ART[kind] || ART.mezze)} />;
const known = new Map(FOODS.map((f) => [f.name, f.art]));
const packArt = (e) => (e.liquid || /juice|drink|cola|soda|water|\bmilk\b|smoothie/i.test(e.name) ? 'bottle' : /spread|nutella|jam|honey|butter|pickle|sauce|chutney|mayo|pesto|marmalade/i.test(e.name) ? 'jar' : 'packet');
export const artOf = (e) => known.get(e.name) || (['barcode', 'label'].includes(e.source) ? packArt(e) : e.art || artFor(e.cuisine));

const TOOL = { Japanese: 'chopsticks', Chinese: 'chopsticks', Korean: 'chopsticks', Vietnamese: 'chopsticks', Indian: 'spoon', Thai: 'spoon', Spanish: 'spoon', Greek: 'skewer', Lebanese: 'skewer', American: 'knife', French: 'knife' };
const TINT = { chopsticks: '#F2C7B8', spoon: '#CFE3C4', skewer: '#D9CDE6', knife: '#F6D9A0', fork: '#F7B917' };
/** A passport badge: the platemark "p" with this cuisine's cutlery and dish. Grey and empty until earned. */
export function Badge({ cuisine, earned, size = 92 }) {
  const t = TOOL[cuisine] || 'fork', c = CUTLERY[t], ink = earned ? '#2A1438' : '#A9B4BC';
  const art = ART[CUISINE_ART[cuisine] || 'mezze'], q = 0.93, w = c.cx + 51;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 200 200">
      <rect width="200" height="200" rx="46" fill={earned ? TINT[t] : '#EEF2F5'} />
      <g transform={`translate(${100 - (w * q) / 2} ${100 - (143 * q) / 2 + 2}) scale(${q})`}>
        <g {...raw(c.svg.replaceAll('#2A1438', ink))} />
        <circle cx={c.cx} cy="50" r="51" fill={ink} /><circle cx={c.cx} cy="50" r="33" fill="#fff" />
        {earned && <g transform={`translate(${c.cx - 29} 21) scale(.58)`} {...raw(art)} />}
      </g>
    </svg>
  );
}
export const Icon = ({ d, size = 24, w = 2 }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
export const I = {
  spark: 'M11 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM18 15v5M15.500 17.500h5',
  back: 'M13 4l-7 7 7 7', user: 'M11 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 20c1-5 4-7 8-7s7 2 8 7', scan: 'M2 7V4a2 2 0 0 1 2-2h3M15 2h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M7 20H4a2 2 0 0 1-2-2v-3M15 11a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  photo: 'M4 6h3l1-3h6l1 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM14.500 12.500a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z', code: 'M3 4v14M7 4v14M10 4v14M15 4v14M19 4v14', menu: 'M4 2h14v18H4zM8 7h6M8 11h6M8 15h3', say: 'M11 2a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zM4 10a7 7 0 0 0 14 0M11 17v3', x: 'M5 5l12 12M17 5L5 17',
};
export const Head = ({ title, sub, onBack = back, right, children }) => (
  <header className="head">
    {onBack && <div className="bar"><button className="icon" aria-label="Back" onClick={onBack}><Icon d={I.back} w={2.6} /></button>{right}</div>}
    <h1>{title}</h1>{sub && <p>{sub}</p>}{children}
  </header>
);
export const Seg = ({ options, value, onChange, label }) => (
  <div className="seg" role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div>
);
export const Chips = ({ options, value, onChange }) => <div className="chips">{options.map((o) => { const on = value.includes(o); return <button key={o} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}>{o}</button>; })}</div>;
export const Stepper = ({ value, unit, onChange, step = 0.5, name }) => (
  <div className="step"><button type="button" aria-label={`Less ${name}`} onClick={() => onChange(Math.max(0, +(value - step).toFixed(2)))}>−</button><span><b>{value}</b>{unit}</span><button type="button" aria-label={`More ${name}`} onClick={() => onChange(+(value + step).toFixed(2))}>+</button></div>
);
export const Bar = ({ value, goal, max }) => <div className="track"><div style={{ width: `${Math.min(100, ((value || 0) / goal) * 100)}%`, background: max ? (value > goal ? '#9C3B22' : '#5D5068') : '#2E7D4F' }} /></div>;
export const Note = ({ children, tone = '' }) => <div className={`note ${tone}`}>{children}</div>;
/** A food's picture: its stock photo when photos are on and one fits, otherwise the drawn dish. */
export function Thumb({ e, photos, size = 42, shape = 'round' }) {
  const p = photos ? stockFor(e) : null;
  if (!p) return <Dish kind={artOf(e)} size={size} />;
  return <img className={`thumb ${shape}`} src={p.src} alt="" width={size} height={size} loading="lazy" />;
}
