// The quick list shown before anyone searches: name, cuisine, unit, grams, then old estimates that are only used
// if core.json has nothing. The real values come from the food database (see scripts/build-foods.py).
import CORE from '../data/core.json';
import { NUTRIENTS } from './nutrition';
const ROWS = `
Dal tadka|Indian|katori|150|140|7|18|4.5|4.5|320|1.8|30|3|0|thali
Phulka|Indian|piece|35|85|3|17|0.6|2.5|60|1|10|0|0|thali
Steamed rice|Indian|katori|130|170|3.5|38|0.4|0.5|2|0.3|10|0|0|thali
Bhindi sabzi|Indian|katori|100|110|2|9|7.4|3.5|260|0.7|70|14|0|thali
Curd|Indian|katori|120|75|4|5.5|4.1|0|55|0.1|150|1|0.4|thali
Idli|Indian|piece|40|58|1.8|12|0.3|0.6|110|0.4|8|0|0|thali
Masala dosa|Indian|dosa|200|330|7|50|11|4|560|1.8|40|10|0|thali
Sambar|Indian|katori|150|105|4.5|15|3|4|380|1.5|45|9|0|thali
Chana masala|Indian|katori|150|200|8.5|27|6.5|7.5|420|2.9|60|8|0|thali
Palak paneer|Indian|katori|150|240|11|8|18|3|430|2.6|300|14|0.5|thali
Butter chicken|Indian|katori|200|360|25|11|24|2|700|1.6|80|8|0.6|thali
Chicken biryani|Indian|plate|350|560|29|68|19|4|980|2.5|70|7|0.5|thali
Rajma|Indian|katori|150|175|9|24|5|7|400|2.6|45|5|0|thali
Tonkotsu ramen|Japanese|bowl|650|780|35|80|35|5|2200|3|90|3|0.9|ramen
Salmon nigiri|Japanese|piece|35|57|3.3|7|1.6|0.1|75|0.1|3|0|0.5|sushi
Vegetable gyoza|Japanese|piece|25|46|1.3|5.8|2|0.5|95|0.4|8|2|0|steamer
Miso soup|Japanese|bowl|200|45|3.2|5|1.4|1|750|0.7|35|1|0|ramen
Margherita pizza|Italian|slice|110|270|11|33|10.5|2|560|1.8|180|3|0.4|pizza
Cacio e pepe|Italian|plate|300|720|26|88|29|5|980|3|380|0|0.7|pizza
Spaghetti bolognese|Italian|plate|380|610|31|74|20|6|820|4.5|110|12|1.8|pizza
Minestrone|Italian|bowl|300|160|6|25|4|6|680|2|70|16|0|curry
Tacos al pastor|Mexican|taco|95|170|9|17|7.3|2|290|1|35|6|0.3|tacos
Bean burrito|Mexican|burrito|280|520|19|76|15|12|1050|5|210|7|0.3|tacos
Guacamole|Mexican|katori|100|155|2|8.5|14.5|6.5|250|0.6|12|11|0|curry
Thai green curry|Thai|bowl|300|410|22|14|30|3|1050|2.4|60|14|0.3|curry
Pad thai|Thai|plate|350|590|24|77|20|4|1300|3|110|9|0.6|curry
Tom yum soup|Thai|bowl|300|130|14|9|4.2|1.5|1150|1.5|45|14|0.8|curry
Injera with lentils|Ethiopian|platter|420|620|24|105|11.5|18|900|9|130|12|0|injera
Doro wat|Ethiopian|katori|200|330|27|12|19.5|3|760|2.8|60|6|0.9|injera
Bibimbap|Korean|bowl|450|590|25|82|18|6|1150|4|110|18|1|bibimbap
Kimchi|Korean|katori|75|18|1|3|0.3|1.5|430|0.6|28|10|0|bibimbap
Greek salad|Greek|bowl|280|260|8|13|20|4|680|1.4|210|32|0.6|salad
Chicken souvlaki|Greek|wrap|230|450|31|43|17|3|780|2.8|110|9|0.4|salad
Hummus|Lebanese|katori|75|180|5.5|14|11.5|4.5|290|1.8|35|3|0|mezze
Falafel|Lebanese|piece|25|82|2.8|8|4.4|1.6|110|0.8|14|0.5|0|mezze
Tabbouleh|Lebanese|bowl|160|190|3.5|18|12|4.5|330|2.2|60|40|0|salad
Pork dumplings|Chinese|piece|28|65|3|6.5|3|0.4|130|0.4|7|1|0.1|steamer
Mapo tofu|Chinese|bowl|250|310|20|10|22|3|1100|3.2|240|5|0.4|curry
Egg fried rice|Chinese|bowl|280|460|12|64|17|2.5|860|2|45|4|0.5|bibimbap
Beef pho|Vietnamese|bowl|650|450|31|58|10|3|1450|3.4|60|12|1.8|pho
Banh mi|Vietnamese|sandwich|240|480|22|58|18|4|1080|3.4|80|14|0.5|pho
Seafood paella|Spanish|plate|380|540|31|66|17|4|1080|3.4|80|18|3|paella
Tortilla de patatas|Spanish|slice|120|220|7.5|15|14.5|1.7|330|1|32|8|0.6|shakshuka
Shakshuka|Tunisian|serving|300|392|19|17.5|26.5|4.2|690|3.6|190|50|1.3|shakshuka
Cheeseburger|American|burger|210|520|28|40|27|2.5|920|4.2|210|3|2.2|mezze
Muesli with yoghurt|Swiss|bowl|280|410|13|66|10.5|7|90|2.8|210|7|0.6|muesli
Boiled egg|Everyday|egg|50|75|6.3|0.6|5.2|0|65|0.9|26|0|0.6|shakshuka
Banana|Everyday|banana|118|105|1.3|27|0.4|3.1|1|0.3|6|10|0|muesli
Filter coffee with milk|Everyday|cup|150|75|2.5|9.5|2.8|0|35|0.1|90|0|0.3|empty
`;
const KEYS = ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'sodium', 'iron', 'calcium', 'vitC', 'b12'];
export const FOODS = ROWS.trim().split('\n').map((l) => {
  const [name, cuisine, unit, grams, ...r] = l.split('|');
  const known = CORE[name], per = known ? Object.fromEntries(NUTRIENTS.map((n, i) => [n.id, known[1][i]]).filter(([, v]) => v != null).map(([k, v]) => [k, (v * grams) / 100])) : Object.fromEntries(KEYS.map((k, i) => [k, +r[i]]));
  return { name, cuisine, unit, grams: +grams, per, art: r[KEYS.length], source: 'platemark', src: known ? known[0] : 3, made: known?.[2] };
});
export const CUISINE_ART = { Indian: 'thali', Italian: 'pizza', Japanese: 'ramen', Mexican: 'tacos', Thai: 'curry', Lebanese: 'mezze', Chinese: 'steamer', Greek: 'salad', Vietnamese: 'pho', Korean: 'bibimbap', Ethiopian: 'injera', Spanish: 'paella' };
export const artFor = (cuisine) => CUISINE_ART[cuisine] || 'mezze';
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function searchDishes(q, list = FOODS) {
  const words = plain(q).split(/\s+/).filter(Boolean);
  return list.filter((f) => { const t = plain(`${f.name} ${f.cuisine || ''}`); return words.every((w) => t.includes(w)); });
}
