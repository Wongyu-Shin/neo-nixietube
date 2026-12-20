// Coordinates in millimetres, Y up. The opaque pass supplies linear HDR light and depth.
export const vertexShader = `
varying vec3 world;
varying vec3 norm;
void main() {
  vec4 p = modelMatrix * vec4(position, 1.);
  world = p.xyz;
  norm = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

export const gasShader = `
varying vec3 world;
uniform vec3 poles[6];
uniform vec2 size;
uniform sampler2D source;
uniform sampler2D zMap;
uniform mat4 undo;
vec3 field(vec3 r, float a) {
  float k = inversesqrt(dot(r,r) + a);
  return r*k*k*k;
}
void main(){
  vec2 uv = gl_FragCoord.xy / size;
  vec3 base = texture2D(source,uv).rgb;
  vec4 end = undo * vec4(2. * uv - 1., 2.*texture2D(zMap,uv).r - 1., 1.);
  vec3 ray = normalize(world - cameraPosition);
  float dist = clamp(dot(end.xyz/end.w - world,ray),0.,52.);
  float ds = min(.57,dist/14.);
  float light=0.;
  for(int i=0;i<96;i++){
    float t = (float(i)+.5)*ds;
    if(t>=dist) break;
    vec3 p=world + ray*t;
    // Rounded interior of the ampoule, including its foot and shoulder.
    float cap=clamp(p.y-35.,0.,8.5);
    float foot=clamp(2.-p.y,0.,3.5);
    float r=min(2.5+sqrt(max(0.,72.25-cap*cap)),7.5+sqrt(max(0.,12.25-foot*foot)));
    if(length(p.xz)>r || p.y< -1.5 || p.y>43.5) break;
    for(int j=0;j<6;j+=2){
      vec3 b=p-poles[j];
      vec3 w=p-poles[j+1];
      if(dot(b,b)<1.96) continue;
      vec3 f=field(b,.52)-field(w,1.5);
      light+=19.*pow(dot(f,f),1.14)*ds;
    }
  }
  gl_FragColor=vec4(base+vec3(.14,.105,1.)*light,1.);
}`;

export const wallShader = `
uniform float eta;
uniform float shoulder;
uniform sampler2D source;
uniform vec2 size;
uniform mat4 vp;
uniform vec3 lamps[39];
varying vec3 world;
varying vec3 norm;
float fresnel(vec3 a,vec3 b,vec3 n,float index) {
  float ca=abs(dot(a,n)),cb=abs(dot(b,n));
  vec2 p=vec2(ca,index*ca), q=vec2(index*cb,cb);
  vec2 r=(p-q)/max(p+q,vec2(.0001));
  return dot(r,r)*.5;
}
vec3 panels(vec3 ray){
  vec3 sum=vec3(.018,.021,.028);
  for(int i=0;i<39;i+=3){
    vec3 origin=lamps[i];
    vec3 info=lamps[i+1];
    vec3 n=normalize(vec3(0.,shoulder-14.,0.)-origin);
    vec3 x=normalize(cross(n,vec3(0.,1.,0.)));
    vec3 y=cross(x,n);
    float d=dot(ray,n);
    if(d>-.001 || i==36) continue;
    float t=dot(origin-world,n)/d;
    vec3 hit=world+t*ray-origin;
    vec2 q=abs(vec2(dot(x,hit),dot(y,hit)))-.5*info.xy;
    float softness=max(t*.008,.12);
    float weight=1.-smoothstep(-softness,softness,max(q.x,q.y));
    if(t>0.) sum+=weight*lamps[i+2]*info.z/(info.x*info.y)*.22;
  }
  return sum;
}
void main() {
  vec3 n=normalize(norm);
  vec3 ray=normalize(world-cameraPosition);
  vec3 through=refract(ray,n,1./eta);
  vec3 bounce=reflect(ray,n);
  float F=fresnel(ray,through,n,eta);
  float weight=1.-F;
  // The straight wall has distinct coaxial inner and outer interfaces.
  vec3 hit=world+through*1.5/max(.1,-dot(through,n));
  vec3 inside=n;
  bool side=world.y>2. && world.y<shoulder && length(world.xz)>12.4;
  if(side){
    float b=dot(through.xz,world.xz);
    float a=dot(through.xz,through.xz);
    float disc=b*b-a*(dot(world.xz,world.xz)-121.);
    if(disc>0. && a>0.0001){
      hit=world+through*((-b-sqrt(disc))/a);
      inside=normalize(vec3(hit.x,0.,hit.z));
    }
  }
  vec3 exitRay=refract(through,inside,eta);
  weight*=1.-fresnel(through,exitRay,inside,1./eta);
  vec3 center=vec3(0.,shoulder-14.,0.);
  float reach=clamp(dot(center-hit,ray),0.,20.);
  vec3 projected=hit+exitRay*reach;
  vec4 pos=vp*vec4(projected,1.);
  vec2 uv=.5+.5*pos.xy/pos.w;
  vec3 trans=texture2D(source,uv).rgb;
  vec3 refl=panels(bounce);
  gl_FragColor=vec4(trans*weight*vec3(.985,.993,1.)+refl*F,1.);
}`;
