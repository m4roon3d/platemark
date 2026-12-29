import React, { useEffect, useState } from 'react';
import { get, saveFailed, useStore } from './lib/store';
import { afterSetup, go, I, Icon } from './ui';
import Setup from './screens/Setup';
import { Nutrients, Passport, Today, Trends } from './screens/Main';
import { Add, Barcode, Check, Menu, Product, Scan } from './screens/Log';
import { Ideas, Plan, Recipe, Recipes, Shopping } from './screens/Plan';
import { Chef } from './screens/Chef';
import { Get, Reminders } from './screens/Share';
import { Connections, HealthLink, Key, Look, Sources, Ware, You } from './screens/You';

const TABS = [['', 'Today'], ['plan', 'Plan'], ['scan', 'Scan'], ['passport', 'Passport'], ['trends', 'Trends']];
const SCREENS = { look: Look, ware: Ware, health: HealthLink, '': Today, passport: Passport, trends: Trends, you: You, nutrients: Nutrients, add: Add, scan: Scan, barcode: Barcode, product: Product, check: Check, menu: Menu, connections: Connections, key: Key, setup: Setup, plan: Plan, recipes: Recipes, recipe: Recipe, shopping: Shopping, ideas: Ideas, get: Get, reminders: Reminders, sources: Sources, chef: Chef };
const read = () => { const [name, arg] = location.hash.replace(/^#\/?/, '').split('/'); return { name: SCREENS[name] ? name : '', arg }; };

export default function App() {
  const s = useStore();
  const [r, setR] = useState(read);
  useEffect(() => { const f = () => { setR(read()); window.scrollTo(0, 0); }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const [joining, setJoining] = useState(false);
  const bar = { classic: '#F7B917', thali: '#FBF6EC', passport: '#2A1438', ledger: s.look?.dark ? '#17101C' : '#FFFFFF' }[s.look?.theme] || '#F7B917';
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', bar); }, [bar]);
  if (!s.people.length && r.name === 'get' && !joining) return <div className="app"><Get key={r.arg} arg={r.arg} s={s} onSetup={() => { afterSetup.to = `get/${r.arg}`; setJoining(true); }} /></div>;
  if (!s.people.length) return <div className="app"><Setup first /></div>;
  const S = SCREENS[r.name], tab = TABS.some(([k]) => k === r.name && k !== 'scan');
  return (
    <div className="app" key={s.active} data-look={s.look?.theme || 'classic'} data-dark={s.look?.theme === 'ledger' && s.look?.dark ? '' : undefined}>
      {saveFailed() && <div className="note bad" role="alert">This device’s storage is full or blocked, so changes aren’t being saved. Download a backup from You.</div>}
      <S key={r.name + (r.arg || '')} arg={r.arg} person={get().people.find((p) => p.id === s.active)} s={s} />
      {tab && <nav className="nav" aria-label="Main">{TABS.map(([k, t]) => (k === 'scan' ? <button key={k} className="go" aria-label="Scan food" onClick={() => go('scan')}><Icon d={I.scan} size={28} /></button> : <button key={k} aria-current={k === r.name ? 'page' : undefined} onClick={() => go(k)}>{t}</button>))}</nav>}
    </div>
  );
}
