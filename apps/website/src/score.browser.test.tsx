import { expect, test } from "vite-plus/test";
import { compose, harmony } from "./score.ts";

test("the score recalls each destination, fills both channels and fades on mute", async () => {
  expect(harmony("Mars")).not.toEqual(harmony("Earth"));
  const rate = 24000;
  const context = new OfflineAudioContext(2, rate * 5, rate);
  const score = compose(context);
  score.visit("Earth");
  const change = context.suspend(1);
  const mute = context.suspend(3);
  const output = context.startRendering();
  await change;
  score.depart();
  score.visit("Mars");
  await context.resume();
  await mute;
  score.fade();
  await context.resume();
  const audio = await output;
  for (let i = 0; i < 2; i++) {
    const samples = audio.getChannelData(i);
    const peak = (start: number) =>
      samples.subarray(start * rate).reduce((p, x) => Math.max(p, Math.abs(x)), 0);
    expect(peak(1)).toBeGreaterThan(0.02);
    expect(peak(0)).toBeLessThan(0.8);
    expect(peak(4)).toBeLessThan(0.0001);
  }
});
