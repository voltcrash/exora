import { browserRenderQuality } from "../render-quality.ts";
import { addLimb } from "./limb.ts";
import type { ExoplanetProfile } from "@exora/contracts";
import type { WorldRecipe } from "@exora/worldgen";
import {
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { findPlanetarySubsystem } from "../planetary-subsystems.ts";

const planets = new Map([
  [199, "mercury"],
  [299, "venus"],
  [399, "earth"],
  [499, "mars"],
  [599, "jupiter"],
  [699, "saturn"],
  [799, "uranus"],
  [899, "neptune"],
]);

export async function loadSolarModels(profiles: readonly ExoplanetProfile[], overview: boolean) {
  const names = new Set<string>();
  for (const { solarSystem } of profiles) {
    if (!solarSystem) continue;
    const name = planets.get(solarSystem.naifId);
    if (name) names.add(name);
    const parent = solarSystem.parent?.toLowerCase();
    if (solarSystem.bodyType === "moon" && parent && [...planets.values()].includes(parent))
      names.add(parent);
  }
  const models = new Map<string, Group>();
  const dispose = () => {
    for (const model of models.values()) {
      model.traverse((mesh) => {
        if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) return;
        mesh.geometry.dispose();
        for (const texture of [mesh.material.map, mesh.material.normalMap]) {
          const image = texture?.image;
          if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) image.close();
          texture?.dispose();
        }
        mesh.material.dispose();
      });
    }
  };
  const mobile = !overview && names.size > 0 && browserRenderQuality().tier === "mobile";
  const loader = new GLTFLoader();
  const results = await Promise.allSettled(
    [...names].map(async (name) => {
      const compact = mobile && ["earth", "jupiter", "saturn"].includes(name);
      const { scene } = await loader.loadAsync(
        `/models/planets/${name}${overview ? "-small" : compact ? "-mobile" : ""}.glb`,
      );
      scene.name = name;
      models.set(name, scene);
    }),
  );
  const failure = results.find((result) => result.status === "rejected");
  if (failure) {
    dispose();
    throw Error("Could not load a Solar System planet model", { cause: failure.reason });
  }
  return { models, dispose };
}

export function createSolarGlobe(recipe: WorldRecipe, model: Group, drawRings: boolean) {
  const root = new Group();
  root.rotation.z = recipe.axialTilt;
  const sun = new Vector3(-0.72, 0.39, 0.58).normalize();
  const direction = { value: new Vector3() };
  const materials: (ShaderMaterial | MeshBasicMaterial)[] = [];
  const annuli: RingGeometry[] = [];
  let extent = 1;
  let body: Mesh | undefined;
  for (const source of model.children) {
    if (!(source instanceof Mesh) || !(source.material instanceof MeshStandardMaterial)) continue;
    const ring = source.name === "Rings";
    if (ring && !drawRings) continue;
    const material = new ShaderMaterial({
      uniforms: {
        albedo: { value: source.material.map },
        relief: { value: source.material.normalMap },
        sun: direction,
        radius: { value: recipe.radiusSceneUnits },
      },
      vertexShader: `varying vec2 coord;
        varying vec3 n; varying vec3 offset;
        void main() {
          offset=mat3(modelViewMatrix)*position; coord = uv;
          n = normalMatrix * normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      defines: source.material.normalMap ? { MAPPED_RELIEF: 1 } : {},
      fragmentShader: `uniform sampler2D albedo;
        uniform sampler2D relief;
        uniform vec3 sun; uniform float radius;
        varying vec2 coord;
        varying vec3 n; varying vec3 offset;
        void main() {
          vec4 pigment = texture2D(albedo, coord);
          vec3 normal = normalize(n);
          #ifdef MAPPED_RELIEF
          vec3 dp1 = dFdx(offset), dp2 = dFdy(offset);
          vec2 duv1 = dFdx(coord), duv2 = dFdy(coord);
          vec3 a = cross(dp2,normal), b = cross(normal,dp1);
          vec3 t = a*duv1.x+b*duv2.x, v = a*duv1.y+b*duv2.y;
          float scale = inversesqrt(max(1.e-20,max(dot(t,t),dot(v,v))));
          vec3 bump = texture2D(relief,coord).xyz*2.-1.;
          // glTF UVs run downward, reversing the bitangent.
          normal = normalize(normal*bump.z + scale*(t*bump.x-v*bump.y));
          #endif
          float incidence = dot(normal, sun);
          float light = ${ring ? ".35 + .65 * abs(incidence)" : ".045 + .955 * max(incidence, 0.)"};
          ${
            ring
              ? `float clearance=length(cross(offset,sun))/radius;
          if(dot(offset,sun)<0.) light*=mix(.08,1.,smoothstep(.92,1.05,clearance));`
              : ""
          }
          gl_FragColor = vec4(pigment.rgb * light, pigment.a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      ...(ring ? { side: DoubleSide, transparent: true, depthWrite: false } : {}),
    });
    materials.push(material);
    const mesh = new Mesh(source.geometry, material);
    mesh.name = source.name;
    if (!ring) body = mesh;
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      direction.value.copy(sun).transformDirection(camera.matrixWorldInverse);
    };
    mesh.scale.setScalar(recipe.radiusSceneUnits);
    root.add(mesh);
    source.geometry.computeBoundingSphere();
    extent = Math.max(extent, source.geometry.boundingSphere!.radius);
  }
  const disposeLimb = body && addLimb(body, recipe, sun);
  // Saturn carries the VTAD ring map. Other giant planets have faint, catalogued annuli.
  const subsystem = drawRings && model.name !== "saturn" && findPlanetarySubsystem(model.name);
  if (subsystem) {
    for (const ring of subsystem.rings) {
      const inner = ring.innerRadiusKilometers / subsystem.parentRadiusKilometers;
      const outer = ring.outerRadiusKilometers / subsystem.parentRadiusKilometers;
      const geometry = new RingGeometry(inner, outer, 128);
      const material = new MeshBasicMaterial({
        color: new Color().setRGB(...ring.color, SRGBColorSpace),
        opacity: ring.opacity * 0.25,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
      });
      const mesh = new Mesh(geometry, material);
      mesh.raycast = () => {};
      mesh.rotation.x = -Math.PI / 2;
      mesh.scale.setScalar(recipe.radiusSceneUnits);
      root.add(mesh);
      materials.push(material);
      annuli.push(geometry);
    }
  }
  return {
    root,
    extent: extent * recipe.radiusSceneUnits,
    setLightDirection(direction: Vector3) {
      sun.copy(direction);
    },
    update(seconds: number, spin = recipe.rotationSpeed) {
      if (body) body.rotation.y = seconds * Math.abs(spin);
    },
    dispose() {
      disposeLimb?.();
      root.removeFromParent();
      for (const material of materials) material.dispose();
      for (const geometry of annuli) geometry.dispose();
    },
  };
}
