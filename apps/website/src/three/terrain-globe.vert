uniform sampler2D strata;
uniform float seed;
uniform float water;
uniform float impacts;
varying vec3 vLocal;
varying vec3 vNormal;
varying vec3 vEye;

float elevation(vec3 p) {
  float phase = seed * 6.2831853;
  vec3 q = normalize(p + .16*sin(p.yzx*4.+phase) + .09*cos(p.zxy*7.-phase));
  q = normalize(mix(q,p,.82*impacts));
  vec2 uv = vec2(atan(q.z,q.x)/6.2831853+.5+seed,asin(clamp(q.y,-1.,1.))/3.14159265+.5);
  vec3 rock = textureLod(strata,uv,2.).rgb;
  float land = rock.r+.055*(rock.b-.5)-water;
  return .018*max(0.,land)+.008*rock.g*smoothstep(0.,.08,land);
}

void main(){
  vec3 p = normalize(normal);
  vec3 east = normalize(cross(abs(p.y)>.95 ? vec3(1.,0.,0.) : vec3(0.,1.,0.),p));
  vec3 north = cross(p,east);
  float h = elevation(p);
  float dx = elevation(normalize(p+.017*east))-elevation(normalize(p-.017*east));
  float dy = elevation(normalize(p+.017*north))-elevation(normalize(p-.017*north));
  vLocal = p;
  vNormal = normalMatrix * normalize(p-(east*dx+north*dy)/.034);
  vec4 eye = modelViewMatrix*vec4(position*(1.+h),1.);
  vEye = -eye.xyz;
  gl_Position = projectionMatrix*eye;
}
