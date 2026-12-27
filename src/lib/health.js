// Steps and workouts from Health Connect, in the Android app only. Read-only: platemark never writes there.
// Code does the sums. Only half of a recorded workout's calories is added to the day's goal, capped,
// because the activity level already allows for an ordinary day and watches tend to overcount.
import { addDays, dayKey } from './nutrition';
import { get, saveHealth } from './store';
const native = () => typeof window !== 'undefined' && !!window.Capacitor?.isNativePlatform?.();

const plugin = () => import('@capgo/capacitor-health');
const READ = ['steps', 'workouts', 'calories'];
const words = (t) => String(t || 'workout').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/** Turns the plugin's answers into { date: { steps, workouts } }. */
export function healthDays(stepBuckets = [], workouts = []) {
  const days = {};
  const day = (d) => (days[d] ??= { steps: null, workouts: [] });
  for (const b of stepBuckets) { const v = Number(b?.value); if (b?.startDate && Number.isFinite(v) && v >= 0) day(dayKey(new Date(b.startDate))).steps = Math.round(v); }
  for (const w of workouts) {
    if (!w?.startDate) continue;
    const minutes = Math.round((Number(w.duration) || (new Date(w.endDate) - new Date(w.startDate)) / 1000 || 0) / 60);
    day(dayKey(new Date(w.startDate))).workouts.push({ title: words(w.workoutType === 'other' ? 'workout' : w.workoutType), minutes, kcal: Number(w.totalEnergyBurned) > 0 ? Math.round(w.totalEnergyBurned) : null });
  }
  return days;
}
/** Calories added to a day's goal for its recorded workouts: half of what was burned, at most 400. */
export const workoutBonus = (day) => Math.min(400, Math.round(((day?.workouts || []).reduce((n, w) => n + (w.kcal || 0), 0) / 2) / 10) * 10);
/** The activity level the last 14 days of steps point to, when at least 7 of them have steps. */
export function activityFromSteps(days = {}, today = dayKey()) {
  const vals = Array.from({ length: 14 }, (_, i) => days[addDays(today, -1 - i)]?.steps).filter((v) => v != null && v > 0);
  if (vals.length < 7) return null;
  const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  return { avg, level: avg < 5000 ? 0 : avg < 10000 ? 1 : 2 };
}
/** Two or more recorded workouts a week, over the last four weeks. */
export const trainsByHealth = (days = {}, today = dayKey()) => Array.from({ length: 28 }, (_, i) => days[addDays(today, -i)]?.workouts?.length || 0).reduce((a, b) => a + b, 0) >= 8;

export async function healthAvailable() {
  if (!native()) return { ok: false, why: 'web' };
  try { const { Health } = await plugin(), r = await Health.isAvailable(); return { ok: !!r.available, why: r.reason || '' }; } catch { return { ok: false, why: 'error' }; }
}
/** Asks Health Connect for read access. Answers true when steps can be read. */
export async function askHealth() {
  const { Health } = await plugin(), r = await Health.requestAuthorization({ read: READ, write: [] });
  return (r.readAuthorized || []).includes('steps');
}
/** Reads the last 30 days. */
export async function readHealth(today = dayKey()) {
  const { Health } = await plugin(), from = new Date(`${addDays(today, -29)}T00:00:00`).toISOString(), to = new Date().toISOString();
  const [steps, work] = await Promise.all([
    Health.queryAggregated({ dataType: 'steps', startDate: from, endDate: to, bucket: 'day', aggregation: 'sum' }).catch(() => ({ samples: [] })),
    Health.queryWorkouts({ startDate: from, endDate: to, limit: 100 }).catch(() => ({ workouts: [] })),
  ]);
  return healthDays(steps.samples, work.workouts);
}
export async function openHealthSettings() { const { Health } = await plugin(); return Health.openHealthConnectSettings(); }
/** Reads again when connected. Quietly does nothing when Health Connect can't be reached. */
export async function syncHealth() {
  const h = get().health;
  if (!h || !native()) return;
  try { const days = await readHealth(); saveHealth({ ...get().health, days, at: new Date().toISOString() }); } catch { /* read next time */ }
}
