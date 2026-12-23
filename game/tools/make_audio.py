# Author: Karl Bien Madrid
"""Synthesize the game's sound effects (no samples, no copyright).

Every effect is built in layers, the way game sound designers stack them:
  transient  - a 2-10 ms click or crack that makes the sound "snap"
  body       - the pitched or tonal core (gong, drum, bamboo, growl)
  tail       - a short noise or reverb decay that gives it size
Philippine colour: kulintang / gangsa bronze partials, agung bass gongs,
tongatong bamboo stamping tubes, bamboo wood ticks.

Mastering per sound: high-pass (no rumble), low-pass around 8 kHz (no harsh
hiss or fizz), soft saturation, then loudness-normalised (short-term RMS) to a
per-category target so no sound jumps out, with a -1 dBFS peak ceiling.

The victory / defeat stings and all music + ambience come from
tools/make_music.py. Needs numpy, scipy and ffmpeg.
Run: python3 -I game/tools/make_audio.py [--report]
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np
from scipy.signal import butter, istft, sosfilt, stft

RATE = 32000
rng = np.random.default_rng(7)


# ------------------------------------------------------------------ building blocks
def n(seconds):
    return int(RATE * seconds)


def t_axis(seconds):
    return np.arange(n(seconds)) / RATE


def lp(x, cutoff, order=2):
    return sosfilt(butter(order, min(cutoff, RATE / 2 - 200), "low", fs=RATE, output="sos"), x)


def hp(x, cutoff, order=2):
    return sosfilt(butter(order, cutoff, "high", fs=RATE, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, min(hi, RATE / 2 - 200)], "band", fs=RATE, output="sos"), x)


def noise(seconds):
    return rng.standard_normal(n(seconds))


def env(seconds, attack=0.003, decay=0.1):
    t = t_axis(seconds)
    return np.clip(t / max(attack, 1e-4), 0, 1) * np.exp(-np.maximum(t - attack, 0) / max(decay, 1e-4))


def swell(seconds, peak_at=0.5):
    """A rise-then-fall envelope (whooshes); peak_at is a 0..1 fraction."""
    t = np.linspace(0, 1, n(seconds))
    up = np.clip(t / peak_at, 0, 1) ** 2
    down = np.clip((1 - t) / (1 - peak_at), 0, 1) ** 1.5
    return np.minimum(up, down)


def sweep_tone(f0, f1, seconds, curve=0.03, shape="sine"):
    """A pitch that glides from f0 to f1 exponentially (drum bodies, zaps)."""
    t = t_axis(seconds)
    freq = f1 + (f0 - f1) * np.exp(-t / max(curve, 1e-4))
    phase = 2 * np.pi * np.cumsum(freq) / RATE
    if shape == "tri":
        return 2 / np.pi * np.arcsin(np.sin(phase))
    if shape == "saw":
        return sum(np.sin(k * phase) / k for k in range(1, 8)) * 0.6
    return np.sin(phase)


def mix(*layers):
    out = np.zeros(max(len(x) for x in layers))
    for x in layers:
        out[: len(x)] += x
    return out


def at(sound, seconds_offset, total=None):
    """Delay a sound by a number of seconds (prepends silence)."""
    pad = np.zeros(n(seconds_offset))
    out = np.concatenate([pad, sound])
    if total is not None:
        out = np.pad(out, (0, max(0, n(total) - len(out))))[: n(total)]
    return out


def bronze(freq, seconds, decay=0.5, bright=1.0, mallet=0.15):
    """Kulintang / gangsa gong: inharmonic bronze partials and a soft mallet."""
    t = t_axis(seconds)
    out = np.zeros_like(t)
    for ratio, amp, dec in ((1.0, 1.0, 1.0), (2.0, 0.38, 0.5), (2.76, 0.18 * bright, 0.3), (5.4, 0.05 * bright, 0.12)):
        if freq * ratio > 7500:
            continue
        out += amp * np.sin(2 * np.pi * freq * ratio * t + rng.uniform(0, 6.28)) * np.exp(-t / (decay * dec))
    strike = lp(noise(seconds), 2500) * np.exp(-t / 0.004) * mallet
    return (out + strike) * np.clip(t / 0.002, 0, 1)


def agung(freq, seconds, decay=1.4):
    """Big hanging bass gong, with its slow beating hum."""
    t = t_axis(seconds)
    beat = 1 + 0.004 * np.sin(2 * np.pi * 2.6 * t)
    out = np.sin(2 * np.pi * freq * beat * t) + 0.3 * np.sin(2 * np.pi * freq * 2.02 * t) * np.exp(-t / 0.5)
    thud = lp(noise(seconds), 300) * np.exp(-t / 0.02) * 0.6
    return (out + thud) * np.clip(t / 0.01, 0, 1) * np.exp(-t / decay)


def bamboo(freq, seconds=0.25, decay=0.06):
    """Tongatong: a bamboo tube stamped on the ground - a hollow, woody knock."""
    t = t_axis(seconds)
    tone = np.sin(2 * np.pi * freq * t) + 0.4 * np.sin(2 * np.pi * freq * 2.3 * t) * np.exp(-t / (decay * 0.4))
    knock = bp(noise(seconds), freq * 2, freq * 6) * np.exp(-t / 0.006) * 0.8
    return (tone * np.exp(-t / decay) + knock) * np.clip(t / 0.001, 0, 1)


def click(seconds=0.012, lo=1200, hi=5000):
    """The transient layer: a tiny filtered noise crack."""
    return bp(noise(seconds), lo, hi) * env(seconds, 0.0005, seconds / 4)


def thump(f0, f1, seconds, decay):
    """A low drum-like body with a pitch drop."""
    return sweep_tone(f0, f1, seconds, decay * 0.4) * env(seconds, 0.001, decay)


def whoosh(seconds, f_start, f_peak, peak_at=0.45, q=1.6, f_end=None):
    """Air moving past: noise through a band whose centre glides f_start ->
    f_peak (at peak_at) -> f_end, shaped in the STFT domain (smooth, no zipper)."""
    f_end = f_start if f_end is None else f_end
    x = noise(seconds + 0.1)
    _, _, spec = stft(x, RATE, nperseg=512)
    frames = spec.shape[1]
    frac = np.linspace(0, 1, frames)
    up = np.clip(frac / peak_at, 0, 1)
    down = np.clip((frac - peak_at) / max(1 - peak_at, 1e-3), 0, 1)
    centre = np.where(frac < peak_at, f_start * (f_peak / f_start) ** up, f_peak * (f_end / f_peak) ** down)
    freqs = np.fft.rfftfreq(512, 1 / RATE)[:, None]
    width = np.log(q) * 1.2
    mask = np.exp(-0.5 * (np.log(np.maximum(freqs, 20) / centre[None, :]) / width) ** 2)
    _, y = istft(spec * mask, RATE, nperseg=512)
    y = y[: n(seconds)]
    return y / (np.std(y) or 1.0) * 0.35 * swell(seconds, peak_at)


def chord(freqs, seconds, gap=0.0, **kw):
    out = np.zeros(n(seconds + gap * len(freqs)))
    for i, f in enumerate(freqs):
        s = bronze(f, seconds, **kw)
        start = n(gap * i)
        out[start:start + len(s)] += s
    return out


def hz(semi, base=293.66):  # D4 at 0; D minor pentatonic = 0 3 5 7 10
    return base * 2 ** (semi / 12)


# ------------------------------------------------------------------ the sounds
# Each entry: name -> (samples, loudness category)
TARGET_DB = {  # short-term (50 ms) RMS targets, dBFS
    "impact": -13.0,   # hits, kills, stomps - played often, mixed down in code
    "big": -11.5,      # explosions, boss roars, door, special
    "pickup": -17.0,   # xp, coin, diwa - frequent and sweet, stay under the action
    "ui": -19.0,       # clicks, hovers, select
    "chime": -15.0,    # level up, heal, relic, evolution
}


def sfx():
    s = {}
    # Combat ---------------------------------------------------------------
    s["hit"] = (mix(click(0.008, 1500, 4500) * 0.7,
                    thump(330, 170, 0.16, 0.045),
                    thump(110, 70, 0.12, 0.035) * 0.3,
                    bp(noise(0.12), 450, 2200) * env(0.12, 0.001, 0.025) * 0.9), "impact")
    s["crit"] = (mix(click(0.01, 1800, 5000) * 0.9,
                     thump(380, 150, 0.25, 0.07),
                     thump(90, 50, 0.3, 0.1) * 0.45,
                     bp(noise(0.15), 500, 2600) * env(0.15, 0.001, 0.03) * 0.9,
                     at(bronze(hz(10), 0.5, 0.25, 0.6, 0.0) * 0.45, 0.004),
                     lp(noise(0.2), 2200) * env(0.2, 0.001, 0.05) * 0.4), "impact")
    poof = lp(noise(0.3), 1800) * env(0.3, 0.002, 0.07)
    s["kill"] = (mix(click(0.006, 1000, 3500) * 0.5,
                     thump(220, 110, 0.25, 0.06) * 0.6,
                     hp(poof, 350) * 1.1,
                     at(bronze(hz(12), 0.35, 0.12, 0.4, 0.0) * 0.25, 0.01)), "impact")
    s["elite_death"] = (mix(click(0.012, 900, 3500) * 0.8,
                            thump(140, 45, 0.6, 0.2),
                            agung(73.4, 1.6, 0.6) * 0.8,
                            whoosh(0.9, 1400, 1600, 0.05, 1.6, 250) * 0.7,
                            at(chord([hz(7), hz(10), hz(15)], 1.0, 0.07, decay=0.5, bright=0.6) * 0.3, 0.08)), "big")
    s["hurt"] = (mix(click(0.01, 800, 3000) * 0.6,
                     thump(180, 70, 0.35, 0.08) * 0.6,
                     lp(sweep_tone(330, 200, 0.3, 0.2, "saw") + sweep_tone(349, 212, 0.3, 0.2, "saw"), 1400)
                     * env(0.3, 0.004, 0.08) * 0.6,
                     lp(noise(0.2), 1400) * env(0.2, 0.001, 0.04) * 0.3), "impact")
    s["stomp"] = (mix(click(0.012, 600, 2500) * 0.7,
                      thump(110, 38, 0.5, 0.14) * 1.1,
                      lp(noise(0.5), 700) * env(0.5, 0.002, 0.09) * 0.6,
                      at(bp(noise(0.3), 400, 2000) * env(0.3, 0.01, 0.06) * 0.8, 0.02)), "impact")
    s["shoot"] = (mix(click(0.004, 2000, 5000) * 0.35,
                      sweep_tone(760, 320, 0.13, 0.04, "tri") * env(0.13, 0.002, 0.045) * 0.7,
                      bp(noise(0.1), 500, 2400) * env(0.1, 0.004, 0.03) * 0.4), "impact")
    s["zap"] = (mix(click(0.006, 2000, 5500) * 0.6,
                    bp(noise(0.22), 700, 3200) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 55 * t_axis(0.22))))
                    * env(0.22, 0.002, 0.06),
                    sweep_tone(900, 300, 0.22, 0.05, "tri") * env(0.22, 0.001, 0.05) * 0.4), "impact")
    boom_tail = lp(noise(1.0), 280) * env(1.0, 0.02, 0.35)
    s["explode"] = (mix(click(0.015, 900, 4000),
                        thump(120, 32, 0.8, 0.22) * 1.2,
                        bp(noise(0.6), 300, 2200) * env(0.6, 0.002, 0.12) * 1.4,
                        boom_tail * 1.2), "big")
    s["special"] = (mix(whoosh(0.5, 300, 1500, 0.8, 1.6, 900) * 0.8,
                        at(mix(click(0.012, 800, 3500), thump(130, 40, 0.8, 0.22) * 1.2,
                               agung(65.4, 1.0, 0.5) * 0.7, lp(noise(0.6), 900) * env(0.6, 0.002, 0.18)), 0.38)), "big")
    # Movement / world -----------------------------------------------------
    s["dash"] = (mix(whoosh(0.26, 350, 1700, 0.35) * 1.2,
                     lp(noise(0.05), 2000) * env(0.05, 0.001, 0.012) * 0.15), "impact")
    s["door"] = (mix(whoosh(1.1, 120, 650, 0.4, 1.8, 90) * 1.4,   # the deep air rush through the gate
                     thump(70, 40, 1.0, 0.3) * 0.7,
                     agung(73.4, 1.8, 0.9) * 0.6,
                     at(bronze(hz(-7), 1.2, 0.5, 0.5, 0.05) * 0.18, 0.2)), "big")
    # Bosses ---------------------------------------------------------------
    t = t_axis(1.7)
    growl_f = 62 * (1 + 0.25 * np.exp(-t / 0.5)) * (1 + 0.03 * np.sin(2 * np.pi * 7 * t))
    growl = sum(np.sin(2 * np.pi * np.cumsum(growl_f * k) / RATE) / k for k in range(1, 12))
    formant = bp(growl, 280, 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 1.3 * t))
    roar = np.tanh(2.2 * (lp(growl, 700) * 0.4 + formant * 1.2 + bp(growl, 900, 2200) * 0.5)) * swell(1.7, 0.25)
    rumble = lp(noise(1.7), 220) * swell(1.7, 0.2) * 0.9
    s["boss_roar"] = (mix(roar, rumble, thump(60, 30, 1.2, 0.4) * 0.6), "big")
    t = t_axis(1.2)
    rise = whoosh(1.2, 250, 2200, 0.97, 2.2) * (t / 1.2) ** 1.5 * 2.5
    s["boss_phase"] = (mix(rise * 0.7,
                           at(mix(click(0.015, 700, 3000), thump(100, 30, 1.2, 0.35) * 1.3,
                                  agung(55.0, 2.2, 1.0),
                                  chord([hz(-12), hz(-11), hz(-5)], 1.6, 0.0, decay=0.6, bright=0.8) * 0.35), 1.15)), "big")
    # Pickups --------------------------------------------------------------
    s["xp"] = (mix(bronze(hz(19), 0.14, 0.05, 0.3, 0.05) * 0.8, click(0.003, 2000, 5000) * 0.15), "pickup")
    s["coin"] = (mix(bronze(hz(24) * 0.75, 0.25, 0.08, 0.4, 0.08),
                     at(bronze(hz(24), 0.25, 0.08, 0.3, 0.05) * 0.7, 0.045)), "pickup")
    s["diwa"] = (mix(bronze(hz(15), 0.8, 0.3, 0.5, 0.05), at(bronze(hz(22), 0.8, 0.25, 0.4, 0.03) * 0.6, 0.06),
                     bp(noise(0.8), 900, 2600) * swell(0.8, 0.2) * 0.06), "pickup")
    s["heal"] = (mix(chord([hz(7), hz(12), hz(19)], 0.9, 0.07, decay=0.45, bright=0.4, mallet=0.04),
                     bp(noise(1.0), 600, 2200) * swell(1.0, 0.35) * 0.12,
                     np.sin(2 * np.pi * hz(-5) * t_axis(1.0)) * swell(1.0, 0.3) * 0.25), "chime")
    # Rewards / progression ------------------------------------------------
    arp = [hz(s_) for s_ in (0, 3, 7, 10, 12, 15)]
    s["levelup"] = (mix(chord(arp, 0.7, 0.07, decay=0.35, bright=0.5, mallet=0.06) * 0.8,
                        agung(73.4, 1.4, 0.8) * 0.5,
                        bp(noise(1.2), 500, 2400) * swell(1.2, 0.4) * 0.08), "chime")
    s["relic"] = (mix(chord([hz(s_) for s_ in (0, 7, 12, 15, 19)], 1.4, 0.09, decay=0.6, bright=0.6, mallet=0.04) * 0.7,
                      agung(98.0, 1.8, 1.0) * 0.4,
                      bp(noise(1.6), 700, 2600) * swell(1.6, 0.3) * 0.08), "chime")
    t = t_axis(0.9)
    riser = whoosh(0.9, 300, 2400, 0.97, 2.2) * (t / 0.9) * 1.6
    s["evolution"] = (mix(riser,
                          at(mix(click(0.012, 800, 3500) * 0.6, thump(120, 40, 0.8, 0.22),
                                 chord([hz(-12), hz(0), hz(7), hz(12), hz(15)], 1.6, 0.03, decay=0.6, bright=0.6) * 0.5,
                                 agung(73.4, 2.0, 1.0) * 0.6), 0.85)), "chime")
    # UI -------------------------------------------------------------------
    s["click"] = (bamboo(880, 0.12, 0.025), "ui")
    s["hover"] = (bamboo(1175, 0.08, 0.015) * 0.8, "ui")
    s["select"] = (mix(bamboo(587, 0.2, 0.04) * 0.6, bronze(hz(19), 0.45, 0.18, 0.4, 0.04) * 0.7,
                       at(bronze(hz(24), 0.4, 0.15, 0.3, 0.03) * 0.45, 0.05)), "ui")
    return s


# ------------------------------------------------------------------ mastering + io
def short_term_db(x, win_s=0.05, weighted=True):
    """Loudest 50 ms RMS. Weighted = a rough K-weighting (low end rolled off
    below ~120 Hz), so bass-heavy booms are judged the way ears and laptop
    speakers hear them, not by sub energy that small speakers can't play."""
    if weighted:
        x = hp(x, 120, 2)
    w = n(win_s)
    if len(x) < w:
        x = np.pad(x, (0, w - len(x)))
    power = np.convolve(x ** 2, np.ones(w) / w, mode="valid")
    return 10 * np.log10(max(power.max(), 1e-12))


def master(x, category):
    x = hp(x, 35)
    x = lp(x, 8000, 4)  # soft top: nothing harsh above ~8 kHz
    fade = min(n(0.015), len(x) // 4)
    x[-fade:] *= np.linspace(1, 0, fade)
    x = x / (np.max(np.abs(x)) or 1.0)
    gain_db = TARGET_DB[category] - short_term_db(x)
    x = x * 10 ** (gain_db / 20)
    # Peak ceiling at -1 dBFS with a gentle soft-clip above -4 dBFS.
    ceiling, knee = 10 ** (-1 / 20), 10 ** (-4 / 20)
    mag = np.abs(x)
    over = mag > knee
    x[over] = np.sign(x[over]) * (knee + (ceiling - knee) * np.tanh((mag[over] - knee) / (ceiling - knee)))
    return x


def write_ogg(path, samples, quality=4):
    data = (np.clip(samples, -1, 1) * 32767).astype(np.int16)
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


def analyse(x):
    spec = np.abs(np.fft.rfft(x)) ** 2
    freqs = np.fft.rfftfreq(len(x), 1 / RATE)
    total = spec.sum() or 1.0
    return {
        "peak_db": 20 * np.log10(np.max(np.abs(x)) or 1e-9),
        "st_db": short_term_db(x),
        "st_flat": short_term_db(x, weighted=False),
        "centroid": float((spec * freqs).sum() / total),
        "hi4k": float(spec[freqs > 4000].sum() / total * 100),
        "lo150": float(spec[freqs < 150].sum() / total * 100),
    }


def main() -> int:
    root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "audio", "sfx")
    print(f"{'sound':12s} {'len s':>6s} {'peak dB':>8s} {'ST dB':>7s} {'flat':>6s} {'centroid':>9s} {'>4k %':>6s} {'<150 %':>7s} {'KB':>4s}")
    for name, (samples, category) in sfx().items():
        x = master(samples.astype(np.float64), category)
        path = os.path.join(root, name + ".ogg")
        write_ogg(path, x, 4)
        a = analyse(x)
        print(f"{name:12s} {len(x) / RATE:6.2f} {a['peak_db']:8.1f} {a['st_db']:7.1f} {a['st_flat']:6.1f} {a['centroid']:9.0f} "
              f"{a['hi4k']:6.1f} {a['lo150']:7.1f} {os.path.getsize(path) // 1024:4d}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
