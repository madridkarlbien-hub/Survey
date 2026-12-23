# Author: Karl Bien Madrid
"""Compose and synthesize the music, stings and ambience (no samples, no copyright).

Instruments (all synthesized, inspired by Philippine ensembles):
  kulintang  - row of bossed bronze gongs (melody), agung - big hanging gongs
  gangsa     - flat, unbossed Cordillera gongs, played interlocking (act 3)
  kudyapi    - two-string boat lute: plucked melody string over a drone (act 1)
  kubing     - bamboo jaw harp: buzzy drone whose vowel moves (act 2 swamp)
  tongatong  - bamboo stamping tubes, hollow woody knocks
  dabakan    - goblet drum, plus a big low war drum for the boss
  bamboo flute, warm pad, soft "ah" choir, sub bass, shared reverb.

Tracks (D minor pentatonic, D F G A C):
  hub       calm night at the shrine
  battle    act 1 - Gubat (forest): kulintang + kudyapi, light groove
  battle_2  act 2 - Latian (swamp): slow, murky, kubing + tongatong
  battle_3  act 3 - Bundok ng Buwan (moon mountain): driving gangsa + agung
  boss      war drums, choir, octave kulintang riff, breakdown and climax
Stings (one-shots, written to audio/sfx/): victory, defeat.
Ambience loops (audio/ambience/): amb_1 forest insects, amb_2 swamp frogs, amb_3 mountain wind.

Seamless loops: everything that rings past the loop end (notes, reverb) is
wrapped back onto the start, and the master filters run circularly, so the
last sample flows into the first. Mastering keeps the top end soft (shelf
down above 3.5 kHz, low-pass at 9 kHz) and loudness-matches the tracks.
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
    return sosfilt(butter(order, min(cutoff, RATE / 2 - 200), "low", fs=RATE, output="sos"), x)


def hp(x, cutoff, order=2):
    return sosfilt(butter(order, cutoff, "high", fs=RATE, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, RATE / 2 - 200)], "band", fs=RATE, output="sos"), x)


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


def choir(freqs, seconds):
    """Soft 'ah' choir: buzzy voices through two vowel formants, slow vibrato."""
    t = t_axis(seconds)
    out = np.zeros((2, len(t)))
    for i, f in enumerate(freqs):
        for side in (0, 1):
            vib = 1 + 0.004 * np.sin(2 * np.pi * (4.6 + side * 0.4 + i * 0.2) * t + rng.uniform(0, 6.28))
            phase = 2 * np.pi * np.cumsum(f * vib * 2 ** ((side - 0.5) * 0.1 / 12)) / RATE
            voice = sum(np.sin(k * phase) / k for k in range(1, 14) if f * k < 4000)
            formed = bp(voice, 550, 900) * 1.0 + bp(voice, 1000, 1400) * 0.5 + lp(voice, 300) * 0.4
            out[side] += formed
    env = adsr(len(t), 1.2, 0.5, 0.9, 1.4, seconds)
    return out * env / max(1, len(freqs))


def gong(freq, seconds=1.6, velocity=1.0, damp=1.0):
    """Kulintang gong: inharmonic bronze partials, soft mallet strike."""
    t = t_axis(seconds)
    out = np.zeros_like(t)
    for ratio, amp, decay in ((1.0, 1.0, 0.9), (2.0, 0.35, 0.45), (2.76, 0.14, 0.3), (5.4, 0.04, 0.12)):
        if freq * ratio < 6000:
            out += amp * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t / (decay * damp))
    strike = lp(rng.standard_normal(len(t)), 2400) * np.exp(-t / 0.005) * 0.22
    return (out + strike) * np.clip(t / 0.003, 0, 1) * velocity


def gangsa(freq, seconds=0.7, velocity=1.0):
    """Flat Cordillera gong: brighter, clangier partials, hand-damped quickly."""
    t = t_axis(seconds)
    out = np.zeros_like(t)
    for ratio, amp, decay in ((1.0, 1.0, 0.32), (1.53, 0.45, 0.2), (2.31, 0.3, 0.14), (3.12, 0.12, 0.08)):
        if freq * ratio < 5500:
            out += amp * np.sin(2 * np.pi * freq * ratio * t + rng.uniform(0, 6.28)) * np.exp(-t / decay)
    strike = bp(rng.standard_normal(len(t)), 600, 2500) * np.exp(-t / 0.004) * 0.3
    return lp((out + strike) * np.clip(t / 0.002, 0, 1), 4500) * velocity


def agung(freq, seconds=4.0, velocity=1.0):
    """Big hanging bass gong with its slow beating hum."""
    t = t_axis(seconds)
    beat = 1 + 0.003 * np.sin(2 * np.pi * 2.7 * t)
    out = np.sin(2 * np.pi * freq * beat * t) + 0.3 * np.sin(2 * np.pi * freq * 2.02 * t) * np.exp(-t / 0.8)
    out += 0.12 * np.sin(2 * np.pi * freq * 3.01 * t) * np.exp(-t / 0.4)
    return out * np.clip(t / 0.02, 0, 1) * np.exp(-t / 1.8) * velocity


def kudyapi(freq, seconds=1.2, velocity=1.0):
    """Boat lute pluck: bright attack that mellows fast, slightly inharmonic."""
    t = t_axis(seconds)
    out = np.zeros_like(t)
    for k in range(1, 12):
        f = freq * k * (1 + 0.0008 * k * k)
        if f > 5000:
            break
        amp = np.sin(np.pi * k * 0.18) / k ** 1.1  # plucked near the bridge
        out += amp * np.sin(2 * np.pi * f * t) * np.exp(-t * (1.6 + 1.4 * k))
    snap = bp(rng.standard_normal(len(t)), 1200, 3500) * np.exp(-t / 0.003) * 0.15
    return (out + snap) * np.clip(t / 0.002, 0, 1) * velocity


def kubing(seconds, vowel=700, velocity=1.0, f0=73.42):
    """Bamboo jaw harp: a fixed buzzy drone; the mouth (formant) shapes it."""
    t = t_axis(seconds)
    buzz = sum(np.sin(2 * np.pi * f0 * k * t) / k ** 0.7 for k in range(1, 40) if f0 * k < 3200)
    sweep = vowel * (1 + 0.25 * np.sin(2 * np.pi * 2.2 * t))
    lo = bp(buzz, max(vowel * 0.7, 150), vowel * 1.3)
    hi = bp(buzz, max(sweep.mean() * 1.4, 300), sweep.mean() * 2.0) * 0.4
    return (lo + hi + lp(buzz, 160) * 0.3) * np.exp(-t / 0.22) * np.clip(t / 0.004, 0, 1) * velocity


def tongatong(freq=200, velocity=1.0):
    """Bamboo stamping tube: a hollow 'tok' with a low body."""
    t = t_axis(0.35)
    body = np.sin(2 * np.pi * freq * t) * np.exp(-t / 0.09) + 0.35 * np.sin(2 * np.pi * freq * 2.4 * t) * np.exp(-t / 0.03)
    knock = bp(rng.standard_normal(len(t)), freq * 2, freq * 6) * np.exp(-t / 0.006) * 0.5
    thud = lp(rng.standard_normal(len(t)), 200) * np.exp(-t / 0.02) * 0.5
    return (body + knock + thud) * velocity


def flute(freq, seconds, velocity=1.0):
    """Bamboo flute: a sine with breath, gentle vibrato that grows in."""
    t = t_axis(seconds)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.4, 0, 1)
    phase = 2 * np.pi * np.cumsum(freq * vib) / RATE
    tone = np.sin(phase) + 0.18 * np.sin(2 * phase) + 0.06 * np.sin(3 * phase)
    breath = bp(rng.standard_normal(len(t)), freq * 0.9, min(freq * 2.5, 4500)) * 0.08
    env = adsr(len(t), 0.08, 0.2, 0.8, min(0.25, seconds * 0.4), seconds)
    return (tone + breath) * env * velocity


def bass(freq, seconds, velocity=1.0):
    t = t_axis(seconds)
    out = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t) + 0.1 * np.sin(6 * np.pi * freq * t)
    return out * adsr(len(t), 0.01, 0.25, 0.55, 0.08, seconds) * velocity


def dabakan(pitch=90, velocity=1.0):
    """Goblet drum: a round low thump."""
    t = t_axis(0.45)
    sweep = pitch * (1 + 0.8 * np.exp(-t / 0.03))
    body = np.sin(2 * np.pi * np.cumsum(sweep) / RATE) * np.exp(-t / 0.16)
    skin = lp(rng.standard_normal(len(t)), 1600) * np.exp(-t / 0.01) * 0.25
    return (body + skin) * velocity


def war_drum(pitch=52, velocity=1.0):
    """Big low drum for the boss: long boom, skin slap, room."""
    t = t_axis(1.1)
    sweep = pitch * (1 + 1.2 * np.exp(-t / 0.04))
    body = np.sin(2 * np.pi * np.cumsum(sweep) / RATE) * np.exp(-t / 0.35)
    skin = bp(rng.standard_normal(len(t)), 150, 1400) * np.exp(-t / 0.025) * 0.5
    return np.tanh(1.4 * (body + skin)) * velocity


def tap(velocity=1.0):
    """A light open-hand tap on the drum edge."""
    t = t_axis(0.18)
    tone = np.sin(2 * np.pi * 330 * t) * np.exp(-t / 0.04)
    slap = bp(rng.standard_normal(len(t)), 800, 3000) * np.exp(-t / 0.012) * 0.6
    return (tone * 0.5 + slap) * velocity


def shaker(velocity=1.0):
    """Seed shaker, kept soft and mid-high (no hiss)."""
    t = t_axis(0.08)
    return bp(rng.standard_normal(len(t)), 2500, 5500) * np.exp(-t / 0.02) * velocity


def riser(seconds):
    """A noise swell that rises into a downbeat (filtered, not hissy)."""
    t = t_axis(seconds)
    x = rng.standard_normal(len(t))
    out = np.zeros_like(x)
    steps = 12
    edges = np.linspace(0, len(x), steps + 1).astype(int)
    for i in range(steps):
        out[edges[i]:edges[i + 1]] = lp(x, 300 + 2200 * (i / steps) ** 2)[edges[i]:edges[i + 1]]
    return lp(out, 2600) * (t / seconds) ** 2


# ------------------------------------------------------------------ arranging
class Track:
    def __init__(self, bpm, bars, tail=6.0):
        self.beat = 60.0 / bpm
        self.length = bars * 4 * self.beat
        self.bars = bars
        size = int((self.length + tail) * RATE)
        self.dry = np.zeros((2, size))
        self.wet = np.zeros((2, size))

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

    def _reverb(self, room):
        ir_len = int(room * RATE)
        t = np.arange(ir_len) / RATE
        irs = [lp(rng.standard_normal(ir_len) * np.exp(-t * 6.9 / room), 3500) * 0.08 for _ in range(2)]
        return np.stack([fftconvolve(self.wet[i], irs[i])[: self.wet.shape[1]] for i in range(2)])

    def render(self, room=2.2, loudness=-17.0):
        mixed = self.dry + self._reverb(room)
        loop = int(self.length * RATE)
        tail = mixed[:, loop:]
        mixed = mixed[:, :loop].copy()
        mixed[:, : tail.shape[1]] += tail  # wrap everything that rings past the end
        return master(mixed, loudness, circular=True)

    def render_oneshot(self, room=2.2, loudness=-17.0, seconds=None):
        mixed = self.dry + self._reverb(room)
        if seconds:
            mixed = mixed[:, : int(seconds * RATE)]
        fade = int(0.4 * RATE)
        mixed[:, -fade:] *= np.linspace(1, 0, fade)
        return master(mixed, loudness, circular=False)


def circ(fn, x, circular):
    """Run a filter as if the signal repeats forever (seamless loop edges)."""
    if not circular:
        return fn(x)
    n = x.shape[-1]
    return fn(np.concatenate([x, x], axis=-1))[..., n:]


def weighted_rms_db(x):
    mono = x.mean(axis=0) if x.ndim == 2 else x
    w = hp(mono, 120)
    return 10 * np.log10(np.mean(w ** 2) + 1e-12)


def master(x, loudness, circular):
    x = circ(lambda s: hp(s, 32), x, circular)
    # Soft top: shelf everything above ~3.5 kHz down by ~6 dB, then low-pass 9 kHz.
    x = circ(lambda s: s - 0.5 * hp(s, 3500, 2), x, circular)
    x = circ(lambda s: lp(s, 9000, 2), x, circular)
    # Warmth: a gentle lift around 200-500 Hz.
    x = circ(lambda s: s + 0.18 * bp(s, 180, 500), x, circular)
    x = x * 10 ** ((loudness - weighted_rms_db(x)) / 20)
    ceiling, knee = 10 ** (-1 / 20), 10 ** (-5 / 20)
    mag = np.abs(x)
    over = mag > knee
    x[over] = np.sign(x[over]) * (knee + (ceiling - knee) * np.tanh((mag[over] - knee) / (ceiling - knee)))
    return x


# Chords as scale-friendly triads/sevenths over D minor.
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
        elif instrument in (gangsa, kudyapi):
            sound = instrument(penta(degree, base), max(0.6, seconds + 0.5), vel)
        else:
            sound = instrument(penta(degree, base), seconds, vel)
        track.add(sound, start_beat + offset, gain, pan, reverb)


# ------------------------------------------------------------------ tracks
def hub():
    tr = Track(70, 16)
    prog = ["Dm", "Bb", "F", "C"] * 4
    for bar, chord in enumerate(prog):
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 1.2, 1000), bar * 4, 0.55, 0, 0.6)
        if bar % 2 == 0:
            tr.add(agung(ROOTS[chord], 5.0, 0.8), bar * 4, 0.35, 0, 0.4)
    question = [(0, 7, 1.5, 0.9), (1.5, 8, 0.5, 0.7), (2, 9, 2, 0.9), (5, 8, 1, 0.7), (6, 7, 1, 0.7), (7, 5, 3, 0.8),
                (12, 7, 1, 0.8), (13, 8, 1, 0.7), (14, 7, 1, 0.7), (15, 6, 1, 0.6)]
    answer = [(0, 5, 1.5, 0.8), (1.5, 6, 0.5, 0.6), (2, 7, 2, 0.8), (5, 6, 1, 0.7), (6, 5, 1, 0.7), (7, 4, 3, 0.8),
              (12, 5, 1, 0.7), (13, 4, 1, 0.6), (14, 2, 2, 0.8)]
    phrase(tr, 0, question, flute, 0.32, -0.15, 0.45)
    phrase(tr, 16, answer, flute, 0.32, -0.15, 0.45)
    sparkle = [(0, 10, 1, 0.6), (1, 12, 1, 0.5), (2, 11, 2, 0.5), (4, 9, 1, 0.5), (6, 10, 2, 0.6),
               (8, 12, 1, 0.5), (9, 11, 1, 0.45), (10, 9, 2, 0.5), (12, 7, 4, 0.55)]
    phrase(tr, 32, sparkle, gong, 0.22, 0.35, 0.5)
    # Kudyapi answers the gongs softly.
    phrase(tr, 40, [(0, 5, 1, 0.6), (1, 7, 1, 0.5), (2, 8, 2, 0.6), (4, 7, 1, 0.5), (5, 5, 1, 0.5), (6, 4, 2, 0.6)],
           kudyapi, 0.25, -0.35, 0.4)
    phrase(tr, 48, question[:6], flute, 0.3, -0.15, 0.45)
    phrase(tr, 56, [(0, 5, 2, 0.7), (2, 4, 2, 0.6), (4, 2, 4, 0.7)], flute, 0.3, -0.15, 0.45)
    return tr.render(2.6, -18.5)


def battle_forest():
    """Act 1 - Gubat."""
    tr = Track(108, 32)
    prog = ["Dm", "Dm", "Bb", "C"] * 8
    for bar, chord in enumerate(prog):
        b = bar * 4
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 0.6, 1300), b, 0.3, 0, 0.5)
        root = ROOTS[chord]
        for at, mult, vel in ((0, 1, 1.0), (1.5, 1, 0.7), (2, 1.5, 0.8), (3, 1, 0.7), (3.5, 2, 0.6)):
            tr.add(bass(root * mult, 0.9 * tr.beat, vel), b + at, 0.42, 0, 0.1)
        tr.add(dabakan(85, 1.0), b + 0, 0.5, 0, 0.15)
        tr.add(dabakan(95, 0.7), b + 1.5, 0.5, 0, 0.15)
        tr.add(dabakan(85, 0.85), b + 2, 0.5, 0, 0.15)
        tr.add(tap(0.8), b + 1, 0.28, 0.2, 0.2)
        tr.add(tap(0.9), b + 3, 0.28, 0.2, 0.2)
        # Tongatong pair answering the drum.
        tr.add(tongatong(220, 0.6), b + 0.5, 0.22, -0.45, 0.2)
        tr.add(tongatong(294, 0.5), b + 2.5, 0.2, 0.45, 0.2)
        if bar >= 8:
            for k in range(4):
                tr.add(shaker(0.8 if k % 2 == 0 else 0.5), b + k + 0.5, 0.08, -0.4, 0.15)
        if bar % 8 == 7:
            for k, at in enumerate((2.5, 3, 3.25, 3.5, 3.75)):
                tr.add(tap(0.5 + k * 0.1), b + at, 0.3, -0.2 + k * 0.1, 0.2)
        if bar % 4 == 0:
            tr.add(agung(root, 3.5, 0.9), b, 0.3, 0, 0.4)
        # Kudyapi ostinato (plucked melody string over the drone) from bar 4.
        if bar >= 4:
            for at, deg in ((0, 5), (0.5, 7), (1, 8), (1.5, 7), (2, 5), (2.5, 7), (3, 9), (3.5, 7)):
                tr.add(kudyapi(penta(deg if chord == "Dm" else deg - 1), 0.7, 0.55 if at % 1 else 0.75), b + at, 0.16, -0.35, 0.25)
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
    return tr.render(1.8, -17.0)


def battle_swamp():
    """Act 2 - Latian: slower, murky, a jaw-harp pulse and bamboo knocks."""
    tr = Track(96, 24)
    prog = ["Dm", "Bb", "Gm", "A"] * 6
    vowels = [500, 800, 1100, 700, 600, 950]
    for bar, chord in enumerate(prog):
        b = bar * 4
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 0.8, 900), b, 0.36, 0, 0.6)
        root = ROOTS[chord]
        tr.add(bass(root, 2.6 * tr.beat, 0.9), b, 0.34, 0, 0.15)
        tr.add(bass(root, 1.2 * tr.beat, 0.6), b + 2.5, 0.3, 0, 0.15)
        if bar % 2 == 0:
            tr.add(agung(root, 4.5, 1.0), b, 0.36, 0, 0.5)
        # Kubing pulse: a lopsided, croaking groove.
        for k, at in enumerate((0, 0.75, 1.5, 2.0, 2.75, 3.5)):
            vel = 0.9 if at in (0, 2.0) else 0.55
            tr.add(kubing(0.45, vowels[(bar + k) % len(vowels)], vel), b + at, 0.2, 0.3, 0.25)
        # Tongatong: low and high tubes.
        for at, pitch, vel in ((0, 165, 1.0), (1, 220, 0.6), (1.75, 165, 0.5), (2.5, 247, 0.7), (3, 165, 0.8)):
            tr.add(tongatong(pitch, vel), b + at, 0.3, -0.3 if pitch == 165 else 0.25, 0.25)
        tr.add(dabakan(70, 0.9), b, 0.4, 0, 0.2)
        tr.add(dabakan(78, 0.6), b + 2.5, 0.4, 0, 0.2)
        if bar % 4 == 3:
            for k, at in enumerate((3, 3.25, 3.5, 3.75)):
                tr.add(tongatong(200 + 20 * k, 0.4 + 0.1 * k), b + at, 0.25, -0.3 + 0.2 * k, 0.25)
    # Low flute calls echoing over the water, then muted kulintang.
    call = [(0, 5, 2, 0.8), (2, 4, 1, 0.6), (3, 2, 3, 0.8), (8, 5, 1, 0.7), (9, 7, 1, 0.7), (10, 6, 2, 0.6), (12, 5, 4, 0.8)]
    phrase(tr, 16, call, flute, 0.28, -0.25, 0.65)
    phrase(tr, 32, [(o, d + 2 if d else d, l, v) for o, d, l, v in call], flute, 0.26, -0.25, 0.65)
    muted = [(0, 5, 0.5, 0.9), (0.75, 6, 0.5, 0.6), (1.5, 5, 0.5, 0.7), (2, 3, 1, 0.8), (3, 2, 1, 0.7),
             (4, 5, 0.5, 0.9), (4.75, 7, 0.5, 0.6), (5.5, 6, 0.5, 0.7), (6, 5, 2, 0.8)]
    for start in (48, 56, 64, 72, 80, 88):
        for offset, degree, beats, vel in muted:
            tr.add(gong(penta(degree), 0.8, vel, damp=0.35), start + offset, 0.3, 0.3, 0.35)
    phrase(tr, 80, [(0, 7, 4, 0.7), (4, 6, 4, 0.6), (8, 5, 8, 0.7)], flute, 0.22, -0.25, 0.65)
    return tr.render(2.4, -17.5)


def battle_mountain():
    """Act 3 - Bundok ng Buwan: driving, interlocking gangsa under the moon."""
    tr = Track(120, 32)
    prog = ["Dm", "C", "Bb", "C"] * 8
    top_a = [10, 9, 10, 12]  # gangsa part 1, on the beat
    top_b = [7, 8, 7, 5]     # gangsa part 2, off the beat (interlocking)
    for bar, chord in enumerate(prog):
        b = bar * 4
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 0.5, 1200), b, 0.3, 0, 0.5)
        root = ROOTS[chord]
        for k in range(8):
            tr.add(bass(root * (1.5 if k == 5 else 2 if k == 7 else 1), 0.45 * tr.beat, 0.9 if k % 2 == 0 else 0.6),
                   b + k * 0.5, 0.3, 0, 0.1)
        tr.add(agung(root, 3.0, 1.0), b, 0.28, 0, 0.45)
        tr.add(agung(root * 1.5, 2.0, 0.6), b + 2, 0.22, 0, 0.45)
        for at, pitch, vel in ((0, 85, 1.0), (1, 95, 0.5), (1.5, 90, 0.8), (2, 85, 0.9), (3, 95, 0.6), (3.5, 90, 0.8)):
            tr.add(dabakan(pitch, vel), b + at, 0.5, 0, 0.15)
        tr.add(tap(0.9), b + 1, 0.28, 0.25, 0.2)
        tr.add(tap(0.9), b + 3, 0.28, 0.25, 0.2)
        for k in range(8):
            tr.add(shaker(0.7 if k % 2 else 0.4), b + k * 0.5, 0.07, -0.4, 0.1)
        if bar >= 4:
            shift = 0 if chord == "Dm" else -1
            for k in range(4):
                tr.add(gangsa(penta(top_a[k] + shift), 0.6, 0.8), b + k, 0.17, -0.45, 0.3)
                tr.add(gangsa(penta(top_b[(k + bar) % 4] + shift), 0.6, 0.6), b + k + 0.5, 0.15, 0.45, 0.3)
        if bar % 8 == 7:
            tr.add(riser(2 * tr.beat), b + 2, 0.25, 0, 0.3)
    riff = [(0, 10, 0.5, 1.0), (0.5, 9, 0.5, 0.7), (1, 7, 1, 0.9), (2, 8, 0.5, 0.8), (2.5, 9, 0.5, 0.7), (3, 10, 1, 0.9),
            (4, 12, 1, 1.0), (5, 10, 0.5, 0.8), (5.5, 9, 0.5, 0.7), (6, 7, 2, 0.9)]
    for start in (32, 40, 48, 56, 96, 104, 112, 120):
        phrase(tr, start, riff, gong, 0.32, 0.2, 0.3)
    soar = [(0, 12, 3, 0.8), (3, 13, 1, 0.7), (4, 14, 4, 0.8), (8, 12, 2, 0.7), (10, 10, 2, 0.7), (12, 9, 4, 0.8),
            (16, 10, 3, 0.8), (19, 12, 1, 0.7), (20, 13, 4, 0.8), (24, 12, 2, 0.7), (26, 10, 2, 0.7), (28, 10, 4, 0.8)]
    phrase(tr, 64, soar, flute, 0.22, -0.3, 0.55)
    phrase(tr, 96, soar, flute, 0.2, -0.3, 0.55)
    return tr.render(2.0, -17.0)


def boss():
    """War drums, choir and an octave kulintang riff. Intro, A, B, breakdown, climax."""
    tr = Track(132, 32)
    prog = ["Dm", "Dm", "Bb", "A"] * 8
    for bar, chord in enumerate(prog):
        b = bar * 4
        section = "intro" if bar < 4 else "a" if bar < 12 else "b" if bar < 20 else "break" if bar < 24 else "climax"
        root = ROOTS[chord]
        full = section in ("a", "b", "climax")
        tr.add(pad(CHORDS[chord], 4 * tr.beat + 0.4, 1300), b, 0.26, 0, 0.45)
        if section in ("intro", "b", "break", "climax"):
            tr.add(choir(CHORDS[chord][:3], 4 * tr.beat + 0.8), b, 0.42 if section != "break" else 0.3, 0, 0.6)
        # War drums: the heartbeat of the fight.
        drum_hits = ((0, 1.0), (1.5, 0.7), (2, 0.9), (3.5, 0.6)) if section != "break" else ((0, 1.0), (2, 0.7))
        for at, vel in drum_hits:
            tr.add(war_drum(50 if at == 0 else 58, vel), b + at, 0.55, 0, 0.3)
        tr.add(agung(root, 3.0, 1.0), b, 0.38 if full else 0.3, 0, 0.45)
        if full:
            for k in range(8):
                tr.add(bass(root * (2 if k % 4 == 3 else 1), 0.42 * tr.beat, 0.9 if k % 2 == 0 else 0.6), b + k * 0.5, 0.4, 0, 0.1)
            for at, pitch, vel in ((0.75, 95, 0.6), (1, 85, 0.8), (2.75, 95, 0.6), (3, 90, 0.8), (3.25, 95, 0.5)):
                tr.add(dabakan(pitch, vel), b + at, 0.45, 0, 0.15)
            tr.add(tap(1.0), b + 1, 0.3, 0.25, 0.2)
            tr.add(tap(1.0), b + 3, 0.3, 0.25, 0.2)
            for k in range(8):
                tr.add(shaker(0.7 if k % 2 == 0 else 0.4), b + k * 0.5, 0.07, -0.4, 0.1)
        if section == "climax" or section == "b":
            for k in range(8):
                deg = (10, 12, 10, 9)[k % 4] - (0 if chord in ("Dm", "Bb") else 1)
                tr.add(gangsa(penta(deg), 0.5, 0.7 if k % 2 else 0.9), b + k * 0.5, 0.13, 0.45, 0.3)
        if bar in (3, 19, 23):
            tr.add(riser(4 * tr.beat), b, 0.35, 0, 0.3)
            for k, at in enumerate((2, 2.5, 3, 3.25, 3.5, 3.75)):
                tr.add(war_drum(60 + 4 * k, 0.5 + 0.08 * k), b + at, 0.4, -0.2 + 0.08 * k, 0.3)
    riff = [(0, 5, 0.5, 1.0), (0.5, 5, 0.5, 0.6), (1, 7, 0.5, 0.9), (1.5, 8, 0.5, 0.8), (2, 7, 0.5, 0.9),
            (2.5, 5, 0.5, 0.7), (3, 4, 1, 0.9), (4, 5, 0.5, 1.0), (4.5, 5, 0.5, 0.6), (5, 8, 0.5, 0.9),
            (5.5, 9, 0.5, 0.8), (6, 10, 1, 1.0), (7, 9, 1, 0.8)]
    for start in range(16, 48, 8):
        phrase(tr, start, riff, gong, 0.34, 0.25, 0.3)
    for start in range(96, 128, 8):  # climax: riff doubled an octave up
        phrase(tr, start, riff, gong, 0.34, 0.25, 0.3)
        phrase(tr, start, [(o, d + 5, l, v * 0.8) for o, d, l, v in riff], gong, 0.2, -0.25, 0.35)
    hero = [(0, 10, 4, 0.9), (4, 12, 4, 0.9), (8, 13, 4, 0.9), (12, 12, 2, 0.8), (14, 10, 2, 0.8),
            (16, 9, 8, 0.9), (24, 10, 8, 0.9)]
    phrase(tr, 48, hero, flute, 0.24, -0.3, 0.5)
    phrase(tr, 96, hero, flute, 0.2, -0.3, 0.5)
    return tr.render(1.8, -16.5)


# ------------------------------------------------------------------ stings
def victory_sting():
    tr = Track(100, 3, tail=4.0)
    tr.add(war_drum(50, 1.0), 0, 0.5, 0, 0.4)
    tr.add(agung(ROOTS["F"], 5.0, 1.0), 0, 0.45, 0, 0.5)
    run = [0, 1, 2, 3, 4, 5, 7, 8]
    for i, deg in enumerate(run):
        tr.add(gong(penta(deg + 3), 1.4, 0.7 + 0.03 * i), i * 0.25, 0.32, 0.25, 0.35)
    tr.add(choir(CHORDS["F"][:3], 4.5), 2, 0.5, 0, 0.6)
    tr.add(pad(CHORDS["F"], 4.5, 1400), 2, 0.4, 0, 0.6)
    tr.add(war_drum(50, 1.0), 2, 0.55, 0, 0.4)
    tr.add(agung(ROOTS["F"], 5.0, 1.0), 2, 0.45, 0, 0.5)
    for deg, pan in ((8, -0.3), (10, 0.3), (13, 0)):
        tr.add(gong(penta(deg), 3.0, 0.9), 2, 0.3, pan, 0.45)
    phrase(tr, 2, [(0, 13, 3, 0.8)], flute, 0.25, -0.2, 0.5)
    return tr.render_oneshot(2.4, -15.0, 6.0)


def defeat_sting():
    tr = Track(70, 3, tail=4.0)
    tr.add(agung(ROOTS["Dm"], 6.0, 1.0), 0, 0.5, 0, 0.5)
    tr.add(war_drum(45, 0.9), 0, 0.45, 0, 0.5)
    for i, deg in enumerate((9, 7, 6, 5)):
        tr.add(gong(penta(deg), 2.0, 0.75 - 0.05 * i, damp=0.8), i * 0.75, 0.3, 0.2, 0.5)
    tr.add(choir([hz(-12), hz(-9), hz(-5)], 5.5), 0.5, 0.45, 0, 0.7)
    phrase(tr, 3, [(0, 3, 1, 0.7), (1, 2, 3, 0.7)], flute, 0.22, -0.2, 0.6)
    tr.add(agung(ROOTS["Dm"] / 2 * 2, 6.0, 0.8), 3, 0.35, 0, 0.5)
    return tr.render_oneshot(2.8, -17.0, 6.5)


# ------------------------------------------------------------------ ambience
def _loop_noise(seconds, shape):
    """Noise shaped in the frequency domain: it loops perfectly by construction."""
    size = int(seconds * RATE)
    spec = np.fft.rfft(rng.standard_normal(size))
    freqs = np.fft.rfftfreq(size, 1 / RATE)
    out = np.fft.irfft(spec * shape(freqs), size)
    return out / (np.std(out) or 1.0)


def _scatter(buf, sound, times, gain):
    size = len(buf)
    for when, g in zip(times, gain):
        start = int(when * RATE) % size
        idx = (start + np.arange(len(sound))) % size  # wrap past the end -> seamless
        buf[idx] += sound * g


def amb_forest(seconds=24.0):
    size = int(seconds * RATE)
    air = _loop_noise(seconds, lambda f: 1 / np.maximum(f, 60) * (f < 1500)) * 0.05
    buf = air.copy()
    # Crickets: short pulse trains around 3.2-3.8 kHz, in a few voices.
    for voice in range(4):
        f0 = rng.uniform(3200, 3800)
        t = t_axis(0.18)
        pulses = (np.sin(2 * np.pi * 30 * t) > 0.3) * np.exp(-t / 0.12)
        chirp = np.sin(2 * np.pi * f0 * t) * lp(pulses.astype(float), 400)
        times = np.arange(rng.uniform(0, 0.8), seconds, rng.uniform(0.7, 1.1))
        _scatter(buf, chirp, times, rng.uniform(0.04, 0.08, len(times)))
    # A distant night bird / owl now and then.
    t = t_axis(0.5)
    hoot = np.sin(2 * np.pi * np.cumsum(420 - 60 * t) / RATE) * np.sin(np.pi * t / 0.5) ** 2
    _scatter(buf, hoot, [3.0, 3.6, 15.5, 16.1], [0.12, 0.1, 0.1, 0.08])
    return buf[:size]


def amb_swamp(seconds=24.0):
    size = int(seconds * RATE)
    water = _loop_noise(seconds, lambda f: (f > 80) * (f < 700) / np.maximum(f, 80) ** 0.5) * 0.08
    buf = water.copy()
    # Frogs: low throaty croaks (pulsed tones), a chorus of a few.
    for voice in range(5):
        f0 = rng.uniform(180, 420)
        t = t_axis(0.35)
        pulse = (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * rng.uniform(18, 30) * t))) * np.sin(np.pi * t / 0.35)
        croak = (np.sin(2 * np.pi * f0 * t) + 0.5 * np.sin(2 * np.pi * f0 * 2 * t)) * lp(pulse, 300)
        times = np.arange(rng.uniform(0, 2), seconds, rng.uniform(1.4, 2.6))
        _scatter(buf, croak, times, rng.uniform(0.06, 0.12, len(times)))
    # Water drips / plops.
    t = t_axis(0.08)
    plop = np.sin(2 * np.pi * np.cumsum(900 + 1200 * t / 0.08) / RATE) * np.exp(-t / 0.02)
    times = rng.uniform(0, seconds, 14)
    _scatter(buf, plop, times, rng.uniform(0.04, 0.08, len(times)))
    return buf[:size]


def amb_mountain(seconds=24.0):
    size = int(seconds * RATE)
    t = np.arange(size) / RATE
    # Wind: two bands whose loudness breathes on loop-locked periods (seamless).
    low = _loop_noise(seconds, lambda f: (f > 60) * (f < 500) / np.maximum(f, 60) ** 0.3)
    mid = _loop_noise(seconds, lambda f: np.exp(-0.5 * ((f - 900) / 300) ** 2))
    gust = 0.55 + 0.45 * np.sin(2 * np.pi * t * 2 / seconds) * np.sin(2 * np.pi * t * 3 / seconds + 1.0)
    whistle = 0.5 + 0.5 * np.sin(2 * np.pi * t * 5 / seconds) ** 2
    buf = low * 0.12 * gust + mid * 0.05 * whistle * gust
    # Sparse high insects, far away.
    t2 = t_axis(0.12)
    chirp = np.sin(2 * np.pi * 3400 * t2) * np.exp(-t2 / 0.04)
    times = rng.uniform(0, seconds, 10)
    _scatter(buf, chirp, times, rng.uniform(0.02, 0.04, len(times)))
    return buf


def master_ambience(x, loudness=-26.0):
    x = circ(lambda s: hp(s, 50), x, True)
    x = circ(lambda s: lp(s, 6000, 2), x, True)
    x = x * 10 ** ((loudness - 10 * np.log10(np.mean(x ** 2) + 1e-12)) / 20)
    return np.clip(x, -0.89, 0.89)


# ------------------------------------------------------------------ io + report
def write_ogg(path, samples, quality=3):
    stereo = samples.ndim == 2
    data = (np.clip(samples.T if stereo else samples, -1, 1) * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    with wave.open(wav_path, "wb") as w:
        w.setnchannels(2 if stereo else 1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(data.tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav_path, "-c:a", "libvorbis", "-q:a", str(quality), path],
                   check=True)
    os.remove(wav_path)


def report(name, x, path):
    mono = x.mean(axis=0) if x.ndim == 2 else x
    spec = np.abs(np.fft.rfft(mono)) ** 2
    freqs = np.fft.rfftfreq(len(mono), 1 / RATE)
    total = spec.sum() or 1.0
    centroid = (spec * freqs).sum() / total
    hi4k = spec[freqs > 4000].sum() / total * 100
    lowmid = spec[(freqs > 150) & (freqs < 600)].sum() / total * 100
    peak = 20 * np.log10(np.max(np.abs(x)) or 1e-9)
    rms = 10 * np.log10(np.mean(mono ** 2) + 1e-12)
    # Loop seam: the jump from the last sample to the first vs. a typical step.
    steps = np.abs(np.diff(mono))
    seam = abs(mono[0] - mono[-1]) / (np.percentile(steps, 99) or 1e-9)
    print(f"{name:10s} {len(mono) / RATE:5.1f}s  peak {peak:5.1f} dB  rms {rms:6.1f} dB  centroid {centroid:5.0f} Hz  "
          f">4k {hi4k:4.1f}%  150-600 Hz {lowmid:4.1f}%  seam {seam:4.2f}  {os.path.getsize(path) // 1024} KB")


def main() -> int:
    game = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    music_dir = os.path.join(game, "audio", "music")
    amb_dir = os.path.join(game, "audio", "ambience")
    sfx_dir = os.path.join(game, "audio", "sfx")
    os.makedirs(amb_dir, exist_ok=True)
    for name, make in (("hub", hub), ("battle", battle_forest), ("battle_2", battle_swamp),
                       ("battle_3", battle_mountain), ("boss", boss)):
        samples = make()
        path = os.path.join(music_dir, name + ".ogg")
        write_ogg(path, samples, 3)
        report(name, samples, path)
    for name, make in (("victory", victory_sting), ("defeat", defeat_sting)):
        samples = make()
        path = os.path.join(sfx_dir, name + ".ogg")
        write_ogg(path, samples, 4)
        report(name, samples, path)
    for name, make in (("amb_1", amb_forest), ("amb_2", amb_swamp), ("amb_3", amb_mountain)):
        samples = master_ambience(make())
        path = os.path.join(amb_dir, name + ".ogg")
        write_ogg(path, samples, 0)
        report(name, samples, path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
