import React, { useRef, useState } from 'react';
import { LOCKUP } from '../lib/brand';
import { readBackupFile, readMedfolio, readRepwise } from '../lib/links';
import { show } from '../lib/nutrition';
import { useDay } from './Main';
import { testKey } from '../lib/online';
import { anyOn } from '../lib/reminders';
import { aiKey, dropLink, exportJson, importJson, linked, removePerson, saveAiKey, saveLink, set, updatePerson } from '../lib/store';
import { Art, back, go, Head, Note } from '../ui';

const native = () => !!window.Capacitor?.isNativePlatform?.();
const local = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export async function download(name, text, type = 'application/json') {
  if (native()) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const f = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    return Share.share({ title: name, files: [f.uri] }).catch(() => {});
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const Row = ({ t, v, onClick }) => <button className="row" onClick={onClick}><b className="grow">{t}</b><span className="mut">{v}</span></button>;

export function You({ s, person }) {
  const { t } = useDay(s, person), file = useRef(), [msg, setMsg] = useState(''), [sure, setSure] = useState(false);
  const restore = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { importJson(await f.text()); setMsg('Backup restored.'); } catch (x) { setMsg(x.message); } };
  const on = ['repwise', 'medfolio'].filter((a) => linked(s, person, a));
  return (
    <>
      <Head title={person.name} sub={t.hasCalorieGoal ? `${show(t.kcal, 'kcal')} kcal a day.` : 'Keeping track, no calorie goal.'} />
      <main>
        <div className="list">
          <Row t="Details and goal" v="Change" onClick={() => go(`setup/${person.id}`)} />
          <Row t="Repwise and medfolio" v={on.length ? on.map((a) => APPS[a].name).join(' and ') : 'Not connected'} onClick={() => go('connections')} />
          <Row t="My recipes" v={s.recipes.length || 'None yet'} onClick={() => go('recipes')} />
          <Row t="Reminders" v={anyOn(person) ? 'On' : 'Off'} onClick={() => go('reminders')} />
          <Row t="Gemini key" v={aiKey() ? 'Added' : 'Not added'} onClick={() => go('key')} />
        </div>
        <button className="row" onClick={() => go('sources')}><b className="grow">About the food database</b><span className="mut">Sources</span></button>
        <h2>People on this device</h2>
        <div className="chips">{s.people.map((p) => <button key={p.id} aria-pressed={p.id === person.id} onClick={() => set(() => ({ active: p.id }))}>{p.name}</button>)}{s.people.length < 8 && <button onClick={() => go('setup/new')}>Add someone</button>}</div>
        <h2>Your data</h2>
        <p className="mut" style={{ margin: 0 }}>Everything is stored on this device only. Keep a backup somewhere safe.</p>
        <button className="btn alt" onClick={() => download(`platemark-backup-${new Date().toISOString().slice(0, 10)}.json`, exportJson())}>Download a backup</button>
        <button className="btn alt" onClick={() => file.current.click()}>Restore a backup</button><input ref={file} hidden type="file" accept=".json,application/json" onChange={restore} aria-label="Backup file" />
        {msg && <Note><span role="status">{msg}</span></Note>}
        {sure ? <Note tone="bad"><b>Remove {person.name} and all their food?</b> This can’t be undone.<div className="chips" style={{ marginTop: 8 }}><button onClick={() => { removePerson(person.id); go('', true); }}>Remove</button><button onClick={() => setSure(false)}>Keep</button></div></Note> : <button className="link danger" onClick={() => setSure(true)}>Remove {person.name}</button>}
        <Art className="logo" html={LOCKUP} label="platemark" />
      </main>
    </>
  );
}

export function Key({ s }) {
  const [k, setK] = useState(''), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false), has = aiKey(), [, again] = useState(0);
  const rep = !native() && local('mf_byok_gemini_api_key');
  const save = async (key) => { setBusy(true); setMsg(null); try { await testKey(key); saveAiKey(key); setK(''); setMsg(['', 'Your key works and is saved on this device.']); } catch (e) { setMsg(['bad', e.message]); } setBusy(false); };
  return (
    <>
      <Head title="Your Gemini key" sub="It pays for reading photos, menus and descriptions." />
      <main>
        {has ? <Note><b>Key added,</b> ending in {has.slice(-4)}. Used {s.ai.calls} {s.ai.calls === 1 ? 'time' : 'times'} on this device, {show(s.ai.in + s.ai.out, 'kcal')} tokens in all.<br /><button className="link danger" onClick={() => { saveAiKey(''); again((n) => n + 1); }}>Remove key</button></Note>
          : <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}><li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a> and sign in.</li><li>Create an API key and copy it.</li><li>Paste it here.</li></ol>}
        <form style={{ display: 'grid', gap: 10 }} onSubmit={(e) => { e.preventDefault(); save(k); }}><label className="f">{has ? 'Replace it with' : 'API key'}<input type="password" autoComplete="off" spellCheck="false" value={k} onChange={(e) => setK(e.target.value.trim())} /></label><button className="btn" disabled={busy || k.length < 20}>{busy ? 'Testing it' : 'Test and save'}</button></form>
        {rep && rep !== has && <button className="btn alt" disabled={busy} onClick={() => save(rep)}>Use the key from Repwise</button>}
        {msg && <Note tone={msg[0]}><span role="status">{msg[1]}</span></Note>}
        <Note tone="warm"><b>Free or paid?</b> On Google’s free tier, what you send can be used to improve their products. With billing turned on, it isn’t. Google sets the price, and you can cap your spending in Google Cloud.</Note>
        <small>The key is kept on this device and sent only to Google. It isn’t in your backups. Anyone who can unlock this device could find it, so don’t save it on a shared computer. Your medfolio results are never sent to Gemini. If you switch on food hints under What should I eat, it gets a phrase such as “favour iron-rich food”, with no numbers.</small>
      </main>
    </>
  );
}

const APPS = { repwise: { name: 'Repwise', read: readRepwise, gives: 'Weight, body scans and workouts. Your protein goal rises when you train regularly.', how: 'In Repwise, open Settings and export your data. Then pick that file here.' }, medfolio: { name: 'medfolio', read: readMedfolio, gives: 'Vitamin, iron, sugar and cholesterol results, turned into food tips.', how: 'In medfolio, open Settings and export a backup. Then pick that file here.' } };
export function Connections({ s, person }) {
  const [msg, setMsg] = useState({}), file = useRef();
  const say = (a, t, tone = '') => setMsg({ [a]: [t, tone] });
  const take = (r) => { saveLink(r.app, r); if (r.people.length === 1 && s.people.length === 1) updatePerson(person.id, { link: { ...person.link, [r.app]: r.people[0].id } }); say(r.app, 'Up to date.'); };
  const here = (a) => { const r = APPS[a].read(local); if (r) take(r); else say(a, `No ${APPS[a].name} data in this browser. Open it here first, or pick a backup file.`, 'warm'); };
  const pick = async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { take(readBackupFile(await f.text())); } catch (x) { say('file', x.message, 'bad'); } };
  return (
    <>
      <Head title="Repwise and medfolio" sub="platemark reads what it needs and never changes anything in them." />
      <main>
        {Object.entries(APPS).map(([a, x]) => { const l = s.links[a], who = person.link?.[a]; return (
          <section key={a} style={{ display: 'grid', gap: 10, paddingBottom: 14, borderBottom: '1px solid #DDE3E8' }}>
            <h2>{x.name}</h2><span>{x.gives}</span>
            {l && <><b style={{ fontWeight: 600 }}>Who is {person.name} in {x.name}?</b><div className="chips">{l.people.map((p) => <button key={p.id} aria-pressed={who === p.id} onClick={() => updatePerson(person.id, { link: { ...person.link, [a]: who === p.id ? undefined : p.id } })}>{p.name}</button>)}</div><small>Last read {new Date(l.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}.</small></>}
            {!native() && <button className="btn alt" onClick={() => here(a)}>{l ? `Read ${x.name} again` : `Connect ${x.name} in this browser`}</button>}
            <small>{native() ? x.how : `On another device? ${x.how}`}</small>
            {msg[a] && <Note tone={msg[a][1]}><span role="status">{msg[a][0]}</span></Note>}
            {l && <button className="link danger" style={{ justifySelf: 'start' }} onClick={() => dropLink(a)}>Disconnect {x.name}</button>}
          </section>); })}
        <button className="btn" onClick={() => file.current.click()}>Pick a backup file</button><input ref={file} hidden type="file" accept=".json,application/json" onChange={pick} aria-label="Repwise or medfolio backup" />
        {msg.file && <Note tone="bad"><span role="alert">{msg.file[0]}</span></Note>}
      </main>
    </>
  );
}

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
export function Sources() {
  return (
    <>
      <Head title="Where the numbers come from" sub="About 10,000 foods, stored on your device." />
      <main>
        <p style={{ margin: 0 }}><b>USDA FoodData Central.</b> Basic foods from Standard Reference 28, and prepared dishes from the FNDDS 2019–2020 food survey. U.S. Department of Agriculture, Agricultural Research Service. <Out href="https://fdc.nal.usda.gov">fdc.nal.usda.gov</Out>. Public domain.</p>
        <p style={{ margin: 0 }}><b>Indian Nutrient Databank.</b> About 780 Indian recipes. Vijayakumar A, Dubasi HB, Awasthi A, Jaacks LM. Development of an Indian Food Composition Database. Curr Dev Nutr 2024;8(7):103790. <Out href="https://pmc.ncbi.nlm.nih.gov/articles/PMC11277795">Read the paper</Out>. Used under <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY</Out>, with changes: it counts the whole pan of frying oil as eaten, so we replaced that with the amount food soaks up. We also allowed for water lost in cooking, and left out entries that didn’t add up.</p>
        <p style={{ margin: 0 }}><b>Our recipes.</b> About 150 dishes the others don’t cover, such as bisi bele bath and laksa. We wrote a typical recipe for each and added up USDA values. They haven’t been tested in a lab.</p>
        <p style={{ margin: 0 }}><b>Packaged foods.</b> <Out href="https://world.openfoodfacts.org">Open Food Facts</Out>, looked up online. Anyone can edit it. Open Database License.</p>
        <p style={{ margin: 0 }}><b>Gemini.</b> Only for a dish that none of these have. Those are marked as an AI estimate.</p>
        <Note><b>How exact is it?</b> No database knows how much oil went into your dinner, so treat a dish as a good estimate. Your own recipes, weighed, are the most accurate. Blank values are unknown, not zero.</Note>
      </main>
    </>
  );
}
