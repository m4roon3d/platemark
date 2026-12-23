// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
const L = { pending: [], ok: true, checkExactNotificationSetting: async () => ({ exact_alarm: L.exact ? 'granted' : 'denied' }), checkPermissions: async () => ({ display: L.ok ? 'granted' : 'denied' }), getPending: async () => ({ notifications: L.pending }), cancel: vi.fn(async ({ notifications: n }) => { L.pending = L.pending.filter((p) => !n.some((x) => x.id === p.id)); }), schedule: vi.fn(async ({ notifications: n }) => { L.pending.push(...n); }) };
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: new Proxy(L, { get: (o, k) => (k in o ? o[k] : () => Promise.reject(new Error(`${String(k)} is not implemented`))) }) })); // like the real one, answers to any name
it('replaces, quietens and clears scheduled reminders', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 12) });
  const { syncReminders } = await import('../lib/phone'), { addEntries, addPerson, updatePerson } = await import('../lib/store');
  const id = addPerson({ name: 'A', remind: { lunch: { on: true, at: '14:00' } } });
  await syncReminders(); expect(L.pending).toHaveLength(7); expect(L.pending.every((n) => n.isExactNotification === false && n.schedule.at > new Date())).toBe(true);
  await syncReminders(); expect(L.schedule).toHaveBeenCalledTimes(1);
  addEntries([{ name: 'Dal', unit: 'katori', qty: 1, per: { kcal: 150 } }], { meal: 'lunch' }); await syncReminders(); expect(L.pending).toHaveLength(6);
  L.exact = true; await syncReminders(); expect(L.pending.every((n) => n.isExactNotification)).toBe(true); expect(L.pending).toHaveLength(6);
  updatePerson(id, { remind: {} }); await syncReminders(); expect(L.pending).toHaveLength(0);
  L.ok = false; updatePerson(id, { remind: { water: true } }); await syncReminders(); expect(L.pending).toHaveLength(0);
});
