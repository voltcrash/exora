import type { WorldRecipe } from "@exora/worldgen";
import {
  AdditiveBlending,
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import vertexShader from "./globe.vert?raw";

export function addLimb(body: Mesh, recipe: WorldRecipe, sun: Vector3) {
  const { color, density, scatterStrength } = recipe.atmosphere;
  const strength = density * scatterStrength;
  if (strength < 0.02) return;
  const direction = new Vector3();
  const material = new ShaderMaterial({
    uniforms: {
      air: { value: new Color().setRGB(...color, SRGBColorSpace) },
      strength: { value: strength },
      sun: { value: direction },
    },
    vertexShader,
    fragmentShader: `
 varying vec3 vNormal;
 varying vec3 vEye;
 uniform vec3 air,sun;
 uniform float strength;
 void main(){
 vec3 eye=normalize(vEye);
 vec3 normal=normalize(vNormal);
 // Project the far shell normal onto the tangent plane for the terminator.
 vec3 limb=normal-eye*dot(eye,normal);
 float daylight=smoothstep(-.25,.65,dot(limb,sun));
 float column=clamp(-dot(eye,normal)/.32,0.,1.);
 float glow=pow(column,5.)*daylight;
 gl_FragColor=vec4(mix(air,vec3(1.),.18),glow*min(1.,strength*1.65));
 #include <colorspace_fragment>
 }`,
    side: BackSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const shell = new Mesh(body.geometry, material);
  shell.scale.setScalar(1.055);
  shell.raycast = () => {};
  shell.onBeforeRender = (_renderer, _scene, camera) => {
    direction.copy(sun).transformDirection(camera.matrixWorldInverse);
  };
  body.add(shell);
  return () => {
    shell.removeFromParent();
    material.dispose();
  };
}
