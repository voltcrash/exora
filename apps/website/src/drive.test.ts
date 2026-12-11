import { expect, test } from "vite-plus/test";
import { drive } from "./drive.ts";
const course = { floorAt: () => 0, blocks: () => false };
const start = () => ({ x: 0, z: 0, heading: 0, speed: 0, distance: 0 });
test("rover acceleration and turning are independent of render cadence", () => {
  const a = start(),
    b = start();
  for (let i = 0; i < 120; i++) drive(a, course, 1, 0.5, 1 / 60, false);
  for (let i = 0; i < 40; i++) drive(b, course, 1, 0.5, 1 / 20, false);
  expect(a).toEqual(b);
  expect(a.x).toBeGreaterThan(0);
  expect(a.speed).toBeCloseTo(7);
  drive(a, course, 0, 0, 2, false);
  expect(a.speed).toBe(0);
});
test("substeps stop at barriers, steep slopes and the edge of the field", () => {
  for (const terrain of [
    { ...course, blocks: () => true },
    { ...course, floorAt: (_: number, z: number) => z * 2 },
  ]) {
    const a = start();
    drive(a, terrain, 1, 0, 1, false);
    expect(a).toEqual(start());
  }
  const b = start();
  drive(b, course, 1, 0, 30, true);
  expect(b.z).toBeGreaterThanOrEqual(-106);
  expect(b.speed).toBe(0);
});
