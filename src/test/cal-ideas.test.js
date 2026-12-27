import { describe, expect, it } from 'vitest';
import { mealItems, mealKcal, repeatable } from '../lib/again';
import { activityFromSteps, healthDays, trainsByHealth, workoutBonus } from '../lib/health';
import { ownPortions, WARE, wareOf } from '../lib/portion';
import { loggedDays, streak } from '../lib/streak';
import { clean, cleanMeal, exportJson } from '../lib/store';

const per = (kcal) => ({ kcal, protein: 5 });
const e = (date, meal, name, kcal = 100, pid = 'a') => ({ id: `${date}${meal}${name}`, pid, date, meal, name, unit: 'piece', qty: 2, per: per(kcal) });

describe('log again', () => {
  const log = [e('2026-12-26', 'breakfast', 'Idli'), e('2026-12-26', 'breakfast', 'Sambar', 80), e('2026-12-26', 'lunch', 'Rice'), e('2026-12-27', 'lunch', 'Curd rice'), e('2026-12-26', 'dinner', 'Dosa', 100, 'b')];
  it('offers yesterday’s meals that aren’t logged today, for this person only', () => {
    const r = repeatable(log, 'a', '2026-12-27');
    expect(r.map((x) => x.meal)).toEqual(['breakfast']);
    expect(r[0].items.map((i) => i.name)).toEqual(['Idli', 'Sambar']);
    expect(r[0].kcal).toBe(360);
    expect(r[0].items[0]).not.toHaveProperty('id');
  });
  it('keeps saved meals clean, and drops broken ones', () => {
    const m = cleanMeal({ id: 'x', name: 'Weekday breakfast', items: [{ name: 'Idli', unit: 'piece', qty: 3, per: per(60) }, { name: 'Bad', qty: 0, per: per(1) }, { name: 'No kcal', qty: 1, per: {} }] });
    expect(m.items).toHaveLength(1); expect(mealKcal(m)).toBe(180); expect(mealItems(m)[0].maybe).toEqual([]);
    expect(cleanMeal({ id: 'y', name: 'Empty', items: [] })).toBeNull();
    expect(clean({ people: [{ id: 'a', name: 'A' }], meals: [m, { id: 'z' }] }).meals).toHaveLength(1);
  });
});

describe('streak', () => {
  it('forgives one missed day and ends at two', () => {
    const days = new Set(['2026-12-27', '2026-12-26', '2026-12-24', '2026-12-23', '2026-12-20']);
    const r = streak(days, '2026-12-27');
    expect(r.run).toBe(4); expect(r.thisWeek).toBe(4); expect(r.week).toHaveLength(7); expect(r.week.at(-1)).toEqual({ date: '2026-12-27', logged: true });
  });
  it('counts from yesterday while today is still empty', () => expect(streak(new Set(['2026-12-26', '2026-12-25']), '2026-12-27').run).toBe(2));
  it('is zero with nothing logged lately', () => expect(streak(new Set(['2026-12-01']), '2026-12-27').run).toBe(0));
  it('reads one person’s days', () => expect([...loggedDays([e('2026-12-01', 'lunch', 'x'), e('2026-12-02', 'lunch', 'x', 1, 'b')], 'a')]).toEqual(['2026-12-01']));
});

describe('own portions', () => {
  it('uses this person’s katori and glass', () => {
    const w = wareOf({ ware: { katoriMl: 200 } });
    expect(w).toEqual({ ...WARE, katoriMl: 200 });
    expect(ownPortions({ unit: 'katori', grams: 150 }, w).map((o) => o.qty)).toEqual([0.67, 1.33, 2, 2.67]);
    expect(ownPortions({ unit: 'glass', grams: 250 }, w)[1]).toEqual({ label: '1 glass', qty: 1 });
  });
  it('leaves pieces and unknown weights alone', () => { expect(ownPortions({ unit: 'piece', grams: 40 }, WARE)).toBeNull(); expect(ownPortions({ unit: 'bowl', grams: null }, WARE)).toBeNull(); });
});

describe('Health Connect', () => {
  const days = healthDays(
    [{ startDate: new Date(2026, 11, 26).toISOString(), value: 8123.4 }, { startDate: new Date(2026, 11, 27).toISOString(), value: 2000 }, { startDate: 'x', value: -1 }],
    [{ workoutType: 'strengthTraining', duration: 3600, totalEnergyBurned: 310, startDate: new Date(2026, 11, 26, 7).toISOString() }, { workoutType: 'other', duration: 1200, startDate: new Date(2026, 11, 26, 18).toISOString() }]);
  it('turns samples into days', () => {
    expect(days['2026-12-26']).toEqual({ steps: 8123, workouts: [{ title: 'Strength training', minutes: 60, kcal: 310 }, { title: 'Workout', minutes: 20, kcal: null }] });
    expect(days['2026-12-27'].steps).toBe(2000);
  });
  it('adds half a workout’s calories to the goal, capped at 400', () => {
    expect(workoutBonus(days['2026-12-26'])).toBe(160);
    expect(workoutBonus({ workouts: [{ kcal: 1500 }] })).toBe(400);
    expect(workoutBonus(undefined)).toBe(0);
  });
  it('suggests an activity level only with a week of steps', () => {
    const d = (n, steps) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`2026-12-${String(26 - i).padStart(2, '0')}`, { steps, workouts: [] }]));
    expect(activityFromSteps(d(6, 12000), '2026-12-27')).toBeNull();
    expect(activityFromSteps(d(10, 3000), '2026-12-27')).toEqual({ avg: 3000, level: 0 });
    expect(activityFromSteps(d(10, 7000), '2026-12-27').level).toBe(1);
    expect(activityFromSteps(d(10, 12000), '2026-12-27').level).toBe(2);
  });
  it('sees regular training', () => {
    const d = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`2026-12-${String(27 - i * 3).padStart(2, '0')}`, { steps: null, workouts: [{ title: 'Run', minutes: 30, kcal: 200 }] }]));
    expect(trainsByHealth(d, '2026-12-27')).toBe(true); expect(trainsByHealth({}, '2026-12-27')).toBe(false);
  });
  it('belongs to one person and stays out of backups', () => {
    const c = clean({ people: [{ id: 'a', name: 'A' }], health: { pid: 'a', at: 'now', days } });
    expect(c.health.days['2026-12-26'].steps).toBe(8123);
    expect(clean({ people: [{ id: 'a', name: 'A' }], health: { pid: 'gone', days } }).health).toBeNull();
    expect(JSON.parse(exportJson()).health).toBeNull();
  });
});
