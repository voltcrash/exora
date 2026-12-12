uniform sampler2D strata;
uniform sampler2D flow;
uniform vec3 lowColor;
uniform vec3 midColor;
uniform vec3 highColor;
uniform vec3 waterColor;
uniform vec3 airColor;
uniform vec3 sunlight;
uniform vec3 lightDirection;
uniform bool unresolved;
uniform float seed;
uniform float water;
uniform float ice;
uniform float impacts;
uniform float cloud;
uniform float lava;
uniform float bands;
uniform float contrast;
uniform float warp;
uniform float veil;
uniform float stormScale;
uniform float stormCount;
uniform float stormLatitude;
uniform float stormStrength;
uniform vec3 stormColor;
uniform float air;
uniform float time;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vEye;

vec2 globeUv(vec3 p) {
  p = normalize(p);
  return vec2(atan(p.z, p.x) / 6.2831853 + 0.5, asin(clamp(p.y, -1.0, 1.0)) / 3.14159265 + 0.5);
}
vec4 field(sampler2D tex, vec2 uv) {
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  // Longitude wraps once around the globe. Use its shortest differential for mip selection.
  dx.x -= floor(dx.x + 0.5);
  dy.x -= floor(dy.x + 0.5);
  return textureGrad(tex, uv, dx, dy);
}
vec3 cloudDeck(vec3 p) {
  vec2 uv = globeUv(p);
  float latitude = uv.y - 0.5;
  float cycle = fract(time / 2048.0);
  float shearOffset = 0.014 * sin(cycle * 6.2831853);
  float zone = latitude * bands * 0.87 + seed * 6.28;
  uv.x += seed + cycle + shearOffset * sin(zone);
  float eyeMask = 0.0;
  for (int i = 0; i < 3; i++) {
    if (float(i) >= stormCount) break;
    float id = float(i);
    vec2 center = vec2(0.75 + fract(seed * 7.13) + id * 0.382, 0.5 + stormLatitude * 0.28);
    center.y += id == 1.0 ? 0.19 : (id == 2.0 ? -0.12 : 0.0);
    vec2 delta = vec2(fract(uv.x - center.x + 0.5) - 0.5, uv.y - center.y);
    vec2 size = vec2(0.010, 0.006) * stormScale / (1.0 + id * 0.65);
    vec2 ellipse = delta / size;
    float radius = dot(ellipse, ellipse);
    float swirl = exp(-radius * 0.66) * stormStrength * 4.8;
    mat2 spin = mat2(cos(swirl), -sin(swirl), sin(swirl), cos(swirl));
    uv += (spin * ellipse - ellipse) * size;
    if (i == 0) eyeMask = exp(-radius * 1.7);
  }

  vec3 weather = field(flow, uv).rgb;
  vec2 shearUv = vec2(uv.x + 0.074 * sin(zone + 2.5 * weather.g),
                       uv.y + warp * (weather.r - 0.5) * 0.039);
  vec3 shear = field(flow, shearUv).rgb;
  float front = zone + 1.7 * (shear.r - .5) + 0.56 * sin(latitude*31. + seed*6.);
  float belt = smoothstep(-.65,.72,sin(front));
  float curl = sin(front*3. + 5.2*weather.g + 3.8*shear.g);
  float cloudHeight = .18 + .34*belt + .31*shear.r + .17*weather.b;
  cloudHeight += .086*curl + .06*sin(7.*front + 9.*shear.b);
  cloudHeight = mix(.5, cloudHeight, contrast);
  vec3 belts = mix(lowColor, midColor, smoothstep(.05,.58,cloudHeight));
  belts = mix(belts, highColor, smoothstep(.41,.93,cloudHeight));
  float polar = smoothstep(.3,.49,abs(latitude));
  vec3 cap = mix(midColor,highColor,.17+.36*weather.r);
  belts = mix(belts,cap,polar*.77);
  float wall = smoothstep(.09,.45,eyeMask)*(1.-smoothstep(.45,.82,eyeMask));
  belts = mix(belts,stormColor,eyeMask*stormStrength);
  belts += wall*stormStrength*highColor*(.28+.35*shear.g);
  return mix(belts,cap,veil)*(.86+.28*shear.b);
}

float impact(vec3 p, float frequency) {
  vec3 cell = p * frequency + seed * 39.7;
  vec3 id = floor(cell);
  vec3 hash = fract(id * vec3(.1031,.1030,.0973));
  hash += dot(hash,hash.yxz + 33.33);
  hash = fract((hash.xxy+hash.yxx)*hash.zyx);
  vec3 center = id + .32 + hash*.36;
  vec3 axis = normalize((center-seed*39.7)/frequency);
  float radius = .12 + .17 * hash.z;
  float offset = abs(length(center-seed*39.7)-frequency);
  float d = length(p-axis) * frequency / radius;
  float rim = exp(-55.*(d-1.)*(d-1.));
  float bowl = 1.-smoothstep(.45,1.,d);
  return (.46*rim - bowl + .27*(1.-smoothstep(0.,.23,d))) * (1.-smoothstep(.08,.32,offset));
}

void main() {
  vec3 p = normalize(vLocal);
  vec3 n = normalize(vNormal);
  vec3 eye = normalize(vEye);
  vec3 light = normalize(lightDirection);
  float mu = max(0.0, dot(n, eye));
  float direct = dot(n, light);
  float day = max(direct, 0.0);
  vec3 albedo = midColor;
  float specular = 0.0;
  vec3 volcanic = vec3(0.0);
  if (bands > 0.0) {
    albedo = cloudDeck(p);
  } else if (!unresolved) {
    float offset = seed * 6.2831853;
    vec3 q = normalize(p + 0.16 * sin(p.yzx * 4.0 + offset) + 0.09 * cos(p.zxy * 7.0 - offset));
    q = normalize(mix(q, p, .82 * impacts));
    vec2 uv = globeUv(q);
    uv.x += seed;
    vec3 weather = field(flow, vec2(uv.x + time * 0.0018, uv.y)).rgb;
    vec3 plate = field(strata, uv).rgb;
    float shore = water;
    float reliefHeight = plate.r + .055*(plate.b-.5);
    float ridge = 1. - abs(2.*plate.g-1.);
    float fault = smoothstep(.78,.99,ridge)*smoothstep(.41,.8,plate.b);
    float land = water <= 0.0 ? 1.0 : smoothstep(shore - 0.008, shore + 0.008, reliefHeight);
    float altitude = smoothstep(shore, max(shore+.01,.9), reliefHeight);
    vec3 stone = mix(lowColor, midColor, clamp(plate.r * 1.15 + plate.b * 0.14, 0.0, 1.0));
    stone = mix(stone, highColor, altitude * (0.4 + plate.g * 0.6));
    float terrace = sin(88.*reliefHeight + 4.*plate.b);
    stone *= .62 + .27*ridge + .32*plate.b + .065*terrace;
    stone = mix(stone,highColor,.23*fault*altitude);
    if (impacts > .05) {
      float pixel = max(length(dFdx(p)),length(dFdy(p)));
      float large = impact(p,4.75);
      float middle = impact(p,13.1) * (1.-smoothstep(.012,.034,pixel));
      float fine = impact(p,37.2) * (1.-smoothstep(.004,.014,pixel));
      float height = .006 * large + .0024 * middle + .0007 * fine;
      vec3 dx = dFdx(-vEye), dy = dFdy(-vEye);
      vec3 u = cross(dy,n), v = cross(n,dx);
      float det = dot(dx,u);
      float scale = length(dx)/max(length(dFdx(p)),.00001);
      vec3 gradient = (dFdx(height)*u + dFdy(height)*v) * scale;
      vec3 relief = normalize(max(abs(det),.000001)*n-sign(det)*gradient);
      float visibility = impacts * land * (1.-cloud) * smoothstep(.04,.28,mu);
      day = mix(day,max(0.,dot(relief,light))*smoothstep(-.09,.08,direct),visibility);
      float ray = large + middle*.7 + fine*.49;
      stone *= 1. + visibility * clamp(ray*.48,-.35,.39);
    }
    vec3 sea = waterColor * mix(0.42, 1.35, smoothstep(shore - 0.13, shore, plate.r));
    float shelf = smoothstep(shore-.08,shore,reliefHeight);
    sea = mix(sea,waterColor*1.8 + vec3(.02,.09,.08),shelf*.56);
    albedo = mix(sea, stone, land);
    float frost = smoothstep(0.99 - ice * 0.50, 1.05 - ice * 0.2, abs(p.y) + plate.g * 0.05);
    albedo = mix(albedo, vec3(0.74, 0.88, 0.94), frost * min(1.0, ice * 3.0));
    float cover = smoothstep(0.91 - cloud * 0.48, 1.0 - cloud * 0.39, weather.r + 0.09 * weather.b);
    albedo = mix(albedo, vec3(0.88, 0.90, 0.93), cover * min(cloud * 4.0, 1.0));
    specular = (1.0 - land) * (1.0 - cover) * pow(max(dot(n, normalize(eye + light)), 0.0), 60.0);
    volcanic = vec3(1.6, 0.23, 0.025) * lava * (.55*fault + pow(plate.g, 8.0)) * land;
  }
  float scatter = pow(1.0 - mu, 3.8) * smoothstep(-0.35, 0.75, direct);
  float twilight = smoothstep(-.16,.12,direct)*(1.-smoothstep(.0,.26,direct));
  vec3 color = albedo * (vec3(.011,.017,.032) + sunlight * day * 1.68)
             + air * twilight * mix(airColor,sunlight,.46) * .105
             + specular * 0.42 * day * sunlight + volcanic + airColor * air * scatter;
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
