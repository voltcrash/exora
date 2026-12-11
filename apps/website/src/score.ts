import { motor } from "./motor.ts";
export function harmony(name: string) {
  let seed = 0;
  for (const character of name) seed = (Math.imul(seed, 31) + character.charCodeAt(0)) >>> 0;
  const root = 55 * 2 ** (([0, 3, 5, 7, 10][seed % 5] ?? 0) / 12);
  const third = seed & 8 ? 1.25 : 1.2;
  return [root, root * 1.5, root * 2, root * third * 2, root * 3, root * 4.5];
}

export function compose(context: BaseAudioContext) {
  const mix = context.createGain();
  const limiter = context.createDynamicsCompressor();
  mix.connect(limiter).connect(context.destination);
  const space = context.createGain();
  space.connect(mix);
  for (const [time, pan, gain] of [
    [0.29, -0.72, 0.23],
    [0.46, 0.69, 0.16],
    [0.79, -0.2, 0.09],
  ] as const) {
    const delay = context.createDelay();
    delay.delayTime.value = time;
    const echo = context.createGain();
    echo.gain.value = gain;
    const stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    space.connect(delay).connect(echo).connect(stereo).connect(mix);
  }
  const voices = [-0.18, 0.24, -0.6, 0.55, -0.84, 0.85].map((position, index) => {
    const pan = context.createStereoPanner();
    pan.pan.value = position;
    pan.connect(space);
    const note = context.createOscillator();
    const gain = context.createGain();
    const swell = context.createOscillator();
    const motion = context.createGain();
    note.type = index === 0 ? "triangle" : "sine";
    note.detune.value = position * 5;
    gain.gain.value = index < 3 ? 0.21 : 0.083;
    motion.gain.value = gain.gain.value * 0.78;
    swell.frequency.value = 0.035 + index * 0.013;
    swell.connect(motion).connect(gain.gain);
    note.connect(gain).connect(pan);
    return { note, swell };
  });
  // Fade the entire bus so the delayed reflections follow the same mute envelope.
  mix.gain.value = 0;
  function accent(from: number, to: number, at: number, duration: number, position: number) {
    const voice = context.createOscillator();
    const envelope = context.createGain();
    const pan = context.createStereoPanner();
    pan.pan.value = position;
    voice.frequency.setValueAtTime(from, at);
    voice.frequency.exponentialRampToValueAtTime(to, at + duration);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(0.19, at + Math.min(0.035, duration * 0.2));
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    voice.connect(envelope).connect(pan).connect(space);
    voice.start(at);
    voice.stop(at + duration);
  }
  let engine: ReturnType<typeof motor> | undefined;
  let started = false;
  return {
    drive(this: void, speed: number | null, airborne: boolean, inside: boolean) {
      if (speed !== null) engine ??= motor(context, mix);
      engine?.(speed, airborne, inside);
    },
    visit(name: string) {
      const notes = harmony(name);
      const now = context.currentTime;
      voices.forEach(({ note, swell }, index) => {
        const pitch = notes[index]!;
        if (started) note.frequency.setTargetAtTime(pitch, now, 0.16);
        else {
          note.frequency.value = pitch;
          note.start(now);
          swell.start(now);
        }
      });
      if (!started) mix.gain.linearRampToValueAtTime(0.22, now + 0.45);
      started = true;
      for (const [i, index] of [2, 4, 5, 3].entries()) {
        const pitch = notes[index]! * 2;
        accent(pitch, pitch, now + i * 0.19, 2.8, i % 2 ? 0.56 : -0.56);
      }
    },
    depart() {
      const now = context.currentTime;
      accent(90, 38, now, 1.2, 0);
      accent(220, 880, now, 0.68, -0.4);
    },
    fade() {
      const now = context.currentTime;
      mix.gain.cancelScheduledValues(now);
      mix.gain.setTargetAtTime(0, now, 0.024);
    },
  };
}
