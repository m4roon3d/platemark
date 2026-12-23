// Nutrients, daily goals and totals. A value nobody knows stays null: it is never shown as zero.
export const NUTRIENTS = [
  { id: 'kcal', label: 'Calories', unit: 'kcal' }, { id: 'protein', label: 'Protein', unit: 'g' }, { id: 'carbs', label: 'Carbs', unit: 'g' },
  { id: 'fat', label: 'Fat', unit: 'g' }, { id: 'fibre', label: 'Fibre', unit: 'g' }, { id: 'sugars', label: 'Sugar', unit: 'g', max: true },
  { id: 'satFat', label: 'Saturated fat', unit: 'g', max: true }, { id: 'sodium', label: 'Sodium', unit: 'mg', max: true },
  { id: 'iron', label: 'Iron', unit: 'mg' }, { id: 'calcium', label: 'Calcium', unit: 'mg' }, { id: 'vitC', label: 'Vitamin C', unit: 'mg' },
  { id: 'b12', label: 'Vitamin B12', unit: 'µg' }, { id: 'vitD', label: 'Vitamin D', unit: 'µg' }, { id: 'folate', label: 'Folate', unit: 'µg' },
  { id: 'zinc', label: 'Zinc', unit: 'mg' }, { id: 'magnesium', label: 'Magnesium', unit: 'mg' }, { id: 'potassium', label: 'Potassium', unit: 'mg' },
];
export const MICROS = NUTRIENTS.slice(8).map((n) => n.id);
export const num = (v) => { const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v; return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null; };
export const cleanPer = (raw) => Object.fromEntries(NUTRIENTS.map((n) => [n.id, num(raw?.[n.id])]).filter(([, v]) => v != null));
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
export const show = (v, id) => { if (v == null) return '–'; const big = id === 'kcal' || v >= 20; return (big ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('en-IN'); };

/** Totals, plus how many of the foods had a value for each nutrient. */
export function totals(entries) {
  const sum = {}, known = {};
  for (const n of NUTRIENTS) {
    const vals = entries.map((e) => (e.per[n.id] == null ? null : e.per[n.id] * e.qty)).filter((v) => v != null);
    known[n.id] = vals.length;
    sum[n.id] = vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  }
  return { sum, known, count: entries.length };
}

const ACTIVITY = [1.3, 1.45, 1.65];
export const GOALS = [
  { id: 'lose', title: 'Lose weight slowly', text: 'Up to 0.5 kg a week, never faster' },
  { id: 'muscle', title: 'Build muscle', text: 'More protein, a little more food' },
  { id: 'variety', title: 'Eat a wider mix', text: 'More cuisines, and enough to stay as you are' },
  { id: 'track', title: 'Just keep track', text: 'A record, with no calorie goal' },
];
const round = (n, to) => Math.round(n / to) * to;

/** Daily goals. `weightKg` may come from Repwise; `trains` is true when Repwise shows regular workouts. */
export function targets(p, { weightKg, trains = false } = {}) {
  const kg = num(weightKg) || num(p.weightKg) || 70, cm = num(p.heightCm) || 168, age = num(p.age) || 35;
  const bmr = 10 * kg + 6.25 * cm - 5 * age + (p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78);
  const uses = bmr * (ACTIVITY[p.activity] ?? ACTIVITY[1]);
  const bmi = kg / (cm / 100) ** 2;
  const notes = [];
  let goal = p.goal;
  if (goal === 'lose' && (age < 18 || bmi < 20 || p.pregnant)) {
    goal = 'variety';
    notes.push(p.pregnant ? 'No calorie cut while pregnant or breastfeeding. Ask your doctor what you need.' : age < 18 ? 'No calorie cut under 18. A doctor or dietitian can help.' : 'You’re already at the lighter end for your height, so there’s no calorie cut.');
  }
  let kcal = goal === 'lose' ? uses - Math.min(500, uses * 0.18) : goal === 'muscle' ? uses * 1.08 : uses;
  kcal = round(Math.max(kcal, bmr * 1.1, p.sex === 'male' ? 1500 : 1200), 10);
  const refKg = bmi > 30 ? 25 * (cm / 100) ** 2 : kg;
  const gkg = goal === 'muscle' ? 1.7 : trains ? 1.5 : goal === 'lose' ? 1.2 : 1;
  const protein = round(refKg * gkg, 5), fat = round((kcal * 0.29) / 9, 5);
  const carbs = round((kcal - protein * 4 - fat * 9) / 4, 5);
  const f = p.sex === 'female', floor = Math.max(bmr * 1.1, p.sex === 'male' ? 1500 : 1200);
  return {
    floor, canTrim: p.goal !== 'track' && age >= 18 && bmi >= 20 && !p.pregnant,
    uses: round(uses, 10), hasCalorieGoal: p.goal !== 'track', notes, perWeek: goal === 'lose' ? Math.round(((uses - kcal) * 7) / 770) / 10 : 0,
    kcal, protein, carbs, fat, fibre: Math.max(25, round((kcal / 1000) * 14, 1)), sugars: round((kcal * 0.1) / 4, 1), satFat: round((kcal * 0.1) / 9, 1), sodium: 2000,
    // Adult daily amounts, rounded from ICMR-NIN 2020. Check before relying on them for medical reasons.
    iron: f ? 29 : 19, calcium: 1000, vitC: f ? 65 : 80, b12: 2.2, vitD: 15, folate: f ? 220 : 300, zinc: f ? 13 : 17, magnesium: f ? 370 : 440, potassium: 3500,
  };
}
/** "2 pieces", "1 bowl", "0.5 tbsp". */
export const amount = (qty, unit) => `${qty} ${qty > 1 && /[a-z]$/.test(unit) && !/^\d|(tbsp|tsp|g|ml|s)$/.test(unit) ? (/(ch|sh|x)$/.test(unit) ? `${unit}es` : `${unit}s`) : unit}`;
export const mealNow = (h = new Date().getHours()) => (h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'snack' : 'dinner');
export const MEALS = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' };
