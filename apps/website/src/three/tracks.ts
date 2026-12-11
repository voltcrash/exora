import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  ShaderMaterial,
} from "three";
import type { SurfaceGeology } from "../surface-geology.ts";

interface Fix {
  x: number;
  z: number;
  heading: number;
}
export function wheelTracks(
  parent: Group,
  geology: SurfaceGeology,
  floor: (x: number, z: number) => number,
  water: number,
) {
  const capacity = 420;
  const marks = new Float32Array(capacity * 18);
  const positions = new BufferAttribute(marks, 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setDrawRange(0, 0);
  const material = new MeshBasicMaterial({
    color: new Color().setRGB(...geology.bedrockColor).multiplyScalar(0.35),
    transparent: true,
    opacity: 0.38,
    side: DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const tracks = new Mesh(geometry, material);
  tracks.frustumCulled = false;
  tracks.raycast = () => {};
  parent.add(tracks);
  const particles = new BufferGeometry();
  const puffs = new Float32Array(96 * 3);
  const starts = new Float32Array(96).fill(-100);
  particles.setAttribute("position", new BufferAttribute(puffs, 3));
  particles.setAttribute("birth", new BufferAttribute(starts, 1));
  const clock = { value: 0 };
  const dust = new Points(
    particles,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        clock,
        tint: { value: new Color().setRGB(...geology.regolithColor) },
        air: { value: Math.min(1, geology.hazeDensity * 2) },
      },
      vertexShader: `
 uniform float clock,air;
 attribute float birth;
 varying float opacity;
 void main(){
 float age=clock-birth;
 float life=age/(.31+air*.84);
 vec3 p=position;
 p.y+=age*(1.4+air*.4)-age*age*(1.-air)*4.;
 p.x+=air*age*.7;
 vec4 eye=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*eye;
 gl_PointSize=clamp((.09+age*air*.92)*420./max(.2,-eye.z),1.,74.);
 opacity=.42*(1.-smoothstep(0.,1.,life));
 if(life>1.)gl_Position=vec4(2.,2.,2.,1.);
 }`,
      fragmentShader: `
 varying float opacity;
 uniform vec3 tint;
 void main(){
 gl_FragColor=vec4(tint,opacity*(1.-smoothstep(.02,.5,length(gl_PointCoord-.5))));
 #include <colorspace_fragment>
 }`,
    }),
  );
  dust.raycast = () => {};
  dust.frustumCulled = false;
  parent.add(dust);
  let last: Fix | undefined;
  let count = 0;
  const quad = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const;
  function stamp(x: number, z: number, heading: number) {
    const c = Math.cos(heading),
      s = Math.sin(heading);
    for (const side of [-1, 1]) {
      const cx = x + side * c * 1.01 - s * 1.12,
        cz = z + side * s * 1.01 + c * 1.12;
      const ground = floor(cx, cz);
      if (ground <= water) continue;
      let offset = (count % capacity) * 18;
      for (const [u, v] of quad) {
        const px = cx + u * c * 0.185 - v * s * 0.059,
          pz = cz + u * s * 0.185 + v * c * 0.059;
        marks[offset++] = px;
        marks[offset++] = floor(px, pz) + 0.014;
        marks[offset++] = pz;
      }
      const slot = count % starts.length;
      puffs.set([cx, ground + 0.13, cz], slot * 3);
      starts[slot] = clock.value;
      count++;
    }
  }
  return {
    update(delta: number) {
      dust.visible = delta > 0;
      clock.value += delta;
    },
    follow(fix: Fix | null) {
      if (!fix) {
        last = undefined;
        return;
      }
      if (!last) {
        last = { ...fix };
        return;
      }
      const dx = fix.x - last.x,
        dz = fix.z - last.z;
      const length = Math.hypot(dx, dz);
      if (length < 0.19) return;
      if (length > 3) {
        last = { ...fix };
        return;
      }
      for (let at = 0.19; at <= length; at += 0.19) {
        stamp(last.x + (dx * at) / length, last.z + (dz * at) / length, fix.heading);
      }
      const fraction = (Math.floor(length / 0.19) * 0.19) / length;
      last.x += dx * fraction;
      last.z += dz * fraction;
      positions.needsUpdate = true;
      geometry.setDrawRange(0, Math.min(count, capacity) * 6);
      particles.getAttribute("position").needsUpdate = true;
      particles.getAttribute("birth").needsUpdate = true;
    },
    dispose() {
      tracks.removeFromParent();
      dust.removeFromParent();
      geometry.dispose();
      material.dispose();
      particles.dispose();
      dust.material.dispose();
    },
  };
}
