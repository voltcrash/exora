import { expect, test } from "vite-plus/test";
import { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { loadSkyCatalog } from "../sky-catalog.ts";
import { createNightSky } from "./sky.ts";

test("catalog colors stay aligned and travel trails settle back to the same sky", async () => {
  const catalog = await loadSkyCatalog();
  expect(catalog).toBeTruthy();
  const sky = createNightSky(2400, 12, {
    rightAscensionDegrees: 0,
    declinationDegrees: 0,
    distanceParsecs: 0,
  });
  const renderer = new WebGLRenderer();
  try {
    await expect.poll(() => sky.mesh.geometry.getAttribute("color").itemSize).toBe(4);
    const scene = new Scene();
    scene.add(sky.mesh);
    const camera = new PerspectiveCamera(70, 1, 0.1, 2000);
    renderer.setSize(192, 192, false);
    const gl = renderer.getContext();
    function brightness(flight: number) {
      sky.setFlight(flight);
      renderer.render(scene, camera);
      const pixels = new Uint8Array(192 * 192 * 4);
      gl.readPixels(0, 0, 192, 192, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels.reduce((sum, x, i) => (i % 4 === 3 ? sum : sum + x), 0);
    }
    const rest = brightness(0);
    expect(rest).toBeGreaterThan(0);
    expect(brightness(1)).toBeGreaterThan(rest);
    expect(brightness(0)).toBe(rest);
  } finally {
    sky.dispose();
    renderer.dispose();
  }
});
