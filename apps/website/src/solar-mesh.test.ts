import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";

test.each(["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"])(
  "%s ships separate orbit and overview geometry",
  (name) => {
    for (const small of [true, false]) {
      const bytes = readFileSync(
        new URL(`../public/models/planets/${name}${small ? "-small" : ""}.glb`, import.meta.url),
      );
      const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))) as {
        nodes: { name: string; mesh: number }[];
        meshes: {
          primitives: { attributes: Record<string, number>; indices: number; material: number }[];
        }[];
        accessors: { count: number; min: number[]; max: number[] }[];
        materials: { pbrMetallicRoughness: { baseColorTexture: unknown } }[];
      };
      expect(gltf.nodes.map((node) => node.name).sort()).toEqual(
        name === "saturn" ? ["Body", "Rings"] : ["Body"],
      );
      for (const node of gltf.nodes) {
        const primitive = gltf.meshes[node.mesh]!.primitives[0]!;
        expect(
          gltf.materials[primitive.material]!.pbrMetallicRoughness.baseColorTexture,
        ).toBeDefined();
        const position = gltf.accessors[primitive.attributes.POSITION!]!;
        for (const key of ["NORMAL", "TEXCOORD_0"])
          expect(gltf.accessors[primitive.attributes[key]!]!.count).toBe(position.count);
        if (node.name === "Body") {
          expect(position.max[0]).toBeCloseTo(1, 1);
          expect(position.min[1]).toBeLessThan(-0.89);
          const triangles = gltf.accessors[primitive.indices]!.count / 3;
          if (small) expect(triangles).toBeLessThan(1100);
          else expect(triangles).toBeGreaterThan(60000);
        }
      }
    }
  },
);
