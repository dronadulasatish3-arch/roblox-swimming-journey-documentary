import { rng } from './utils';

export interface MusicSpec {
  bpm: number;
  /** transposition in semitones */
  key: number;
  prog: string[];
  /** 0..1 – how full the arrangement is */
  intensity: number;
  /** time (s) when drums enter; undefined = no drums */
  drums?: number;
  /** [start, hit] riser that ends in a big impact */
  riser?: [number, number];
  /** impact hits (s) */
  hits?: number[];
  water?: number;
  melody?: number;
}

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function parseChord(n: string) {
  let pc = NOTE[n[0]];
  let i = 1;
  if (n[i] === '#') {
    pc++;
    i++;
  } else if (n[i] === 'b') {
    pc--;
    i++;
  }
  return { pc: (pc + 12) % 12, minor: n[i] === 'm' };
}
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export async function renderMusic(spec: MusicSpec, dur: number, seed = 1, sr = 48000): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
  const R = rng(seed * 101 + 7);

  // master chain
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, 0);
  master.gain.exponentialRampToValueAtTime(0.9, 1.6);
  master.gain.setValueAtTime(0.9, Math.max(2, dur - 2.2));
  master.gain.exponentialRampToValueAtTime(0.0001, dur - 0.05);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  master.connect(comp);
  comp.connect(ctx.destination);

  // reverb
  const rlen = Math.floor(sr * 3.2);
  const ib = ctx.createBuffer(2, rlen, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = ib.getChannelData(ch);
    for (let i = 0; i < rlen; i++) d[i] = (R() * 2 - 1) * Math.pow(1 - i / rlen, 2.6);
  }
  const verb = ctx.createConvolver();
  verb.buffer = ib;
  const verbGain = ctx.createGain();
  verbGain.gain.value = 0.55;
  verb.connect(verbGain);
  verbGain.connect(master);
  const dry = ctx.createGain();
  dry.gain.value = 0.8;
  dry.connect(master);
  const bus = ctx.createGain();
  bus.connect(dry);
  bus.connect(verb);

  // noise
  const nb = ctx.createBuffer(1, sr * 2, sr);
  const nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = R() * 2 - 1;

  const pan = (p: number) => {
    const s = ctx.createStereoPanner();
    s.pan.value = p;
    s.connect(bus);
    return s;
  };

  const piano = (t: number, midi: number, vel: number, len: number, p = 0) => {
    const f = mtof(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(vel, t + 0.006);
    out.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4200, t);
    lp.frequency.exponentialRampToValueAtTime(700, t + len * 0.8);
    lp.connect(out);
    out.connect(pan(p));
    [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12], [4, 'sine', 0.05]].forEach(([m, type, g]) => {
      const o = ctx.createOscillator();
      o.type = type as OscillatorType;
      o.frequency.value = f * (m as number);
      const gg = ctx.createGain();
      gg.gain.value = g as number;
      o.connect(gg);
      gg.connect(lp);
      o.start(t);
      o.stop(t + len + 0.05);
    });
  };

  const sustain = (t: number, midi: number, len: number, vel: number, bright = 1400, vib = 0, p = 0) => {
    const f = mtof(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(vel, t + Math.min(1.1, len * 0.4));
    out.gain.setValueAtTime(vel, t + len * 0.65);
    out.gain.linearRampToValueAtTime(0.0001, t + len + 0.9);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = bright;
    lp.connect(out);
    out.connect(pan(p));
    for (const d of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = d;
      if (vib) {
        const l = ctx.createOscillator();
        l.frequency.value = 5.2;
        const lg = ctx.createGain();
        lg.gain.value = vib;
        l.connect(lg);
        lg.connect(o.detune);
        l.start(t);
        l.stop(t + len + 1);
      }
      o.connect(lp);
      o.start(t);
      o.stop(t + len + 1);
    }
  };

  const bass = (t: number, midi: number, len: number, vel: number) => {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = mtof(midi);
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = mtof(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    const g2 = ctx.createGain();
    g2.gain.value = 0.3;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(dry);
    o.start(t);
    o2.start(t);
    o.stop(t + len + 0.1);
    o2.stop(t + len + 0.1);
  };

  const kick = (t: number, v = 0.5) => {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g);
    g.connect(dry);
    o.start(t);
    o.stop(t + 0.4);
  };
  const noiseHit = (t: number, len: number, hp: number, v: number, toBus = false) => {
    const s = ctx.createBufferSource();
    s.buffer = nb;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = hp;
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f);
    f.connect(g);
    g.connect(toBus ? bus : dry);
    s.start(t, R());
    s.stop(t + len + 0.05);
  };

  // water ambience
  if (spec.water) {
    const s = ctx.createBufferSource();
    s.buffer = nb;
    s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.value = 0.05 * spec.water;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.23;
    const lg = ctx.createGain();
    lg.gain.value = 0.025 * spec.water;
    lfo.connect(lg);
    lg.connect(g.gain);
    s.connect(bp);
    bp.connect(g);
    g.connect(dry);
    s.start(0);
    lfo.start(0);
    s.stop(dur);
    lfo.stop(dur);
  }

  const beat = 60 / spec.bpm;
  const bar = beat * 4;
  const I = spec.intensity;
  const arp = [0, 2, 3, 4, 3, 2, 4, 2];
  const melodies: [number, number, number][][] = [
    [[0, 5, 2], [2, 4, 1], [3, 3, 1]],
    [[0, 4, 1.5], [1.5, 5, 1.5], [3, 6, 1]],
    [[0, 3, 3], [3, 4, 1]],
    [[0, 6, 2], [2, 5, 2]],
  ];
  const key = spec.key;
  let n = 0;
  for (let t = 0; t < dur - 0.2; t += bar, n++) {
    const { pc, minor } = parseChord(spec.prog[n % spec.prog.length]);
    const root = 48 + ((pc + key + 12) % 12);
    const third = minor ? 3 : 4;
    const tones = [root, root + third, root + 7, root + 12, root + 12 + third, root + 19, root + 24];
    // pad
    for (const m of [root - 12 + 12, root + third, root + 7]) sustain(t, m, bar * 1.05, 0.025 + 0.02 * I, 800 + 500 * I, 0, (R() - 0.5) * 0.6);
    // bass
    bass(t, root - 24, bar * 0.98, 0.17 + 0.08 * I);
    if (I > 0.55) bass(t + beat * 2.5, root - 24 + 7, beat * 1.2, 0.08);
    // arpeggio
    for (let i = 0; i < 8; i++) {
      const tt = t + i * beat * 0.5;
      if (tt >= dur) break;
      piano(tt, tones[arp[i]], (i === 0 ? 0.13 : 0.085) * (0.8 + 0.4 * I), beat * 2.6, (i / 8 - 0.5) * 0.5);
    }
    // melody
    const mel = melodies[(n + (spec.melody ?? 0)) % melodies.length];
    if (n >= 1 || I > 0.4) {
      for (const [b, idx, len] of mel) {
        const tt = t + b * beat;
        if (tt < dur) {
          sustain(tt, tones[idx] + 12 * (idx > 5 ? 0 : 1) - (idx > 5 ? 0 : 0), len * beat, 0.04 + 0.045 * I, 2300, 6, 0.1);
          piano(tt, tones[idx] + 12, 0.07 + 0.04 * I, len * beat * 1.8, 0.2);
        }
      }
    }
    // drums
    if (spec.drums !== undefined && t >= spec.drums) {
      for (let b = 0; b < 4; b++) {
        const tt = t + b * beat;
        if (b % 2 === 0) kick(tt, 0.42);
        else noiseHit(tt, 0.12, 2200, 0.08, true);
        noiseHit(tt + beat * 0.5, 0.04, 7500, 0.03);
      }
      kick(t + beat * 2.75, 0.2);
    }
  }
  // riser + impact
  if (spec.riser) {
    const [a, b] = spec.riser;
    const s = ctx.createBufferSource();
    s.buffer = nb;
    s.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, a);
    bp.frequency.exponentialRampToValueAtTime(7000, b);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, a);
    g.gain.exponentialRampToValueAtTime(0.28, b - 0.05);
    g.gain.linearRampToValueAtTime(0.0001, b + 0.05);
    s.connect(bp);
    bp.connect(g);
    g.connect(bus);
    s.start(a);
    s.stop(b + 0.1);
    for (let t = a; t < b; t += beat * 0.5) kick(t, 0.06 + 0.2 * ((t - a) / (b - a)));
  }
  for (const h of spec.hits ?? (spec.riser ? [spec.riser[1]] : [])) {
    noiseHit(h, 2.6, 4500, 0.22, true);
    kick(h, 0.8);
    bass(h, 33, 2.2, 0.35);
    for (const m of [57, 64, 69, 73]) sustain(h, m, 3, 0.05, 2600, 4);
  }
  return ctx.startRendering();
}
