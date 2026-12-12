import { globeGeometry } from "./globe-geometry.ts";
import type { StarProfile } from "@exora/contracts";
import { deriveStarRecipe } from "@exora/worldgen";
import {
  AdditiveBlending,
  BackSide,
  Color,
  Group,
  Mesh,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import type { Observation, Observatory } from "./observatory.ts";
import { skyViewpointFrom } from "../sky-catalog.ts";
import { createProminences } from "./prominences.ts";
import vertexShader from "./globe.vert?raw";

export async function createStarWorld(
  host: Observatory,
  { star, onFirstFrame }: { star: StarProfile; onFirstFrame: () => void },
): Promise<Observation> {
  const recipe = deriveStarRecipe(star);
  const data = await new TextureLoader().loadAsync(
    `/textures/fields/${host.profile.tier === "desktop" ? "2k/" : ""}photosphere.png`,
  );
  data.wrapS = RepeatWrapping;
  const root = new Group(),
    radius = recipe.radiusSceneUnits * 0.5;
  const geometry = globeGeometry(radius, host.profile.planetSegments);
  const uniforms = {
    tint: { value: new Color().setRGB(...recipe.color, SRGBColorSpace) },
    fieldMap: { value: data },
    seed: { value: recipe.seed / 4294967296 },
    clock: { value: 0 },
    spots: { value: recipe.spotCoverage },
    activity: { value: recipe.activity },
  };
  const material = new ShaderMaterial({
    vertexShader,
    uniforms,
    fragmentShader: `
    uniform sampler2D fieldMap;uniform vec3 tint;uniform float seed,clock,spots,activity;
    varying vec3 vLocal;varying vec3 vNormal;varying vec3 vEye;
    void main(){
      vec3 p=normalize(vLocal);vec2 uv=vec2(atan(p.z,p.x)/6.2831853+.5+seed,asin(clamp(p.y,-1.,1.))/3.14159265+.5);
      uv.x+=.002*sin(uv.y*32.+clock*.09);
      vec2 dx=dFdx(uv),dy=dFdy(uv);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
      vec3 field=textureGrad(fieldMap,uv,dx,dy).rgb;
      float mu=clamp(dot(normalize(vNormal),normalize(vEye)),0.,1.);
      float limb=1.-.53*(1.-mu)-.16*(1.-mu)*(1.-mu);
      vec2 drift=vec2(.012*sin(clock*.18),.004*cos(clock*.11));
      float cells=textureGrad(fieldMap,uv*vec2(3.,1.)+drift,dx*vec2(3.,1.),dy*vec2(3.,1.)).r;
      float spot=1.-smoothstep(.25,.32+spots*.35,field.g);
      float network=smoothstep(.55,.86,field.b)*(.35+activity);
      vec3 light=tint*(.58+.65*field.r+.39*cells)*limb;
      light+=mix(tint,vec3(1.),.38)*network*limb;
      light=mix(light,light*vec3(.31,.17,.09),min(1.,spot*spots*4.));
      gl_FragColor=vec4(light,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const starMesh = new Mesh(geometry, material);
  const loops = createProminences(radius, uniforms.tint.value, recipe.activity, recipe.seed);
  starMesh.add(loops);
  const haloMaterial = new ShaderMaterial({
    vertexShader,
    uniforms,
    side: BackSide,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fragmentShader: `uniform vec3 tint;uniform float activity,clock;varying vec3 vNormal;varying vec3 vEye;varying vec3 vLocal;
    void main(){float depth=max(0.,-dot(normalize(vNormal),normalize(vEye)));
      vec3 p=normalize(vLocal);
      float rays=sin(dot(p,vec3(33.,21.,14.))+2.*sin(17.*p.y+clock*.14));
      float stream=.72+.18*rays+.1*cos(91.*p.x-43.*p.z+clock*.07);
      gl_FragColor=vec4(tint,pow(depth,4.)*stream*(.92+activity*.75));
      #include <colorspace_fragment>
    }`,
  });
  const halo = new Mesh(geometry, haloMaterial);
  halo.scale.setScalar(1.32);
  root.add(starMesh, halo);
  return {
    root,
    distance: radius * 3.85,
    nearDistance: radius * 1.25,
    farDistance: radius * 8,
    skyViewpoint: skyViewpointFrom(star.observation),
    seed: recipe.seed,
    onFirstFrame,
    update(delta) {
      uniforms.clock.value += delta;
      starMesh.rotation.y += delta * (0.007 + recipe.rotationFactor * 0.035);
    },
    dispose() {
      root.removeFromParent();
      geometry.dispose();
      material.dispose();
      haloMaterial.dispose();
      loops.geometry.dispose();
      loops.material.dispose();
      data.dispose();
    },
  };
}
