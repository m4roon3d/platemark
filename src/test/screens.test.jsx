// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { addDays, dayKey } from '../lib/nutrition';
import { get, set, setDraft } from '../lib/store';
import { Today } from '../screens/Main';
import { Add, Check } from '../screens/Log';
import { HealthLink, Ware, You } from '../screens/You';

const today = dayKey(), y = addDays(today, -1);
const item = (date, meal, name, extra = {}) => ({ id: name + date, pid: 'a', date, meal, name, unit: 'katori', qty: 1, grams: 150, per: { kcal: 120, protein: 6, carbs: 18, fat: 3 }, source: 'database', ...extra });
function seed(extra = {}) {
  set(() => ({ people: [{ id: 'a', name: 'Ram', goal: 'lose', sex: 'male', age: 40, heightCm: 172, weightKg: 78, activity: 1, avoid: [], link: {}, ware: { katoriMl: 200 } }], active: 'a',
    log: [item(y, 'breakfast', 'Dal'), item(y, 'breakfast', 'Rice'), item(addDays(today, -2), 'lunch', 'Curd')], meals: [{ id: 'm1', name: 'Weekday breakfast', items: [{ name: 'Idli', unit: 'piece', qty: 3, per: { kcal: 60 } }] }],
    health: { pid: 'a', at: new Date().toISOString(), days: { [today]: { steps: 6400, workouts: [{ title: 'Strength training', minutes: 45, kcal: 300 }] } } }, ...extra }));
  return get();
}
afterEach(cleanup);

describe('screens', () => {
  it('Today offers yesterday’s breakfast, the streak, steps and the workout bonus', () => {
    const s = seed(), p = s.people[0];
    render(<Today s={s} person={p} />);
    expect(screen.getByText('Same as yesterday?')).toBeTruthy();
    expect(screen.getByRole('button', { name: /yesterday’s breakfast again: Dal, Rice/ })).toBeTruthy();
    expect(screen.getByText(/2 days logged in a row|Logging this week/)).toBeTruthy();
    expect(screen.getByText(/6,400 steps, Strength training, 45 min/)).toBeTruthy();
    expect(screen.getByText(/150 kcal added to the day’s goal/)).toBeTruthy();
  });
  it('Add lists saved meals', () => {
    const s = seed();
    render(<Add s={s} person={s.people[0]} />);
    expect(screen.getByText('Weekday breakfast')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Weekday breakfast' }));
    expect(location.hash).toBe('#/check');
  });
  it('Check offers amounts in the person’s own katori and can save a meal', () => {
    const s = seed(); setDraft({ items: [{ ...item(today, 'lunch', 'Dal'), maybe: [] }, { ...item(today, 'lunch', 'Rice'), maybe: [] }], date: today, meal: 'lunch' });
    render(<Check s={s} person={s.people[0]} />);
    fireEvent.click(screen.getAllByRole('button', { name: '½ katori' })[0]);
    expect(screen.getAllByText(/0\.67/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox', { name: /Save as a meal/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to lunch' }));
    expect(get().meals[0]).toMatchObject({ name: 'My lunch' });
    expect(get().meals[0].items.map((i) => i.qty)).toEqual([0.67, 1]);
  });
  it('You, Ware and Health Connect screens open', () => {
    const s = seed(), p = s.people[0];
    render(<You s={s} person={p} />); expect(screen.getByText('200 ml katori')).toBeTruthy(); cleanup();
    render(<Ware s={s} person={p} />); fireEvent.click(screen.getByRole('button', { name: 'Thali, 32 cm' })); expect(get().people[0].ware).toMatchObject({ katoriMl: 200, plateCm: 32 }); cleanup();
    render(<HealthLink s={get()} person={get().people[0]} />); expect(screen.getByText(/Connected for Ram/)).toBeTruthy();
  });
});
