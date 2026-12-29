// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { dayKey } from '../lib/nutrition';
import { cuisinePhoto, STOCK, stockFor } from '../lib/photos';
import { exportJson, get, importJson, set, setLook } from '../lib/store';
import { Passport, Today } from '../screens/Main';
import { Look, Sources } from '../screens/You';
import { existsSync } from 'node:fs';

afterEach(cleanup);
const today = dayKey();
const item = (meal, name, cuisine, extra = {}) => ({ id: name, pid: 'a', date: today, ts: Date.now(), meal, name, cuisine, unit: 'plate', qty: 1, grams: 200, per: { kcal: 300, protein: 10, carbs: 40, fat: 8 }, source: 'database', ...extra });
function seed(look) {
  set(() => ({ people: [{ id: 'a', name: 'Ram', goal: 'keep', sex: 'male', age: 40, heightCm: 172, weightKg: 78, activity: 1, avoid: [], link: {}, ware: {} }], active: 'a',
    log: [item('breakfast', 'Masala dosa', 'Indian'), item('lunch', 'Salmon nigiri', 'Japanese'), item('dinner', 'Idli', 'Indian')], look }));
  return get();
}

describe('food photos', () => {
  it('every photo ships in public/food', () => {
    for (const p of STOCK) expect(existsSync(`public/food/${p.id}.jpg`), p.id).toBe(true);
  });
  it('matches a dish by its name, never guesses a thumbnail from the cuisine', () => {
    expect(stockFor({ name: 'Masala Dosa', cuisine: 'Indian' }).id).toBe('dosa');
    expect(stockFor({ name: 'Chicken momos', cuisine: 'Indian' }).id).toBe('dimsum');
    expect(stockFor({ name: 'Tom yum soup', cuisine: 'Thai' }).id).toBe('thaicurry');
    expect(stockFor({ name: 'Idli', cuisine: 'Indian' })).toBeNull();
    expect(stockFor({ name: 'Teapot cake', cuisine: 'Everyday' })).toBeNull();
    expect(stockFor({ name: 'Idli', cuisine: 'Indian' }, { loose: true }).id).toBe('thali');
    expect(cuisinePhoto('Korean').id).toBe('bibimbap');
    expect(cuisinePhoto('Everyday')).toBeNull();
  });
});

describe('look', () => {
  it('starts as Classic with photos, and cleans what a backup brings in', () => {
    seed({ theme: 'classic', photos: true, dark: false });
    importJson(JSON.stringify({ ...JSON.parse(exportJson()), look: undefined }));
    expect(get().look).toEqual({ theme: 'classic', photos: true, dark: false });
    setLook({ theme: 'ledger', dark: true });
    expect(get().look).toEqual({ theme: 'ledger', photos: true, dark: true });
    importJson(JSON.stringify({ ...JSON.parse(exportJson()), look: { theme: 'neon', photos: 'no', dark: 1, extra: 'x' } }));
    expect(get().look).toEqual({ theme: 'classic', photos: true, dark: false });
  });
  for (const theme of ['classic', 'thali', 'passport', 'ledger']) {
    it(`Today draws the ${theme} look with the day’s food and numbers`, () => {
      const s = seed({ theme, photos: true, dark: false });
      const { container } = render(<Today s={s} person={s.people[0]} />);
      expect(screen.getByText('Masala dosa')).toBeTruthy();
      expect(screen.getByText('Idli')).toBeTruthy();
      expect(screen.getByRole('img', { name: /protein 30 of/ })).toBeTruthy();
      const srcs = [...container.querySelectorAll('img')].map((i) => i.getAttribute('src'));
      expect(srcs.some((x) => x.endsWith('food/dosa.jpg'))).toBe(true);
    });
  }
  it('hiding photos brings back the drawings', () => {
    const s = seed({ theme: 'thali', photos: false, dark: false });
    const { container } = render(<Today s={s} person={s.people[0]} />);
    expect(container.querySelectorAll('img').length).toBe(0);
  });
  it('Look and feel switches theme and photos, and Sources credits every photographer', () => {
    seed({ theme: 'classic', photos: true, dark: false });
    render(<Look s={get()} />);
    fireEvent.click(screen.getByRole('button', { name: /Passport/ }));
    expect(get().look.theme).toBe('passport');
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(get().look.photos).toBe(false);
    cleanup();
    render(<Passport s={get()} person={get().people[0]} />); cleanup();
    render(<Sources />);
    for (const p of STOCK) expect(screen.getAllByText(new RegExp(p.by.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).length).toBeGreaterThan(0);
  });
});
