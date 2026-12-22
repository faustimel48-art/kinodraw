#!/usr/bin/env python3
"""Erzeugt src/data/ingredients.ts aus der USDA National Nutrient Database SR28 (gemeinfrei).

Aufruf:  python3 scripts/build_ingredients.py <pfad/zu/ABBREV.txt>
ABBREV.txt liegt z. B. im npm-Paket "fda-nutrient-database" unter data/.
Kohlenhydrate = Kohlenhydrate gesamt minus Ballaststoffe (deutsche Kennzeichnungsweise).
"""
import json, sys, pathlib

# id | Name | SR28-Nr. (oder "~kcal,E,F,KH" = Schätzung) | Kategorie | Bild | Allergene | Tier | g je Stück:Singular:Plural | Euro je 100 g (grobe Schätzung)
ITEMS = """
egg|Eier|01123|other|egg|ei||55:Ei:Eier|0.50
avocado|Avocado|09037|veg|avocado|||150:Avocado:Avocados|0.85
broccoli|Brokkoli|11090|veg|broccoli||||0.35
cauliflower|Blumenkohl|11135|veg|cauliflower||||0.30
zucchini|Zucchini|11477|veg|zucchini|||200:Zucchini:Zucchini|0.30
spinach|Blattspinat|11457|veg|leafy_green||||0.90
cucumber|Salatgurke|11205|veg|cucumber|||350:Gurke:Gurken|0.25
mushroom|Champignons|11260|veg|mushroom||||0.70
redpepper|Rote Paprika|11821|veg|bell_pepper|||150:Paprika:Paprika|0.50
tomato|Tomaten|11529|veg|tomato||||0.45
asparagus|Grüner Spargel|11011|veg|asparagus||||1.20
kale|Grünkohl|11233|veg|leafy_green||||0.60
cabbage|Weißkohl|11109|veg|cabbage||||0.15
savoy|Wirsing|11114|veg|cabbage||||0.25
pakchoi|Pak Choi|11116|veg|leafy_green||||0.70
brussels|Rosenkohl|11098|veg|cabbage||||0.50
greenbeans|Grüne Bohnen|11052|veg|green_beans||||0.60
eggplant|Aubergine|11209|veg|eggplant||||0.40
fennel|Fenchel|11957|veg|cabbage||||0.40
celery|Staudensellerie|11143|veg|leafy_green|sellerie|||0.40
radish|Radieschen|11429|veg|radish||||0.60
romaine|Romanasalat|11251|veg|leafy_green||||0.60
arugula|Rucola|11959|veg|leafy_green||||1.40
chard|Mangold|11147|veg|leafy_green||||0.60
kohlrabi|Kohlrabi|11241|veg|cabbage||||0.40
onion|Zwiebeln|11282|veg|onion||||0.15
springonion|Frühlingszwiebeln|11291|veg|leafy_green||||0.70
garlic|Knoblauch|11215|veg|garlic|||3:Zehe:Zehen|1.00
ginger|Ingwer|11216|veg|ginger_root||||0.80
lemon|Zitronensaft (frisch)|09152|veg|lemon|||35:Zitrone:Zitronen|1.00
parsley|Petersilie|11297|veg|herb||||2.50
basil|Basilikum|02044|veg|herb||||3.50
dill|Dill|02045|veg|herb||||3.50
chives|Schnittlauch|11156|veg|herb||||3.50
raspberry|Himbeeren|09302|veg|raspberry||||1.60
strawberry|Erdbeeren|09316|veg|strawberry||||0.90
blueberry|Heidelbeeren|09050|veg|blueberries||||1.30
chicken|Hähnchenbrustfilet|05062|meat|poultry_leg||gefluegel||1.30
thigh|Hähnchenschenkel ohne Knochen (mit Haut)|05091|meat|poultry_leg||gefluegel||1.00
turkey|Putenbrust|05219|meat|poultry_leg||gefluegel||1.40
beefmince|Rinderhackfleisch (15 % Fett)|23567|meat|cut_of_meat||rind||1.30
steak|Rinderhüftsteak|@TOP SIRLOIN|meat|cut_of_meat||rind||2.60
porkmince|Schweinehackfleisch (16 % Fett)|10972|meat|cut_of_meat||schwein||0.85
porkloin|Schweinelachs|10024|meat|meat_on_bone||schwein||1.00
lamb|Lammhackfleisch|17224|meat|meat_on_bone||lamm||2.00
bacon|Bacon (Frühstücksspeck)|10123|meat|bacon||schwein||1.50
ham|Kochschinken|07029|meat|bacon||schwein||1.40
salami|Salami|07071|meat|bacon||schwein||1.60
salmon|Lachsfilet|15236|meat|salmon|fisch|fisch||2.60
smokedsalmon|Räucherlachs|15077|meat|salmon|fisch|fisch||3.50
tuna|Thunfisch im eigenen Saft (abgetropft)|15121|meat|can|fisch|fisch|130:Dose:Dosen|1.30
cod|Kabeljaufilet|15015|meat|fish|fisch|fisch||2.00
trout|Forellenfilet|15240|meat|fish|fisch|fisch||2.20
mackerel|Makrelenfilet|15046|meat|fish|fisch|fisch||1.60
sardine|Sardinen in Öl (abgetropft)|15088|meat|can|fisch|fisch|90:Dose:Dosen|1.50
shrimp|Garnelen|15149|meat|shrimp|krebstiere|krebs||2.20
butter|Butter|01145|dairy|butter|milch|||0.90
mozzarella|Mozzarella|01026|dairy|mozzarella|milch|||0.80
feta|Feta|01019|dairy|feta|milch|||1.10
creamcheese|Frischkäse (Doppelrahm)|01017|dairy|glass_of_milk|milch|||0.70
parmesan|Parmesan|01033|dairy|cheese_wedge|milch|||2.00
cheddar|Cheddar|01009|dairy|cheese_wedge|milch|||1.20
gouda|Gouda|01022|dairy|cheese_wedge|milch|||0.90
goatcheese|Ziegenweichkäse|01159|dairy|feta|milch|||1.80
bluecheese|Blauschimmelkäse|01004|dairy|cheese_wedge|milch|||1.40
camembert|Camembert|01007|dairy|cheese_wedge|milch|||0.90
ricotta|Ricotta|01036|dairy|feta|milch|||0.70
halloumi|Halloumi|~321,22,25,2|dairy|feta|milch|||1.40
cream|Schlagsahne (ca. 36 % Fett)|01053|dairy|glass_of_milk|milch|||0.50
sourcream|Saure Sahne / Schmand (ca. 20 % Fett)|01056|dairy|glass_of_milk|milch|||0.40
yogurt|Griechischer Joghurt (Natur)|01293|dairy|glass_of_milk|milch|||0.50
cottage|Hüttenkäse|01012|dairy|glass_of_milk|milch|||0.60
oliveoil|Olivenöl|04053|other|olive||||1.10
coconutoil|Kokosöl|04047|other|coconut||||1.20
sesameoil|Sesamöl|04058|other|oil|sesam|||2.00
almond|Mandeln|12061|other|chestnut|nuss|||1.40
almondflour|Mandeln, blanchiert & gemahlen|12062|other|chestnut|nuss|||1.30
walnut|Walnüsse|12155|other|chestnut|nuss|||1.60
macadamia|Macadamianüsse|12131|other|chestnut|nuss|||3.00
pecan|Pekannüsse|12142|other|chestnut|nuss|||2.60
hazelnut|Haselnüsse|12120|other|chestnut|nuss|||1.60
pinenut|Pinienkerne|12147|other|chestnut||||4.50
pumpkinseed|Kürbiskerne|12014|other|beans||||1.20
chia|Chiasamen|12006|other|beans||||1.00
flax|Leinsamen, geschrotet|12220|other|beans||||0.50
sesame|Sesam|12024|other|beans|sesam|||0.90
tahini|Tahin (Sesammus)|12166|other|peanuts|sesam|||1.50
almondbutter|Mandelmus|12195|other|peanuts|nuss|||2.50
peanutbutter|Erdnussmus (ohne Zucker)|16398|other|peanuts|erdnuss|||0.90
coconutmilk|Kokosmilch (Dose)|12118|other|coconut||||0.50
coconutflakes|Kokosraspel|12108|other|coconut||||0.90
olives|Oliven, schwarz|09193|other|olive||||1.00
greenolives|Oliven, grün|09195|other|olive||||1.00
capers|Kapern|02054|other|olive||||1.80
sauerkraut|Sauerkraut|11439|other|cabbage||||0.30
pickles|Gewürzgurken (ohne Zucker)|11937|other|cucumber|senf|||0.50
tofu|Tofu, fest|16159|other|tofu|soja|||0.70
mayo|Mayonnaise (ohne Zucker)|04025|other|glass_of_milk|ei,senf|||0.60
mustard|Senf|02046|other|mustard|senf|||0.50
tamari|Tamari-Sojasauce (glutenfrei)|16124|other|sauce|soja|||1.50
vinegar|Weißweinessig|02068|other|sauce||||0.30
tomatopaste|Tomatenmark|11546|other|tomato||||0.60
crushedtomato|Gehackte Tomaten (Dose)|11693|other|tomato||||0.25
broth|Gemüsebrühe (zubereitet)|06700|other|pot_of_food|sellerie|||0.05
pesto|Basilikumpesto|06626|other|herb|milch,nuss|||1.80
cocoa|Backkakao (ungesüßt)|19165|other|chocolate_bar||||1.20
darkchoc|Zartbitterschokolade (min. 85 %)|19904|other|chocolate_bar|milch,soja|||1.60
erythritol|Erythrit|~0,0,0,0|other|sugar||||0.90
""".strip().splitlines()

rows = {}
for line in open(sys.argv[1], encoding='latin1'):
    c = [x.strip('~') for x in line.rstrip('\r\n').split('^')]
    rows[c[0]] = c

num = lambda s: float(s or 0)
out = []
for line in ITEMS:
    id_, name, code, cat, img, allergens, animal, piece, price = line.split('|')
    if code.startswith('@'):
        hits = [c for c in rows.values() if code[1:] in c[1] and 'RAW' in c[1] and 'LN & FAT' in c[1].replace('LN&FAT', 'LN & FAT')]
        for h in hits: print(h[0], h[1], h[3:9], file=sys.stderr)
        code = hits[0][0]
    if code.startswith('~'):
        kcal, p, f, net = map(float, code[1:].split(','))
        src = {'est': True}
    else:
        r = rows[code]
        kcal, p, f, net = num(r[3]), num(r[4]), num(r[5]), max(0, num(r[7]) - num(r[8]))
        src = {'usda': code}
        print(f'{id_:14}{code} {r[1][:58]:60}{kcal:6.0f}{p:7.1f}{f:7.1f}{net:7.1f}', file=sys.stderr)
    o = dict(id=id_, name=name, kcal=round(kcal, 1), protein=round(p, 2), fat=round(f, 2), carbs=round(net, 2), cat=cat, img=img, price=float(price), **src)
    if allergens: o['allergens'] = allergens.split(',')
    if animal: o['animal'] = animal
    if piece:
        g, s, pl = piece.split(':'); o['piece'] = dict(g=int(g), one=s, many=pl)
    out.append(o)

ts = ("// Automatisch erzeugt durch scripts/build_ingredients.py – nicht von Hand bearbeiten.\n"
      "// Nährwerte je 100 g: USDA National Nutrient Database, SR28. `est: true` = Schätzwert.\n"
      "import type { Ingredient } from '../types';\n\nexport const INGREDIENT_LIST: Ingredient[] = [\n"
      + ''.join('  ' + json.dumps(o, ensure_ascii=False) + ',\n' for o in out) + "];\n")
pathlib.Path(__file__).parent.parent.joinpath('src/data/ingredients.ts').write_text(ts, encoding='utf8')
