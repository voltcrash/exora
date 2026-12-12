import { globeGeometry } from "./globe-geometry.ts";
import {
  AdditiveBlending,
  BackSide,
  DataTexture,
  LinearFilter,
  Mesh,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
} from "three";

// Illustrative dust follows the galactic plane in the catalog's X, Z, Y axis order.
export function createGalacticDust() {
  const pixels = new Uint8Array(256 * 256);
  let state = 137;
  for (let i = 0; i < pixels.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    pixels[i] = state >>> 24;
  }
  const noise = new DataTexture(pixels, 256, 256, RedFormat);
  noise.magFilter = noise.minFilter = LinearFilter;
  noise.wrapS = noise.wrapT = RepeatWrapping;
  noise.needsUpdate = true;
  const geometry = globeGeometry(1, 32);
  const material = new ShaderMaterial({
    uniforms: { grain: { value: noise } },
    side: BackSide,
    depthWrite: false,
    transparent: true,
    blending: AdditiveBlending,
    vertexShader: `
 varying vec3 direction;
 void main(){
 direction=position;
 vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position=clip.xyww;
 }`,
    fragmentShader: `
 uniform sampler2D grain;
 varying vec3 direction;
 float cloud(vec2 uv){
 return texture2D(grain,uv).r*.5+texture2D(grain,uv*2.1).r*.26+
 texture2D(grain,uv*4.3).r*.15+texture2D(grain,uv*9.1).r*.09;
 }
 void main(){
 vec3 d=normalize(direction);
 float latitude=dot(d,vec3(-.86767,.45598,-.19808));
 vec2 uv=vec2(d.z + .4*d.x,d.y-.5*d.x)*.065;
 float haze=cloud(uv);
 float knots=cloud(uv*4.7+vec2(haze*.014));
 float lane=abs(latitude+.16*(haze-.5)+.04*(knots-.5));
 float veil=exp(-lane*4.)*(.22+haze*haze);
 float filaments=exp(-lane*12.)*smoothstep(.01,.085,lane)*knots*knots;
 vec3 tint=mix(vec3(.044,.084,.18),vec3(.18,.085,.14),smoothstep(.38,.8,haze));
 gl_FragColor=vec4(tint*veil+vec3(.23,.19,.17)*filaments,1.);
 }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -11;
  return {
    mesh,
    dispose() {
      mesh.removeFromParent();
      noise.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
