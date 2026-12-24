"""Prépare les polices de HKEYA : latin + arabe, sans les alphabets inutilisés.

Usage : python build.py <dossier node_modules/@expo-google-fonts> <dossier de sortie>
Sources : Reem Kufi et Readex Pro, licence SIL OFL 1.1 (voir assets/fonts/OFL.txt).
"""
import copy, glob, os, sys
from fontTools import subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

SRC, OUT = sys.argv[1:3]
FACES = {'reem-kufi/**/ReemKufi_600SemiBold.ttf': 'HkeyaKufi-SemiBold.ttf', 'readex-pro/**/ReadexPro_400Regular.ttf': 'ReadexPro-Regular.ttf',
         'readex-pro/**/ReadexPro_500Medium.ttf': 'ReadexPro-Medium.ttf', 'readex-pro/**/ReadexPro_600SemiBold.ttf': 'ReadexPro-SemiBold.ttf'}
RANGES = [(0x20, 0x7E), (0xA0, 0xFF), (0x100, 0x17F), (0x200C, 0x200F), (0x2010, 0x2026), (0x202F, 0x202F), (0x2030, 0x203A), (0x20AC, 0x20AC),
          (0x2190, 0x2193), (0x2212, 0x2212), (0x600, 0x6FF), (0xFB50, 0xFDFF), (0xFE70, 0xFEFF)]
codes = [c for a, b in RANGES for c in range(a, b + 1)]
# Lettres que l'application doit absolument savoir écrire, dont le « ڨ » tunisien.
MUST = "abcdefghijklmnopqrstuvwxyzàâäçéèêëîïôöùûüÿœæŒÆÉÈÀÇ’“”«»…–—0123456789%€?!:;.,'ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيڨڤپ،؛؟ًٌٍَُِّْ"


def add_glyph(font, name, like, glyph, unicode=None):
    """Ajoute une lettre qui se comporte comme `like` : même chasse, même classe, mêmes points d'accroche des voyelles."""
    font.setGlyphOrder(font.getGlyphOrder() + [name]) if name not in font.getGlyphOrder() else None
    font['glyf'].glyphs[name] = glyph; font['glyf'].glyphOrder = font.getGlyphOrder()
    font['hmtx'].metrics[name] = font['hmtx'].metrics[like]
    font['GDEF'].table.GlyphClassDef.classDefs[name] = 1
    if unicode:
        for t in font['cmap'].tables:
            if t.isUnicode(): t.cmap[unicode] = name
    for lookup in font['GPOS'].table.LookupList.Lookup:
        for st in lookup.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            if st.LookupType == 4 and like in st.BaseCoverage.glyphs:
                i = st.BaseCoverage.glyphs.index(like); st.BaseCoverage.glyphs.append(name)
                st.BaseArray.BaseRecord.append(copy.deepcopy(st.BaseArray.BaseRecord[i])); st.BaseArray.BaseCount = len(st.BaseArray.BaseRecord)

def composite(font, *parts):
    pen = TTGlyphPen(font.getGlyphSet())
    for name, x, y, flip in parts: pen.addComponent(name, (1, 0, 0, -1 if flip else 1, x, y))
    return pen.glyph()

def tunisian_letters(font, kufi):
    """Le « ڨ » (g de Ben Guerdane) et le « پ » manquent aux deux familles : on les compose avec leurs propres dessins."""
    gsub = font['GSUB'].table.LookupList.Lookup
    if kufi:
        add_glyph(font, 'gafTunisian-ar', 'qaf-ar', copy.deepcopy(font['glyf']['qaf-ar']), 0x6A8)
        for lookup in gsub:
            for st in lookup.SubTable:
                st = getattr(st, 'ExtSubTable', st)
                if st.LookupType == 2 and st.mapping.get('qaf-ar'):
                    st.mapping['gafTunisian-ar'] = [g.replace('twodotshorizontalabove-ar', 'threedotsupabove-ar') for g in st.mapping['qaf-ar']]
        return
    gl = font['glyf']; off = lambda g: next((c.x, c.y) for c in gl[g].components if 'dot' in c.glyphName)
    # Dessous du ب : on pose les trois points, pointe en bas, à la hauteur du point d'origine.
    dot, three = gl['dotbelowar'], gl['threedotsupabovear']; drop = dot.yMax + three.yMin
    for form in ('', '.fina', '.init', '.medi'):
        base = ('uni066F' + form) if form in ('', '.fina') else 'uni06A1' + form
        add_glyph(font, 'uni06A8' + form, 'uni0642' + form, composite(font, (base, 0, 0, 0), ('threedotsupabovear', *off('uni0642' + form), 0)), 0x6A8 if not form else None)
        x, y = off('uni0628' + form)
        add_glyph(font, 'uni067E' + form, 'uni0628' + form, composite(font, ('uni066E' + form, 0, 0, 0), ('threedotsupabovear', x + (dot.xMin + dot.xMax - three.xMin - three.xMax) // 2, y + drop, 1)), 0x67E if not form else None)
    for lookup in gsub:
        for st in lookup.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            if st.LookupType == 1:
                for new, old in (('uni06A8', 'uni0642'), ('uni067E', 'uni0628')):
                    to = st.mapping.get(old, '')
                    if to.startswith(old + '.') and to[len(old):] in ('.fina', '.init', '.medi'): st.mapping[new] = new + to[len(old):]

os.makedirs(OUT, exist_ok=True)
for pattern, name in FACES.items():
    font = TTFont(glob.glob(os.path.join(SRC, pattern), recursive=True)[0])
    kufi = name.startswith('HkeyaKufi')
    tunisian_letters(font, kufi)
    if kufi:
        # L'espace d'origine est réglée pour l'arabe : trop étroite entre deux mots latins en gros corps.
        for space in (0x20, 0xA0):
            glyph = font.getBestCmap()[space]; font['hmtx'].metrics[glyph] = (round(font['head'].unitsPerEm * 0.27), 0)
        # Les formes simples du ة, du م et du ع (cv01) deviennent les formes par défaut : plus lisibles dans les titres.
        # Pas celle du ك, qui s'y lit comme un ط. L'alef droit vient de cv03.
        gsub = font['GSUB'].table
        for rec in gsub.FeatureList.FeatureRecord:
            if rec.FeatureTag != 'cv01': continue
            rec.FeatureTag = 'calt'; rec.Feature.FeatureParams = None
            for i in rec.Feature.LookupListIndex:
                for st in gsub.LookupList.Lookup[i].SubTable:
                    st = getattr(st, 'ExtSubTable', st)
                    if st.LookupType == 1 and 'kaf-ar.isol' in st.mapping:
                        st.mapping = {k: v for k, v in st.mapping.items() if not k.startswith('kaf-ar')} | {'alef-ar.isol': 'alef-ar.isol.3'}
        # Police modifiée, donc renommée. iOS retrouve une police embarquée par son nom PostScript.
        for record in font['name'].names:
            text = record.toUnicode()
            if record.nameID in (1, 3, 4, 6, 16): record.string = text.replace('ReemKufi', 'HkeyaKufi').replace('Reem Kufi', 'Hkeya Kufi')
    opts = subset.Options(); opts.layout_features = ['*']; opts.hinting = False; opts.name_IDs = ['*']; opts.notdef_outline = True; opts.glyph_names = False
    s = subset.Subsetter(opts); s.populate(unicodes=codes); s.subset(font)
    path = os.path.join(OUT, name); font.save(path)
    cmap = font.getBestCmap(); missing = [c for c in MUST if ord(c) not in cmap]
    print(name, os.path.getsize(path) // 1024, 'Ko', 'manquants :', missing or 'aucun')
