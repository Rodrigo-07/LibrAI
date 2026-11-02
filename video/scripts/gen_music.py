"""Gera trilha original (síntese em numpy, sem direitos de terceiros) e efeitos sonoros.
Saídas: public/audio/music.wav (com ducking sob a locução), music-full.wav (sem ducking), sfx/*.wav"""
import os, wave
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SR = 44100; TOTAL = 90; N = SR * TOTAL
rng = np.random.default_rng(7)
def midi(m): return 440.0 * 2 ** ((m - 69) / 12)
def env_ad(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(t / max(a, 1e-4), 1) * np.exp(-t / d)
def bell(f, dur=2.2, amp=1.0, bright=2.0):
    n = int(SR * dur); t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * f * 3.5 * t) * bright * np.exp(-t * 3.0)
    return amp * np.sin(2 * np.pi * f * t + mod) * env_ad(n, 0.003, dur / 4.5)
def marimba(f, dur=0.5, amp=1.0):
    n = int(SR * dur); t = np.arange(n) / SR
    y = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 25)
    return amp * y * env_ad(n, 0.002, 0.16)
def bass(f, dur=0.8, amp=1.0):
    n = int(SR * dur); t = np.arange(n) / SR
    return amp * (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * env_ad(n, 0.01, 0.35)
def pad(freqs, dur, amp=1.0, att=1.0, rel=1.2):
    n = int(SR * dur); t = np.arange(n) / SR; y = np.zeros(n)
    for f in freqs:
        for det, w in ((0.996, 0.5), (1.0, 1.0), (1.004, 0.5)):
            y += w * (np.sin(2 * np.pi * f * det * t) + 0.25 * np.sin(2 * np.pi * 2 * f * det * t) + 0.08 * np.sin(2 * np.pi * 3 * f * det * t))
    e = np.minimum(t / att, 1) * np.minimum((dur - t) / rel, 1).clip(0, 1)
    return amp * y * e * (1 + 0.08 * np.sin(2 * np.pi * 0.35 * t)) / max(len(freqs), 1)
def kick(amp=1.0):
    n = int(SR * 0.3); t = np.arange(n) / SR
    f = 45 + 90 * np.exp(-t * 28); ph = 2 * np.pi * np.cumsum(f) / SR
    return amp * np.sin(ph) * np.exp(-t * 9)
def noise_burst(dur, hp=0.0, amp=1.0, decay=0.04):
    n = int(SR * dur); x = rng.standard_normal(n)
    if hp: x = x - np.convolve(x, np.ones(int(hp)) / int(hp), mode='same')
    return amp * x * np.exp(-np.arange(n) / SR / decay)
def clap(amp=1.0):
    y = np.zeros(int(SR * 0.25))
    for k, o in enumerate((0, 0.012, 0.026)):
        b = noise_burst(0.1, 8, amp * (0.6 if k < 2 else 1.0), 0.03); s = int(o * SR); y[s:s + len(b)] += b
    return y
def put(buf, y, t, g=1.0):
    s = int(t * SR)
    if s >= len(buf): return
    e = min(len(buf), s + len(y)); buf[s:e] += g * y[:e - s]
def reverb(x, sec=1.8, wet=0.25):
    n = int(SR * sec); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 3.2); ir /= np.abs(ir).sum() ** 0.5 * 4
    L = len(x) + n; F = 1 << (L - 1).bit_length()
    y = np.fft.irfft(np.fft.rfft(x, F) * np.fft.rfft(ir, F), F)[:len(x)]
    return x * (1 - wet) + y * wet * 3
BPM = 96; BEAT = 60 / BPM; BAR = BEAT * 4
CH = [([48, 55, 64], 36, [72, 76, 79, 84]),   # C
      ([47, 55, 62], 43, [71, 74, 79, 83]),   # G/B
      ([45, 52, 60], 33, [69, 72, 76, 81]),   # Am
      ([41, 48, 57], 29, [72, 77, 81, 84])]   # F
def chord_at(bar): return CH[int(bar) % 4]
music = np.zeros((2, N)); wetbus = np.zeros(N); drybus = np.zeros(N); lowbus = np.zeros(N)
def energy(t):
    if t < 10: return 0
    if t < 20: return 1
    if t < 35: return 2
    if t < 47: return 2
    if t < 65: return 3
    if t < 75: return 2
    if t < 83: return 0.5
    return 1
bars = int(TOTAL / BAR) + 1
for b in range(bars):
    t0 = b * BAR
    if t0 >= TOTAL: break
    triad, bn, arp = chord_at(b); e = energy(t0)
    put(wetbus, pad([midi(m) for m in triad] + [midi(triad[0] + 12)], BAR + 1.2, 0.30 if e < 3 else 0.36), t0)
    # melodia esparsa (celesta) sempre presente
    mel = [arp[(b * 3 + i) % 4] for i in range(4)]
    if e == 0:
        if t0 < 10 or b % 2 == 0: put(wetbus, bell(midi(mel[0] + (12 if t0 < 10 else 0)), 2.4, 0.22), t0 + BEAT * 0.5); put(wetbus, bell(midi(mel[2]), 2.4, 0.16), t0 + BEAT * 2.5)
    if e >= 1:
        for i in range(8):
            if e == 1 and i % 2: continue
            nt = arp[(i + b) % 4] + (12 if i % 4 == 3 else 0)
            put(drybus, marimba(midi(nt), 0.45, 0.20 if e < 3 else 0.24), t0 + i * BEAT / 2)
    if e >= 2:
        put(lowbus, bass(midi(bn), 0.9, 0.55), t0); put(lowbus, bass(midi(bn), 0.6, 0.4), t0 + BEAT * 2.5)
        for i in range(4): put(drybus, noise_burst(0.06, 10, 0.05, 0.02), t0 + i * BEAT + BEAT / 2)
        put(drybus, clap(0.10), t0 + BEAT); put(drybus, clap(0.10), t0 + BEAT * 3)
    if e >= 3:
        for i in range(4): put(lowbus, kick(0.5), t0 + i * BEAT)
        for i in range(16): put(drybus, marimba(midi(arp[(i + 2 * b) % 4] + 12), 0.25, 0.08), t0 + i * BEAT / 4)
        put(wetbus, bell(midi(mel[1] + 12), 2.0, 0.2), t0 + BEAT * 1.5)
    if e == 0.5:
        put(wetbus, bell(midi(mel[0]), 3.0, 0.25), t0); put(wetbus, bell(midi(mel[2]), 3.0, 0.2), t0 + BEAT * 2)
# momentos-chave
def sparkle(t, base=84, n=6, g=0.35):
    for i in range(n): put(wetbus, bell(midi(base + [0, 4, 7, 12, 16, 19][i]), 1.6, g * (1 - i * 0.08)), t + i * 0.07)
sparkle(10.0, 76, 6, 0.4)           # lâmpada acende (cena 2)
put(lowbus, kick(0.7), 10.0); put(wetbus, pad([midi(m) for m in (48, 55, 64, 72)], 4, 0.5, 0.05, 2.5), 10.0)
sparkle(83.0, 79, 6, 0.4)           # reveal final
final = [72, 79, 84, 88]
for i, m in enumerate(final): put(wetbus, bell(midi(m), 4.0, 0.34), 86.8 + i * 0.09)   # assinatura sonora
put(wetbus, pad([midi(m) for m in (48, 55, 64, 72, 79)], 3.4, 0.5, 0.05, 1.5), 86.8)
wet = reverb(wetbus, 1.8, 0.28); dry = drybus * 1.0 + lowbus
mono = wet + dry
# stereo leve
music[0] = mono + 0.12 * np.roll(mono, 90); music[1] = mono + 0.12 * np.roll(mono, -90)
# fades
t = np.arange(N) / SR
fade = np.minimum(t / 1.5, 1) * np.minimum((TOTAL - t) / 1.2, 1).clip(0, 1)
music *= fade
music /= np.abs(music).max(); music *= 0.8
# ducking sob locução
w = wave.open(f'{ROOT}/public/audio/narration.wav'); nar = np.abs(np.frombuffer(w.readframes(w.getnframes()), np.int16)).astype(float) / 32768
nar = np.pad(nar, (0, max(0, N - len(nar))))[:N]
k = int(0.25 * SR); envn = np.convolve(nar, np.ones(k) / k, mode='same'); envn = np.clip(envn * 14, 0, 1)
k2 = int(0.5 * SR); envn = np.convolve(envn, np.ones(k2) / k2, mode='same')
duck = 1 - 0.55 * envn
def save(path, arr):
    arr = np.atleast_2d(arr); os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, 'wb') as o:
        o.setnchannels(arr.shape[0]); o.setsampwidth(2); o.setframerate(SR)
        o.writeframes((np.clip(arr.T, -1, 1) * 32767).astype(np.int16).tobytes())
A = f'{ROOT}/public/audio'
save(f'{A}/music.wav', music * duck)
save(f'{A}/music-full.wav', music * 1.2)
# --- SFX ---
def sfx(name, y): save(f'{A}/sfx/{name}.wav', y / (np.abs(y).max() or 1) * 0.8)
y = np.zeros(int(SR * 2.5)); [put(y, bell(midi(72 + s), 1.8, 0.8), 0.06 * i) for i, s in enumerate((0, 4, 7, 12, 16))]; sfx('chime', reverb(y, 1.0, 0.2))
n = int(SR * 1.2); t = np.arange(n) / SR; x = rng.standard_normal(n); sweep = np.convolve(x, np.ones(30) / 30, mode='same')
sfx('whoosh', sweep * np.sin(np.pi * np.clip(t / 1.2, 0, 1)) ** 2 * np.linspace(0.6, 1, n))
y = np.zeros(int(SR * 1.5)); [put(y, bell(midi(m), 1.2, 0.8), 0.09 * i) for i, m in enumerate((79, 83, 86, 91))]; sfx('success', reverb(y, 1.0, 0.2))
sfx('pop', marimba(midi(88), 0.25, 1.0))
sfx('tick', marimba(midi(96), 0.12, 1.0))
sfx('scan', np.sin(2 * np.pi * np.cumsum(500 + 1500 * np.linspace(0, 1, int(SR * 0.8)) ** 2) / SR) * np.sin(np.pi * np.linspace(0, 1, int(SR * 0.8))) * 0.5)
print('ok')
