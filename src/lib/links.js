// Connections to Repwise and medfolio.
//
// Rules: platemark only ever READS the other apps' data and never writes into it. It keeps the few values it
// needs, not a copy of the file. Everything stays on the device.
//   Web:     all three apps live on one origin (m4roon3d.github.io), so their saved data can be read directly.
//   Android: apps can't see each other's storage, so the person picks the app's backup file instead.
const parse = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
const n = (v) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const pad = (x) => String(x).padStart(2, '0');
const localDay = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// ---- Repwise -----------------------------------------------------------------------------------------
function repwisePerson(id, name, profile, scans, logs) {
  const weights = (Array.isArray(scans) ? scans : []).filter((s) => n(s?.metrics?.weightKg) && /^\d{4}-\d{2}-\d{2}$/.test(s.date))
    .map((s) => ({ date: s.date, kg: n(s.metrics.weightKg) })).sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  const days = new Map();
  for (const l of Array.isArray(logs) ? logs : []) {
    if (!n(l?.ts) || !Array.isArray(l.sets)) continue;
    const k = localDay(l.ts), d = days.get(k) || { date: k, title: '', sets: 0 };
    d.title = d.title || l.dayTitle || ''; d.sets += l.sets.length; days.set(k, d);
  }
  return {
    id, name: String(profile?.name || name || 'Me').slice(0, 30),
    heightCm: n(profile?.heightCm), age: n(profile?.age), sex: ['male', 'female'].includes(profile?.sex) ? profile.sex : '',
    profileKg: n(profile?.weightKg), weights,
    workouts: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-60).map((d) => ({ ...d, title: d.title || 'Workout' })),
  };
}
/** `get(key)` returns a raw stored string: from localStorage, or from an automatic backup. */
export function readRepwise(get) {
  const list = parse(get('mf_profiles_v1'), []);
  const ids = [{ id: 'default', name: '' }, ...(Array.isArray(list) ? list : []).filter((p) => p && /^[a-z0-9]{1,16}$/.test(p.id) && p.id !== 'default')];
  const saved = Array.isArray(list) ? list.find((p) => p?.id === 'default') : null;
  if (saved) ids[0].name = saved.name;
  const people = ids.map((p) => {
    const g = (k) => parse(get(p.id === 'default' ? k : k.replace(/^mf_/, `mf_p_${p.id}__`)));
    const profile = g('mf_profile_v1'), scans = g('mf_body_scans_v1'), logs = g('mf_workout_logs_v1');
    return profile || scans || logs ? repwisePerson(p.id, p.name, profile, scans, logs) : null;
  }).filter(Boolean);
  return people.length ? { app: 'repwise', people } : null;
}
// ---- medfolio ----------------------------------------------------------------------------------------
// Only markers that food has something to say about. First match wins, so the order matters.
const MARKERS = [
  ['vitD', /vitamin d|25.?(oh|hydroxy)|cholecalciferol/i], ['b12', /b-?12|cobalamin/i], ['folate', /folate|folic/i],
  ['ferritin', /ferritin/i], ['haemoglobin', /^(ha?emoglobin|hb|hgb)(\s*\(.*\))?$/i], ['hba1c', /a1c|glycated|glycosylated/i],
  ['glucose', /(fasting|random|post.?prandial).*(glucose|sugar)|^glucose/i], ['ldl', /^(serum |direct )?ldl(?!.*ratio)/i],
  ['trig', /^(serum )?triglyceride/i], ['uric', /uric acid/i], ['creatinine', /^(serum )?creatinine(?!.*(ratio|urine))/i],
  ['zinc', /\bzinc\b/i], ['magnesium', /magnesium/i], ['calcium', /^(serum |total )?calcium/i],
];
function medfolioPeople(people, reports) {
  if (!Array.isArray(reports)) return null;
  const names = new Map((Array.isArray(people) ? people : []).map((p) => [p?.id, p?.name]));
  const by = new Map();
  for (const r of reports) {
    if (!r || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) continue;
    const id = r.personId || 'me';
    if (!by.has(id)) by.set(id, []);
    by.get(id).push(r);
  }
  const out = [...by].map(([id, rs]) => {
    rs.sort((a, b) => a.date.localeCompare(b.date) || (a.added || 0) - (b.added || 0));
    const markers = {};
    for (const r of rs) {
      const done = new Set();
      for (const x of Array.isArray(r.results) ? r.results : []) {
        const v = n(x?.value), lo = n(x?.lo), hi = n(x?.hi), m = MARKERS.find(([, re]) => re.test(String(x?.name || '').trim()));
        if (v == null || !m || done.has(m[0]) || (/urine/i.test(`${x.name} ${r.category || ''}`))) continue;
        done.add(m[0]);
        markers[m[0]] = { name: String(x.name).slice(0, 60), value: v, unit: String(x.unit || '').slice(0, 20), date: r.date, status: hi != null && v > hi ? 'high' : lo != null && v < lo ? 'low' : lo == null && hi == null ? 'unknown' : 'ok' };
      }
    }
    return { id, name: String(names.get(id) || (id === 'me' ? 'Me' : 'Family member')).slice(0, 30), markers };
  }).filter((p) => Object.keys(p.markers).length);
  return out.length ? { app: 'medfolio', people: out } : null;
}
export function readMedfolio(get) {
  // Flutter's web storage wraps every string in JSON once more.
  const g = (k) => { const v = parse(get(`flutter.${k}`)); return typeof v === 'string' ? parse(v) : v; };
  return medfolioPeople(g('mf.people.v1'), g('mf.reports.v1'));
}
/** Reads a backup file from either app. Throws a message a person can act on. */
export function readBackupFile(text) {
  const d = parse(text);
  if (!d || typeof d !== 'object') throw new Error('That file isn’t a Repwise or medfolio backup. Export one from the app and pick it here.');
  let r = null;
  if (d.format === 'repwise-snapshot' && d.keys) r = readRepwise((k) => (typeof d.keys[k] === 'string' ? d.keys[k] : null));
  else if (d.schemaVersion && (d.profile || d.workoutLogs)) r = { app: 'repwise', people: [repwisePerson('default', '', d.profile, d.bodyScans, d.workoutLogs)] };
  else if (d.app === 'medfolio') r = medfolioPeople(d.people, d.reports) || { app: 'medfolio', people: [] };
  else throw new Error('That file isn’t a Repwise or medfolio backup. Export one from the app and pick it here.');
  if (!r?.people.length) throw new Error(d.app === 'medfolio' ? 'That medfolio backup has no blood results platemark can use yet.' : 'That Repwise backup is empty.');
  return r;
}
// ---- What it means for food ----------------------------------------------------------------------------
const FOCUS = [
  ['vitD', 'low', 'Vitamin D was low', 'Oily fish, eggs and fortified milk have some, but food alone is rarely enough. Ask your doctor about it.', 'vitD'],
  ['b12', 'low', 'Vitamin B12 was low', 'Fish, eggs, milk, curd and paneer have it. Plants don’t, unless fortified.', 'b12'],
  ['folate', 'low', 'Folate was low', 'Leafy greens, dal, chickpeas, beans and citrus.', 'folate'],
  ['ferritin', 'low', 'Iron stores were low', 'Lentils, red meat, fish and greens, with lemon or citrus in the same meal. Keep tea and coffee away from it.', 'iron'],
  ['haemoglobin', 'low', 'Haemoglobin was low', 'Iron-rich food helps when iron is the cause. Your doctor can check why it’s low.', 'iron'],
  ['hba1c', 'high', 'Average blood sugar was high', 'Whole grains, dal and vegetables first, fewer sweet drinks and refined flour.', 'sugars'],
  ['glucose', 'high', 'Blood sugar was high', 'Whole grains, dal and vegetables first, fewer sweet drinks and refined flour.', 'sugars'],
  ['ldl', 'high', 'LDL cholesterol was high', 'Oats, beans, nuts and olive or mustard oil. Go lighter on butter, ghee and fried food.', 'satFat'],
  ['trig', 'high', 'Triglycerides were high', 'Cut back on sugary drinks, sweets, refined flour and alcohol.', 'sugars'],
  ['uric', 'high', 'Uric acid was high', 'Go easy on beer, sweet drinks, organ meat and shellfish. Drink plenty of water.', null],
  ['creatinine', 'high', 'Creatinine was high', 'Ask your doctor how much protein and salt suits you before following the goals here.', 'sodium'],
  ['zinc', 'low', 'Zinc was low', 'Seeds, nuts, chickpeas, eggs and meat.', 'zinc'],
  ['magnesium', 'low', 'Magnesium was low', 'Nuts, seeds, leafy greens and whole grains.', 'magnesium'],
];
export function foodFocus(markers = {}) {
  return FOCUS.filter(([id, st]) => markers[id]?.status === st).map(([id, , title, text, nutrient]) => ({ id, title, text, nutrient, date: markers[id].date, value: `${markers[id].value} ${markers[id].unit}`.trim() }));
}
const FOOD_WORDS = { Milk: /milk|curd|paneer|butter|ghee/i, Eggs: /egg/i, Fish: /fish/i, Meat: /meat/i, Nuts: /nuts/i, Shellfish: /shellfish/i };
/** Foods in a tip that this person avoids, so the tip can say to skip them. */
export const avoidedIn = (text, avoid = []) => avoid.filter((a) => FOOD_WORDS[a]?.test(text)).map((a) => a.toLowerCase());
export const latestWeight = (p) => p?.weights?.at(-1)?.kg ?? p?.profileKg ?? null;
/** Two or more workouts a week, on average, over the last four weeks. */
export function trainsRegularly(p, today) {
  const from = new Date(`${today}T12:00:00`).getTime() - 28 * 864e5;
  return (p?.workouts || []).filter((w) => new Date(`${w.date}T12:00:00`).getTime() > from && w.date <= today).length >= 8;
}
