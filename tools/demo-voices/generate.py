"""Voix de démonstration de HKEYA : une phrase = un segment, pour un texte synchronisé exact.

Moteur : Supertonic 3 (code MIT, modèle OpenRAIL-M) via sherpa-onnx. Usage :
    python generate.py <dossier du modèle> <dossier audio de sortie> <fichier JSON de sortie>
"""
import json, subprocess, sys, tempfile, os
import numpy as np, sherpa_onnx, soundfile as sf

MODEL, OUT, META = sys.argv[1:4]
m = lambda n: os.path.join(MODEL, n)
cfg = sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    supertonic=sherpa_onnx.OfflineTtsSupertonicModelConfig(m('duration_predictor.onnx'), m('text_encoder.onnx'), m('vector_estimator.onnx'),
                                                           m('vocoder.onnx'), m('tts.json'), m('unicode_indexer.bin'), m('voice.bin')),
    num_threads=2, provider='cpu'))
tts = sherpa_onnx.OfflineTts(cfg)
SR = tts.sample_rate

def trim(x, floor=0.006, keep=0.05):
    """Coupe les silences de bord, garde 50 ms d'air."""
    win = int(.01 * SR); e = np.array([np.sqrt(np.mean(x[i:i + win] ** 2)) for i in range(0, max(1, len(x) - win), win)])
    on = np.where(e > floor)[0]
    if not len(on): return x
    a = max(0, on[0] * win - int(keep * SR)); b = min(len(x), (on[-1] + 1) * win + int(2 * keep * SR))
    y = x[a:b].copy(); n = int(.012 * SR); y[:n] *= np.linspace(0, 1, n); y[-n:] *= np.linspace(1, 0, n)
    return y

def speak(text, lang, sid):
    g = sherpa_onnx.GenerationConfig(); g.sid = sid; g.num_steps = 12; g.speed = 0.96
    g.extra = {'lang': 'ar' if lang == 'tn' else lang}
    a = tts.generate(text, g); return trim(np.array(a.samples, dtype=np.float32))

src = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stories.source.json'), encoding='utf-8'))
os.makedirs(OUT, exist_ok=True); res = {}
only = set(sys.argv[4:])
for s in src['stories']:
    if only and s['id'] not in only: continue
    parts = [np.zeros(int(.35 * SR), np.float32)]; t = .35; segs = []
    for i, l in enumerate(s['lines']):
        text, say = (l, l) if isinstance(l, str) else (l['t'], l['say'])
        x = speak(say, s['lang'], s['sid']); d = len(x) / SR
        segs.append({'s': round(t * 1000), 'e': round((t + d) * 1000), 't': text}); parts.append(x); t += d
        gap = .62 if i < len(s['lines']) - 1 else .9
        parts.append(np.zeros(int(gap * SR), np.float32)); t += gap
    x = np.concatenate(parts)
    with tempfile.TemporaryDirectory() as td:
        w = os.path.join(td, 'a.wav'); sf.write(w, x, SR)
        o = os.path.join(OUT, s['id'].replace('demo-', '') + '.mp3')
        # Même niveau perçu pour toutes les histoires, puis MP3 mono léger.
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-af', 'highpass=f=70,loudnorm=I=-18:TP=-2:LRA=9', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', o], check=True)
    peaks = [float(np.sqrt(np.mean(c ** 2))) for c in np.array_split(x, 48)]; mx = max(peaks) or 1
    res[s['id']] = {'durationMs': round(len(x) / SR * 1000), 'segments': segs, 'peaks': [round(p / mx, 2) for p in peaks]}
    print(s['id'], round(len(x) / SR, 1), 's', os.path.getsize(o) // 1024, 'Ko', flush=True)
json.dump(res, open(META, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
