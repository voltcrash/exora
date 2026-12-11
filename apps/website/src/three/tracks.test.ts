import { Group, Mesh } from "three";
import { test, expect } from "vite-plus/test";
import { MARS } from "../solar-system.ts";
import { surfaceTerrainFixture } from "../terrain-test-fixtures.ts";
import { wheelTracks } from "./tracks.ts";

test("treads hug sloping terrain and break on exit, immersion or relocation", () => {
  const request = surfaceTerrainFixture(MARS, 16);
  if (request.kind !== "surface") throw Error("Expected terrain");
  const root = new Group();
  const marks = wheelTracks(root, request.input.geology, (x, z) => x * 0.1 + z, -1);
  const mesh = root.children[0] as Mesh;
  const drive = (z: number) => marks.follow({ x: 0, z, heading: 0 });
  drive(0);
  drive(-0.2);
  expect(mesh.geometry.drawRange.count).toBe(12);
  const points = mesh.geometry.getAttribute("position");
  for (let i = 0; i < 12; i++)
    expect(points.getY(i)).toBeCloseTo(points.getX(i) * 0.1 + points.getZ(i) + 0.014);
  marks.follow(null);
  drive(-1);
  drive(-10);
  drive(-11);
  expect(mesh.geometry.drawRange.count).toBe(12);
  for (let i = 0; i < 300; i++) drive(i);
  expect(mesh.geometry.drawRange.count).toBe(points.count);
  marks.dispose();
  expect(root.children).toHaveLength(0);
});
