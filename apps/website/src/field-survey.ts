import { SURFACE_WALK_LIMIT } from "./surface-landing.ts";
export const MAP_SIZE = SURFACE_WALK_LIMIT * 2;
export const RANGE = 40;
export const HOME_RADIUS = 6;
interface Location {
  x: number;
  z: number;
}

export function createSurvey(home: Location) {
  const trail: Location[] = [];
  let stage: "outbound" | "return" | "complete" = "outbound";
  return {
    record({ x, z }: Location) {
      const last = trail.at(-1);
      if (!last || Math.hypot(last.x - x, last.z - z) >= 1) {
        trail.push({ x, z });
        if (trail.length > 512) trail.shift();
      }
      const dx = home.x - x,
        dz = home.z - z;
      const range = Math.hypot(dx, dz);
      if (range >= RANGE && stage === "outbound") stage = "return";
      if (range <= HOME_RADIUS && stage === "return") stage = "complete";
      const bearing = (Math.round((Math.atan2(dx, -dz) * 180) / Math.PI) + 360) % 360;
      return { range, bearing, stage, trail, home };
    },
  };
}

export function reliefMap(height: (x: number, z: number) => number) {
  const size = MAP_SIZE;
  const samples = new Float32Array(size * size);
  for (let i = 0; i < samples.length; i++)
    samples[i] = height((i % size) - size / 2, Math.floor(i / size) - size / 2);
  const pixels = new Uint8ClampedArray(samples.length * 4);
  for (let i = 0; i < samples.length; i++) {
    const h = samples[i]!;
    const west = i % size ? samples[i - 1]! : h;
    const north = samples[i - size] ?? h;
    const east = i % size === size - 1 ? h : samples[i + 1]!;
    const south = samples[i + size] ?? h;
    const line =
      Math.floor(h / 3) !== Math.floor(west / 3) || Math.floor(h / 3) !== Math.floor(north / 3);
    const light =
      32 + Math.min(56, Math.max(-22, (east - west + south - north) * 12)) + (line ? 25 : 0);
    pixels.set([light * 0.79, light * 1.19, light * 1.37, 255], i * 4);
  }
  return pixels;
}
