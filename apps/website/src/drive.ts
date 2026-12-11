import { SURFACE_WALK_LIMIT } from "./surface-landing.ts";
export type DriveView = "walk" | "chase" | "cockpit";
export interface DriveState {
  x: number;
  z: number;
  heading: number;
  speed: number;
  distance: number;
}
export interface Course {
  floorAt: (x: number, z: number) => number;
  blocks: (x: number, z: number, nx: number, nz: number, y: number) => boolean;
}
export function topSpeed(airborne: boolean, reverse: boolean) {
  return reverse ? 3.4 : airborne ? 12 : 7.8;
}
export function drive(
  state: DriveState,
  course: Course,
  throttle: number,
  steer: number,
  seconds: number,
  airborne: boolean,
) {
  const steps = Math.ceil(seconds * 60);
  const dt = seconds / Math.max(1, steps);
  for (let i = 0; i < steps; i++) {
    const target = throttle * topSpeed(airborne, throttle < 0);
    const acceleration = throttle === 0 ? 4.6 : state.speed * throttle < 0 ? 8 : 3.5;
    state.speed += Math.max(-acceleration * dt, Math.min(acceleration * dt, target - state.speed));
    state.heading +=
      steer *
      dt *
      (1.4 - Math.min(0.7, Math.abs(state.speed) * 0.075)) *
      (state.speed < 0 ? -1 : 1);
    const travel = state.speed * dt;
    if (!travel) continue;
    const { x, z } = state;
    const nx = x + Math.sin(state.heading) * travel;
    const nz = z - Math.cos(state.heading) * travel;
    const height = course.floorAt(x, z);
    const rise = course.floorAt(nx, nz) - height;
    if (
      Math.max(Math.abs(nx), Math.abs(nz)) > SURFACE_WALK_LIMIT ||
      (!airborne &&
        (Math.abs(rise) > Math.abs(travel) * 0.84 || course.blocks(x, z, nx, nz, height + 1.2)))
    ) {
      state.speed = 0;
      break;
    }
    state.x = nx;
    state.z = nz;
    state.distance += travel;
  }
}
