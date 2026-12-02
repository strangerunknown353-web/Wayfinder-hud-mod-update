#!/usr/bin/env python3
"""Synthesizes Wayfinder HUD's custom UI sounds (WayfinderHUD_RP/sounds/wayfinder/*.ogg).

Everything is generated from scratch with numpy (bell partials, plucks, filtered
noise) - no third-party samples, so there are no licensing questions. Requires
ffmpeg for the Ogg Vorbis encode. Re-run any time: output is deterministic.
"""
import os, subprocess, tempfile, wave
import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "WayfinderHUD_RP", "sounds", "wayfinder")
rng = np.random.default_rng(353)

def note(n):  # MIDI note -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)

def env(n, attack=0.004, decay=0.35):
    t = np.arange(n) / SR
    a = np.minimum(1, t / attack)
    return a * np.exp(-t / decay)

def bell(freq, dur=0.6, decay=0.25, bright=1.0):
    n = int(SR * dur); t = np.arange(n) / SR
    partials = [(1, 1.0), (2.0, 0.45 * bright), (3.01, 0.22 * bright), (4.2, 0.12 * bright), (5.43, 0.06 * bright)]
    sig = sum(a * np.sin(2 * np.pi * freq * r * t) * np.exp(-t / (decay / (0.6 + r * 0.4))) for r, a in partials)
    return sig * np.minimum(1, t / 0.003)

def pluck(freq, dur=0.25, decay=0.08):
    n = int(SR * dur); t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(2 * np.pi * freq * 2 * t)
    return sig * env(n, 0.002, decay)

def soft_square(freq, dur=0.2, decay=0.12):
    n = int(SR * dur); t = np.arange(n) / SR
    sig = np.tanh(3 * np.sin(2 * np.pi * freq * t))
    return sig * env(n, 0.005, decay)

def noise_sweep(dur=0.25, start=800, end=4000, decay=0.12):
    n = int(SR * dur)
    white = rng.standard_normal(n)
    out = np.zeros(n); y = 0.0
    cut = np.geomspace(start, end, n)
    alpha = 1 - np.exp(-2 * np.pi * cut / SR)
    for i in range(n):  # one-pole low-pass with sweeping cutoff
        y += alpha[i] * (white[i] - y); out[i] = y
    return out * env(n, 0.03, decay)

def click(freq=2200, dur=0.03):
    n = int(SR * dur); t = np.arange(n) / SR
    return np.sin(2 * np.pi * freq * t) * np.exp(-t / 0.006)

def seq(parts, total=None):
    """parts: list of (start_seconds, signal, gain)."""
    end = max(int(s * SR) + len(sig) for s, sig, _ in parts)
    n = int(total * SR) if total else end
    out = np.zeros(max(n, end))
    for s, sig, g in parts:
        i = int(s * SR); out[i:i + len(sig)] += g * sig
    return out

def shimmer(dur=0.9, base=72):
    parts = []
    for k in range(10):
        parts.append((k * dur / 12, bell(note(base + rng.choice([0, 4, 7, 12, 16, 19])), 0.5, 0.18, 0.6), 0.35))
    return seq(parts)

SOUNDS = {
    "arrive": lambda: seq([(0, bell(note(84)), .5), (.09, bell(note(88)), .5), (.18, bell(note(91)), .5), (.27, bell(note(96), 0.9, 0.4), .6)]),
    "set_home": lambda: seq([(0, bell(note(79), 0.6, 0.3, 0.5), .6), (.14, bell(note(84), 0.9, 0.45, 0.5), .7)]),
    "waypoint_add": lambda: seq([(0, pluck(note(88)), .6), (.07, pluck(note(93)), .6)]),
    "waypoint_remove": lambda: seq([(0, pluck(note(81)), .5), (.07, pluck(note(76)), .5), (0, noise_sweep(0.15, 3000, 500, 0.05), .25)]),
    "target_set": lambda: seq([(0, bell(note(93), 0.5, 0.2), .55), (.05, bell(note(100), 0.4, 0.12, 0.5), .2)]),
    "target_clear": lambda: seq([(0, pluck(note(57), 0.3, 0.1), .7)]),
    "menu_open": lambda: seq([(0, noise_sweep(0.22, 600, 5000, 0.08), .35), (.05, click(2600), .4)]),
    "click_on": lambda: seq([(0, click(2400), .6), (.025, click(3200), .4)]),
    "click_off": lambda: seq([(0, click(2000), .6), (.025, click(1400), .4)]),
    "error": lambda: seq([(0, soft_square(note(64), 0.15, 0.08), .35), (.12, soft_square(note(60), 0.2, 0.1), .35)]),
    "death": lambda: seq([(0, bell(note(76), 0.7, 0.3, 0.4), .5), (.18, bell(note(72), 0.7, 0.3, 0.4), .5), (.36, bell(note(69), 1.2, 0.6, 0.4), .55)]),
    "welcome": lambda: seq([(0, bell(note(72)), .4), (.12, bell(note(76)), .4), (.24, bell(note(79)), .4), (.36, bell(note(84), 1.0, 0.5), .5), (.36, bell(note(76), 1.0, 0.5, 0.4), .25)]),
    "share": lambda: seq([(0, bell(note(96), 0.4, 0.15), .45), (.1, bell(note(91), 0.6, 0.25), .45)]),
    "route_next": lambda: seq([(0, bell(note(79), 0.5, 0.2), .5), (.1, bell(note(86), 0.7, 0.3), .5)]),
    "route_done": lambda: seq([(0, bell(note(72)), .35), (.1, bell(note(76)), .35), (.2, bell(note(79)), .35), (.3, bell(note(84), 1.4, 0.7), .45), (.3, bell(note(79), 1.4, 0.7, .5), .25), (.3, bell(note(76), 1.4, 0.7, .5), .2)]),
    "portal": lambda: shimmer(1.0, 67) * np.concatenate([np.linspace(0.2, 1, int(SR * 0.4)), np.ones(len(shimmer(1.0, 67)) - int(SR * 0.4))])[: len(shimmer(1.0, 67))],
    "favorite": lambda: seq([(0, bell(note(100), 0.3, 0.1), .35), (.05, bell(note(103), 0.3, 0.1), .3), (.1, bell(note(108), 0.5, 0.2), .3)]),
    "toast": lambda: seq([(0, pluck(note(91), 0.15, 0.04), .5)]),
    "discovery": lambda: seq([(0, shimmer(0.8, 79), .7), (.35, bell(note(96), 1.0, 0.5), .4)]),
}

def write(name, sig):
    sig = sig / max(1e-9, np.max(np.abs(sig))) * 0.85
    fade = min(len(sig), int(SR * 0.02)); sig[-fade:] *= np.linspace(1, 0, fade)
    pcm = (sig * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
        out = os.path.join(OUT, f"{name}.ogg")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp.name, "-c:a", "libvorbis", "-q:a", "4", out], check=True)
    os.unlink(tmp.name)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, fn in SOUNDS.items():
        write(name, fn())
    print(f"wrote {len(SOUNDS)} sounds to {os.path.normpath(OUT)}")
