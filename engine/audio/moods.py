"""Mood scores of any length, built from the same synth as the bridge march (instruments.py, dsp.py).

  python3 moods.py <happy|scary> <seconds> <seed> <out.wav>

happy: C major, 118 bpm, I-V-vi-IV; bouncy plucked bass, off-beat plucked chords, glockenspiel tune, brushes, soft pad.
scary: D minor, 66 bpm, i-VI-iv-V; low drone, detuned music-box notes with gaps, a heartbeat that comes closer,
       a swell that rises over the last quarter. Same seed = same music. The piece always ends on the home chord.
"""
import sys
import numpy as np
from dsp import SR, ns, rng, pan, place, fades, make_ir, convolve_st, norm_to, true_peak, dbg, hp, lp, write_wav
import instruments as I

F = I.m2f
MOODS = {
    # chords as midi notes (low root first); melody notes are picked from the scale
    "happy": dict(bpm=118, scale=[0, 2, 4, 5, 7, 9, 11], home=60,
                  chords=[[48, 55, 60, 64], [43, 55, 59, 62], [45, 57, 60, 64], [41, 53, 57, 60]]),
    "scary": dict(bpm=66, scale=[0, 2, 3, 5, 7, 8, 10], home=62,
                  chords=[[38, 50, 53, 57], [34, 50, 53, 58], [43, 50, 55, 58], [45, 49, 52, 57]]),
}


def _tune(r, chords, scale, home, bars):
    """one 4-bar phrase of 8th notes: chord tones on strong beats, scale steps between, some rests"""
    pcs = sorted({home + o + d for o in (0, 12) for d in scale})
    out = []
    for b in range(bars):
        ch = [n % 12 for n in chords[b % 4]]
        cur = home + 4
        for e in range(8):
            if r.random() < (0.15 if e % 2 else 0.05):
                continue
            strong = e % 4 == 0
            cand = [p for p in pcs if (p % 12 in ch) == strong or not strong] or pcs
            cand.sort(key=lambda p: abs(p - cur) + r.random() * 3)
            cur = cand[0] if r.random() < 0.7 else cand[min(2, len(cand) - 1)]
            out.append((b, e, cur))
    return out


def happy(sec, seed):
    m = MOODS["happy"]; q = 60 / m["bpm"]; bar = 4 * q; r = rng(seed)
    bars = max(4, int(round((sec - 2) / bar)))  # last bar = home chord
    n = ns(sec + 3); dry = np.zeros((2, n)); wet = np.zeros((2, n))
    phrase = _tune(r, m["chords"], m["scale"], m["home"] + 12, 4)
    alt = _tune(rng(seed + 1), m["chords"], m["scale"], m["home"] + 12, 4)
    for b in range(bars):
        t0, ch = b * bar, m["chords"][b % 4]
        last = b == bars - 1
        if last:
            ch = m["chords"][0]
        for beat in (0, 2):
            place(dry, pan(I.pluck(F(ch[0] - 12 * (beat == 2) + 12), 0.9, r, dur=0.6, bright=0.3), -0.1), t0 + beat * q)
        for beat in (1, 3):
            for k, nn in enumerate(ch[1:]):
                place(dry, pan(I.pluck(F(nn), 0.35, r, dur=0.35, bright=0.7), 0.3 - 0.3 * k), t0 + beat * q + 0.004 * k)
            place(dry, pan(I.brush(0.35, r), 0.2), t0 + beat * q)
        place(wet, I.pad([F(x + 12) for x in ch[1:]], bar, 0.18, r, att=0.3, rel=0.6, warm=1400), t0)
        tune = phrase if (b // 4) % 2 == 0 else alt
        if last:
            place(dry, pan(I.glock(F(m["home"] + 24), 0.8, r, dur=2.4), 0.15), t0)
            continue
        for bb, e, note in tune:
            if bb == b % 4:
                place(dry, pan(I.glock(F(note), 0.55 + 0.15 * (e % 4 == 0), r, dur=1.2), 0.15), t0 + e * q / 2)
    return dry, wet, bars * bar + 2.0


def scary(sec, seed):
    m = MOODS["scary"]; q = 60 / m["bpm"]; bar = 4 * q; r = rng(seed)
    bars = max(2, int(round((sec - 2) / bar)))
    end = bars * bar
    n = ns(sec + 4); dry = np.zeros((2, n)); wet = np.zeros((2, n))
    place(wet, I.pad([F(38), F(45)], end, 0.35, r, att=3.0, rel=2.5, warm=380, detune=11), 0)  # the drone under everything
    for b in range(bars):
        t0, ch = b * bar, m["chords"][b % 4]
        last = b == bars - 1
        if last:
            ch = m["chords"][0]
        place(wet, I.pad([F(x) for x in ch[1:]], bar, 0.16, r, att=1.2, rel=1.2, warm=600, detune=14), t0)
        if not last and r.random() < 0.8:  # music box: 2-4 high notes, slightly out of tune, sometimes none (silence)
            for k in range(int(r.integers(2, 5))):
                nn = int(r.choice(ch[1:])) + 24 + int(r.choice([0, 0, 1, -1]))
                t = t0 + float(r.choice([0, 1, 1.5, 2, 3, 3.5])) * q
                place(dry, pan(I.musicbox(F(nn) * (1 + r.uniform(-0.012, 0.012)), 0.45, r, dur=2.0), r.uniform(-0.6, 0.6)), t)
        if b >= bars // 3 and not last:  # heartbeat, louder as the piece goes on
            v = 0.35 + 0.5 * b / bars
            for beat in (0, 2):
                place(dry, I.timpani(F(26), v, r, dur=0.7), t0 + beat * q)
                place(dry, I.timpani(F(26), v * 0.6, r, dur=0.6), t0 + beat * q + 0.22)
    # tension swell: filtered noise rising over the last quarter, cut dead before the final chord
    a, s = 0.72 * end, end - bar
    if s > a:
        k = ns(s - a); t = np.arange(k) / SR
        sw = lp(hp(r.standard_normal(k), 300), 2500) * (t / t[-1]) ** 2 * 0.25
        place(wet, pan(sw, 0.0), a)
    place(dry, pan(I.musicbox(F(m["home"] + 12), 0.6, r, dur=3.0), 0), end - bar)
    return dry, wet, end + 2.5


def score(mood, sec, seed=1, ref=-20.0):
    dry, wet, length = {"happy": happy, "scary": scary}[mood](float(sec), int(seed))
    ir = make_ir(2.4 if mood == "scary" else 1.2, 11, pre=0.02, hf=1.2)
    out = dry + 0.6 * convolve_st(wet.mean(0), ir)[:, :dry.shape[1]] + 0.35 * convolve_st(dry.mean(0), ir)[:, :dry.shape[1]]
    out = hp(out, 30, 2)[:, :ns(min(length, sec + 3))]
    k = ns(1.5)
    out[:, -k:] *= np.linspace(1, 0, k) ** 2  # never ends on a cut note
    out = norm_to(out, ref, "integrated")
    tp = true_peak(out)
    return out * dbg(min(0.0, -1.5 - tp))


if __name__ == "__main__":
    if len(sys.argv) != 5 or sys.argv[1] not in MOODS:
        print(__doc__); sys.exit(2)
    x = score(sys.argv[1], float(sys.argv[2]), int(sys.argv[3]))
    write_wav(sys.argv[4], x)
    print(f"{sys.argv[1]}: {x.shape[1] / SR:.1f} s -> {sys.argv[4]}")
