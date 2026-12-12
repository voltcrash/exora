import { expect, test } from "vite-plus/test";
import { Box3, Mesh, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

test.each([
  "sandstone-window",
  "basalt-joints",
  "pressure-ice",
  "alpine-fir",
  "terrain-outcrops",
  "ice-fragment",
  "comet-nucleus",
  "impact-fragment",
])("loads %s at the origin", async (name) => {
  const { scene } = await new GLTFLoader().loadAsync(`/models/${name}.glb`);
  const bounds = new Box3().setFromObject(scene);
  expect(bounds.containsPoint(new Vector3())).toBe(true);
  if (name === "terrain-outcrops") {
    for (const [form, minimum] of Object.entries({
      Slab: 320,
      Boulder: 1280,
      IceShard: 320,
      Spire: 320,
      Pebble: 80,
    })) {
      const rock = scene.getObjectByName(form);
      expect(rock).toBeInstanceOf(Mesh);
      if (rock instanceof Mesh)
        expect(rock.geometry.index.count / 3).toBeGreaterThanOrEqual(minimum);
    }
  } else expect(scene.children).toHaveLength(1);
  if (name === "sandstone-window") {
    const ray = new Raycaster(new Vector3(0, 1.7, 10), new Vector3(0, 0, -1));
    expect(ray.intersectObject(scene)).toHaveLength(0);
    ray.ray.origin.x = 6;
    expect(ray.intersectObject(scene).length).toBeGreaterThan(0);
  }
  scene.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.geometry.dispose();
    child.material.map?.dispose();
    child.material.dispose();
  });
});
