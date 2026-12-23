// Finds avoided foods by name. It can only say "this has it", never "this is free of it".
const NOT = { Milk: /(coconut|soy|soya|almond|oat|rice) (milk|cream|yog\w*)|(peanut|almond|cocoa|cashew) butter|butter ?(beans?|nut\w*)|cream of tartar|coconut curd|bean curd/gi, Gluten: /corn tortillas?|(rice|gram|chickpea|corn|almond|coconut|millet|ragi|besan) (flour|noodles?|bread|roti|rotis)|gluten[- ]free \w+/gi, Eggs: /egg ?plants?|egg[- ]free|eggless \w*/gi, Nuts: /coconuts?|nutmeg|pea ?nuts?|dough ?nuts?|butternut|chestnut mushrooms?/gi, Peanuts: /peanut[- ]free/gi, Meat: /crab ?meat|coconut meat|nut ?meats?/gi };
const HAS = {
  Meat: /chicken|mutton|lamb|goat|beef|pork|bacon|\bham\b|turkey|duck|sausage|chorizo|pepperoni|salami|\bmeat|keema|veal|steak|pancetta|prosciutto/i, Pork: /pork|bacon|\bham\b|pancetta|chorizo|prosciutto|salami|pepperoni|\blard\b/i, Beef: /beef|steak|veal|brisket/i,
  Fish: /fish(?! ?mint)|salmon|tuna|\bcod\b|anchov|mackerel|sardine|dashi|bonito|hilsa|pomfret/i, Eggs: /\beggs?\b|mayonnaise|\bmayo\b|omelette|meringue|frittata/i, Milk: /milk|curd|yog(h)?urt|paneer|cheese|butter|ghee|cream|whey|feta|mozzarella|parmesan|pecorino|ricotta|burrata|raita|lassi/i,
  Gluten: /wheat|flour|bread|pasta|spaghetti|noodle|\broti|naan|phulka|chapati|paratha|semolina|\brava\b|barley|\brye\b|couscous|bulgur|seitan|soy sauce|pizza|ramen|gyoza|\bbun\b|tortilla|breadcrumb|\bpita\b|\bpoori|\bpuri\b|bhatura|\brava\b|\bmaida\b|\batta\b/i,
  Peanuts: /pea ?nut|groundnut|satay/i, Nuts: /almond|cashew|walnut|pistachio|hazelnut|pecan|macadamia|pine nut|praline|marzipan|\bnuts?\b/i, Shellfish: /prawn|shrimp|crab|lobster|mussel|clam|oyster|squid|scallop|octopus|calamari/i, Soy: /\bsoya?\b|tofu|tempeh|edamame|\bmiso\b|bean curd/i, Sesame: /sesame|tahini|hummus|\btil\b|gomasio/i,
};
// What dishes are usually made with when the name doesn't say. Restaurants and families differ, so this errs towards leaving a dish out.
const USUAL = [
  [/biryani|biriyani|korma|\bnaan\b|kulcha|bhatur|tikka|tandoori|makhani|masala chai|\bchai\b|raita|lassi|kheer|payasam|halwa|barfi|burfi|peda\b|kulfi|gulab|jamun|rasgulla|rasmalai|mysore pak|kadhi|malai|kofta|pav bhaji|nihari|haleem|rogan josh|pongal|dhokla|khandvi|ladoo|laddu/i, ['Milk']],
  [/pizza|lasagn|carbonara|alfredo|risotto|tiramisu|cheesecake|quesadilla|enchilada|nacho|quiche|moussaka|spanakopita|tzatziki|caesar|caprese|cacio|pesto|gratin|bechamel|croque|poutine|khachapuri|panna cotta|gelato|ice cream|milkshake|\blatte\b|cappuccino|custard|souffl|arepa|gyros?\b|souvlaki|butter chicken|palak pan/i, ['Milk']],
  [/pad thai|okonomiyaki|takoyaki|carbonara|bibimbap|ramen|fried rice|nasi goreng|egg roll|quiche|frittata|shakshuka|tortilla de patatas|tortilla espa|spanish omelet|tiramisu|custard|souffl|caesar|scotch|schnitzel|katsu|tempura|french toast|pancake|waffle|crepe|cr[eê]pe|brownie|muffin|\bcake|cookie|doughnut|donut|mayo|aioli|coleslaw|doro wat|kottu|egg drop|egg foo|pao de queijo|p[aã]o de queijo|flan\b|profiterole|eclair|gyudon|nasi lemak/i, ['Eggs']],
  [/pad thai|satay|sate\b|gado|massaman|kung pao|som tam|papaya salad|dan dan|pecel|chikki|mafe|groundnut/i, ['Peanuts']],
  [/pad thai|laksa|tom yum|tom yam|paella|gumbo|jambalaya|nasi goreng|nasi lemak|char kway|kway teow|kue teow|xo sauce|seafood|bouillabaisse|kimchi|takoyaki|summer roll|fresh spring roll/i, ['Shellfish']],
  [/pad thai|tom yum|tom yam|tom kha|green curry|red curry|massaman|som tam|papaya salad|\bpho\b|bun cha|banh mi|nam pla|kimchi|caesar|worcester|bouillabaisse|sushi|sashimi|nigiri|dashi|miso soup|udon|soba|okonomiyaki|takoyaki|puttanesca|laksa|nasi lemak|seafood|paella|larb|fresh spring roll|summer roll/i, ['Fish']],
  [/noodle|ramen|udon|soba|lo mein|chow mein|hakka|gyoza|dumpling|wonton|momo|spring roll|egg roll|samosa|kachori|\bpav\b|naan|kulcha|bhatur|puri\b|poori|paratha|parantha|roti\b|phulka|chapat|lasagn|ravioli|gnocchi|penne|linguine|fettuccine|macaroni|cacio|carbonara|bolognese|aglio|arrabbiata|pesto|pizza|calzone|burger|sandwich|banh mi|croissant|croque|quiche|pie\b|cake|cookie|brownie|muffin|doughnut|donut|pancake|waffle|crepe|schnitzel|katsu|tempura|fried chicken|kung pao|teriyaki|shawarma|gyros?\b|souvlaki|falafel wrap|burrito|quesadilla|couscous|tabbouleh|kibbeh|bulgur|upma|rava|sooji|halwa|gulab|jalebi|thukpa|pelmeni|pierogi|spanakopita|baklava|lahmacun|manakish|khachapuri|moussaka|gravy|stew.*dumpling|laksa mee|beer|haleem|puran poli|manchurian|okonomiyaki|takoyaki|bibimbap|bulgogi|seekh/i, ['Gluten']],
  [/teriyaki|sushi|ramen|udon|soba|gyoza|miso|bulgogi|bibimbap|japchae|kimchi jjigae|kung pao|mapo|manchurian|hakka|lo mein|chow mein|fried rice|sweet and sour|general tso|orange chicken|char siu|pad thai|nasi goreng|satay|banh mi|gyudon|katsu|okonomiyaki|dumpling|spring roll|char kway|stir.?fry|szechuan|schezwan|hoisin/i, ['Soy']],
  [/hummus|baba gan|tahini|falafel|bibimbap|bulgogi|japchae|dan dan|shawarma|halva|za.?atar|manakish|sushi|general tso|ramen|bagel|gyoza|tteokbokki/i, ['Sesame']],
  [/korma|baklava|pesto|marzipan|praline|nutella|kaju|badam|butter chicken|makhani|shahi|muesli|granola|biryani|bisi bele|pongal|pista|mughlai|massaman|kabsa|mansaf|kheer|payasam|halwa/i, ['Nuts']],
  [/carbonara|char siu|tonkotsu|pulled pork|jambalaya|feijoada|mapo|hot dog|pepperoni|schnitzel|al pastor|chorizo|prosciutto|full english|coq au vin|bourguignon|ramen|pork|wonton|bao\b/i, ['Pork', 'Meat']],
  [/burger|bolognese|bourguignon|bulgogi|rendang|gyudon|stroganoff|goulash|bobotie|\bpho\b|chil(l)?i con carne|meatball|meat ?loaf|lasagn|pelmeni|lomo saltado|beef taco|hot dog/i, ['Beef', 'Meat']],
  [/rogan josh|nihari|haleem|keema|seekh|shawarma|gyros?\b|souvlaki|doner|moussaka|shepherd|kibbeh|mansaf|lahmacun|coq au vin|butter chicken|general tso|orange chicken|jerk|kung pao|adobo|vindaloo|paya\b|galouti|shammi|dim sum|gumbo|paella valenc/i, ['Meat']],
];
/** Which avoided foods these words point to. For a recipe whose ingredients are listed, pass `usual: false`: the list is the truth. */
export function contains(words, avoid = [], { usual = true } = {}) {
  const t = Array.isArray(words) ? words.join(', ') : String(words), free = /\b(vegan|eggless|dairy.?free|nut.?free|gluten.?free)\b/i.test(t);
  const veg = /\b(veg|vegetarian|veggie|vegetable|paneer|mushroom|tofu|meatless|bean|soya?|cheese) /i.test(`${t} `), typical = usual && !free ? USUAL.filter(([r]) => r.test(t)).flatMap(([, a]) => a) : [];
  return avoid.filter((a) => HAS[a]?.test(NOT[a] ? t.replace(NOT[a], ' ') : t) || (typical.includes(a) && !(a === 'Gluten' && t.search(NOT.Gluten) >= 0) && !(veg && ['Meat', 'Pork', 'Beef'].includes(a))));
}
/** Foods ruled out in the person's own words, such as "no milk or eggs". "No meat on Friday" is about one day, so it stays a wish. */
export function ruledOut(text) {
  const out = new Set();
  for (const c of String(text).toLowerCase().split(/[,.;\n]|\bbut\b/)) { const m = c.match(/\b(?:no|without|avoid|skip|zero)\b(.*)$/); if (m && !/day|weekend|tomorrow|tonight|\bmore\b|\btoo\b/.test(m[1])) for (const a of contains(m[1], Object.keys(HAS), { usual: false })) out.add(a); }
  return [...out];
}
