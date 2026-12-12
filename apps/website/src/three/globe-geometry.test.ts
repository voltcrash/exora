import { expect, test } from "vite-plus/test";
import { Vector3 } from "three";
import { globeGeometry } from "./globe-geometry.ts";

test.each([18, 48, 128])(
  "globe at %i segments is closed, outward facing and on radius",
  (segments) => {
    const shape = globeGeometry(2, segments);
    const index = shape.getIndex()!;
    const points = shape.getAttribute("position");
    const vertex = (i: number) => new Vector3().fromBufferAttribute(points, i);
    const edges = new Map<number, number>();
    let minArea = Infinity,
      error = 0;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i),
        b = index.getX(i + 1),
        c = index.getX(i + 2);
      const p = vertex(a);
      error = Math.max(error, Math.abs(p.length() - 2));
      minArea = Math.min(minArea, vertex(b).sub(p).cross(vertex(c).sub(p)).dot(p));
      for (const [x, y] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const) {
        const key = Math.min(x, y) * points.count + Math.max(x, y);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    expect(error).toBeLessThan(0.000001);
    expect(minArea).toBeGreaterThan(0);
    expect(new Set(edges.values())).toEqual(new Set([2]));
    expect(points.count - edges.size + index.count / 3).toBe(2);
    shape.dispose();
  },
);
