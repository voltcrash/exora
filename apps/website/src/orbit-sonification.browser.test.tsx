import { expect, test } from "vite-plus/test";
import { strikeOrbit } from "./orbit-sonification.ts";

test("a transit has a directional strike, a stereo tail and a silent end", async () => {
  const rate = 24000;
  const context = new OfflineAudioContext(2, rate * 3, rate);
  strikeOrbit(context, context.destination, 440, -1);
  const audio = await context.startRendering();
  const peak = (channel: number, start: number, end: number) =>
    audio
      .getChannelData(channel)
      .subarray(rate * start, rate * end)
      .reduce((value, sample) => Math.max(value, Math.abs(sample)), 0);
  expect(peak(0, 0, 0.05)).toBeGreaterThan(0.5);
  expect(peak(1, 0, 0.05)).toBeLessThan(0.15);
  expect(peak(1, 0.1, 0.3)).toBeGreaterThan(0.02);
  expect(peak(0, 0.5, 1)).toBeLessThan(0.1);
  expect(peak(0, 2.6, 3)).toBe(0);
});
