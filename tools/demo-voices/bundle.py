"""Assemble textes et minutages en un seul fichier lu par l'application : src/services/demo/stories.generated.json"""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.join(here, '..', '..')
src = json.load(open(os.path.join(here, 'stories.source.json'), encoding='utf-8')); times = json.load(open(sys.argv[1], encoding='utf-8'))
out = []
for s in src['stories']:
    t = times[s['id']]
    out.append({k: s[k] for k in ('id', 'teller', 'lang', 'theme', 'region', 'place', 'title', 'summary', 'daysAgo')} | {'durationMs': t['durationMs'], 'segments': t['segments']})
p = os.path.join(root, 'src', 'services', 'demo', 'stories.generated.json'); os.makedirs(os.path.dirname(p), exist_ok=True)
json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=1); open(p, 'a').write('\n'); print(len(out), 'histoires')
