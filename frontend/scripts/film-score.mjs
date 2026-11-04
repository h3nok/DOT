// The film's soundtrack: one continuous drone in D that follows the film's argument. A pedal D holds
// throughout; the harmony above it darkens through the culture's account, opens as DOT asks what
// it would mean to develop, turns to D major at the purpose, blooms at the title, rests under the
// concepts, lifts at the closing and settles on the mark. It breathes slowly, so it is never still,
// and gives way beneath the voice. Deterministic: every export of the same film sounds the same.
// L1: calm; nothing swells to grab attention; it ends with the film (L2).

const NOTE = {
  D1: 36.71, G2: 98, A2: 110, Bb2: 116.54, B2: 123.47, C3: 130.81, D3: 146.83, E3: 164.81,
  F3: 174.61, Fs3: 185, G3: 196, A3: 220, B3: 246.94, Cs4: 277.18, E4: 329.63, Fs4: 369.99, A4: 440, D2: 73.42,
};
const { D2, G2, A2, Bb2, B2, C3, D3, E3, F3, Fs3, G3, A3, B3, Cs4, E4, A4 } = NOTE;

/** The harmony and colour of each part of the opening, at the shot it begins with. */
const OPENING = {
  mark: { chord: [D2, A2], level: 0.8, bright: 0.18, air: 0.1, shimmer: 0 },
  present: { chord: [D2, A2, E3], level: 0.55, bright: 0.15, air: 0.28, shimmer: 0 },
  normal: { chord: [D2, A2, D3, F3], level: 0.6, bright: 0.28, air: 0.2, shimmer: 0 },
  confused: { chord: [D2, A2, C3, F3], level: 0.64, bright: 0.34, air: 0.22, shimmer: 0 },
  erosion: { chord: [D2, Bb2, D3, F3], level: 0.72, bright: 0.4, air: 0.3, shimmer: 0 },
  health: { chord: [D2, G2, Bb2, D3], level: 0.7, bright: 0.36, air: 0.26, shimmer: 0 },
  inherited: { chord: [D2, A2, C3, F3, E4], level: 0.62, bright: 0.3, air: 0.24, shimmer: 0.1 },
  unfulfilled: { chord: [D2, Bb2, F3], level: 0.55, bright: 0.24, air: 0.36, shimmer: 0 },
  lenses: { chord: [D2, A2, E3], level: 0.5, bright: 0.24, air: 0.24, shimmer: 0.05 },
  turn: { chord: [D2, A2, E3, A3], level: 0.42, bright: 0.2, air: 0.18, shimmer: 0.1 },
  purpose: { chord: [D2, A2, D3, Fs3, E4], level: 0.7, bright: 0.32, air: 0.16, shimmer: 0.4 },
  design: { chord: [D2, A2, Fs3, B3, E4], level: 0.66, bright: 0.34, air: 0.14, shimmer: 0.5 },
  architecture: { chord: [D2, A2, Fs3, B3, E4, A4], level: 0.72, bright: 0.36, air: 0.14, shimmer: 0.6 },
  pause: { chord: [D2, G2, B2, D3, G3], level: 0.6, bright: 0.28, air: 0.16, shimmer: 0.3 },
  title: { chord: [D2, A2, Fs3, A3, Cs4, E4], level: 1, bright: 0.4, air: 0.12, shimmer: 0.8 },
};
/** Under the concepts, a quiet bed that changes every other concept. */
const BED = [
  { chord: [D2, A2, E3, A3], level: 0.46, bright: 0.2, air: 0.14, shimmer: 0.15 },
  { chord: [D2, B2, Fs3, A3], level: 0.46, bright: 0.2, air: 0.14, shimmer: 0.15 },
  { chord: [D2, G2, B2, Fs3], level: 0.46, bright: 0.2, air: 0.14, shimmer: 0.15 },
  { chord: [D2, A2, Fs3, E4], level: 0.46, bright: 0.2, air: 0.14, shimmer: 0.2 },
];
const CLOSING = { chord: [D2, A2, D3, Fs3, A3, E4], level: 0.8, bright: 0.36, air: 0.12, shimmer: 0.75 };
const MARK = { chord: [D2, A2, Fs3, A3, E4], level: 0.9, bright: 0.3, air: 0.1, shimmer: 0.6 };

/** A drone note's single cycle: a warm, band-limited tone (odd and even partials, gently rolled off). */
const TABLE = 4096;
const WARM = new Float32Array(TABLE + 1);
const PURE = new Float32Array(TABLE + 1);
for (let i = 0; i <= TABLE; i++) {
  const x = (i / TABLE) * Math.PI * 2;
  PURE[i] = Math.sin(x);
  let sum = 0;
  for (let n = 1; n <= 12; n++) sum += (Math.sin(n * x) / n) * Math.exp(-n / 4.5);
  WARM[i] = sum * 0.9;
}
const lookup = (table, phase) => {
  const position = (phase - Math.floor(phase)) * TABLE;
  const index = position | 0;
  return table[index] + (table[index + 1] - table[index]) * (position - index);
};
/** Three voices per note, a few cents apart: a slow chorus, never a test tone. */
const DETUNE = [-0.0023, 0, 0.0027];

/** The drone's states over the film, as keyframes: each takes over from the last across `fade` seconds. */
export function droneKeyframes({ shots, segments, openingSeconds }) {
  const keys = [];
  for (const shot of shots) {
    const state = OPENING[shot.kind];
    if (state) keys.push({ at: shot.start, fade: shot.kind === "purpose" || shot.kind === "title" ? 6 : 4.5, ...state });
  }
  const concepts = segments.filter((segment) => segment.start >= openingSeconds && !["closing", "closing-mark"].includes(segment.id));
  concepts.forEach((segment, index) => {
    if (index % 2 === 0) keys.push({ at: segment.start, fade: 6, ...BED[(index / 2) % BED.length] });
  });
  const closing = segments.find((segment) => segment.id === "closing");
  const mark = segments.find((segment) => segment.id === "closing-mark");
  if (closing) keys.push({ at: closing.start, fade: 5, ...CLOSING });
  if (mark) keys.push({ at: mark.start, fade: 4, ...MARK });
  return keys.sort((a, b) => a.at - b.at);
}

/**
 * How present the voice is at each moment, 0 to 1, from the placed takes: rising quickly as a line
 * begins and falling slowly after it, so the drone gives way to speech and returns between lines.
 */
export function voicePresence(voice, rate, count, step = 256) {
  const frames = Math.ceil(count / step);
  const level = new Float32Array(frames);
  for (const { at, samples } of voice ?? []) {
    const start = Math.round(at * rate);
    for (let i = 0; i < samples.length; i += step) {
      let sum = 0;
      const end = Math.min(samples.length, i + step);
      for (let k = i; k < end; k++) sum += samples[k] * samples[k];
      const frame = Math.floor((start + i) / step);
      if (frame < frames) level[frame] = Math.max(level[frame], Math.sqrt(sum / (end - i)));
    }
  }
  const presence = new Float32Array(frames);
  const attack = 1 - Math.exp(-step / (0.12 * rate));
  const release = 1 - Math.exp(-step / (0.9 * rate));
  let value = 0;
  for (let frame = 0; frame < frames; frame++) {
    const target = Math.min(1, level[frame] / 0.04);
    value += (target - value) * (target > value ? attack : release);
    presence[frame] = value;
  }
  return { presence, step };
}

/**
 * The drone, at its final level: an RMS of about -30 dBFS where it plays alone, about 5 dB less
 * beneath the voice, whose master sits near -20 dBFS RMS. Its brightness also falls under speech,
 * leaving the voice's own frequencies clear.
 */
export function renderDrone({ rate, count, keyframes, voice }) {
  const output = new Float32Array(count);
  if (!keyframes.length) return output;
  const tau = Math.PI * 2;
  const { presence, step } = voicePresence(voice, rate, count);
  const smooth = (u) => u * u * (3 - 2 * u);
  // The keyframe in force, and how far the next has taken over, at a film second.
  const stateAt = (t) => {
    let index = 0;
    while (index + 1 < keyframes.length && keyframes[index + 1].at <= t) index++;
    const current = keyframes[index];
    const previous = keyframes[index - 1];
    const blend = previous ? smooth(Math.min(1, Math.max(0, (t - current.at) / current.fade))) : 1;
    return { current, previous, blend };
  };
  const mix = (key, a, b, blend) => (a ? a[key] * (1 - blend) + b[key] * blend : b[key]);
  const firstAt = keyframes[0].at;
  const end = count / rate;
  let lowpass = 0;
  let highpass = 0;
  let highpassIn = 0;
  // Air: soft filtered noise that drifts in pitch, the room the drone sounds in.
  let seed = 0x5d0e;
  let pink = 0;
  let band1 = 0;
  let band2 = 0;
  let control = { gain: 0, cutoff: 0.05, air: 0, shimmer: 0, bandF: 0.1, bandQ: 1, current: keyframes[0], previous: undefined, blend: 1 };
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    if (i % 64 === 0) {
      const { current, previous, blend } = stateAt(t);
      const duck = presence[Math.min(presence.length - 1, Math.floor(i / step))];
      const fadeIn = smooth(Math.min(1, Math.max(0, (t - firstAt) / 2.2)));
      const fadeOut = 1 - smooth(Math.min(1, Math.max(0, (t - (end - 4.5)) / 4)));
      const breath = 1 + 0.12 * Math.sin(tau * 0.031 * t) + 0.06 * Math.sin(tau * 0.073 * t + 1.3);
      const level = mix("level", previous, current, blend);
      const bright = mix("bright", previous, current, blend) * (1 + 0.25 * Math.sin(tau * 0.019 * t + 0.4));
      const cutoff = (380 + 2100 * bright) * (1 - 0.45 * duck);
      const bandHz = 650 + 380 * Math.sin(tau * 0.011 * t);
      control = {
        gain: 0.03 * level * breath * fadeIn * fadeOut * (1 - 0.45 * duck),
        cutoff: 1 - Math.exp((-tau * cutoff) / rate),
        air: mix("air", previous, current, blend) * fadeIn * fadeOut * (1 - 0.5 * duck),
        shimmer: mix("shimmer", previous, current, blend) * fadeIn * fadeOut * (1 - 0.6 * duck),
        bandF: 2 * Math.sin((Math.PI * bandHz) / rate),
        bandQ: 1 / 0.9,
        current,
        previous,
        blend,
      };
    }
    let tone = 0;
    let high = 0;
    for (const [weight, state] of [[control.blend, control.current], [1 - control.blend, control.previous]]) {
      if (!state || weight <= 0.0005) continue;
      state.chord.forEach((frequency, note) => {
        // The pedal sounds fullest; each voice above it swells on its own slow cycle.
        const swell = note === 0 ? 1.15 : 0.7 + 0.3 * Math.sin(tau * (0.023 + 0.007 * note) * t + note * 1.7);
        let voices = 0;
        for (const detune of DETUNE) voices += lookup(WARM, frequency * (1 + detune) * t);
        tone += weight * swell * voices;
        // A soft octave shimmer over the upper voices in the warm parts of the film.
        if (note >= state.chord.length - 2) high += weight * lookup(PURE, 2 * frequency * t) * (0.5 + 0.5 * Math.sin(tau * 0.041 * t + note));
      });
      // A felt sub-octave under the pedal.
      tone += weight * 0.9 * lookup(PURE, (state.chord[0] / 2) * t);
    }
    lowpass += control.cutoff * (tone - lowpass);
    // Remove only the very lowest rumble.
    highpass = 0.9974 * (highpass + lowpass - highpassIn);
    highpassIn = lowpass;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pink = 0.97 * pink + 0.03 * (seed / 2147483648 - 1);
    band1 += control.bandF * band2;
    const bandHigh = pink * 4 - band1 - control.bandQ * band2;
    band2 += control.bandF * bandHigh;
    output[i] = control.gain * (highpass + 0.22 * control.shimmer * high) + 0.0035 * control.air * band2;
  }
  return output;
}
