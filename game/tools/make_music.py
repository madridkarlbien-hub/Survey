# Author: Karl Bien Madrid
"""Compose and synthesize the background music (no samples, no copyright).

Stereo, with a warm pad, a soft bass, kulintang gongs, a bamboo-flute lead,
gentle dabakan-style drums and a shared reverb. Each track is written as
phrases with rests and a chord progression, so it breathes instead of
hammering the same notes. Loops seamlessly (the reverb tail wraps around).
Writes hub.ogg, battle.ogg and boss.ogg into game/audio/music/.
Needs numpy, scipy and ffmpeg. Run: python3 -I game/tools/make_music.py
"""
import os
import subprocess
import tempfile
import wave

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

RATE = 32000
rng = np.random.default_rng(11)

# D minor pentatonic (D F G A C) and its chords.
D = 146.83
PENTA = [0, 3, 5, 7, 10]


def hz(semitones, base=D):
    return base * 2 ** (semitones / 12)


def penta(degree, base=D):
    octave, step = divmod(degree, len(PENTA))
    return hz(PENTA[step] + 12 * octave, base)


def t_axis(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def adsr(n, a, d, s, r, total):
    t = np.arange(n) / RATE
    env = np.where(t < a, t / max(a, 1e-4), np.maximum(s, 1 - (1 - s) * (t - a) / max(d, 1e-4)))
    release = np.clip((total - t) / max(r, 1e-4), 0, 1)
    return env * np.where(t > total - r, release, 1)


def lp(x, cutoff, order=2):
    return sosfilt(butter(order, cutoff, "low", fs=RATE, output="sos"), x)


def hp(x, cutoff, order=2):
    return sosfilt(butter(order, cutoff, "high", fs=RATE, output="sos"), x)


def bp(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], "band", fs=RATE, output="sos"), x)


# ------------------------------------------------------------------ instruments
def pad(freqs, seconds, bright=1400):
    """Warm string-like pad: detuned soft saws per chord note, filtered."""
    t = t_axis(seconds)
    left = np.zeros_like(t)
    right = np.zeros_like(t)
    for f in freqs:
        for detune, side in ((-0.06, 0), (0.06, 1), (0.0, 2)):
            ff = f * 2 ** (detune / 12)
            wave_ = sum(np.sin(2 * np.pi * ff * k * t + rng.uniform(0, 6.28)) / k for k in range(1, 7))
            if side == 0:
                left += wave_
            elif side == 1:
                right += wave_
            else:
                left += wave_ * 0.5
                right += wave_ * 0.5
    env = adsr(len(t), 0.9, 0.5, 0.85, 1.2, seconds)
    return np.stack([lp(left, bright), lp(right, bright)]) * env / (len(freqs) * 3)


def gong(freq, seconds=1.6, velocity=1.0):
    """Kulintang gong: inharmonic bronze partials, soft mallet strike."""
    t = t_axis(seconds)
    out = np.zeros_like(t)
    for ratio, amp, decay in ((1.0, 1.0, 0.9), (2.0, 0.35, 0.45), (2.76, 0.16, 0.3), (5.4, 0.05, 0.12)):
        out += amp * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t / decay)
    strike = lp(rng.standard_normal(len(t)), 3000) * np.exp(-t / 0.005) * 0.25
    return (out + strike) * np.clip(t / 0.003, 0, 1) * velocity


def agung(freq, seconds=4.0, velocity=1.0):
    """Big hanging bass gong with its slow beating hum."""
    t = t_axis(seconds)
    beat = 1 + 0.003 * np.sin(2 * np.pi * 2.7 * t)
    out = np.sin(2 * np.pi * freq * beat * t) + 0.3 * np.sin(2 * np.pi * freq * 2.02 * t) * np.exp(-t / 0.8)
    return out * np.clip(t / 0.02, 0, 1) * np.exp(-t / 1.8) * velocity


def flute(freq, seconds, velocity=1.0):
    """Bamboo flute: a sine with breath, gentle vibrato that grows in."""
    t = t_axis(seconds)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.4, 0, 1)
    phase = 2 * np.pi * np.cumsum(freq * vib) / RATE
    tone = np.sin(phase) + 0.18 * np.sin(2 * phase) + 0.06 * np.sin(3 * phase)
    breath = bp(rng.standard_normal(len(t)), freq * 0.9, min(freq * 3.0, RATE / 2 - 100)) * 0.12
    env = adsr(len(t), 0.08, 0.2, 0.8, min(0.25, seconds * 0.4), seconds)
    return (tone + breath) * env * velocity


def bass(freq, seconds, velocity=1.0):
    t = t_axis(seconds)
    out = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t)
    return out * adsr(len(t), 0.01, 0.25, 0.55, 0.08, seconds) * velocity


def dabakan(pitch=90, velocity=1.0):
    """Goblet drum: a round low thump."""
    t = t_axis(0.45)
    sweep = pitch * (1 + 0.8 * np.exp(-t / 0.03))
    body = np.sin(2 * np.pi * np.cumsum(sweep) / RATE) * np.exp(-t / 0.16)
    skin = lp(rng.standard_normal(len(t)), 1800) * np.exp(-t / 0.01) * 0.25
    return (body + skin) * velocity


def tap(velocity=1.0):
    """A light open-hand tap on the drum edge."""
    t = t_axis(0.18)
    tone = np.sin(2 * np.pi * 330 * t) * np.exp(-t / 0.04)
    slap = bp(rng.standard_normal(len(t)), 900, 4000) * np.exp(-t / 0.012) * 0.6
    return (tone * 0.5 + slap) * velocity


def shaker(velocity=1.0):
    t = t_axis(0.09)
    return bp(rng.standard_normal(len(t)), 5000, 11000) * np.exp(-t / 0.025) * velocity


# ------------------------------------------------------------------ arranging
class Track:
    def __init__(self, bpm, bars):
        self.beat = 60.0 / bpm
        self.length = bars * 4 * self.beat
        self.bars = bars
        n = int((self.length + 6.0) * RATE)
        self.dry = np.zeros((2, n))
        self.wet = np.zeros((2, n))

    def add(self, sound, at_beat, gain=1.0, pan=0.0, reverb=0.3):
        start = int(at_beat * self.beat * RATE)
        if sound.ndim == 1:
            left, right = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
            sound = np.stack([sound * left, sound * right])
        end = min(self.dry.shape[1], start + sound.shape[1])
        if start >= end:
            return
        piece = sound[:, : end - start] * gain
        self.dry[:, start:end] += piece * (1 - reverb * 0.5)
        self.wet[:, start:end] += piece * reverb

    def render(self, room=2.2):
        ir_len = int(room * RATE)
        t = np.arange(ir_len) / RATE
        irs = []
        for side in range(2):
            noise = rng.standard_normal(ir_len) * np.exp(-t * 6.9 / room)
            irs.append(lp(noise, 5000) * 0.08)
        wet = np.stack([fftconvolve(self.wet[i], irs[i])[: self.wet.shape[1]] for i in range(2)])
        mixed = self.dry + wet
        loop = int(self.length * RATE)
        tail = mixed[:, loop:]
        mixed = mixed[:, :loop].copy()
        mixed[:, : tail.shape[1]] += tail  # seamless loop
        mixed = hp(mixed, 30)
        mixed /= np.max(np.abs(mixed)) or 1.0
        return np.tanh(mixed * 1.6) / np.tanh(1.6) * 0.88


# Chords as scale-friendly triads/sevenths over D minor: i, VI, III, VII.
CHORDS = {
    "Dm": [hz(0), hz(3), hz(7), hz(10)],
    "Bb": [hz(-4), hz(0), hz(3), hz(7)],
    "F": [hz(3), hz(7), hz(10), hz(15)],
    "C": [hz(-2), hz(2), hz(5), hz(10)],
    "Gm": [hz(-7), hz(-2), hz(3), hz(5)],
    "A": [hz(-5), hz(-1), hz(2), hz(7)],
}
ROOTS = {"Dm": hz(-12), "Bb": hz(-16), "F": hz(-9), "C": hz(-14), "Gm": hz(-19), "A": hz(-17)}


def phrase(track, start_beat, notes, instrument, gain, pan=0.0, reverb=0.35, base=D, length_scale=1.0):
    """notes: (beat offset, scale degree, beats long, velocity)."""
    for offset, degree, beats, vel in notes:
        if degree is None:
            continue
        seconds = beats * track.beat * length_scale
        if instrument is gong:
            sound = gong(penta(degree, base), max(1.2, seconds + 0.8), vel)
        else:
            sound = instrument(penta(degree, base), seconds, vel)
        track.add(sound, start_beat + offset, gain, pan, reverb)


def hub():
    tr = Track(70, 16)
    prog = ["Dm", "Bb", "F", "C"] * 4
    for bar, chord in enumerate(prog):
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 1.2, 1100), bar * 4, 0.55, 0, 0.6)
        if bar % 2 == 0:
            tr.add(agung(ROOTS[chord] / 2 * 2, 5.0, 0.8), bar * 4, 0.35, 0, 0.4)
    # Flute: a question (bars 1-4), an answer (5-8), then gongs take over and the flute returns.
    question = [(0, 7, 1.5, 0.9), (1.5, 8, 0.5, 0.7), (2, 9, 2, 0.9), (5, 8, 1, 0.7), (6, 7, 1, 0.7), (7, 5, 3, 0.8),
                (12, 7, 1, 0.8), (13, 8, 1, 0.7), (14, 7, 1, 0.7), (15, 6, 1, 0.6)]
    answer = [(0, 5, 1.5, 0.8), (1.5, 6, 0.5, 0.6), (2, 7, 2, 0.8), (5, 6, 1, 0.7), (6, 5, 1, 0.7), (7, 4, 3, 0.8),
              (12, 5, 1, 0.7), (13, 4, 1, 0.6), (14, 2, 2, 0.8)]
    phrase(tr, 0, question, flute, 0.32, -0.15, 0.45)
    phrase(tr, 16, answer, flute, 0.32, -0.15, 0.45)
    sparkle = [(0, 10, 1, 0.6), (1, 12, 1, 0.5), (2, 11, 2, 0.5), (4, 9, 1, 0.5), (6, 10, 2, 0.6),
               (8, 12, 1, 0.5), (9, 11, 1, 0.45), (10, 9, 2, 0.5), (12, 7, 4, 0.55)]
    phrase(tr, 32, sparkle, gong, 0.22, 0.35, 0.5)
    phrase(tr, 48, question[:6], flute, 0.3, -0.15, 0.45)
    phrase(tr, 56, [(0, 5, 2, 0.7), (2, 4, 2, 0.6), (4, 2, 4, 0.7)], flute, 0.3, -0.15, 0.45)
    # Night air: sparse crickets, far right and left.
    for k in range(40):
        t = t_axis(0.04)
        chirp = np.sin(2 * np.pi * 4300 * t) * np.exp(-t / 0.012)
        tr.add(chirp, rng.uniform(0, 63), 0.03, rng.choice([-0.8, 0.8]), 0.2)
    return tr.render(2.6)


def battle():
    tr = Track(108, 32)
    prog = ["Dm", "Dm", "Bb", "C"] * 8
    for bar, chord in enumerate(prog):
        b = bar * 4
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 0.6, 1600), b, 0.32, 0, 0.5)
        # Bass ostinato: root, root, fifth-ish, with a push into the next bar.
        root = ROOTS[chord]
        for at, mult, vel in ((0, 1, 1.0), (1.5, 1, 0.7), (2, 1.5, 0.8), (3, 1, 0.7), (3.5, 2, 0.6)):
            tr.add(bass(root * mult, 0.45 * tr.beat * 2, vel), b + at, 0.42, 0, 0.1)
        # Drums: dabakan on 1 and the "and" of 2, taps on 2 and 4, soft swung shaker.
        tr.add(dabakan(85, 1.0), b + 0, 0.5, 0, 0.15)
        tr.add(dabakan(95, 0.7), b + 1.5, 0.5, 0, 0.15)
        tr.add(dabakan(85, 0.85), b + 2, 0.5, 0, 0.15)
        tr.add(tap(0.8), b + 1, 0.3, 0.2, 0.2)
        tr.add(tap(0.9), b + 3, 0.3, 0.2, 0.2)
        if bar >= 8:
            for k in range(4):
                tr.add(shaker(0.8 if k % 2 == 0 else 0.5), b + k + 0.55, 0.12, -0.4, 0.15)
        if bar % 8 == 7:
            for k, at in enumerate((2.5, 3, 3.25, 3.5, 3.75)):
                tr.add(tap(0.5 + k * 0.1), b + at, 0.3, -0.2 + k * 0.1, 0.2)
        if bar % 4 == 0:
            tr.add(agung(root, 3.5, 0.9), b, 0.3, 0, 0.4)
    a = [(0, 7, 0.5, 1.0), (0.5, 8, 0.5, 0.7), (1, 9, 1, 0.9), (2, 8, 0.5, 0.7), (2.5, 7, 0.5, 0.7), (3, 5, 1, 0.8),
         (4.5, 5, 0.5, 0.6), (5, 7, 0.5, 0.8), (5.5, 8, 0.5, 0.7), (6, 7, 2, 0.9),
         (8, 9, 0.5, 1.0), (8.5, 10, 0.5, 0.8), (9, 9, 0.5, 0.7), (9.5, 8, 0.5, 0.7), (10, 7, 1, 0.9),
         (12, 5, 0.5, 0.8), (12.5, 4, 0.5, 0.6), (13, 5, 1, 0.8), (14, 7, 2, 0.9)]
    b_ = [(0, 10, 1, 1.0), (1, 9, 0.5, 0.8), (1.5, 10, 0.5, 0.7), (2, 12, 2, 1.0), (4.5, 10, 0.5, 0.7),
          (5, 9, 0.5, 0.8), (5.5, 8, 0.5, 0.7), (6, 9, 2, 0.9), (8, 7, 0.5, 0.9), (8.5, 8, 0.5, 0.7),
          (9, 9, 1, 0.9), (10, 10, 1, 0.8), (11, 9, 1, 0.7), (12, 7, 4, 1.0)]
    phrase(tr, 16, a, gong, 0.36, 0.25, 0.3)
    phrase(tr, 32, b_, gong, 0.36, 0.25, 0.3)
    phrase(tr, 48, a, gong, 0.36, 0.25, 0.3)
    phrase(tr, 64, b_, gong, 0.34, 0.25, 0.3)
    phrase(tr, 64, [(0, 5, 4, 0.7), (4, 7, 4, 0.7), (8, 4, 4, 0.7), (12, 5, 4, 0.7)], flute, 0.2, -0.3, 0.5)
    phrase(tr, 80, a, gong, 0.34, 0.25, 0.3)
    phrase(tr, 96, b_, gong, 0.34, 0.25, 0.3)
    phrase(tr, 96, [(0, 12, 2, 0.6), (2, 10, 2, 0.6), (4, 9, 4, 0.6), (8, 10, 2, 0.6), (10, 9, 2, 0.6), (12, 7, 4, 0.6)],
           flute, 0.18, -0.3, 0.5)
    return tr.render(1.8)


def boss():
    tr = Track(126, 32)
    prog = ["Dm", "Dm", "Bb", "A"] * 8
    for bar, chord in enumerate(prog):
        b = bar * 4
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 0.4, 1900), b, 0.3, 0, 0.45)
        root = ROOTS[chord]
        for k in range(8):
            tr.add(bass(root * (2 if k % 4 == 3 else 1), 0.4 * tr.beat, 0.9 if k % 2 == 0 else 0.6), b + k * 0.5, 0.4, 0, 0.1)
        for at, pitch, vel in ((0, 80, 1.0), (0.75, 95, 0.6), (1.5, 85, 0.8), (2, 80, 1.0), (2.75, 95, 0.6), (3.5, 90, 0.8)):
            tr.add(dabakan(pitch, vel), b + at, 0.55, 0, 0.15)
        tr.add(tap(1.0), b + 1, 0.32, 0.25, 0.2)
        tr.add(tap(1.0), b + 3, 0.32, 0.25, 0.2)
        for k in range(8):
            tr.add(shaker(0.8 if k % 2 == 0 else 0.45), b + k * 0.5, 0.11, -0.4, 0.1)
        if bar % 2 == 0:
            tr.add(agung(root, 3.0, 1.0), b, 0.36, 0, 0.45)
    riff = [(0, 5, 0.5, 1.0), (0.5, 5, 0.5, 0.6), (1, 7, 0.5, 0.9), (1.5, 8, 0.5, 0.8), (2, 7, 0.5, 0.9),
            (2.5, 5, 0.5, 0.7), (3, 4, 1, 0.9), (4, 5, 0.5, 1.0), (4.5, 5, 0.5, 0.6), (5, 8, 0.5, 0.9),
            (5.5, 9, 0.5, 0.8), (6, 10, 1, 1.0), (7, 9, 1, 0.8)]
    for start in range(8, 128, 8):
        phrase(tr, start, riff, gong, 0.34 if start < 64 else 0.38, 0.25, 0.3)
    for start in (64, 96):
        phrase(tr, start, [(0, 10, 4, 0.8), (4, 12, 4, 0.8), (8, 13, 4, 0.8), (12, 12, 2, 0.8), (14, 10, 2, 0.8),
                           (16, 9, 8, 0.8), (24, 10, 8, 0.8)], flute, 0.18, -0.3, 0.5)
    return tr.render(1.6)


def write_ogg(path, stereo):
    data = (np.clip(stereo, -1, 1).T * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    with wave.open(wav_path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(data.tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav_path, "-c:a", "libvorbis", "-q:a", "4", path], check=True)
    os.remove(wav_path)


def main() -> int:
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "audio", "music")
    for name, make in (("hub", hub), ("battle", battle), ("boss", boss)):
        samples = make()
        path = os.path.join(root, name + ".ogg")
        write_ogg(path, samples)
        print(f"{name:8s} {samples.shape[1] / RATE:5.1f} s  {os.path.getsize(path) // 1024} KB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
