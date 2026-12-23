// Reminders. Each one is scheduled for the next 7 days only and refreshed whenever the app is used, so a meal
// that's already logged stays quiet, and the nudges stop by themselves if the app is left alone for a week.
import { addDays, dayKey, MEALS } from './nutrition';
export const DEFAULTS = { breakfast: '09:30', lunch: '14:00', snack: '18:00', dinner: '21:00' };
export const WATER = ['10:30', '12:30', '15:30', '17:30'], GLASSES = 8, DAYS = 7;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export function settings(person) {
  const r = person?.remind || {};
  return { meals: Object.fromEntries(Object.keys(MEALS).map((m) => [m, { on: !!r[m]?.on, at: TIME.test(r[m]?.at) ? r[m].at : DEFAULTS[m] }])), water: !!r.water };
}
export const anyOn = (person) => { const s = settings(person); return s.water || Object.values(s.meals).some((m) => m.on); };
const when = (date, hm) => { const [y, m, d] = date.split('-').map(Number), [h, n] = hm.split(':').map(Number); return new Date(y, m - 1, d, h, n); };
/** Everything to schedule from `now`, soonest first. The words never mention food eaten, weight or goals: a lock screen is public. */
export function upcoming(s, now = new Date(), max = 200) {
  const today = dayKey(now), out = [];
  for (const p of s.people) {
    const set = settings(p), title = s.people.length > 1 ? `platemark, for ${p.name}` : 'platemark';
    for (let i = 0; i < DAYS; i++) {
      const date = addDays(today, i);
      for (const [m, v] of Object.entries(set.meals)) if (v.on && !s.log.some((e) => e.pid === p.id && e.date === date && e.meal === m)) out.push({ at: when(date, v.at), title, body: `Had ${m === 'snack' ? 'a snack' : m}? Add it while you remember.`, extra: { pid: p.id, route: 'add' } });
      if (set.water && (s.water[p.id]?.[date] || 0) < GLASSES) for (const t of WATER) out.push({ at: when(date, t), title, body: 'Time for a glass of water.', extra: { pid: p.id, route: '' } });
    }
  }
  return out.filter((n) => n.at > now).sort((a, b) => a.at - b.at).slice(0, max).map((n, i) => ({ id: i + 1, ...n }));
}
/** For the web app, which can't send notifications while closed: daily events for the phone's own calendar. */
export function calendarFile(person, now = new Date()) {
  const s = settings(person), day = dayKey(now).replaceAll('-', '');
  const ev = [...Object.entries(s.meals).filter(([, v]) => v.on).map(([m, v]) => [m, v.at, `Add ${m === 'snack' ? 'your snack' : m} to platemark`]), ...(s.water ? WATER.map((t, i) => [`water${i}`, t, 'Glass of water']) : [])];
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//platemark//reminders//EN', ...ev.flatMap(([id, t, text]) => ['BEGIN:VEVENT', `UID:${id}-${person.id}@platemark`, `DTSTAMP:${stamp}`, `DTSTART:${day}T${t.replace(':', '')}00`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', 'TRANSP:TRANSPARENT', `SUMMARY:${text}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}
