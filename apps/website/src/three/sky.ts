import { createGalacticDust } from "./galactic-dust.ts";
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
} from "three";
import { loadSkyCatalog, projectSky, type SkyViewpoint } from "../sky-catalog.ts";

export function createNightSky(count: number, seed: number, viewpoint?: SkyViewpoint | null) {
  let state = seed >>> 0;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const xyz = new Float32Array(count * 3),
    rgb = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const lat = random() * 2 - 1,
      phi = random() * 2 * Math.PI,
      s = Math.sqrt(1 - lat * lat);
    xyz.set([s * Math.cos(phi) * 900, lat * 900, s * Math.sin(phi) * 900], i * 3);
    const energy = 0.07 + 0.88 * Math.pow(random(), 4),
      temp = random();
    rgb.set([energy * (0.75 + 0.25 * temp), energy * 0.84, energy * (1.05 - 0.33 * temp)], i * 3);
  }
  const geo = new BufferGeometry();
  const set = (positions: Float32Array, colors: Float32Array, drawn: number, channels = 3) => {
    geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new Float32BufferAttribute(colors, channels));
    geo.setDrawRange(0, drawn);
  };
  set(xyz, rgb, count);
  const streak = { value: 0 };
  const mat = new ShaderMaterial({
    uniforms: { streak },
    vertexColors: true,
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float streak;
      varying vec3 tint;
      varying vec2 axis;
      varying float size;
      varying float reach;
      void main(){
        tint=color.rgb;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
        vec2 radial=vec2(clip.x/projectionMatrix[0][0],-clip.y/projectionMatrix[1][1]);
        axis=radial/max(length(radial),.001);
        float energy=max(tint.r,tint.b);
        reach=streak*min(1.,length(radial)/480.)*(6.+18.*energy);
        size=3.+10.*energy*energy+2.*reach;
        gl_PointSize=size;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 axis;
      varying float size;
      varying float reach;
      void main(){
        vec2 p=(gl_PointCoord-.5)*size;
        float along=dot(p,axis);
        float radius=length(p-axis*clamp(along,-reach,reach));
        float energy=max(tint.r,tint.b);
        float core=1.-smoothstep(.1,.75+energy,radius);
        float halo=exp(-radius*.68)*energy*.48;
        float rays=exp(-min(abs(p.x),abs(p.y))*4.-length(p)*.48)*energy;
        float taper=1.-smoothstep(0.,reach+1.,abs(along))*.72;
        gl_FragColor=vec4(tint,(core+halo+rays)*taper);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Points(geo, mat);
  const dust = createGalacticDust();
  mesh.add(dust.mesh);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  let disposed = false;
  if (viewpoint)
    void loadSkyCatalog().then((catalog) => {
      if (!catalog || disposed) return;
      const projected = projectSky(catalog, viewpoint, { shellRadius: 900, starLimit: count });
      geo.dispose();
      set(projected.positions, projected.colors, projected.drawn, 4);
    });
  return {
    mesh,
    setFlight(value: number) {
      streak.value = value;
    },
    dispose() {
      disposed = true;
      dust.dispose();
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}
