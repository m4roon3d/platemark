#!/usr/bin/env python3
"""Builds src/data/foods.json and src/data/ingredients.json.

  python3 scripts/build-foods.py <sr28 folder> <FNDDS survey json> <INDB folder>

Sources (not kept in this repo):
  USDA SR28 (ASCII) and FNDDS 2019-2020: public domain (CC0), U.S. Department of Agriculture, FoodData Central.
  Indian Nutrient Databank: Vijayakumar, Dubasi, Awasthi, Jaacks, Curr Dev Nutr 2024;8(7):103790 (CC BY). Changed here: see FRYING.

FRYING: the databank counts the whole pan of frying oil as eaten (one samosa comes to 814 kcal). That oil is taken
out again and replaced by what food soaks up, ABSORB grams per gram of everything else. ABSORB is set so that the
samosa's fat matches USDA's own samosa.
YIELD: the databank weighs ingredients before cooking, so serving weights are reduced a little for water lost.
"""
import collections, json, os, re, sys
import openpyxl
SR, FN, IN = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'src', 'data')
IDS = ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'sugars', 'satFat', 'sodium', 'iron', 'calcium', 'vitC', 'b12', 'vitD', 'folate', 'zinc', 'magnesium', 'potassium']
NBR = ['208', '203', '205', '204', '291', '269', '606', '307', '303', '301', '401', '418', '328', '417', '309', '304', '306']
ABSORB, YIELD = 0.14, 0.88
DP = {'kcal': 0, 'sodium': 0, 'calcium': 0, 'folate': 0, 'magnesium': 0, 'potassium': 0, 'b12': 2, 'iron': 2, 'zinc': 2, 'satFat': 1}
rnd = lambda k, v: None if v is None else (lambda x: int(x) if x == int(x) else x)(round(v, DP.get(k, 1)))
vec = lambda d: [rnd(k, d.get(k)) for k in IDS]
foods, log = [], collections.Counter()
SRC = ['USDA', 'USDA survey', 'Indian Nutrient Databank', 'platemark recipe', 'typical label values']
def add(name, alt, cuisine, src, per, portions, kind, made=None):
    foods.append([name[0].upper() + name[1:], alt, cuisine, src, vec(per), [[l, round(g)] if g >= 10 else [l, round(g, 1)] for l, g in portions if g >= 0.5], kind] + ([made] if made else [])); log[SRC[src]] += 1

# ---------- USDA SR28 ----------
def rows(f):
    for l in open(os.path.join(SR, f), encoding='latin-1'): yield [x.strip('~') for x in l.rstrip('\r\n').split('^')]
nut = collections.defaultdict(dict); want = dict(zip(NBR, IDS))
for r in rows('NUT_DATA.txt'):
    if r[1] in want and r[2]: nut[r[0]][want[r[1]]] = float(r[2])
desc = {r[0]: (r[1], r[2]) for r in rows('FOOD_DES.txt')}
wt = collections.defaultdict(list)
for r in rows('WEIGHT.txt'): wt[r[0]].append((float(r[2]), r[3], float(r[4])))
SKIP_G = {'0300', '3600', '2100', '2200', '0800', '3500'}; MEAT = {'1000', '1300', '1700'}
BRAND = re.compile(r"\b[A-Z][A-Z'&.\-]{3,}\b"); JUNK = re.compile(r'\b(imitation|USDA|commodity|bulk|industrial|foodservice|formulated|not fortified|with added vitamin|infant|dehydrated|freeze-dried|institutional|unprepared|low sodium|reduced sodium|without salt|no salt|unsalted, )', re.I)
UNIT_BAD = re.compile(r'\b(lb|oz|cubic|surface|fl oz|quart|package|pkg|container|can|yield|NLEA|inch|serving|gallon|box|bag)\b', re.I)
for n, (g, name) in desc.items():
    if g in SKIP_G or BRAND.search(name) or JUNK.search(name) or 'kcal' not in nut[n]: continue
    if g in MEAT and not (re.search(r'\braw\b', name) and re.search(r'ground|composite|variety meats|goat|separable lean only', name) and len(name) < 75): continue
    ps, seen = [], set()
    for a, lab, w in wt[n]:
        lab = re.sub(r'\s*\(.*?\)', '', lab).strip().rstrip(','); one = w / a
        if UNIT_BAD.search(lab) or not lab or lab in seen or one > 900: continue
        seen.add(lab); ps.append((lab.replace('tbsp', 'tbsp'), one))
    if name.startswith('Falafel'): name = 'Falafel'; ps = [('piece', 17)] + ps
    add(name, '', '', 0, nut[n], ps[:4], 'i' if re.search(r'\braw\b|flour|oil|dry\b|spices|uncooked', name, re.I) else 'f')

# ---------- USDA survey (prepared dishes) ----------
CU = [('Japanese', r'sushi|tempura|teriyaki|sukiyaki|miso|sashimi|edamame|soba'), ('Korean', r'korean|kimchi|bibimbap'), ('Vietnamese', r'\bpho\b|vietnam|banh mi'), ('Thai', r'\bthai\b'), ('Chinese', r'chinese|lo mein|chow mein|chow fun|kung pao|general tso|sweet and sour|wonton|dim sum|moo goo|mu shu|hot and sour|egg foo|congee|szechuan|egg roll|dumpling, (potato|steam|fried)|orange chicken|sesame chicken|bean cake|char siu|rice, fried'),
      ('Indian', r'biryani|dosa|\bidli\b|samosa|pakora|\bnaan\b|chappatti|\bpuri\b|paratha|\bdal\b|\bcurry\b|vada|tandoori|masala|paneer|raita|chutney|lassi'), ('Mexican', r'taco|burrito|enchilada|quesadilla|tamale|fajita|nacho|mexican|chimichanga|flauta|tostada|mole\b|chile|chili relleno|menudo|pozole|salsa|guacamole|gordita|sope|huevos ranch|tres leche|horchata|churro'),
      ('Italian', r'pizza|pasta|spaghetti|lasagna|ravioli|manicotti|gnocchi|minestrone|tiramisu|gelato|calzone|parmigiana|antipasto|risotto|tortellini|cannoli|stromboli|alfredo|cacciatore|focaccia|biscotti|puttanesca|carbonara'), ('Greek', r'greek|gyro|souvlaki|spanakopita|moussaka|tzatziki|baklava|dolma|grape leaves'), ('Lebanese', r'falafel|hummus|tabbouleh'), ('Ethiopian', r'ethiopian'), ('Spanish', r'paella|gazpacho|spanish'), ('French', r'croissant|quiche|crepe|french onion|souffle|ratatouille|bouillabaisse'),
      ('Filipino', r'adobo|lumpia|pancit|filipino|sinigang'), ('Polish', r'pierogi'), ('Hungarian', r'goulash|paprikash'), ('Russian', r'borscht|stroganoff'), ('Puerto Rican', r'puerto rican'), ('Salvadoran', r'pupusa'), ('American', r'burger|hot dog|barbecue|\bbbq\b|macaroni and cheese|cornbread|coleslaw|grits|jambalaya|gumbo|clam chowder|pancake|brownie|buffalo|meat ?loaf|frankfurter|biscuit')]
cui = lambda n: next((c for c, r in CU if re.search(r, n, re.I)), '')
ALT = [(r'^Bread, chappatti or roti', 'Chapati (roti)', 'phulka, chappathi, wheat roti'), (r'^Bread, naan', 'Naan', 'nan bread'), (r'^Bread, puri', 'Puri', 'poori'), (r'^Bread, paratha', 'Paratha', 'parantha, parotta'), (r'^Biryani with meat', 'Mutton biryani', 'biriyani, biryani with meat'), (r'^Biryani with chicken', 'Chicken biryani', 'biriyani'), (r'^Biryani with vegetables', 'Vegetable biryani', 'veg biryani, biriyani'), (r'^Bibimbap, Korean', 'Bibimbap', ''), (r'^Injera, Ethiopian bread', 'Injera', ''), (r'^Dosa, with filling', 'Masala dosa', 'dosa with potato'), (r'^Dosa, plain', 'Plain dosa', 'sada dosa'), (r'^Pho$', 'Beef pho', 'pho bo, noodle soup')]
CAT_BAD = re.compile(r'^(Baby|Formula|Human milk|Not included)', re.I); NAME_BAD = re.compile(r'^Falafel$|^Biryani|^Bibimbap|NS as to|baby|toddler|infant|frozen meal|diet frozen|from home recipe, canned|made with (margarine|butter replacement)|fat added in cooking, NS|\bWIC\b|school|military|\(Pepsi|Hot Pockets|Lean Cuisine', re.I)
for x in json.load(open(FN))['SurveyFoods']:
    n = x['description']
    if CAT_BAD.search(x['wweiaFoodCategory']['wweiaFoodCategoryDescription']) or NAME_BAD.search(n): continue
    per = {want[a['nutrient']['number']]: a.get('amount') for a in x['foodNutrients'] if a['nutrient']['number'] in want}
    ps, usual, seen = [], None, set()
    for p in sorted(x['foodPortions'], key=lambda p: p.get('sequenceNumber', 0)):
        l, w = p['portionDescription'], p['gramWeight']
        if not w: continue
        if l == 'Quantity not specified': usual = w; continue
        l = re.sub(r'^1 ', '', re.sub(r'\s*\([^)]*\)', '', l)).replace(', any size', '').replace(', NFS', '').strip()
        if re.search(r'surface|cubic|\boz\b|ounce|guideline|package|container|fl oz', l, re.I) or re.match(r'\d', l) or l in seen or w > 1200: continue
        seen.add(l); ps.append((l, w))
    if usual:
        same = [p for p in ps if abs(p[1] - usual) < 1]; ps = (same or [('serving', usual)]) + [p for p in ps if p not in same]
    c = cui(n); alt = ''
    for r, nn, a in ALT:
        if re.search(r, n): n, alt = nn, a
    n = re.sub(r', (NFS|Korean|home recipe)$', '', n)
    add(n, alt, c, 1, per, ps[:4], 'd')

# ---------- Indian Nutrient Databank ----------
def sheet(f):
    r = list(openpyxl.load_workbook(os.path.join(IN, f), read_only=True).active.iter_rows(values_only=True)); return [dict(zip(r[0], q)) for q in r[1:]]
oilrow = collections.defaultdict(float); OILN = re.compile(r'\b(oil|ghee|vanaspati|fat)\b', re.I)
for i in sheet('recipes.xlsx'):
    if OILN.search(str(i['food_name'])) and i['amount']:
        ml = {'ml': 1, 'g': 1, 'C': 240}.get(i['unit'], 0) * i['amount']; said = f"{i['amount_org']} {i['unit_org']} {i['ingredient_name_org']}".lower()
        if ml >= 120 and ('fry' in said or ml >= 200): oilrow[i['recipe_code']] += ml
serv = {s['recipe_code']: s for s in sheet('recipes_servingsize.xlsx')}
COL = dict(protein='protein_g', carbs='carb_g', fat='fat_g', fibre='fibre_g', sugars='freesugar_g', satFat='sfa_mg', sodium='sodium_mg', iron='iron_mg', calcium='calcium_mg', vitC='vitc_mg', folate='folate_ug', zinc='zinc_mg', magnesium='magnesium_mg', potassium='potassium_mg', kcal='energy_kcal')
WEST = re.compile(r'soup|sandwich|cake|cookie|biscuit|pie\b|pudding|souffl|salad|pasta|spaghetti|macaroni|pizza|mousse|custard|pancake|toast|omelette|egg|coffee|cocoa|shake|sauce|bread|tart|eclair|pastry|ice cream|sorbet|jam|jelly|marmalade|stew|baked|cream|chips|roll|cutlet|noodle|croquette|punch|cooler|float|squash|juice|brownie|muffin|doughnut|scone|dressing|mayonnaise', re.I)
UN = {'bowl': 'bowl', 'soup bowl': 'bowl', 'curry bowl': 'bowl'}; odd = []
for d in sheet('INDB.xlsx'):
    u, c = (d['servings_unit'] or '').strip(), d['food_code']
    if not u or d['unit_serving_energy_kcal'] is None or not d['energy_kcal'] or re.search(r'jar|dish|tablespoon|teaspoon|casserole|mould', u): log['INDB, no usable serving'] += 1; continue
    per = {k: float(d['unit_serving_' + v] or 0) for k, v in COL.items()}; per['satFat'] /= 1000
    g = 100 * per['kcal'] / d['energy_kcal']; note = ''
    if oilrow[c]:
        try: n = float(serv[c]['no_of_servings']) * float(serv[c]['size_of_servings'] or 1)
        except (TypeError, ValueError): log['INDB, fried, servings unknown'] += 1; continue
        out = oilrow[c] / n
        if out > per['fat'] * 1.03: log['INDB, fried, oil does not add up'] += 1; continue
        out = min(out, per['fat'])
        rest = max(5, g - out); soak = ABSORB * rest
        k = (out - soak); per['kcal'] -= 9 * k; per['fat'] -= k; per['satFat'] = None; g = rest + soak; note = 'f'; log['INDB, frying oil corrected'] += 1
    kc = 4 * per['protein'] + 4 * per['carbs'] + 9 * per['fat']
    if per['kcal'] <= 3 or per['kcal'] > 1100 or abs(kc - per['kcal']) > 0.3 * per['kcal'] + 25: odd.append((d['food_name'][:44], u, round(per['kcal']), round(kc))); continue
    drink = re.search(r'glass|cup', u); g *= 1 if drink or note else YIELD
    m = re.match(r'^(.*?)\s*\((.*)\)\s*$', d['food_name']); name, alt = (m[1], m[2].replace('/', ', ')) if m else (d['food_name'], '')
    name = re.sub(r'^(\w+)/\w+ (?=\w)', r'\1 ', name); name = name.split('/')[0].strip(); alt = ', '.join(x for x in [alt, ', '.join(d['food_name'].split('(')[0].split('/')[1:]).strip()] if x)
    ind = bool(m) or not WEST.search(name)
    add(name, alt, 'Indian' if ind else '', 2, {k: None if v is None else v / g * 100 for k, v in per.items()}, ([('serving', 250)] if g > 450 and not drink else []) + [(UN.get(u, u) if g <= 450 or drink else 'whole ' + u, g)], 'x' if note else 'd')
print('left out as implausible:', len(odd), [o[0] for o in odd][-20:])

# ---------- dishes worked out from recipes ----------
NDB = dict(lime='09160', lentil='16069', okra='11278', rice='20444', toor='16101', moong='16080', carrot='11124', beans='11052', peas='11304', potato='11352', onion='11282', tamarind='09322', ghee='01003', oil='04582', cashew='12087', coconut='12104', salt='02047', ginger='11216', pepper='02030', cumin='02014', raisin='09298', chilli='11670', urad='16083', semolina='20466', curd='01116', tomato='11529', garlic='11215', cucumber='11205', lemon='09152', maida='20481', besan='16157', sugar='19335', eggplant='11209', peanut='16087', chickpea='16056', bun='18350', sprouts='11043', sesame='12023', atta='20080', paprika='02028', bulgur='20012', cream='01053', butter='01145', spinach='11457', cabbage='11109', egg='01123', shrimp='15270', honey='19296', mushroom='11260', papaya='09226', mango='09176', lettuce='11251', cilantro='11165', scallion='11291', nori='11446', corn='11167', miso='16112', seaweed='11669', mayo='04025', octopus='15166', breadcrumb='18079', salmon='15236', apple='09003', tahini='12698', duck='05139', cauliflower='11135', cornstarch='20027', ketchup='11935', pita='18413', thyme='02042', pasta='20420', fava='16052', celery='11143', almond='12061', teff='20142', bread='18069', milk='01077', parmesan='01033', feta='01019', wine='14096', basil='02044', mozzarella='01026', parsley='11297', zucchini='11953', ham='07029', gruyere='01023', cod='15015', lamb='17017', tapioca='20068', cornmeal='20025', hominy='20030', oats='20038', olive='09193', pineapple='09266', bacon='10123')
NDB.update({'curry powder': '02015', 'rice flour': '20061', 'chana dal': '16056', 'frying oil': '04582', 'sweet potato': '11507', 'banana raw': '09277', 'mustard oil': '04583', 'red lentil': '16144', 'chicken thigh': '05096', 'chicken breast': '05062', 'chicken thigh skin': '05091', 'tomato canned': '11885', 'soy sauce': '16123', 'egg noodles': '20409', 'rice noodles': '20133', 'coconut milk': '12118', 'fish sauce': '06179', 'peanut butter': '16398', 'red pepper': '11821', 'green pepper': '11333', 'pork lean': '10060', 'pork ground': '10219', 'pork belly': '10005', 'pork shoulder': '10072', 'beef lean': '13931', 'beef fatty': '23572', 'beef ground': '23572', 'lamb ground': '17224', 'sesame oil': '04058', 'olive oil': '04053', 'palm oil': '04055', 'chilli oil': '04582', 'chilli powder': '02009', 'chilli paste': '06972', 'ramen noodles': '20409', 'starch noodles': '16082', 'fish cake': '15109', 'tofu soft': '16127', 'kidney beans': '16032', 'black beans': '16014', 'white bread': '18069', 'french bread': '18029', 'pumpkin seed': '12014', 'tomato paste': '11546', 'pine nut': '12147', 'sour cream': '01056', 'corn tortilla': '18363', 'flour tortilla': '18364', 'baked beans': '16006', 'beef': '23093', 'sausage': '07022', 'tofu': '16126', 'kimchi': '11118', 'poha': '20444', 'anchovy': '15001', 'hoisin': '06175'})
# Not in the USDA tables, so these are typical published or label values.
EST = {'ragi': dict(kcal=321, protein=7.2, carbs=67, fat=1.9, fibre=11.2, sugars=0.6, satFat=0.3, sodium=5, iron=4.6, calcium=364, vitC=0, b12=0, folate=35, zinc=2.5, magnesium=146, potassium=443), 'jaggery': dict(kcal=383, protein=0.4, carbs=97, fat=0.1, fibre=0, sugars=95, satFat=0, sodium=30, iron=5, calcium=85, vitC=0, b12=0), 'paneer': dict(kcal=296, protein=19, carbs=3, fat=23, fibre=0, sugars=2.5, satFat=14.5, sodium=20, iron=0.2, calcium=480, vitC=0, b12=0.8), 'sev': dict(kcal=550, protein=13, carbs=45, fat=35, fibre=6, sugars=2, sodium=700, iron=4, calcium=40, vitC=0, b12=0)}
bad = {k: desc.get(v, ('', '??'))[1] for k, v in NDB.items() if v not in desc or 'kcal' not in nut[v]}; assert not bad, bad
val = lambda k: EST.get(k) or nut[NDB[k]]
SAY = {'maida': 'wheat flour', 'atta': 'wheat flour', 'toor': 'toor dal', 'moong': 'moong dal', 'urad': 'urad dal', 'bun': 'wheat bun', 'pita': 'pita bread', 'mayo': 'mayonnaise', 'bacon': 'bacon', 'duck': 'duck meat'}
for l in open(os.path.join(HERE, 'world-dishes.txt'), encoding='utf-8'):
    if l.startswith('#') or not l.strip(): continue
    name, alt, c, unit, g, ing = l.strip().split('|'); g = float(g); tot = {}
    parts = [(p.rsplit(':', 1)[0].strip(), float(p.rsplit(':', 1)[1])) for p in ing.split(',')]
    for k in IDS:
        vs = [(val(i).get(k), w) for i, w in parts if w]
        # A missing value counts as nothing only when the ingredient is a small part of the dish.
        tot[k] = None if sum(w for v, w in vs if v is None) > 0.1 * sum(w for _, w in vs) else sum((v or 0) * w / 100 for v, w in vs)
    for k, keep in dict(vitC=0.6, folate=0.7).items():  # lost in cooking, after USDA's retention factors
        if tot[k] is not None and not re.search(r'salad|raita|tzatziki|lassi|som tam|kosambari|tabb|fattoush|muesli|caprese', name, re.I): tot[k] *= keep
    add(name, alt, c, 3, {k: None if v is None else v / g * 100 for k, v in tot.items()}, [(unit, g)], 'd', ', '.join(SAY.get(i, i) for i, w in parts if w))

# ---------- tidy, and one entry per name ----------
for n, alt, k, p in [('Paneer', 'cottage cheese indian, fresh paneer', 'paneer', [('piece', 25), ('katori', 100)]), ('Jaggery', 'gur, bella, bellam', 'jaggery', [('tsp', 5), ('piece', 10)]), ('Ragi flour', 'finger millet flour, nachni', 'ragi', [('tbsp', 8)]), ('Sev, packaged', 'bhujia, namkeen', 'sev', [('handful', 30)])]: add(n, alt, 'Indian' if n == 'Paneer' else '', 4, EST[k], p, 's')
RANK = {4: 0, 3: 0, 1: 1, 2: 1, 0: 2}; best = {}
for f in foods:
    k = re.sub(r'[^a-z0-9 ]', '', f[0].lower()); k = (k, f[3] == 0)
    if k not in best or RANK[f[3]] < RANK[best[k][3]]: best[k] = f
final = sorted(best.values(), key=lambda f: f[0].lower())
final = [f for f in final if f[4][0] is not None and None not in f[4][1:4]]
os.makedirs(OUT, exist_ok=True)
names = {}
for f in final: names.setdefault(f[0].lower(), []).append(f)
for l in open(os.path.join(HERE, 'staples.txt'), encoding='utf-8'):
    if l.startswith('#') or not l.strip(): continue
    old, new, alt, p = l.rstrip('\n').split('|'); hit = sorted(names.get(old.lower(), []), key=lambda f: f[3] == 0)
    if not hit: print('staple not found:', old); continue
    f = hit[0]; f[0], f[1], f[6] = new, ', '.join(x for x in [alt, f[1]] if x), 's'
    if p: u, g = p.rsplit(':', 1); f[5] = [[u, float(g) if '.' in g else int(g)]] + [q for q in f[5] if q[0] not in (u, 'serving')][:3]
json.dump({'sources': SRC, 'nutrients': IDS, 'foods': final}, open(os.path.join(OUT, 'foods.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
# Recipe ingredients: the app's plain names, now with USDA values.
MAP = {'Toor dal': 'toor', 'Moong dal': 'moong', 'Chana dal': 'chana dal', 'Chickpeas': 'chickpea', 'Rajma': 'kidney beans', 'Rice': 'rice', 'Wheat flour': 'atta', 'Plain flour': 'maida', 'Pasta': 'pasta', 'Oats': 'oats', 'Potato': 'potato', 'Onion': 'onion', 'Tomato': 'tomato', 'Tinned tomatoes': 'tomato canned', 'Garlic': 'garlic', 'Ginger': 'ginger', 'Spinach': 'spinach', 'Carrot': 'carrot', 'Cauliflower': 'cauliflower', 'Okra': '11278', 'Red pepper': 'red pepper', 'Green peas': 'peas', 'Coconut': 'coconut', 'Coconut milk': 'coconut milk', 'Tamarind': 'tamarind', 'Jaggery': 'jaggery', 'Sugar': 'sugar', 'Salt': 'salt', 'Cooking oil': 'oil', 'Ghee': 'ghee', 'Butter': 'butter', 'Milk': 'milk', 'Curd': 'curd', 'Paneer': 'paneer', 'Cheddar': '01009', 'Feta': 'feta', 'Egg': 'egg', 'Chicken breast': 'chicken breast', 'Chicken thigh': 'chicken thigh', 'Mutton': '17168', 'White fish': 'cod', 'Salmon': 'salmon', 'Prawns': 'shrimp', 'Tofu': 'tofu', 'Cashews': 'cashew', 'Peanuts': 'peanut', 'Lemon juice': 'lemon', 'Urad dal': 'urad', 'Masoor dal': 'red lentil', 'Besan': 'besan', 'Semolina': 'semolina', 'Ragi flour': 'ragi', 'Aubergine': 'eggplant', 'Cabbage': 'cabbage', 'Mushrooms': 'mushroom', 'Cucumber': 'cucumber', 'French beans': 'beans', 'Sweet potato': 'sweet potato', 'Corn': 'corn', 'Cream': 'cream', 'Green chilli': 'chilli', 'Coriander leaves': 'cilantro', 'Curry powder': 'curry powder', 'Sesame seeds': 'sesame', 'Almonds': 'almond', 'Rice noodles': 'rice noodles', 'Egg noodles': 'egg noodles', 'Soy sauce': 'soy sauce', 'Fish sauce': 'fish sauce', 'Minced lamb': 'lamb ground', 'Minced beef': 'beef ground', 'Pork': 'pork shoulder', 'Parmesan': 'parmesan', 'Mozzarella': 'mozzarella', 'Raisins': 'raisin', 'Honey': 'honey', 'Lettuce': 'lettuce', 'Spring onion': 'scallion'}
ing = {k: {i: rnd(i, x) for i, x in (val(v) if v in NDB or v in EST else nut[v]).items() if i in IDS and x is not None} for k, v in MAP.items()}
json.dump(ing, open(os.path.join(OUT, 'ingredients.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
CORE = {'Phulka': ('Chapati', 2), 'Steamed rice': ('Boiled rice', 2), 'Curd': ('Yogurt, plain, whole milk', 0), 'Idli': ('Idli', 1), 'Masala dosa': ('Masala dosa', 1), 'Sambar': ('Sambar', 2), 'Margherita pizza': ('Pizza, cheese, from restaurant or fast food, medium crust', 1), 'Minestrone': ('Minestrone soup', 1), 'Guacamole': ('Guacamole', 1), 'Pad thai': ('Pad Thai with chicken', 1), 'Kimchi': ('Kimchi', 1), 'Hummus': ('Hummus, plain', 1), 'Falafel': ('Falafel', 0), 'Tabbouleh': ('Tabbouleh', 1), 'Beef pho': ('Beef pho', 1), 'Seafood paella': ('Paella with seafood', 1), 'Boiled egg': ('Egg, whole, cooked, hard-boiled', 0), 'Banana': ('Bananas, raw', 0)}
src_js = open(os.path.join(HERE, '..', 'src', 'lib', 'foods.js'), encoding='utf-8').read(); core = {}
for name in re.findall(r'^([^|\n`]+)\|[A-Z]', src_js, re.M):
    want_n, want_s = CORE.get(name, (name, 3))
    hit = [f for f in final if f[3] == want_s and f[0].lower().startswith(want_n.lower())]; hit.sort(key=lambda f: len(f[0]))
    if hit: core[name] = [hit[0][3], hit[0][4]] + hit[0][7:8]
    else: print('no source for', name)
json.dump(core, open(os.path.join(OUT, 'core.json'), 'w'), separators=(',', ':'))
print(dict(log)); print('foods', len(final), collections.Counter(SRC[f[3]] for f in final), 'KB', os.path.getsize(os.path.join(OUT, 'foods.json')) // 1024)
