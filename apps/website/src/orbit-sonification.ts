/*
 * LISTENING TO A SYSTEM
 *
 * Each world is given a pitch in proportion to its orbital frequency, 1/P, so the ratio between
 * any two notes is the ratio between their orbits. The whole set is then folded up by octaves
 * into a range a speaker can play — octave folding keeps every interval's pitch class, so worlds
 * locked in a 3:2 resonance still sound a fifth apart. A world plucks its note as it crosses
 * Earth's line of sight, the moment it would transit, so a resonant chain is heard as a rhythm
 * that repeats and an unrelated set as one that never settles.
 */

export const LOWEST_HZ = 130.81;
export const HIGHEST_HZ = 1_046.5;

/** Pitches in hertz for orbital periods in days; null periods stay silent. */
export const orbitPitches = (periodsDays: readonly (number | null)[]): (number | null)[] => {
  const periods = periodsDays.filter((period): period is number => period !== null && period > 0);
  if (periods.length === 0) return periodsDays.map(() => null);
  const shortest = Math.min(...periods);
  return periodsDays.map((period) => {
    if (period === null || period <= 0) return null;
    let pitch = HIGHEST_HZ * (shortest / period);
    while (pitch < LOWEST_HZ) pitch *= 2;
    return pitch;
  });
};

/** How a pitch ratio would be written as a simple interval, to within a percent. */
export const nearestSimpleRatio = (ratio: number, maximumTerm = 9): string | null => {
  const normalized = ratio >= 1 ? ratio : 1 / ratio;
  for (let denominator = 1; denominator <= maximumTerm; denominator += 1) {
    const numerator = Math.round(normalized * denominator);
    if (numerator > maximumTerm || numerator === 0) continue;
    if (Math.abs(numerator / denominator - normalized) / normalized < 0.01) {
      return `${String(numerator)}:${String(denominator)}`;
    }
  }
  return null;
};

export interface OrbitVoice {
  dispose: () => void;
  pluck: (pitchHz: number, pan: number) => void;
  resume: () => Promise<boolean>;
  onStateChange: (listener: (running: boolean) => void) => () => void;
}

/** A soft plucked voice. Must be created from a user gesture so the browser allows audio. */
export const createOrbitVoice = (): OrbitVoice | null => {
  const AudioContextClass = window.AudioContext;
  if (typeof AudioContextClass !== "function") return null;
  let context: AudioContext;
  try {
    context = new AudioContextClass();
  } catch {
    return null;
  }
  let disposed = false;
  const master = context.createGain();
  master.gain.value = 0.22;
  const compressor = context.createDynamicsCompressor();
  master.connect(compressor);
  compressor.connect(context.destination);

  return {
    resume: async () => {
      if (disposed) return false;
      try {
        await context.resume();
        return context.state === "running";
      } catch {
        return false;
      }
    },
    onStateChange: (listener) => {
      const changed = (): void => listener(context.state === "running");
      context.addEventListener("statechange", changed);
      return () => context.removeEventListener("statechange", changed);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      void context.close().catch(() => undefined);
    },
    pluck: (pitchHz, pan) => {
      if (disposed || context.state !== "running") return;
      strikeOrbit(context, master, pitchHz, pan);
    },
  };
};

export function strikeOrbit(context: BaseAudioContext, output: AudioNode, hz: number, pan: number) {
  const now = context.currentTime;
  const position = Math.max(-1, Math.min(1, pan));
  // The upper partials die first, leaving the measured interval clear in the sustain.
  for (const [ratio, peak, attack, duration, width] of [
    [1, 0.64, 0.012, 2.5, 1],
    [2, 0.22, 0.005, 0.85, 0.8],
    [3, 0.09, 0.003, 0.36, 1],
    [2.003, 0.085, 0.09, 1.95, -0.7],
  ] as const) {
    const tone = context.createOscillator();
    const envelope = context.createGain();
    const panner = context.createStereoPanner();
    panner.pan.value = position * width;
    tone.frequency.value = hz * ratio;
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(peak, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.00001, now + duration);
    tone.connect(envelope).connect(panner).connect(output);
    tone.start(now);
    tone.stop(now + duration);
  }
}
