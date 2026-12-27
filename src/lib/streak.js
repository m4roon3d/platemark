// A logging streak that is kind: one missed day never breaks it, and nothing is lost or bought back.
import { addDays } from './nutrition';

/**
 * `days` is the set of dates with at least one food logged. The run counts logged days going back from
 * today (or from yesterday, when today is still empty) and ends only at two missed days in a row.
 */
export function streak(days, today) {
  const has = (d) => days.has(d);
  let d = has(today) ? today : addDays(today, -1), run = 0, gap = 0;
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
    if (has(d)) { run++; gap = 0; } else if (++gap >= 2) break;
  }
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((k) => ({ date: k, logged: has(k) }));
  return { run, week, thisWeek: week.filter((x) => x.logged).length };
}
export const loggedDays = (log, pid) => new Set(log.filter((e) => e.pid === pid).map((e) => e.date));
