#!/usr/bin/env python3
"""Lädt die Zutatenbilder (Microsoft Fluent Emoji 3D, MIT-Lizenz) und speichert sie als WebP in public/food."""
from concurrent.futures import ThreadPoolExecutor
import io, pathlib, urllib.parse, urllib.request
from PIL import Image, ImageEnhance, ImageDraw, ImageFilter
OUT = pathlib.Path(__file__).parent.parent / 'public/food'
NAMES = ['Avocado','Egg','Broccoli','Fish','Cut of meat','Meat on bone','Poultry leg','Bacon','Cheese wedge','Cucumber','Leafy green','Mushroom','Onion',
 'Shrimp','Chestnut','Peanuts','Coconut','Strawberry','Blueberries','Tomato','Bell pepper','Eggplant','Lemon','Herb','Olive','Beans','Chocolate bar','Canned food','Glass of milk','Butter','Garlic','Ginger root']
OUT.mkdir(parents=True, exist_ok=True)
def load(n):
    k = n.lower().replace(' ', '_')
    url = f'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/{urllib.parse.quote(n)}/3D/{k}_3d.png'
    return k, Image.open(io.BytesIO(urllib.request.urlopen(url).read())).convert('RGBA')
img = dict(ThreadPoolExecutor(8).map(load, NAMES))
img['can'] = img.pop('canned_food')
def tint(src, rgb, amount, bright=1.0):
    a = src.getchannel('A'); g = src.convert('L').convert('RGB')
    m = Image.blend(src.convert('RGB'), Image.composite(Image.new('RGB', src.size, rgb), g, Image.new('L', src.size, 90)), amount)
    m = ImageEnhance.Brightness(m).enhance(bright).convert('RGBA'); m.putalpha(a); return m
img['cauliflower'] = tint(img['broccoli'], (255, 240, 205), 1, 1.3)
img['cabbage'] = tint(img['leafy_green'], (205, 230, 160), .55, 1.25)
img['raspberry'] = tint(img['strawberry'], (225, 40, 90), .35)
img['radish'] = tint(img['tomato'], (235, 60, 130), .7, 1.1)
img['mushroom'] = tint(img['mushroom'], (214, 178, 138), 1, 1.2)
img['green_beans'] = tint(img['beans'], (110, 170, 70), 1, 1.5)
def redden(src):
    h, s_, v = src.convert('RGB').convert('HSV').split(); o = Image.merge('HSV', (h.point(lambda x: x if x < 45 else 250), s_, v)).convert('RGBA'); o.putalpha(src.getchannel('A')); return o
img['bell_pepper'] = redden(img['bell_pepper'])
S = 1024
def draw(fn):
    im = Image.new('RGBA', (S, S)); fn(im); return im.resize((256, 256), Image.LANCZOS)
def soft(im, box, r, top, bottom):
    m = Image.new('L', (S, S)); ImageDraw.Draw(m).rounded_rectangle(box, r, fill=255)
    g = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(g)
    for y in range(box[1], box[3] + 1):
        t = (y - box[1]) / (box[3] - box[1]); d.line([(0, y), (S, y)], fill=tuple(int(a + (b - a) * t) for a, b in zip(top, bottom)) + (255,))
    im.paste(g, (0, 0), m); return m
def salmon(im):
    layer = Image.new('RGBA', (S, S)); m = soft(layer, (90, 300, 930, 740), 190, (255, 158, 112), (238, 104, 72))
    lines = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(lines)
    for x in range(120, 1000, 130): d.arc((x - 260, 180, x + 120, 860), -62, 62, fill=(255, 218, 196, 235), width=20)
    lines = lines.filter(ImageFilter.GaussianBlur(3)); layer.paste(Image.alpha_composite(layer, lines), (0, 0), m)
    im.alpha_composite(layer.rotate(14, Image.BICUBIC))
def block(c1, c2, holes):
    def f(im):
        l = Image.new('RGBA', (S, S)); soft(l, (170, 330, 860, 820), 80, c2, tuple(int(v * .9) for v in c2)); soft(l, (170, 240, 860, 660), 80, c1, c2)
        d = ImageDraw.Draw(l)
        for x, y, r in holes: d.ellipse((x - r, y - r, x + r, y + r), fill=tuple(int(v * .9) for v in c2) + (255,))
        im.alpha_composite(l.rotate(8, Image.BICUBIC))
    return f
def mozz(im):
    for box in ((120, 330, 600, 810), (440, 220, 900, 680)):
        l = Image.new('RGBA', (S, S)); soft(l, box, 240, (255, 255, 252), (226, 224, 212)); im.alpha_composite(l)
def spear(im):
    for i, a in enumerate((-28, -10, 8, 26)):
        l = Image.new('RGBA', (S, S)); soft(l, (465, 210, 560, 930), 44, (140, 190, 90), (92, 148, 62)); d = ImageDraw.Draw(l)
        d.ellipse((445, 90, 580, 340), fill=(88, 134, 74, 255))
        for y in (190, 260, 420, 580): d.polygon([(475, y + 40), (512, y - 20), (550, y + 40)], fill=(70, 112, 62, 255))
        im.alpha_composite(l.rotate(a, Image.BICUBIC, center=(512, 1000)))
def zucchini(im):
    l = Image.new('RGBA', (S, S)); soft(l, (60, 370, 850, 640), 130, (112, 160, 72), (58, 104, 48)); d = ImageDraw.Draw(l)
    for y in (430, 490, 550): d.line([(150, y), (740, y)], fill=(150, 190, 104, 150), width=14)
    d.ellipse((720, 372, 900, 640), fill=(226, 236, 180, 255)); d.ellipse((752, 418, 868, 594), fill=(244, 246, 208, 255))
    im.alpha_composite(l.rotate(28, Image.BICUBIC))
img['salmon'] = draw(salmon); img['feta'] = draw(block((255, 255, 250), (232, 229, 214), [(340, 420, 22), (520, 520, 16), (680, 380, 26), (430, 570, 14)]))
img['tofu'] = draw(block((250, 238, 208), (232, 212, 168), [])); img['mozzarella'] = draw(mozz); img['asparagus'] = draw(spear); img['zucchini'] = draw(zucchini)
for k, im in img.items():
    im.resize((192, 192), Image.LANCZOS).save(OUT / f'{k}.webp', quality=86, method=6)
sheet = Image.new('RGB', (192 * 8, 192 * 6), (246, 242, 232))
for i, (k, im) in enumerate(img.items()): t = im.resize((192, 192)); sheet.paste(t, (i % 8 * 192, i // 8 * 192), t)
import sys
if len(sys.argv) > 1: sheet.save(sys.argv[1])
