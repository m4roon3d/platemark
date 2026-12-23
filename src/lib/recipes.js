// Recipes: ingredients in grams, added up by code. Values are per 100 g, raw or dry, from USDA (ingredients.json);
// the numbers in ROWS are only a fallback.
import DATA from '../data/ingredients.json';
import { cleanPer, totals } from './nutrition';
const ROWS = `Toor dal/pigeon peas/arhar dal|343|22|63|1.5|15|17|5.2|130|0|0
Moong dal/mung dal/split mung beans|347|24|63|1.2|16|15|6.7|132|5|0
Chana dal/split chickpeas|360|21|60|5.3|17|24|5.3|57|2|0
Chickpeas/dried chickpeas|364|19|61|6|17|24|6.2|105|4|0
Rajma/kidney beans|333|24|60|0.8|15|24|8.2|143|4.5|0
Rice/white rice/basmati rice/jasmine rice|360|7|79|0.6|1.3|5|0.8|10|0|0
Wheat flour/atta/whole wheat flour|340|13|72|2.5|11|2|3.6|34|0|0
Plain flour/maida/all-purpose flour|364|10|76|1|2.7|2|1.2|15|0|0
Pasta/spaghetti/penne|371|13|75|1.5|3.2|6|1.3|21|0|0
Oats/rolled oats|389|17|66|7|10.6|2|4.7|54|0|0
Potato|77|2|17|0.1|2.2|6|0.8|12|19.7|0
Onion/red onion|40|1.1|9.3|0.1|1.7|4|0.2|23|7.4|0
Tomato|18|0.9|3.9|0.2|1.2|5|0.3|10|13.7|0
Tinned tomatoes/canned tomatoes|32|1.6|7.3|0.3|1.9|186|1.3|34|9|0
Garlic|149|6.4|33|0.5|2.1|17|1.7|181|31|0
Ginger|80|1.8|17.8|0.8|2|13|0.6|16|5|0
Spinach/palak|23|2.9|3.6|0.4|2.2|79|2.7|99|28|0
Carrot|41|0.9|9.6|0.2|2.8|69|0.3|33|5.9|0
Cauliflower/gobi|25|1.9|5|0.3|2|30|0.4|22|48|0
Okra/bhindi/ladies finger|33|1.9|7.5|0.2|3.2|7|0.6|82|23|0
Red pepper/bell pepper/capsicum|31|1|6|0.3|2.1|4|0.4|7|128|0
Green peas/peas|81|5.4|14.5|0.4|5.7|5|1.5|25|40|0
Coconut/fresh coconut/grated coconut|354|3.3|15.2|33.5|9|20|2.4|14|3.3|0
Coconut milk|197|2|2.8|21|0|13|3.3|18|1|0
Tamarind/tamarind pulp|239|2.8|62.5|0.6|5.1|28|2.8|74|3.5|0
Jaggery/gur|383|0.4|98|0.1|0|30|5|85|0|0
Sugar|387|0|100|0|0|1|0|1|0|0
Salt|0|0|0|0|0|38758|0.3|24|0|0
Cooking oil/oil/vegetable oil/olive oil/sunflower oil/mustard oil/coconut oil/sesame oil|884|0|0|100|0|0|0|0|0|0
Ghee|900|0|0|100|0|0|0|4|0|0
Butter|717|0.9|0.1|81|0|11|0|24|0|0.2
Milk/whole milk|61|3.2|4.8|3.3|0|43|0|113|0|0.4
Curd/yoghurt/yogurt/plain yogurt|61|3.5|4.7|3.3|0|46|0|121|0.5|0.4
Paneer|296|19|3|23|0|20|0.2|480|0|0.8
Cheddar/cheese|403|25|1.3|33|0|620|0.7|720|0|1.1
Feta|264|14|4|21|0|1100|0.7|490|0|1.7
Egg|143|12.6|0.7|9.5|0|142|1.8|56|0|0.9
Chicken breast|120|22.5|0|2.6|0|45|0.4|5|0|0.2
Chicken thigh/chicken|121|19.7|0|4.1|0|95|0.8|7|0|0.6
Mutton/goat meat|109|20.6|0|2.3|0|82|2.8|13|0|1.1
White fish/cod/fish|82|17.8|0|0.7|0|54|0.4|16|1|0.9
Salmon|208|20.4|0|13.4|0|59|0.3|9|3.9|3.2
Prawns/shrimp|85|20|0|0.5|0|119|0.5|64|0|1.1
Tofu/firm tofu|144|17|2.8|8.7|2.3|14|2.7|683|0.2|0
Cashews/cashew nuts|553|18|30|44|3.3|12|6.7|37|0.5|0
Peanuts|567|26|16|49|8.5|18|4.6|92|0|0
Lemon juice/lime juice|22|0.4|6.9|0.2|0.3|1|0.1|6|39|0`;
// Added later. Shared links always carry the numbers for these, so older versions of the app can read them.
const MORE = `Urad dal/black gram
Masoor dal/red lentils/red lentil
Besan/gram flour/chickpea flour
Semolina/rava/sooji/suji
Ragi flour/finger millet flour/ragi
Aubergine/eggplant/brinjal/baingan
Cabbage
Mushrooms/mushroom
Cucumber
French beans/green beans/beans
Sweet potato
Corn/sweetcorn/sweet corn
Cream/heavy cream/double cream
Green chilli/chilli/green chili
Coriander leaves/cilantro/coriander
Curry powder/garam masala/sambar powder
Sesame seeds/til
Almonds
Rice noodles
Egg noodles/noodles
Soy sauce
Fish sauce
Minced lamb/minced mutton/keema/lamb mince
Minced beef/ground beef/beef mince
Pork
Parmesan
Mozzarella
Raisins
Honey
Lettuce
Spring onion/scallion/green onion`;
const K = ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'sodium', 'iron', 'calcium', 'vitC', 'b12'];
export const INGREDIENTS = ROWS.split('\n').map((l) => { const [n, ...r] = l.split('|'), names = n.split('/'); return { name: names[0], names, per100: DATA[names[0]] || Object.fromEntries(K.map((k, i) => [k, +r[i]])), old: true }; }).concat(MORE.split('\n').map((l) => { const names = l.split('/'); return { name: names[0], names, per100: DATA[names[0]] }; }));
const key = (s) => String(s).toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\b(fresh|raw|dry|dried|chopped|sliced|ripe|large|small|medium)\b/g, ' ').replace(/(\w{3,}?)(oes|s)\b/g, (m, a, b) => (b === 'oes' ? `${a}o` : a)).replace(/\s+/g, ' ').trim();
const byKey = new Map(INGREDIENTS.flatMap((i) => i.names.map((n) => [key(n), i])));
export const findIngredient = (name) => byKey.get(key(name)) || null;
export const searchIngredients = (q) => { const w = q.toLowerCase().trim(); return w ? INGREDIENTS.filter((i) => i.names.some((n) => n.toLowerCase().includes(w))).slice(0, 6) : []; };

export const OIL_TBSP_G = 14;
const OIL = INGREDIENTS.find((i) => i.name === 'Cooking oil').per100;
export function recipeTotals(r) {
  const rows = r.ingredients.filter((i) => i.grams > 0 && i.per100).map((i) => ({ per: i.per100, qty: i.grams / 100 }));
  if (r.oilTbsp) rows.push({ per: OIL, qty: (r.oilTbsp * OIL_TBSP_G) / 100 });
  return cleanPer(totals(rows).sum);
}
/** One portion, ready for the log. Cooked weight wins when known, because water boils off. */
export function recipeDish(r) {
  const all = recipeTotals(r), weighed = r.cookedG > 0 && r.portionG > 0, k = weighed ? r.portionG / r.cookedG : 1 / (r.serves || 1);
  return { name: r.name, cuisine: r.cuisine, unit: weighed ? `portion (${r.portionG} g)` : 'serving', qty: 1, grams: weighed ? r.portionG : null, per: Object.fromEntries(Object.entries(all).map(([n, v]) => [n, v * k])), recipeId: r.id, source: 'recipe' };
}
export function cleanRecipe(r) {
  if (!r?.name || !Array.isArray(r.ingredients)) return null;
  const n = (v, max) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? Math.min(x, max) : 0; };
  return { id: String(r.id || ''), name: String(r.name).slice(0, 80), cuisine: String(r.cuisine || 'Everyday').slice(0, 20), serves: n(r.serves, 100) || 1, oilTbsp: n(r.oilTbsp, 40), cookedG: n(r.cookedG, 50000), portionG: n(r.portionG, 5000) || 150, steps: String(r.steps || '').slice(0, 4000),
    ingredients: r.ingredients.filter((i) => i?.name).slice(0, 60).map((i) => ({ name: String(i.name).slice(0, 60), line: String(i.line || '').slice(0, 100), grams: n(i.grams, 20000), per100: i.per100 ? cleanPer(i.per100) : null })) };
}
/** Ingredients for one portion of a planned dish that has no recipe. */
export const cleanBuy = (l) => { const b = (Array.isArray(l) ? l : []).filter((i) => i?.name).slice(0, 20).map((i) => ({ name: String(i.name).slice(0, 40), grams: Math.min(1000, Math.max(0, Number(i.grams) || 0)) })); return b.length ? b : undefined; };
/** What to buy for planned recipes. `eaters` is how many people eat each planned meal. */
export function shoppingList(plan, recipes, days, eaters) {
  const need = new Map(), without = [];
  for (const d of days) for (const p of plan[d] || []) {
    const r = recipes.find((x) => x.id === p.recipeId);
    if (!r && p.buy?.length) { for (const i of p.buy) if (!/^(salt|water)$/i.test(i.name)) { const name = findIngredient(i.name)?.name || i.name[0].toUpperCase() + i.name.slice(1); need.set(name, (need.get(name) || 0) + i.grams * (p.qty || 1) * eaters); } continue; }
    if (!r) { without.push(p.name); continue; }
    const share = r.cookedG && r.portionG ? r.portionG / r.cookedG : 1 / r.serves, k = share * (p.qty || 1) * eaters;
    const add = (name, g) => need.set(name, (need.get(name) || 0) + g * k);
    for (const i of r.ingredients) if (i.name !== 'Salt') add(i.name, i.grams);
    if (r.oilTbsp) add('Cooking oil', r.oilTbsp * OIL_TBSP_G);
  }
  return { items: [...need].map(([name, g]) => ({ name, grams: g ? Math.max(5, Math.ceil(g / 5) * 5) : 0 })).sort((a, b) => a.name.localeCompare(b.name)), without: [...new Set(without)] };
}
