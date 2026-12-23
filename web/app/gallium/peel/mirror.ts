import * as T from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

const vertexShader = `
 varying vec3 P,N;
 void main() {
   P=(modelMatrix*vec4(position,1.)).xyz;
   N=mat3(modelMatrix)*normal;
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }
`;
const glass = `
 float glassR(float c) {
    const float n=1.52;
    float g=sqrt(n*n-1.+c*c);
    vec2 v=(vec2(c,c*n*n)-g)/(vec2(c,c*n*n)+g);
    return dot(v,v)*.5;
 }
`;

// Fresnel amplitudes of the air / dielectric film / conducting substrate.
// Use complex arithmetic with a positive absorptive imaginary index.
const conductor = `
 vec2 divc(vec2 a,vec2 b) {
    return vec2(dot(a,b),a.y*b.x-a.x*b.y)/dot(b,b);
 }
 float layer(float r,vec2 complexRay) {
    vec2 v=divc(complexRay+vec2(r,0),vec2(1,0)+r*complexRay);
    return dot(v,v);
 }
 float sampleR(float nm,float c,float film) {
    float E=1239.841984332/nm,s2=1.-c*c;
    vec2 dielectric=vec2(1.08,0.)-divc(vec2(13.5*13.5,0),E*vec2(E,1.05));
    vec2 t=dielectric-vec2(s2,0);
    vec2 kz=sqrt(max(vec2(0),.5*(length(t)+vec2(t.x,-t.x))));
    const float n=1.82;
    float g=sqrt(n*n-s2);
    float phase=12.566370614359*g*film/nm;
    mat2 advance=mat2(cos(phase),sin(phase),-sin(phase),cos(phase));
    vec2 rs=divc(vec2(g,0)-kz,vec2(g,0)+kz);
    vec2 rp=divc(n*n*kz-g*dielectric,n*n*kz+g*dielectric);
    return .5*(layer((c-g)/(c+g),advance*rs)+layer((g-c*n*n)/(g+c*n*n),advance*rp));
 }
`;

const fragmentShader = `
 varying vec3 P,N;
 uniform sampler2D sky;
 uniform bool loaded,bare,pads;
 uniform float flipY,film,heading;
 uniform vec2 centre;
 ${glass}
 ${conductor}
 float band(float x,float w,float a) {
   return 1.-smoothstep(w-a,w+a,abs(x));
 }
 vec3 light(vec3 dir){
   float co=cos(heading),si=sin(heading);
   vec3 r=vec3(dir.x*co+dir.z*si,dir.y,dir.z*co-dir.x*si);
   vec2 uv=vec2(.5+atan(r.z,r.x)*.1591549431, .5+asin(clamp(r.y,-1.,1.))*.318309886);
   float spread=max(length(dFdx(dir)),length(dFdy(dir)));
   float lod=log2(max(1.65,spread*290.));
   vec3 outColor=loaded?.25*max(vec3(0),textureLod(sky,uv,lod).rgb):vec3(.07,.096,.115)*(.55+.45*r.y);
   float a=smoothstep(-.65,-.2,r.y)*(1.-smoothstep(.76,.9,r.y));
   float blur=clamp(.009+spread*.6,.009,.028);
   outColor+=a*vec3(1.,.74,.43)*(
      3.6*band(r.z+.07,.111,blur)*step(0.,r.x)+
      2.2*band(r.z+.28,.033,blur)*step(0.,r.x)+
      1.9*band(r.x+.38,.045,blur)*step(0.,r.z));
   outColor+=a*vec3(.57,.81,1.)*(
      4.5*band(r.z-.38,.145,blur)*step(r.x,0.)+
      4.9*band(r.z-.61,.031,blur)*step(r.x,0.)+
      2.1*band(r.x+.04,.23,blur)*step(r.z,0.));
   outColor+=vec3(.97,.96,.86)*6.4*band(r.z-.05,.13,blur)*smoothstep(.83,.9,r.y);
   return outColor;
 }
 vec3 boardLight(float r) {
   float smoothEdge=clamp(fwidth(r),.008,.045);
   vec3 base=vec3(.029,.033,.044);
   vec3 amber=vec3(.81,.44,.135);
   vec3 layer=base;
   layer=mix(layer,amber,band(r,.45,smoothEdge));
   layer=mix(layer,vec3(.59,.203,.084),band(r-.8,.25,smoothEdge));
   layer=mix(layer,amber,band(r-1.50,.35,smoothEdge));
   layer=mix(layer,vec3(.2,.245,.265),band(r-2.4,.45,smoothEdge));
   return layer;
 }
 void main(){
   vec3 fl=vec3(1,flipY,1);
   vec3 n=normalize(N)*fl,p=P*fl;
   vec3 eye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])*fl;
   vec3 dir=reflect(-eye,n);
   float c=clamp(dot(n,eye),.00001,1.);
   vec3 factor=vec3(sampleR(630.,c,film),sampleR(550.,c,film),sampleR(460.,c,film));
   vec3 env=light(dir);
   vec3 up=light(vec3(dir.x,-dir.y,dir.z));
   vec2 hit=p.xz+dir.xz*p.y/max(.0001,-dir.y);
   vec3 cont=refract(dir,vec3(0.,1.,0.),1./1.52);
   vec2 outPt=hit+.17*cont.xz/max(.001,-cont.y);
   vec2 boardPt=outPt+dir.xz*max(0.,-centre.y-.17)/max(.0001,-dir.y);
   float r=length(boardPt-vec2(centre.x,0));
   vec3 pad=boardLight(r);
   if(!bare && dir.y<0. && max(abs(hit.x),abs(hit.y))<3.) {
     float F=glassR(-dir.y);
     vec3 transmitted=pads&&r<2.92?pad:env*.8;
     env=F*up+(1.-F)*(1.-F)*transmitted;
   }
   gl_FragColor=vec4(factor*env,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }
`;
export function metalSurface() {
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      sky: { value: null },
      loaded: { value: false },
      flipY: { value: 1 },
      film: { value: 3 },
      heading: { value: -0.32 },
      centre: { value: new T.Vector2() },
      pads: { value: true },
      bare: { value: false },
    },
  });
}

export async function probe(signal: AbortSignal) {
  const url = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/optics/artist_workshop_2k.hdr";
  const r = await fetch(url, { signal });
  if (!r.ok) throw Error("Environment map unavailable");
  const h = new HDRLoader().setDataType(T.HalfFloatType).parse(await r.arrayBuffer());
  const texture = new T.DataTexture(h.data, h.width, h.height, T.RGBAFormat, T.HalfFloatType);
  texture.colorSpace = T.LinearSRGBColorSpace;
  texture.flipY = true;
  texture.wrapS = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipMapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function reflection(target: T.WebGLRenderTarget) {
  return new T.ShaderMaterial({
    uniforms: { image: { value: target.texture }, size: { value: new T.Vector2() } },
    transparent: true,
    depthWrite: false,
    vertexShader,
    fragmentShader: `
    uniform sampler2D image;
    uniform vec2 size;
    ${glass}
    void main() {
      float g=clamp(viewMatrix[1][2],0.,1.);
      gl_FragColor=vec4(texture2D(image,gl_FragCoord.xy/size).rgb,glassR(g));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
   `,
  });
}
