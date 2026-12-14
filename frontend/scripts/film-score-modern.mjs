// The film's modern score: a stereo, evolving drone in place of the v18 organ hum (film-score.mjs,
// kept so v18 remains reproducible). Seven synthesized layers, each driven by the shot it sits in:
//   sub      a low sine pressure that swells and recedes rather than sustaining a tone
//   pad      sparse chord voices, gently frequency-modulated, detuned and spread across the field
//   grains   short band-passed noise grains tuned to the chord, scattered left and right
//   pulse    a muted low pulse under the culture's account (the clock of an ordinary day)
//   tension  two high, close partials that beat against each other where the argument hurts
//   risers   filtered noise swelling into a section change, with a soft low impact on arrival
//   room     a stereo hall, decorrelated per side, so the score is a space and not a speaker
// Everything ducks beneath the voice. Deterministic: the same film always sounds the same.
// L1: no randomized rewards or startle; the impacts are low and soft. L2: it ends with the film.

import { voicePresence } from "./film-score.mjs";

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
// D minor and its relatives for the critique; D major and open fifths for the inner turn.
const N = { D1: hz(26), A1: hz(33), D2: hz(38), F2: hz(41), G2: hz(43), A2: hz(45), Bb2: hz(46), B2: hz(47), C3: hz(48), D3: hz(50), E3: hz(52), F3: hz(53), Fs3: hz(54), G3: hz(55), A3: hz(57), Bb3: hz(58), C4: hz(60), Cs4: hz(61), D4: hz(62), E4: hz(64), F4: hz(65), Fs4: hz(66), A4: hz(69) };

/** One sound state per shot of the film. Values are 0..1 except `sub`, the sub-bass root in Hz. */
const S = (chord, o) => ({ chord, sub: N.D1, level: 0.6, bright: 0.3, grains: 0.2, pulse: 0, tension: 0, shimmer: 0, hit: 0, rise: 0, ...o });
export const SCORE_STATES = {
  mark: S([N.A2, N.D3, N.A3], { level: 0.5, grains: 0.15, shimmer: 0.35 }),
  present: S([N.D3, N.A3], { level: 0.45, bright: 0.18, grains: 0.12, tension: 0.15, hit: 0.5, rise: 0.4 }),
  normal: S([N.D3, N.F3, N.A3, N.C4], { level: 0.55, bright: 0.3, grains: 0.25, pulse: 0.7, tension: 0.1, rise: 0.5 }),
  confused: S([N.D3, N.F3, N.Bb3, N.E4], { level: 0.6, bright: 0.38, grains: 0.55, pulse: 0.85, tension: 0.45, rise: 0.6 }),
  erosion: S([N.D3, N.F3, N.Bb3], { sub: N.D1, level: 0.7, bright: 0.24, grains: 0.35, pulse: 0.4, tension: 0.7, hit: 1, rise: 0.8 }),
  health: S([N.D3, N.G3, N.Bb3, N.C4], { level: 0.62, bright: 0.3, grains: 0.3, pulse: 0.6, tension: 0.55, hit: 0.6, rise: 0.6 }),
  inherited: S([N.D3, N.A3, N.C4, N.F4], { sub: N.D1, level: 0.6, bright: 0.22, grains: 0.25, pulse: 0.25, tension: 0.35, hit: 0.8, rise: 0.5 }),
  unfulfilled: S([N.D3, N.F3, N.Bb3], { level: 0.55, bright: 0.16, grains: 0.4, pulse: 0.5, tension: 0.4, rise: 0.4 }),
  lenses: S([N.D3, N.A3, N.E4], { level: 0.5, bright: 0.26, grains: 0.25, pulse: 0.15, tension: 0.15, hit: 0.4, rise: 0.5 }),
  turn: S([N.D3, N.A3, N.E4], { level: 0.4, bright: 0.22, grains: 0.2, shimmer: 0.2, rise: 0.3 }),
  purpose: S([N.D3, N.Fs3, N.A3, N.E4], { level: 0.6, bright: 0.36, grains: 0.35, shimmer: 0.6, rise: 0.6 }),
  design: S([N.D3, N.Fs3, N.A3, N.Cs4], { level: 0.55, bright: 0.4, grains: 0.4, shimmer: 0.7, rise: 0.3 }),
  architecture: S([N.D3, N.A3, N.Cs4, N.Fs4], { level: 0.62, bright: 0.42, grains: 0.45, shimmer: 0.8, rise: 0.5 }),
  pause: S([N.G2, N.D3, N.G3, N.A3], { sub: hz(31), level: 0.55, bright: 0.3, grains: 0.25, shimmer: 0.4, rise: 0.3 }),
  title: S([N.D3, N.Fs3, N.A3, N.Cs4, N.E4], { level: 0.8, bright: 0.44, grains: 0.5, shimmer: 0.9, hit: 0.5, rise: 0.8 }),
};
const BED = [
  S([N.D3, N.A3, N.E4], { level: 0.42, bright: 0.24, grains: 0.18, shimmer: 0.25 }),
  S([N.B2, N.Fs3, N.A3, N.D4], { sub: hz(23), level: 0.42, bright: 0.24, grains: 0.18, shimmer: 0.25 }),
  S([N.G2, N.D3, N.Fs3, N.A3], { sub: hz(31), level: 0.42, bright: 0.24, grains: 0.18, shimmer: 0.25 }),
  S([N.A2, N.E3, N.A3, N.Cs4], { sub: N.A1, level: 0.42, bright: 0.24, grains: 0.18, shimmer: 0.3 }),
];
const CLOSING = S([N.D3, N.Fs3, N.A3, N.E4], { level: 0.65, bright: 0.38, grains: 0.4, shimmer: 0.8, rise: 0.6 });
const MARK = S([N.D3, N.A3, N.Fs4], { level: 0.55, bright: 0.3, grains: 0.25, shimmer: 0.6 });

/** The score's states over the film, as keyframes: each takes over from the last across `fade` seconds. */
export function scoreKeyframes({ shots, segments, openingSeconds }) {
  const keys = [];
  for (const shot of shots ?? []) {
    const state = SCORE_STATES[shot.kind];
    if (state) keys.push({ at: shot.start, fade: ["purpose", "title"].includes(shot.kind) ? 6 : 3.5, ...state });
  }
  const concepts = (segments ?? []).filter((segment) => segment.start >= openingSeconds && !["closing", "closing-mark"].includes(segment.id));
  concepts.forEach((segment, index) => {
    if (index % 2 === 0) keys.push({ at: segment.start, fade: 6, ...BED[(index / 2) % BED.length] });
  });
  const closing = segments?.find((segment) => segment.id === "closing");
  const mark = segments?.find((segment) => segment.id === "closing-mark");
  if (closing) keys.push({ at: closing.start, fade: 5, ...CLOSING });
  if (mark) keys.push({ at: mark.start, fade: 4, ...MARK });
  return keys.sort((a, b) => a.at - b.at);
}

/** Sets the score where it plays alone near -29 dBFS RMS, about the v18 drone's level. */
const OUTPUT_GAIN = 2;
const TAU = Math.PI * 2;
const TABLE = 8192;
const SINE = new Float32Array(TABLE + 1);
for (let i = 0; i <= TABLE; i++) SINE[i] = Math.sin((i / TABLE) * TAU);
const sin = (phase) => {
  const position = (phase - Math.floor(phase)) * TABLE;
  const index = position | 0;
  return SINE[index] + (SINE[index + 1] - SINE[index]) * (position - index);
};
const smooth = (u) => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };

/** A stereo Freeverb: the right side's delays are offset, so the two sides are decorrelated. */
function stereoHall(left, right, rate, { feedback = 0.88, damp = 0.35, spread = 23 } = {}) {
  const scale = rate / 44100;
  const build = (offset) => ({
    combs: [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((length) => ({ buffer: new Float32Array(Math.round((length + offset) * scale)), index: 0, store: 0 })),
    passes: [556, 441, 341, 225].map((length) => ({ buffer: new Float32Array(Math.round((length + offset) * scale)), index: 0 })),
  });
  const run = (input, { combs, passes }) => {
    const output = new Float32Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const x = input[i] * 0.015;
      let sum = 0;
      for (const comb of combs) {
        const y = comb.buffer[comb.index];
        comb.store = y * (1 - damp) + comb.store * damp;
        comb.buffer[comb.index] = x + comb.store * feedback;
        if (++comb.index >= comb.buffer.length) comb.index = 0;
        sum += y;
      }
      for (const pass of passes) {
        const held = pass.buffer[pass.index];
        pass.buffer[pass.index] = sum + held * 0.5;
        if (++pass.index >= pass.buffer.length) pass.index = 0;
        sum = held - sum;
      }
      output[i] = sum;
    }
    return output;
  };
  return [run(left, build(0)), run(right, build(spread))];
}

/** A state-variable band-pass, per grain. */
function bandpass(frequency, q, rate) {
  const f = 2 * Math.sin((Math.PI * Math.min(frequency, rate / 6)) / rate);
  let low = 0; let band = 0;
  return (x) => { low += f * band; const high = x - low - band / q; band += f * high; return band; };
}

/**
 * The score at its final level, stereo. Where it plays alone its RMS sits near -28 dBFS; beneath
 * the voice (mastered near -20 dBFS RMS) the pad, grains and tension fall away while the sub and
 * pulse remain as a floor.
 */
export function renderModernScore({ rate, count, keyframes, voice }) {
  const left = new Float32Array(count);
  const right = new Float32Array(count);
  if (!keyframes.length) return { left, right };
  const { presence, step } = voicePresence(voice, rate, count);
  const firstAt = keyframes[0].at;
  const end = count / rate;
  const stateAt = (t) => {
    let index = 0;
    while (index + 1 < keyframes.length && keyframes[index + 1].at <= t) index++;
    const current = keyframes[index];
    const previous = keyframes[index - 1];
    const blend = previous ? smooth((t - current.at) / current.fade) : 1;
    return { current, previous, blend };
  };
  const value = (key, { current, previous, blend }) => (previous ? previous[key] * (1 - blend) + current[key] * blend : current[key]);

  // Dry layers are built apart so each can be sent to the room by its own amount.
  const dryL = new Float32Array(count);
  const dryR = new Float32Array(count);
  const sendL = new Float32Array(count);
  const sendR = new Float32Array(count);
  let seed = 0x44_4f_54_31;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

  let control = null;
  let lowL = 0; let lowR = 0; let subLow = 0; let pulseLow = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    if (i % 64 === 0) {
      const state = stateAt(t);
      const duck = presence[Math.min(presence.length - 1, Math.floor(i / step))];
      const fade = smooth((t - firstAt) / 3) * (1 - smooth((t - (end - 5)) / 4.5));
      const bright = value("bright", state) * (1 + 0.3 * Math.sin(TAU * 0.017 * t + 0.6));
      const cutoff = (260 + 2600 * bright) * (1 - 0.5 * duck);
      // Pad voices are set here, at control rate: frequency, gain and stereo position per voice.
      const voices = [];
      const shimmers = [];
      for (const [weight, chordState] of [[state.blend, state.current], [1 - state.blend, state.previous]]) {
        if (!chordState || weight <= 0.0005) continue;
        chordState.chord.forEach((frequency, note) => {
          const swell = 0.55 + 0.45 * Math.sin(TAU * (0.019 + 0.006 * note) * t + note * 2.1);
          const index = (0.35 + 0.35 * Math.sin(TAU * 0.013 * t + note)) / TAU;
          const pan = ((note % 2 ? 1 : -1) * (0.25 + 0.12 * note)) * (0.8 + 0.2 * Math.sin(TAU * 0.007 * t + note));
          for (const [detune, side] of [[-0.0035, -1], [0.0041, 1]]) {
            const p = Math.min(1, Math.max(-1, pan + 0.35 * side));
            voices.push({ f: frequency * (1 + detune), index, gl: weight * swell * Math.cos((p + 1) * Math.PI / 4), gr: weight * swell * Math.sin((p + 1) * Math.PI / 4) });
          }
          if (note >= chordState.chord.length - 2) shimmers.push({ f: 2 * frequency, g: weight * (0.5 + 0.5 * Math.sin(TAU * 0.037 * t + note)) });
        });
      }
      control = {
        state, duck, fade, voices, shimmers,
        level: value("level", state),
        cutoff: 1 - Math.exp((-TAU * cutoff) / rate),
        sub: value("sub", state),
        pulse: value("pulse", state),
        tension: value("tension", state),
        shimmer: value("shimmer", state),
      };
    }
    const { state, duck, fade, level } = control;
    // Pad: each chord tone is two gently frequency-modulated voices, a few cents apart.
    let padL = 0; let padR = 0; let air = 0;
    for (const v of control.voices) {
      const y = sin(v.f * t + v.index * sin(v.f * 2.001 * t));
      padL += y * v.gl; padR += y * v.gr;
    }
    for (const s of control.shimmers) air += s.g * sin(s.f * t);
    lowL += control.cutoff * (padL - lowL);
    lowR += control.cutoff * (padR - lowR);
    const padGain = 0.016 * level * fade * (1 - 0.6 * duck);
    const shimmerGain = 0.006 * control.shimmer * fade * (1 - 0.7 * duck);
    dryL[i] += padGain * lowL + shimmerGain * air * 0.8;
    dryR[i] += padGain * lowR + shimmerGain * air;
    sendL[i] += 1.4 * (padGain * lowL + shimmerGain * air);
    sendR[i] += 1.4 * (padGain * lowR + shimmerGain * air);

    // Sub: a sine with soft saturation, swelling on a slow 9-second breath, never a held hum.
    const breath = 0.35 + 0.65 * smooth(0.5 + 0.5 * Math.sin(TAU * t / 9.3 - 1.2));
    const subRaw = Math.tanh(1.6 * sin(control.sub * t)) * breath;
    subLow += 0.02 * (subRaw - subLow);
    const subOut = 0.035 * level * fade * subLow * (1 - 0.3 * duck);
    dryL[i] += subOut; dryR[i] += subOut;

    // Pulse: a muted low note on a 70 bpm eighth grid, accent on the beat; the clock of a day.
    if (control.pulse > 0.01) {
      const beat = (t * 70) / 60;
      const eighth = beat * 2;
      const phase = eighth - Math.floor(eighth);
      const accent = Math.floor(eighth) % 2 === 0 ? 1 : 0.55;
      const envelope = Math.exp(-phase * 9) * Math.min(1, phase * 400) * accent;
      const root = state.current.chord[0] / 2;
      const tone = sin(root * t) + 0.35 * sin(root * 2 * t + 0.3 * sin(root * t));
      pulseLow += 0.08 * (tone * envelope - pulseLow);
      const pulseOut = 0.03 * control.pulse * fade * pulseLow * (1 - 0.35 * duck);
      dryL[i] += pulseOut * 0.9; dryR[i] += pulseOut;
      sendL[i] += 0.3 * pulseOut; sendR[i] += 0.3 * pulseOut;
    }

    // Tension: two close high partials whose beating is the unease, left and right apart.
    if (control.tension > 0.01) {
      const base = state.current.chord.at(-1) * 4;
      const g = 0.0022 * control.tension * fade * (1 - 0.8 * duck) * (0.6 + 0.4 * Math.sin(TAU * 0.05 * t));
      dryL[i] += g * sin(base * t); dryR[i] += g * sin(base * 1.059 * t);
      sendL[i] += 2 * g * sin(base * t); sendR[i] += 2 * g * sin(base * 1.059 * t);
    }
  }

  // Grains: short, tuned noise grains scattered through the field, denser where the film fragments.
  for (let t = firstAt; t < end; t += 0.045) {
    const state = stateAt(t);
    const density = value("grains", state);
    if (random() > density * 0.6) continue;
    const at = Math.round((t + random() * 0.04) * rate);
    const chord = state.current.chord;
    const frequency = chord[Math.floor(random() * chord.length)] * [2, 4, 4, 8][Math.floor(random() * 4)];
    const length = Math.round((0.05 + random() * 0.13) * rate);
    const filter = bandpass(frequency, 18, rate);
    const pan = random() * 2 - 1;
    const duck = presence[Math.min(presence.length - 1, Math.floor(at / step))];
    const fade = smooth((t - firstAt) / 3) * (1 - smooth((t - (end - 5)) / 4.5));
    const gain = 0.045 * (0.4 + 0.6 * random()) * value("level", state) * fade * (1 - 0.75 * duck);
    for (let k = 0; k < length && at + k < count; k++) {
      const window = Math.sin((Math.PI * k) / length) ** 2;
      const y = filter(random() * 2 - 1) * window * gain;
      dryL[at + k] += y * Math.cos((pan + 1) * Math.PI / 4) * 0.5;
      dryR[at + k] += y * Math.sin((pan + 1) * Math.PI / 4) * 0.5;
      sendL[at + k] += y * Math.cos((pan + 1) * Math.PI / 4);
      sendR[at + k] += y * Math.sin((pan + 1) * Math.PI / 4);
    }
  }

  // Risers and impacts at section changes: a swelling noise sweep, then a soft, low arrival.
  for (const key of keyframes) {
    if (key.at <= firstAt + 0.5) continue;
    if (key.rise > 0) {
      const length = Math.round(2.6 * rate);
      const start = Math.round(key.at * rate) - length;
      let low = 0;
      for (let k = 0; k < length; k++) {
        const i = start + k;
        if (i < 0 || i >= count) continue;
        const u = k / length;
        const cutoff = 1 - Math.exp((-TAU * (200 + 4200 * u * u)) / rate);
        low += cutoff * ((random() * 2 - 1) - low);
        const g = 0.012 * key.rise * u ** 2.2 * (1 - smooth((u - 0.94) / 0.06)) * (1 - 0.7 * presence[Math.min(presence.length - 1, Math.floor(i / step))]);
        dryL[i] += g * low * (1 - 0.3 * u); dryR[i] += g * low * (0.7 + 0.3 * u);
        sendL[i] += 1.5 * g * low; sendR[i] += 1.5 * g * low;
      }
    }
    if (key.hit > 0) {
      const start = Math.round(key.at * rate);
      const length = Math.round(2.2 * rate);
      let phase = 0;
      for (let k = 0; k < length && start + k < count; k++) {
        const u = k / rate;
        phase += (key.sub * 1.5 + 70 * Math.exp(-u * 9)) / rate;
        const g = 0.09 * key.hit * Math.min(1, u * 300) * Math.exp(-u * 2.4);
        const y = g * Math.tanh(1.4 * sin(phase));
        dryL[start + k] += y; dryR[start + k] += y;
        sendL[start + k] += 0.4 * y; sendR[start + k] += 0.4 * y;
      }
    }
  }

  const [roomL, roomR] = stereoHall(sendL, sendR, rate);
  // Remove the lowest rumble below the sub, then sum dry and room.
  let hpL = 0; let hpLIn = 0; let hpR = 0; let hpRIn = 0;
  for (let i = 0; i < count; i++) {
    const l = dryL[i] + 0.9 * roomL[i];
    const r = dryR[i] + 0.9 * roomR[i];
    hpL = 0.9985 * (hpL + l - hpLIn); hpLIn = l;
    hpR = 0.9985 * (hpR + r - hpRIn); hpRIn = r;
    left[i] = OUTPUT_GAIN * hpL; right[i] = OUTPUT_GAIN * hpR;
  }
  return { left, right };
}
