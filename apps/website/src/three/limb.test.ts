import { deriveWorldRecipe } from "@exora/worldgen";
import { Mesh, Vector3 } from "three";
import { test, expect, vi } from "vite-plus/test";
import { EARTH, MERCURY, tuneSolarWorldRecipe } from "../solar-system.ts";
import { addLimb } from "./limb.ts";

test("the sunlit shell shares its planet geometry and skips negligible atmospheres", () => {
  const body = new Mesh();
  const sun = new Vector3(1, 0, 0);
  expect(
    addLimb(body, tuneSolarWorldRecipe(MERCURY, deriveWorldRecipe(MERCURY)), sun),
  ).toBeUndefined();
  const dispose = addLimb(body, tuneSolarWorldRecipe(EARTH, deriveWorldRecipe(EARTH)), sun);
  const shell = body.children[0] as Mesh;
  expect(shell.geometry).toBe(body.geometry);
  const release = vi.spyOn(shell.geometry, "dispose");
  dispose?.();
  expect(body.children).toHaveLength(0);
  expect(release).not.toHaveBeenCalled();
});
