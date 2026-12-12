import { expect, test } from "vite-plus/test";
import { deriveWorldRecipe } from "@exora/worldgen";
import {
  Mesh,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  TextureLoader,
  WebGLRenderer,
} from "three";
import {
  MERCURY,
  VENUS,
  EARTH,
  MARS,
  JUPITER,
  SATURN,
  URANUS,
  NEPTUNE,
  tuneSolarWorldRecipe,
} from "../solar-system.ts";
import { loadPlanetFields } from "./planet-fields.ts";
import { createPlanetGlobe } from "./planet-globe.ts";

function checkedRenderer() {
  const renderer = new WebGLRenderer();
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    throw new Error(
      [
        gl.getProgramInfoLog(program),
        gl.getShaderInfoLog(vertex),
        gl.getShaderInfoLog(fragment),
      ].join("\n"),
    );
  };
  return renderer;
}

test("Blender fields shade rocky, gas and ice planets with distinct lit surfaces", async () => {
  const renderer = checkedRenderer();
  renderer.setSize(128, 128, false);
  const gl = renderer.getContext();
  const loader = new TextureLoader();
  const maps = await Promise.all(
    ["lithosphere", "convection"].map((name) => loader.loadAsync(`/textures/fields/${name}.png`)),
  );
  const camera = new PerspectiveCamera(36, 1, 0.01, 100);
  const scene = new Scene();
  const signatures = new Set<string>();
  try {
    for (const map of maps) map.wrapS = RepeatWrapping;
    for (const profile of [EARTH, JUPITER, NEPTUNE]) {
      const recipe = deriveWorldRecipe(profile);
      const globe = createPlanetGlobe(recipe, maps[0]!, maps[1]!, 64);
      try {
        scene.add(globe.root);
        camera.position.z = recipe.radiusSceneUnits * 3.6;
        globe.update(1, 0);
        renderer.render(scene, camera);
        const pixels = new Uint8Array(128 * 128 * 4);
        gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const sample = (x: number, y: number) =>
          Array.from(pixels.subarray((y * 128 + x) * 4, (y * 128 + x) * 4 + 3));
        expect(sample(0, 0)).toEqual([0, 0, 0]);
        const samples = [32, 48, 64, 80, 96].map((x) => sample(x, 68));
        expect(samples[0]!.reduce((a, b) => a + b, 0)).toBeGreaterThan(
          samples[4]!.reduce((a, b) => a + b, 0),
        );
        signatures.add(JSON.stringify(samples));
        if (profile === JUPITER) {
          // A complete advection cycle must preserve cloud detail even after hours of viewing.
          globe.update(1 + 6 * 2048, 0);
          renderer.render(scene, camera);
          const late = new Uint8Array(pixels.length);
          gl.readPixels(0, 0, 128, 128, gl.RGBA, gl.UNSIGNED_BYTE, late);
          const error = late.reduce(
            (sum, value, index) => sum + Math.abs(value - pixels[index]!),
            0,
          );
          expect(error / late.length).toBeLessThan(0.2);
        }
      } finally {
        globe.dispose();
      }
    }
    expect(signatures.size).toBe(3);
  } finally {
    for (const map of maps) map.dispose();
    renderer.dispose();
  }
});

test("the eight Solar System GLBs render with mapped surfaces and the source polar radii", async () => {
  const profiles = [MERCURY, VENUS, EARTH, MARS, JUPITER, SATURN, URANUS, NEPTUNE];
  const polarRadii = [1, 1, 0.99665, 0.99411, 0.93513, 0.90204, 0.97707, 0.98292];
  const fields = await loadPlanetFields(false, profiles);
  const renderer = checkedRenderer();
  renderer.setSize(96, 96, false);
  const gl = renderer.getContext();
  const camera = new PerspectiveCamera(40, 1, 0.01, 100);
  const scene = new Scene();
  const signatures = new Set<string>();
  try {
    for (const [index, profile] of profiles.entries()) {
      const model = fields.models.get(profile.name.toLowerCase())!;
      const source = model.getObjectByName("Body");
      expect(source).toBeInstanceOf(Mesh);
      if (!(source instanceof Mesh)) throw new Error("Missing planet mesh");
      source.geometry.computeBoundingBox();
      expect(source.geometry.boundingBox.max.y).toBeCloseTo(polarRadii[index]!, 4);
      const recipe = tuneSolarWorldRecipe(profile, deriveWorldRecipe(profile));
      const globe = createPlanetGlobe(recipe, fields.surface, fields.flow, 64, { model });
      try {
        expect(globe.extent / recipe.radiusSceneUnits).toBeCloseTo(
          profile === SATURN ? 2.33 : 1,
          2,
        );
        expect(Boolean(globe.root.getObjectByName("Rings"))).toBe(profile === SATURN);
        scene.add(globe.root);
        camera.position.z = recipe.radiusSceneUnits * 4;
        globe.update(0);
        renderer.render(scene, camera);
        const pixels = new Uint8Array(96 * 96 * 4);
        gl.readPixels(0, 0, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const center = (48 * 96 + 48) * 4;
        const rgb = Array.from(pixels.subarray(center, center + 3));
        expect(Math.max(...rgb)).toBeGreaterThan(20);
        signatures.add(rgb.join(","));
      } finally {
        globe.dispose();
      }
    }
    expect(signatures.size).toBe(8);
  } finally {
    renderer.dispose();
    fields.dispose();
  }
});
