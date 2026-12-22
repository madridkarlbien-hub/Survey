# Author: Karl Bien Madrid
"""Synthesize the game's sound effects and music (no samples, no copyright).

Music uses kulintang-style gongs, agung bass gongs and dabakan-style drums on a
pentatonic scale. Writes .ogg files into game/audio/. Needs numpy and ffmpeg.
Run: python3 -I game/tools/make_audio.py
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

RATE = 32000
rng = np.random.default_rng(7)


def t_axis(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def env(n, attack=0.005, decay=0.2):
    t = np.arange(n) / RATE
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    return a * np.exp(-t / max(decay, 1e-4))


def lowpass(x, cutoff):
    alpha = 1 - np.exp(-2 * np.pi * cutoff / RATE)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def highpass(x, cutoff):
    return x - lowpass(x, cutoff)


def gong(freq, seconds, bright=1.0, decay=0.9):
    """Kulintang-like bronze gong: a few inharmonic partials with a soft strike."""
    t = t_axis(seconds)
    partials = [(1.0, 1.0), (2.01, 0.45 * bright), (2.97, 0.22 * bright), (4.12, 0.1 * bright)]
    out = np.zeros_like(t)
    for ratio, amp in partials:
        out += amp * np.sin(2 * np.pi * freq * ratio * t) * np.exp(-t / (decay / ratio ** 0.7))
    strike = rng.standard_normal(len(t)) * np.exp(-t / 0.004) * 0.15
    return (out + strike) * np.clip(t / 0.002, 0, 1)


def agung(freq, seconds):
    """Big hanging bass gong with a slow wobble."""
    t = t_axis(seconds)
    wobble = 1 + 0.004 * np.sin(2 * np.pi * 3.2 * t)
    out = np.sin(2 * np.pi * freq * wobble * t) + 0.35 * np.sin(2 * np.pi * freq * 2.03 * t)
    return out * env(len(t), 0.01, 1.6)


def drum(freq, seconds, punch=1.0):
    t = t_axis(seconds)
    sweep = freq * (1 + 1.5 * punch * np.exp(-t / 0.02))
    phase = 2 * np.pi * np.cumsum(sweep) / RATE
    body = np.sin(phase) * env(len(t), 0.001, 0.12)
    slap = rng.standard_normal(len(t)) * env(len(t), 0.0005, 0.015) * 0.4
    return body + slap


def shaker(seconds=0.06, level=0.25):
    t = t_axis(seconds)
    return highpass(rng.standard_normal(len(t)), 3000) * env(len(t), 0.002, 0.02) * level


def place(track, sound, at_seconds, gain=1.0):
    start = int(at_seconds * RATE)
    end = min(len(track), start + len(sound))
    if start < len(track):
        track[start:end] += sound[: end - start] * gain


def note(semitones, base=261.63):
    return base * 2 ** (semitones / 12)


def write_ogg(path, samples, quality=4):
    peak = np.max(np.abs(samples)) or 1.0
    data = (samples / peak * 0.9 * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = tmp.name
    with wave.open(wav_path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(data.tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav_path, "-c:a", "libvorbis",
                    "-q:a", str(quality), path], check=True)
    os.remove(wav_path)


# ---------------------------------------------------------------- sound effects
def mix(*sounds):
    """Add sounds of different lengths together."""
    out = np.zeros(max(len(x) for x in sounds))
    for x in sounds:
        out[: len(x)] += x
    return out


def n(seconds):
    return int(RATE * seconds)


def sweep_noise(seconds, start_hz, end_hz):
    noise = rng.standard_normal(n(seconds))
    cutoffs = np.linspace(start_hz, end_hz, len(noise))
    out = np.empty_like(noise)
    acc = 0.0
    for i, v in enumerate(noise):
        acc += (1 - np.exp(-2 * np.pi * cutoffs[i] / RATE)) * (v - acc)
        out[i] = acc
    return out


def sfx():
    s = {}
    s["hit"] = mix(drum(140, 0.12, 0.8) * 0.8, shaker(0.05, 0.3))
    s["kill"] = mix(gong(880, 0.2, 0.6, 0.07) * 0.6, shaker(0.08, 0.25))
    dash = sweep_noise(0.22, 800, 4000)
    s["dash"] = dash * env(len(dash), 0.03, 0.08) * 1.5
    growl = np.tanh(3 * np.sin(2 * np.pi * 110 * t_axis(0.3))) * env(n(0.3), 0.001, 0.08) * 0.5
    s["hurt"] = mix(drum(70, 0.3, 1.5), growl)
    s["xp"] = gong(1568, 0.12, 0.3, 0.05) * 0.5
    s["diwa"] = mix(gong(1318.5, 0.5, 0.8, 0.25), gong(1975.5, 0.5, 0.5, 0.2) * 0.6)
    lv = np.zeros(n(0.9))
    for i, semi in enumerate([0, 4, 7, 12, 16]):
        place(lv, gong(note(semi, 523.25), 0.5, 0.6, 0.3), i * 0.08, 0.7)
    s["levelup"] = lv
    s["door"] = mix(agung(98, 1.6) * 0.8, gong(392, 1.0, 0.5, 0.5) * 0.3)
    rumble = lowpass(rng.standard_normal(n(1.2)), 400) * env(n(1.2), 0.15, 0.5) * 4
    t = t_axis(1.2)
    low = np.sin(2 * np.pi * 55 * t * (1 - 0.2 * t)) * env(n(1.2), 0.1, 0.6)
    s["boss_roar"] = np.tanh(mix(rumble, low) * 1.5)
    s["shoot"] = np.sin(2 * np.pi * np.cumsum(np.linspace(900, 400, n(0.12))) / RATE) * env(n(0.12), 0.002, 0.05) * 0.4
    s["stomp"] = mix(drum(60, 0.35, 2.0) * 1.1, lowpass(rng.standard_normal(n(0.35)), 600) * env(n(0.35), 0.001, 0.06) * 0.8)
    s["click"] = gong(1046.5, 0.08, 0.2, 0.03) * 0.5
    s["select"] = mix(gong(783.99, 0.3, 0.5, 0.15) * 0.6, gong(1174.7, 0.3, 0.4, 0.12) * 0.4)
    s["explode"] = mix(lowpass(rng.standard_normal(n(0.5)), 900) * env(n(0.5), 0.002, 0.15) * 2, drum(50, 0.5, 2) * 0.8)
    buzz = np.sign(np.sin(2 * np.pi * 220 * t_axis(0.18))) * env(n(0.18), 0.001, 0.03) * 0.3
    s["zap"] = mix(highpass(rng.standard_normal(n(0.18)), 1500) * env(n(0.18), 0.001, 0.04), buzz)
    s["heal"] = mix(*[gong(note(semi, 659.25), 0.7, 0.4, 0.4) * 0.5 for semi in [0, 7, 12]])
    win = np.zeros(n(2.6))
    for i, semi in enumerate([0, 2, 4, 7, 9, 12, 7, 12, 16]):
        place(win, gong(note(semi, 392), 0.8, 0.7, 0.4), i * 0.14, 0.7)
    place(win, agung(98, 2.0), 0.0, 0.6)
    s["victory"] = win
    lose = np.zeros(n(2.4))
    for i, semi in enumerate([7, 4, 2, 0, -5]):
        place(lose, gong(note(semi, 392), 0.9, 0.4, 0.5), i * 0.3, 0.6)
    place(lose, agung(73.4, 2.0), 1.2, 0.8)
    s["defeat"] = lose
    s["special"] = np.tanh(3 * mix(lowpass(rng.standard_normal(n(0.8)), 1200) * env(n(0.8), 0.05, 0.3) * 2, agung(65.4, 0.8)))
    s["coin"] = mix(gong(1760, 0.15, 0.4, 0.06) * 0.5, gong(2349, 0.15, 0.3, 0.05) * 0.3)
    s["relic"] = mix(*[gong(note(semi, 523.25), 1.2, 0.8, 0.6) * 0.4 for semi in [0, 4, 7, 11, 14]])
    return s


# ---------------------------------------------------------------------- music
SCALE = [0, 2, 4, 7, 9]  # pentatonic, kulintang-like


def melody_note(index, base):
    octave, step = divmod(index, len(SCALE))
    return note(SCALE[step] + 12 * octave, base)


def make_track(bpm, bars, base, pattern, drums=True, intensity=1.0, drone=None):
    beat = 60 / bpm
    length = bars * 4 * beat
    track = np.zeros(int(length * RATE) + RATE)
    eighth = beat / 2
    steps = bars * 8
    for i in range(steps):
        degree = pattern[i % len(pattern)]
        if degree is not None:
            place(track, gong(melody_note(degree, base), 0.9, 0.9, 0.35), i * eighth, 0.32)
    for bar in range(bars):
        root = [0, 0, 3, 4][bar % 4]
        place(track, agung(melody_note(root, base / 4), 3.0), bar * 4 * beat, 0.55)
        if drums:
            hits = [(0, 1.0), (1.5, 0.6), (2, 0.8), (3, 0.7), (3.5, 0.5)] if intensity < 1.3 else \
                   [(0, 1.0), (0.5, 0.5), (1, 0.7), (1.5, 0.6), (2, 0.9), (2.75, 0.5), (3, 0.8), (3.5, 0.6)]
            for at, level in hits:
                place(track, drum(150 if level < 0.75 else 95, 0.25), bar * 4 * beat + at * beat, 0.5 * level * intensity)
            for k in range(8):
                place(track, shaker(), bar * 4 * beat + k * eighth, 0.6 * intensity)
    if drone:
        t = t_axis(len(track) / RATE)
        track += 0.06 * np.sin(2 * np.pi * drone * t) * (1 + 0.3 * np.sin(2 * np.pi * 0.25 * t))
    loop_len = int(length * RATE)
    tail = track[loop_len:]
    track = track[:loop_len]
    track[: len(tail)] += tail  # wrap the ringing tail so the loop is seamless
    return track


def music():
    m = {}
    hub_pattern = [7, None, 6, None, 5, None, 7, None, 8, None, 7, 6, 5, None, None, None,
                   4, None, 5, None, 7, None, 5, 4, 2, None, 4, None, 5, None, None, None]
    m["hub"] = make_track(78, 16, 261.63, hub_pattern, drums=False, drone=65.4)
    crickets = np.zeros_like(m["hub"])
    for k in range(60):
        place(crickets, highpass(rng.standard_normal(int(RATE * 0.05)), 4000) * env(int(RATE * 0.05), 0.005, 0.02),
              rng.uniform(0, len(crickets) / RATE - 0.1), 0.05)
    m["hub"] += crickets
    battle_pattern = [5, 7, 8, 7, 5, 4, 5, None, 7, 8, 10, 8, 7, 5, 7, None,
                      5, 7, 8, 10, 12, 10, 8, 7, 8, 7, 5, 4, 2, 4, 5, None]
    m["battle"] = make_track(126, 16, 293.66, battle_pattern, drums=True, intensity=1.0)
    boss_pattern = [3, 5, 6, 5, 3, 2, 3, 5, 8, 6, 5, 3, 5, 6, 8, 10,
                    11, 10, 8, 6, 8, 6, 5, 3, 2, 3, 5, 3, 2, 0, 2, None]
    m["boss"] = make_track(148, 16, 220.0, boss_pattern, drums=True, intensity=1.5, drone=55.0)
    return m


def main() -> int:
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "audio")
    for name, samples in sfx().items():
        write_ogg(os.path.join(root, "sfx", name + ".ogg"), samples, 5)
    for name, samples in music().items():
        write_ogg(os.path.join(root, "music", name + ".ogg"), samples, 3)
    for folder in ("sfx", "music"):
        for name in sorted(os.listdir(os.path.join(root, folder))):
            size = os.path.getsize(os.path.join(root, folder, name))
            print(f"{folder}/{name:16s} {size // 1024:5d} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
