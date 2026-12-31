"""Dessine la carte de HKEYA : les 24 gouvernorats, et la terre des pays voisins pour ne pas faire de la Tunisie une île.

Usage : python tools/images/carte.py <gouvernorats simplifiés.geojson> <ne_10m_admin_1_states_provinces.geojson>
Gouvernorats : geoBoundaries (données OpenStreetMap, licence ODbL). Pays voisins : Natural Earth, domaine public.
"""
import json, math, os, sys

from shapely.geometry import box, shape
from shapely.ops import unary_union
from shapely.validation import make_valid

GOV, NE = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'features', 'map', 'shape.json')
SCALE, WEST, NORTH = 117.6, 7.45, 37.62
KX = math.cos(math.radians(34)) * SCALE
CODES = {
    'Tunis': 'tunis', 'Ariana': 'ariana', 'Ben Arous': 'benarous', 'Manouba': 'manouba', 'Bizerte': 'bizerte', 'Nabeul': 'nabeul',
    'Zaghouan': 'zaghouan', 'Béja': 'beja', 'Jendouba': 'jendouba', 'El Kef': 'kef', 'Siliana': 'siliana', 'Sousse': 'sousse',
    'Monastir': 'monastir', 'Mahdia': 'mahdia', 'Kairouan': 'kairouan', 'Kasserine': 'kasserine', 'Sidi Bouzid': 'sidibouzid', 'Sfax': 'sfax',
    'Gafsa': 'gafsa', 'Tozeur': 'tozeur', 'Kébili': 'kebili', 'Gabès': 'gabes', 'Médenine': 'medenine', 'Tataouine': 'tataouine',
}
xy = lambda p: (round((p[0] - WEST) * KX, 1), round((NORTH - p[1]) * SCALE, 1))
number = lambda v: f'{v:g}'


def path(geometry, smallest=0.0):
    out = []
    for polygon in getattr(geometry, 'geoms', [geometry]):
        if polygon.geom_type != 'Polygon' or polygon.area < smallest:
            continue
        points = [xy(p) for p in polygon.exterior.coords[:-1]]
        out.append('M' + 'L'.join(f'{number(x)} {number(y)}' for x, y in points) + 'Z')
    return ''.join(out)


regions, centres, shapes = {}, {}, []
for feature in json.load(open(GOV, encoding='utf8'))['features']:
    name = feature['properties']['shapeName']
    if name not in CODES:
        sys.exit(f'gouvernorat inconnu : {name}')
    geometry = make_valid(shape(feature['geometry']))
    shapes.append(geometry)
    regions[CODES[name]] = path(geometry)
    largest = max(getattr(geometry, 'geoms', [geometry]), key=lambda g: g.area)
    centres[CODES[name]] = list(xy(largest.representative_point().coords[0]))
assert len(regions) == 24

window = box(5.2, 29.2, 13.4, 38.2)
around = unary_union([
    make_valid(shape(f['geometry'])).intersection(window)
    for f in json.load(open(NE, encoding='utf8'))['features']
    if f['properties']['adm0_a3'] in ('DZA', 'LBY')
])
# Un peu plus large que la frontière, pour passer sous la Tunisie sans laisser de liseré de mer entre deux sources différentes.
country = unary_union(shapes).buffer(0.02)
neighbours = unary_union([around, around.buffer(0.12).intersection(country)]).simplify(0.012)
left, bottom, right, top = unary_union(shapes).bounds
json.dump(
    {
        'size': [xy((right, bottom))[0], xy((right, bottom))[1]],
        'regions': {code: regions[code] for code in sorted(regions)},
        'centres': {code: centres[code] for code in sorted(centres)},
        'neighbours': path(neighbours, 0.001),
    },
    open(OUT, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'),
)
print(os.path.getsize(OUT) // 1024, 'Ko', xy((left, top)), xy((right, bottom)))
