import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";

// Equal angular steps concentrate neither triangles nor duplicate vertices at the poles.
export function globeGeometry(radius: number, segments: number) {
  const n = 2 * Math.max(2, Math.round(segments / Math.sqrt(48)));
  const geometry = new BufferGeometry();
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const vertices = new Map<number, number>();
  const direction = new Vector3();
  const stride = n + 1;
  const angles = Array.from({ length: stride }, (_, i) => Math.tan(((i / n - 0.5) * Math.PI) / 2));
  function vertex(x: number, y: number, z: number) {
    const key = (x * stride + y) * stride + z;
    const known = vertices.get(key);
    if (known !== undefined) return known;
    direction.set(angles[x]!, angles[y]!, angles[z]!).normalize();
    const index = positions.length / 3;
    vertices.set(key, index);
    normals.push(direction.x, direction.y, direction.z);
    positions.push(radius * direction.x, radius * direction.y, radius * direction.z);
    return index;
  }
  for (const fixed of [0, n]) {
    for (const face of [
      (u: number, v: number) => vertex(fixed, u, v),
      (u: number, v: number) => vertex(v, fixed, u),
      (u: number, v: number) => vertex(u, v, fixed),
    ]) {
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const a = face(i, j),
            b = face(i + 1, j),
            c = face(i + 1, j + 1),
            d = face(i, j + 1);
          if (fixed === 0) indices.push(a, c, b, a, d, c);
          else indices.push(a, b, c, a, c, d);
        }
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  return geometry;
}
