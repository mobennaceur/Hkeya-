"""Prépare les images des lieux : deux tailles WebP par lieu, et le registre src/content/pictures.ts.

Usage : python tools/images/build.py <dossier des rendus PNG>
Les rendus viennent de Blender (960 × 1200, ciel en haut, sujet en bas). Le registre garde, pour chaque lieu, la couleur du ciel
au bord haut, l'encre qui se lit le mieux sous le nom calligraphié, et la largeur de ce nom, mesurée une fois pour toutes.
"""
import os, re, sys

import uharfbuzz as hb
from PIL import Image, ImageStat

SRC = sys.argv[1]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'places')
# Nom du rendu, quand il diffère de l'identifiant du lieu.
RENDER = {
    'sidi-bou-said': 'sidibousaid', 'medina-de-tunis': 'medina', 'palais-de-la-rose': 'manouba', 'ain-draham': 'aindraham',
    'table-de-jugurtha': 'jugurtha', 'el-jem': 'eljem', 'chott-el-jerid': 'chott', 'ksar-ouled-soltane': 'ksar',
}
# Hauteur du sujet, en centièmes : un bandeau garde ce point à la même place dans son cadre. Aux deux tiers, sauf ici.
FOCUS = {
    'douz': 20, 'carthage': 30, 'table-de-jugurtha': 36, 'raoued': 42, 'monastir': 42, 'dougga': 42, 'gafsa': 48, 'sbeitla': 48,
    'takrouna': 50, 'chenini': 50, 'nabeul': 52, 'boukornine': 54, 'bouhedma': 54, 'tabarka': 55, 'djerba': 56, 'zaghouan': 56,
    'chebika': 56, 'medina-de-tunis': 56, 'kesra': 56, 'bizerte': 74,
}
places = open(os.path.join(ROOT, 'src/content/places.ts'), encoding='utf8').read()
PLACES = re.findall(r"^    id: '([\w-]+)',[\s\S]*?^    sign: '([^']+)',", places, re.M)

face = hb.Face(hb.Blob.from_file_path(os.path.join(ROOT, 'assets/fonts/ArefRuqaa-Bold.ttf')))
font = hb.Font(face)


def measure(text):
    """Largeur et hauteur du nom, en cadratins."""
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf)
    return sum(p.x_advance for p in buf.glyph_positions) / face.upem


def luminance(rgb):
    channel = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (channel(v / 255) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


contrast = lambda a, b: (max(a, b) + 0.05) / (min(a, b) + 0.05)
hexa = lambda rgb: '#%02X%02X%02X' % tuple(round(v) for v in rgb[:3])
LIGHT, DEEP = luminance((248, 245, 239)), luminance((23, 61, 82))

os.makedirs(os.path.join(OUT, 'small'), exist_ok=True)
rows, total = [], 0
for place, sign in PLACES:
    path = os.path.join(SRC, RENDER.get(place, place) + '.png')
    if not os.path.exists(path):
        print('manque', place)
        continue
    image = Image.open(path).convert('RGB')
    if image.size != (960, 1200):
        image = image.resize((960, 1200), Image.LANCZOS)
    image.save(os.path.join(OUT, f'{place}.webp'), quality=86, method=6)
    image.resize((400, 500), Image.LANCZOS).save(os.path.join(OUT, 'small', f'{place}.webp'), quality=78, method=6)
    total += os.path.getsize(os.path.join(OUT, f'{place}.webp')) + os.path.getsize(os.path.join(OUT, 'small', f'{place}.webp'))
    sky = ImageStat.Stat(image.crop((0, 0, 960, 8))).mean
    # Le nom se pose en haut, du côté droit.
    behind = luminance(ImageStat.Stat(image.crop((380, 40, 930, 250))).mean)
    ink = 'light' if contrast(LIGHT, behind) >= 2.15 else 'deep'
    # Côté gauche libre ? Un ciel uni varie peu ; une colonne ou un toit fait bondir l'écart.
    calm = lambda x: ImageStat.Stat(image.crop((x, 60, x + 440, 345)).convert('L')).stddev[0]
    opened = calm(40) <= max(5.5, calm(480) * 1.5)
    rows.append(
        f"  '{place}': {{\n    large: require('@/assets/places/{place}.webp'),\n    small: require('@/assets/places/small/{place}.webp'),\n"
        f"    sky: '{hexa(sky)}',\n    ink: '{ink}',\n    width: {measure(sign):.2f},\n    open: {str(opened).lower()},\n    focus: {FOCUS.get(place, 66)},\n  }},\n"
    )
    print(f'{place:22} {hexa(sky)} {ink:6} clair {contrast(LIGHT, behind):.1f} foncé {contrast(DEEP, behind):.1f} largeur {measure(sign):.2f} gauche {calm(40):.0f} droite {calm(480):.0f} {"libre" if opened else ""}')

with open(os.path.join(ROOT, 'src/content/pictures.ts'), 'w', encoding='utf8') as f:
    f.write(
        "/** Écrit par tools/images/build.py. Images 3D dessinées pour HKEYA : des illustrations, pas des photographies. */\n"
        "export interface Picture {\n  readonly large: number;\n  readonly small: number;\n  /** Couleur du ciel, tout en haut de l'image. */\n  readonly sky: string;\n"
        "  /** Encre du nom calligraphié, claire sur un ciel soutenu, bleu profond sur un ciel pâle. */\n  readonly ink: 'light' | 'deep';\n"
        "  /** Largeur du nom calligraphié, en cadratins. */\n  readonly width: number;\n"
        "  /** Le ciel est libre aussi à gauche : le nom peut s'y poser quand on lit de droite à gauche. */\n  readonly open: boolean;\n"
        "  /** Hauteur du sujet, en centièmes : un bandeau garde ce point à la même place dans son cadre. */\n  readonly focus: number;\n}\n\n"
        "export const PICTURES: Readonly<Partial<Record<string, Picture>>> = {\n" + ''.join(rows) + '};\n'
    )
print(len(rows), 'lieux,', total // 1024, 'Ko')
