"""Encaixa a locução do ElevenLabs (um único take contínuo) na linha do tempo do vídeo.
1) transcreve com faster-whisper (palavras com tempo)  2) alinha ao roteiro (scripts/narration.json)
3) fatia cada fala nas pausas e posiciona no tempo de início do roteiro  4) gera narration.wav, SRT e captions.generated.ts
Uso: python scripts/fit_narration.py ../ElevenLabs_....mp3   (requer macOS afconvert e: pip install faster-whisper numpy)"""
import difflib, json, os, re, subprocess, sys, tempfile, unicodedata, wave
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SR = 44100; TOTAL = 90
src = os.path.abspath(sys.argv[1])
lines = json.load(open(f'{ROOT}/scripts/narration.json'))
WORDS = f'{ROOT}/scripts/elevenlabs.words.json'
# ajustes manuais depois de ouvir/inspecionar a transcrição: (início, fim) em segundos do arquivo original
OVERRIDE = {'n03': (None, 7.26), 'n11': (39.88, None), 'n16': (60.98, None)}

tmp = tempfile.mkdtemp(); wav = f'{tmp}/vo.wav'
subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', src, wav], check=True)
if not os.path.exists(WORDS):
    from faster_whisper import WhisperModel
    segs, _ = WhisperModel('small', compute_type='int8').transcribe(wav, language='pt', word_timestamps=True)
    json.dump([[w.word.strip(), round(w.start, 3), round(w.end, 3)] for s in segs for w in s.words], open(WORDS, 'w'), ensure_ascii=False)
words = json.load(open(WORDS))
norm = lambda w: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', w.lower()).encode('ascii', 'ignore').decode())
W = [(norm(w[0]), w[1], w[2], w[0]) for w in words if norm(w[0])]
st, own = [], []
for i, l in enumerate(lines):
    for t in l['text'].split():
        if norm(t): st.append(norm(t)); own.append(i)
sm = difflib.SequenceMatcher(None, st, [w[0] for w in W], autojunk=False)
tm = {}
for a, b, n in sm.get_matching_blocks():
    for k in range(n): tm[a + k] = b + k
a = np.frombuffer(wave.open(wav).readframes(wave.open(wav).getnframes()), np.int16).astype(np.float32) / 32768
a = a / np.abs(a).max() * 0.92
out = np.zeros(SR * (TOTAL + 2), np.float32)
timing, caps = [], []
spans = []
for i, l in enumerate(lines):
    idx = [tm[k] for k in range(len(st)) if own[k] == i and k in tm]
    s0, e0 = W[min(idx)][1], W[max(idx)][2]
    o = OVERRIDE.get(l['id'], (None, None)); s0 = o[0] if o[0] is not None else s0; e0 = o[1] if o[1] is not None else e0
    spans.append((s0, e0, min(idx), max(idx)))
for i, l in enumerate(lines):
    s0, e0, lo, hi = spans[i]
    prev_end = spans[i - 1][1] if i else 0; next_start = spans[i + 1][0] if i < len(lines) - 1 else len(a) / SR
    cs = max(s0 - 0.08, (prev_end + s0) / 2); ce = min(e0 + 0.15, (e0 + next_start) / 2)
    seg = a[int(cs * SR):int(ce * SR)].copy()
    f = int(0.012 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    place = l['start'] - (s0 - cs)
    p = int(place * SR); out[p:p + len(seg)] += seg[:len(out) - p]
    dur = e0 - s0
    timing.append({**l, 'duration': round(dur, 2), 'end': round(l['start'] + dur, 2)})
    # legendas: texto do ROTEIRO, tempos reais das palavras (interpola as palavras não reconhecidas)
    raw = [t for t in l['text'].split() if norm(t)]
    ks = [k for k in range(len(st)) if own[k] == i]
    tt = []
    for j, k in enumerate(ks):
        tt.append((W[tm[k]][1] - s0, W[tm[k]][2] - s0) if k in tm else None)
    for j in range(len(tt)):
        if tt[j] is None:
            pj = next((x for x in range(j - 1, -1, -1) if tt[x]), None); nj = next((x for x in range(j + 1, len(tt)) if tt[x]), None)
            lo_t = tt[pj][1] if pj is not None else 0.0; hi_t = tt[nj][0] if nj is not None else (e0 - s0)
            tt[j] = (lo_t, max(lo_t + 0.15, min(hi_t, lo_t + 0.6)))
    ws = [(raw[j], tt[j][0] + l['start'], tt[j][1] + l['start']) for j in range(len(raw))]
    ws[0] = (ws[0][0], l['start'], ws[0][2])
    text_len = len(' '.join(w[0] for w in ws))
    if text_len <= 58 or len(ws) < 4:
        groups = [ws]
    else:  # divide em duas partes equilibradas, preferindo depois de pontuação
        best, bj = 1e9, 1
        for j in range(2, len(ws) - 1):
            l1 = len(' '.join(w[0] for w in ws[:j])); l2 = text_len - l1 - 1
            pen = abs(l1 - l2) - (12 if ws[j - 1][0][-1] in '.,:;!?' else 0)
            if pen < best: best, bj = pen, j
        groups = [ws[:bj], ws[bj:]]
    for g in groups:
        caps.append({'text': ' '.join(w[0] for w in g), 'start': round(g[0][1], 3), 'end': round(g[-1][2], 3)})
for i in range(1, len(timing)):
    if timing[i]['start'] < timing[i - 1]['end'] + 0.05: print('SOBREPOSIÇÃO', timing[i - 1]['id'], timing[i - 1]['end'], timing[i]['id'], timing[i]['start'])
out = out[:SR * TOTAL]
with wave.open(f'{ROOT}/public/audio/narration.wav', 'wb') as o:
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(out, -1, 1) * 32767).astype(np.int16).tobytes())
json.dump(timing, open(f'{ROOT}/scripts/narration.timing.json', 'w'), ensure_ascii=False, indent=1)
# remove pontuação final de legenda isolada e garante fim <= próximo início
for i in range(len(caps) - 1): caps[i]['end'] = min(caps[i]['end'] + 0.25, caps[i + 1]['start'] - 0.02)
def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h:02d}:{m:02d}:{int(s):02d},{int(round((s % 1) * 1000)):03d}'
open(f'{ROOT}/public/captions-pt-BR.srt', 'w').write('\n'.join(f'{n}\n{ts(c["start"])} --> {ts(c["end"])}\n{c["text"]}\n' for n, c in enumerate(caps, 1)))
open(f'{ROOT}/src/captions.generated.ts', 'w').write('// gerado por scripts/fit_narration.py\nexport const CAPTIONS: {text: string; start: number; end: number}[] = ' + json.dumps(caps, ensure_ascii=False, indent=1) + ';\n')
for t in timing: print(t['id'], t['start'], '->', t['end'])
