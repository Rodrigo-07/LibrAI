"""Gera a locução (voz do sistema macOS 'Luciana', pt-BR) e as legendas SRT.
Uso: python scripts/gen_narration.py   (requer macOS: say + afconvert)"""
import json, os, subprocess, wave, tempfile, re
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SR = 44100; TOTAL = 90
lines = json.load(open(f'{ROOT}/scripts/narration.json'))
track = np.zeros(int(SR * (TOTAL + 2)), np.float32)
tmp = tempfile.mkdtemp()
timing = []
for l in lines:
    aiff = f'{tmp}/{l["id"]}.aiff'; wav = f'{tmp}/{l["id"]}.wav'
    subprocess.run(['say', '-v', 'Luciana', '-r', '170', '-o', aiff, l['text']], check=True)
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', aiff, wav], check=True)
    w = wave.open(wav); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    a = a / (np.abs(a).max() or 1) * 0.9
    s = int(l['start'] * SR); track[s:s + len(a)] += a[:len(track) - s]
    dur = len(a) / SR
    timing.append({**l, 'duration': round(dur, 2), 'end': round(l['start'] + dur, 2)})
for i in range(1, len(timing)):
    if timing[i]['start'] < timing[i - 1]['end'] + 0.1:
        print('SOBREPOSIÇÃO:', timing[i - 1]['id'], timing[i - 1]['end'], '->', timing[i]['id'], timing[i]['start'])
track = track[:SR * TOTAL]
os.makedirs(f'{ROOT}/public/audio', exist_ok=True)
with wave.open(f'{ROOT}/public/audio/narration.wav', 'wb') as o:
    o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR)
    o.writeframes((np.clip(track, -1, 1) * 32767).astype(np.int16).tobytes())
json.dump(timing, open(f'{ROOT}/scripts/narration.timing.json', 'w'), ensure_ascii=False, indent=1)

def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h:02d}:{m:02d}:{int(s):02d},{int(round((s % 1) * 1000)):03d}'
def chunks(text, maxc=50):
    sents = re.split(r'(?<=[.!?:])\s+', text)
    out = []
    for s in sents:
        words = s.split(); cur = ''
        for wd in words:
            if len(cur) + len(wd) + 1 > maxc and cur: out.append(cur); cur = wd
            else: cur = (cur + ' ' + wd).strip()
        if cur:
            if out and len(cur) < 14 and len(out[-1]) + len(cur) < 60 and not out[-1].endswith(('.', '?', '!', ':')): out[-1] += ' ' + cur
            else: out.append(cur)
    return out
srt = []; n = 1; caps = []
for t in timing:
    cs = chunks(t['text']); tot = sum(len(c) for c in cs); cur = t['start']
    for c in cs:
        d = t['duration'] * len(c) / tot
        srt.append(f'{n}\n{ts(cur)} --> {ts(cur + d - 0.02)}\n{c}\n'); caps.append({'text': c, 'start': round(cur, 3), 'end': round(cur + d - 0.02, 3)}); n += 1; cur += d
open(f'{ROOT}/public/captions-pt-BR.srt', 'w').write('\n'.join(srt))
open(f'{ROOT}/src/captions.generated.ts', 'w').write('// gerado por scripts/gen_narration.py\nexport const CAPTIONS: {text: string; start: number; end: number}[] = ' + json.dumps(caps, ensure_ascii=False, indent=1) + ';\n')
print(json.dumps([(t['id'], t['start'], t['end']) for t in timing]))
