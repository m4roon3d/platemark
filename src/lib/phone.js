// The parts that only exist inside the Android app: notifications, and links that open the app.
import { get, set, subscribe } from './store';
import { anyOn, upcoming } from './reminders';
import { codeIn } from './share';
import { go } from '../ui';
export const native = () => !!window.Capacitor?.isNativePlatform?.();
// Always unpack { LocalNotifications } from this. A Capacitor plugin must never be what a promise resolves to:
// it answers to every method name, "then" included, so awaiting one waits for ever.
const plugin = () => import('@capacitor/local-notifications');
export async function askToNotify() { const { LocalNotifications: L } = await plugin(); return (await L.requestPermissions()).display === 'granted'; }
export async function canNotify() { const { LocalNotifications: L } = await plugin(); return (await L.checkPermissions()).display === 'granted'; }
let queue = Promise.resolve(), timer, last = '';
async function apply() {
  const s = get(), list = upcoming(s), now = JSON.stringify(list.map((n) => [+n.at, n.title, n.body]));
  if (now === last) return;
  const { LocalNotifications: L } = await plugin(), { notifications } = await L.getPending();
  if (notifications.length) await L.cancel({ notifications: notifications.map((n) => ({ id: n.id })) });
  // Checked only when there's something to send, so nobody is asked for a permission they don't need.
  if (list.length && await canNotify()) await L.schedule({ notifications: list.map(({ at, ...n }) => ({ ...n, schedule: { at, allowWhileIdle: true }, isExactNotification: false, autoCancel: true })) });
  last = now;
}
export const syncReminders = () => { queue = queue.then(apply).catch(() => { last = ''; }); return queue; };
export function startPhone() {
  if (!native()) return;
  const soon = () => { clearTimeout(timer); timer = setTimeout(syncReminders, 300); };
  subscribe(soon); if (get().people.some(anyOn)) soon();
  const open = (url) => { const c = codeIn(url || ''); if (c) go(`get/${c}`); };
  import('@capacitor/app').then(({ App }) => { App.addListener('appUrlOpen', (e) => open(e.url)); App.getLaunchUrl().then((r) => open(r?.url)); App.addListener('resume', () => { last = ''; if (get().people.some(anyOn)) soon(); }); }).catch(() => {});
  plugin().then(({ LocalNotifications: L }) => L.addListener('localNotificationActionPerformed', ({ notification: { extra } }) => { if (get().people.some((p) => p.id === extra?.pid)) set(() => ({ active: extra.pid })); go(extra?.route === 'add' ? 'add' : ''); })).catch(() => {});
}
export async function shareText(text) {
  try {
    if (native()) { await (await import('@capacitor/share')).Share.share({ text }); return ''; }
    if (navigator.share) { await navigator.share({ text }); return ''; }
  } catch (e) { if (e?.name === 'AbortError' || /cancel/i.test(e?.message || '')) return ''; }
  try { await navigator.clipboard.writeText(text); return 'Copied. Paste it into a message.'; } catch { return 'Sharing isn’t available in this browser.'; }
}
