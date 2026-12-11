export function motor(context: BaseAudioContext, output: AudioNode) {
  const level = context.createGain();
  level.gain.value = 0;
  level.connect(output);
  const rotor = context.createOscillator();
  const whine = context.createOscillator();
  const overtone = context.createGain();
  overtone.gain.value = 0.26;
  rotor.type = "triangle";
  rotor.connect(level);
  whine.connect(overtone).connect(level);
  const noise = context.createBuffer(2, context.sampleRate * 2, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = noise.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const wash = context.createBufferSource();
  wash.buffer = noise;
  wash.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 0.72;
  const wind = context.createGain();
  wind.gain.value = 0;
  wash.connect(filter).connect(wind).connect(output);
  rotor.start();
  whine.start();
  wash.start();
  return (speed: number | null, airborne: boolean, inside: boolean) => {
    const now = context.currentTime;
    const rate = Math.min(1, Math.abs(speed ?? 0) / (airborne ? 12 : 7.8));
    const base = airborne ? 72 : 48;
    const hz = base * (1 + rate * 1.87);
    rotor.frequency.setTargetAtTime(hz, now, 0.09);
    whine.frequency.setTargetAtTime(hz * (airborne ? 3.01 : 4.02), now, 0.085);
    level.gain.setTargetAtTime(
      speed === null ? 0 : (0.071 + rate * 0.18) * (inside ? 0.78 : 1),
      now,
      0.08,
    );
    filter.frequency.setTargetAtTime(
      (airborne ? 460 : 220) + rate * (inside ? 310 : 1060),
      now,
      0.12,
    );
    wind.gain.setTargetAtTime(
      speed === null ? 0 : (airborne ? 0.19 : 0.02) + rate * 0.52,
      now,
      0.12,
    );
  };
}
