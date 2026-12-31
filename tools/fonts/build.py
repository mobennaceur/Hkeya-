"""Prépare les polices de HKEYA : latin et arabe, sans les alphabets inutilisés.

Usage : python tools/fonts/build.py <dossier node_modules/@expo-google-fonts> assets/fonts
Sources : Zain et Aref Ruqaa, licence SIL OFL 1.1 (voir assets/fonts/OFL-*.txt).
Chaque police sort en TTF pour les téléphones et en WOFF2 pour les navigateurs, deux fois plus léger (demande le module brotli).
"""
import copy, glob, os, sys

from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

SRC, OUT = sys.argv[1:3]
LATIN = [(0x20, 0x7E), (0xA0, 0xFF), (0x100, 0x17F), (0x200C, 0x200F), (0x2010, 0x2026), (0x202F, 0x202F), (0x2030, 0x203A), (0x20AC, 0x20AC), (0x2212, 0x2212)]
ARABIC = [(0x600, 0x6FF), (0xFB50, 0xFDFF), (0xFE70, 0xFEFF)]
# Lettres que l'application doit absolument savoir écrire, dont le « ڨ » tunisien.
TEXT = "abcdefghijklmnopqrstuvwxyzàâäçéèêëîïôöùûüÿœæŒÆÉÈÀÇ’“”«»…–—0123456789%€?!:;.,'©ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيڨڤپ،؛؟ًٌٍَُِّْ"
SIGN = "ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىي "


def contours(font, name):
    """Un glyphe en contours séparés, chacun avec sa boîte."""
    glyphs = font.getGlyphSet()
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    out, one = [], []
    for op in pen.value:
        one.append(op)
        if op[0] in ('closePath', 'endPath'):
            box = BoundsPen(glyphs)
            for method, args in one:
                getattr(box, method)(*args)
            out.append((box.bounds, one))
            one = []
    return out


def gaf(font):
    """Le « ڨ » (g de Ben Guerdane) manque à Zain : le corps du ق, les trois points du ڤ, posés à la même hauteur."""
    forms = {'': None, '.init': 16, '.medi': 17, '.fina': 18}
    lookups = font['GSUB'].table.LookupList.Lookup
    order = font.getGlyphOrder()
    for form, lookup in forms.items():
        subst = {} if lookup is None else next(
            s.mapping for s in (getattr(st, 'ExtSubTable', st) for st in lookups[lookup].SubTable) if 'uni0642' in s.mapping
        )
        qaf, veh = subst.get('uni0642', 'uni0642'), subst.get('uni06A4', 'uni06A4')
        body = sorted(contours(font, qaf), key=lambda c: c[0][1])
        body, two = body[:-2], body[-2:]
        three = sorted(contours(font, veh), key=lambda c: c[0][1])[-3:]
        middle = lambda dots: (min(b[0] for b, _ in dots) + max(b[2] for b, _ in dots)) / 2
        dx = round(middle(two) - middle(three))
        dy = round(min(b[1] for b, _ in two) - min(b[1] for b, _ in three))
        pen = TTGlyphPen(font.getGlyphSet())
        for _, ops in body:
            for method, args in ops:
                getattr(pen, method)(*args)
        for _, ops in three:
            for method, args in ops:
                getattr(pen, method)(*[(x + dx, y + dy) for x, y in args])
        name = 'uni06A8' + form
        order = order + [name]
        font.setGlyphOrder(order)
        font['glyf'].glyphs[name] = pen.glyph()
        font['glyf'].glyphOrder = order
        font['hmtx'].metrics[name] = font['hmtx'].metrics[qaf]
        font['GDEF'].table.GlyphClassDef.classDefs[name] = 1
        for anchors in font['GPOS'].table.LookupList.Lookup:
            for st in anchors.SubTable:
                st = getattr(st, 'ExtSubTable', st)
                if st.LookupType == 4 and qaf in st.BaseCoverage.glyphs:
                    record = st.BaseArray.BaseRecord[st.BaseCoverage.glyphs.index(qaf)]
                    st.BaseCoverage.glyphs.append(name)
                    st.BaseArray.BaseRecord.append(copy.deepcopy(record))
                    st.BaseArray.BaseCount = len(st.BaseArray.BaseRecord)
        if form:
            subst['uni06A8'] = name
        else:
            for table in font['cmap'].tables:
                if table.isUnicode():
                    table.cmap[0x6A8] = name


def centre(font, ascent, descent):
    """Le milieu de la ligne tombe au milieu des minuscules : un texte paraît centré dans un bouton, sur les trois plateformes."""
    font['hhea'].ascent = font['OS/2'].sTypoAscender = font['OS/2'].usWinAscent = ascent
    font['hhea'].descent = font['OS/2'].sTypoDescender = -descent
    font['OS/2'].usWinDescent = descent
    font['hhea'].lineGap = font['OS/2'].sTypoLineGap = 0


def save(font, name, codes, must):
    opts = subset.Options()
    opts.layout_features = ['*']
    opts.hinting = False
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    opts.glyph_names = False
    s = subset.Subsetter(opts)
    s.populate(unicodes=codes)
    s.subset(font)
    path = os.path.join(OUT, name)
    font.save(path)
    cmap = font.getBestCmap()
    font.flavor = 'woff2'
    font.save(os.path.join(OUT, 'web', name.replace('.ttf', '.woff2')))
    print(name, os.path.getsize(path) // 1024, 'Ko', font['name'].getDebugName(6), 'manquants :', [c for c in must if ord(c) not in cmap] or 'aucun')


os.makedirs(os.path.join(OUT, 'web'), exist_ok=True)
source = lambda pattern: TTFont(glob.glob(os.path.join(SRC, pattern), recursive=True)[0])
everything = [c for a, b in LATIN + ARABIC for c in range(a, b + 1)]
for weight in ('Regular', 'Bold', 'Black'):
    font = source(f'zain/**/Zain_*{weight}.ttf')
    gaf(font)
    centre(font, 900, 380)
    save(font, f'Zain-{weight}.ttf', everything, TEXT)
# La calligraphie n'écrit que des noms de lieux en arabe.
save(source('aref-ruqaa/**/ArefRuqaa_700Bold.ttf'), 'ArefRuqaa-Bold.ttf', [ord(c) for c in SIGN], SIGN)
