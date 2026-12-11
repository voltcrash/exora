import { expect, test } from "vite-plus/test";
import { motor } from "./motor.ts";

test("the powertrain rises under load and clears after disembarking", async () => {
  const rate = 24000;
  const context = new OfflineAudioContext(2, rate * 4, rate);
  const setMotor = motor(context, context.destination);
  setMotor(0, false, false);
  const moving = context.suspend(1);
  const out = context.suspend(2.5);
  const output = context.startRendering();
  await moving;
  setMotor(7.8, false, false);
  await context.resume();
  await out;
  setMotor(null, false, false);
  await context.resume();
  const audio = await output;
  const rms = (start: number) =>
    Math.sqrt(
      audio
        .getChannelData(0)
        .slice(start * rate, (start + 0.4) * rate)
        .reduce((sum, x) => sum + x * x, 0) /
        (0.4 * rate),
    );
  expect(rms(0.5)).toBeGreaterThan(0.01);
  expect(rms(1.8)).toBeGreaterThan(rms(0.5) * 2);
  expect(rms(3.5)).toBeLessThan(0.0001);
});
