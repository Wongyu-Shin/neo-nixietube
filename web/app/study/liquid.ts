import * as T from "three";
import { surface, indices, vertexCount } from "./loft";
import data from "../prism/bubble.json";
import type { Setting, Kind } from "./engine";
const vertexShader = `
 varying vec3 where,up,center;
 void main() {
    vec4 p=modelMatrix*vec4(position,1.);
    where=p.xyz;
    center=modelMatrix[3].xyz;
    up=normalize(transpose(inverse(mat3(modelMatrix)))*normal);
    gl_Position=projectionMatrix*viewMatrix*p;
 }
`;

// Unpolarised Fresnel reflectance of an absorbing medium (n + i k).
// RGB values use the same 630/550/460 nm Drude proxy as the offline model.
const alloy = `
 varying vec3 where,up,center;
 uniform float strips,exposure,electrode,heading,depth,separated,showPads,twins;
 uniform float bath;
 uniform bool hasSky, drum, cup, lidOn, jar, lowerRings, shutter, cassette;
 uniform sampler2D studio;
 vec3 reflectedRoom(vec3 r) {
    // Signed latitude and azimuth in Three's +Y-up coordinate system.
    float u=atan(r.z,r.x)*.15915494309+.5+heading*.15915494309;
    float v=asin(clamp(r.y,-1.,1.))*.318309886+.5;
    vec2 grad=vec2(length(dFdx(r)),length(dFdy(r)));
    float lod=log2(max(2.4, max(grad.x,grad.y)*325.95));
    return hasSky ? max(vec3(0.),textureLod(studio,vec2(u,v),lod).rgb) : vec3(.14,.16,.18);
 }
 // Unpolarised Fresnel reflection from air onto glass. The ray that
 // passes through the slab emerges parallel, with a lateral offset.
 float dielectric(float c) {
    float n=1.5255, t=sqrt(n*n-1.+c*c);
    float p=(n*n*c-t)/(n*n*c+t),s=(c-t)/(c+t);
    return .5*(p*p+s*s);
 }
 vec3 reflection(float c){
    vec3 n=vec3(1.583936,1.253868,.914204),k=vec3(6.169122,5.473805,4.640827);
    if(drum || cup || jar || lidOn){n/=bath;k/=bath;}
    float s=1.-c*c;
    vec3 t=n*n-k*k-s;
    vec3 ab=sqrt(t*t+4.*n*n*k*k);
    vec3 a=sqrt(max(.5*(ab+t),vec3(0.)));
    vec3 rs=(ab+c*c-2.*a*c)/(ab+c*c+2.*a*c);
    vec3 rp=rs*(ab*c*c+s*s-2.*a*c*s)/(ab*c*c+s*s+2.*a*c*s);
    return .5*(rs+rp);
 }
 float band(float x,float w,float softness){
    float d=min(w*.95,softness);
    return 1.-smoothstep(w-d,w+d,abs(x));
 }
 // Interval of a ray inside a finite cylinder. The two radii let a ray
 // in glass find the next oil interface, even after bouncing off copper.
 vec2 jarInterval(vec3 p,vec3 d,float radius,float halfHeight){
    float a=max(1e-12,dot(d.xz,d.xz));
    float b=dot(p.xz,d.xz);
    float discr=b*b+a*(radius*radius-dot(p.xz,p.xz));
    if(discr<0.)return vec2(1e8,-1e8);
    vec2 ends=(-b+vec2(-1.,1.)*sqrt(discr))/a;
    vec2 caps=(vec2(-halfHeight,halfHeight)-sign(d.y)*p.y)/max(abs(d.y),1e-8);
    return vec2(max(ends.x,caps.x),min(ends.y,caps.y));
 }
 vec2 slabInterval(vec3 p,vec3 d,vec3 halfSize){
    vec3 inv=1./max(abs(d),vec3(1e-8));
    vec3 t=-sign(d)*p;
    vec3 low=(t-halfSize)*inv, high=(t+halfSize)*inv;
    return vec2(max(low.x,max(low.y,low.z)),min(high.x,min(high.y,high.z)));
 }
 vec3 fromCell(vec3 source,vec3 dir){
    vec3 p=source-vec3(0,cassette?5.8:shutter?6.5:4.5,0),l=vec3(0),gain=vec3(1);
    bool inside=true;
    for(int i=0;i<14;i++){
      vec2 oil=lidOn?slabInterval(p,dir,vec3(10.,4.5,7.)):jarInterval(p,dir,10.,4.5);
      vec2 glass=lidOn?slabInterval(p,dir,vec3(12.,6.5,9.)):shutter?jarInterval(p-vec3(0.,.5,0.),dir,12.,6.):jarInterval(p,dir,12.,6.5);
      bool back=!inside && oil.x>.00001 && oil.x<oil.y && oil.x<glass.y;
      bool outFace=!(inside||back);
      float stepLength=inside?oil.y:back?oil.x:glass.y;
      p+=dir*max(stepLength,0.);
      bool under=shutter && outFace && p.y<0.;
      bool endFace=abs(abs(p.y)-(outFace?(under?5.5:6.5):4.5))<.0002;
      vec3 axis=endFace?vec3(0.,sign(p.y),0.):normalize(vec3(p.x,0.,p.z));
      if(lidOn && !endFace) {
        axis=abs(abs(p.x)-(outFace?12.:10.))<.0002?vec3(sign(p.x),0.,0.):vec3(0.,0.,sign(p.z));
      }
      vec3 norm=back?axis:-axis;
      vec3 bounce=reflect(dir,norm);
      if(outFace && endFace){
        if(lidOn){
          // A narrow air gap sits between the glass and the lacquer.
          vec3 ray=refract(dir,norm,1.515);
          if(dot(ray,ray)>.5) {
            float ci=abs(dir.y),ct=abs(ray.y);
            float rs=(1.515*ci-ct)/(1.515*ci+ct),rp=(ci-1.515*ct)/(ci+1.515*ct);
            float F=.5*(rs*rs+rp*rp);
            l+=gain*(1.-F)*vec3(.026,.034,.043);
            gain*=F+(1.-F)*(1.-F)*.055;
          }
          dir=bounce;
          p+=dir*.00002;
          continue;
        }
        float radius=length(p.xz);
        float metalPad=shutter?1.:band(radius,9.,.024);
        if(under){
          // A specular round trip across the dry gap. Follow the
          // transmitted branch except on total internal reflection.
          vec3 ray=refract(dir,norm,1.515);
          if(dot(ray,ray)>.5) {
            vec2 slope=ray.xz/max(1.e-5,-ray.y);
            vec2 xy=p.xz+.45*slope;
            bool covered=xy.x>=-15.+depth && xy.x<=26.+depth && abs(xy.y)<=17.6;
            float pad=length(p.xz+slope*(cassette?.30:1.));
            vec3 finish=covered?vec3(.51,.53,.54):pad<14.?vec3(.92,.70,.36):vec3(.04);
            float ci=-dir.y,ct=-ray.y;
            float rs=(1.515*ci-ct)/(1.515*ci+ct),rp=(ci-1.515*ct)/(ci+1.515*ct);
            float T=1.-.5*(rs*rs+rp*rp);
            gain*=finish*T*T;
            p.xz+=slope*(cassette?.6:covered?.9:2.);
            if(length(p.xz)>12.) break;
          }
          dir=bounce;
          p+=dir*.00002;
          continue;
        }
        if(lowerRings){
          metalPad=p.y>.0?0.:clamp(band(radius,1.25,.02)+band(radius-2.1,.75,.02)+band(radius-3.95,1.,.02),0.,1.);
        }
        vec3 tint=mix(vec3(.48,.53,.57),vec3(.91,.43,.18),metalPad);
        gain*=tint;
        l+=gain*.075;
        dir=bounce;
      }else{
        float ratio=inside?bath/1.515:back?1.515/bath:1.515;
        float ci=max(.00001,-dot(dir,norm));
        vec3 beyond=refract(dir,norm,ratio);
        if(dot(beyond,beyond)>.5){
          float ct=max(.00001,-dot(beyond,norm));
          float rs=(ratio*ci-ct)/(ratio*ci+ct),rp=(ci-ratio*ct)/(ci+ratio*ct);
          float F=.5*(rs*rs+rp*rp);
          if(outFace){
            vec3 studioLight=reflectedRoom(beyond);
            vec3 target=sign(beyond.x)*vec3(17.,0.,0.);
            float tx=(target.x-p.x)*sign(beyond.x)/max(abs(beyond.x),.00001);
            vec3 beam=p+tx*beyond;
            float shine=step(0.,tx)*band(beam.z-3.,1.7,.35)*band(beam.y-4.,17.,1.2);
            studioLight+=shine*(beyond.x>0.?vec3(3.3,5.2,7.8):vec3(7.4,4.4,2.3));
            if(lidOn){
              float stripe=step(0.,tx)*band(beam.z-(beyond.x>0.?11.:19.),beyond.x>0.?.75:1.3,.34)*band(beam.y-3.,18.,1.);
              studioLight=.68*reflectedRoom(beyond)+stripe*(beyond.x>0.?vec3(5.,9.,12.):vec3(14.,7.6,2.8));
              if(beyond.z<-.3)studioLight*=.065;
            }
            l+=gain*(1.-F)*studioLight;
            gain*=F;
            dir=bounce;
          }else{
            dir=beyond;
            inside=!inside;
            gain*=1.-F;
          }
        }else dir=bounce;
      }
      if(max(gain.x,max(gain.y,gain.z))<.004)break;
      p+=dir*.00002;
    }
    return l+gain*vec3(.21,.23,.25);
 }
 float top(vec3 ray,vec3 box,vec2 hw,float blur){
    if(ray.y<1e-5)return 0.;
    float t=(box.y-where.y)/ray.y;
    vec2 p=where.xz+ray.xz*t-box.xz;
    return step(0.,t)*band(p.x,hw.x,blur)*band(p.y,hw.y,blur);
 }
 void main(){
    vec3 n=normalize(up);
    vec3 eye=normalize(cameraPosition-where);
    vec3 r=reflect(-eye,n);
    vec3 sky=reflectedRoom(vec3(r.x,abs(r.y),r.z));
    vec3 l=vec3(.017,.02,.025);
    if(r.y<-.0001){
      float c=-r.y;
      float glass=1./sqrt(1.5255*1.5255-1.+c*c);
      vec2 hit=where.xz+r.xz*where.y/c;
      float inside=band(hit.x,electrode>1.5?14.9:26.,.48)*band(hit.y,13.,.38);
      vec2 q=where.xz+r.xz*(max(0.,where.y+depth+10.*separated)/c+glass);
      float copper;
      if(electrode>1.5) {
        copper=min(1.,band(q.x+5.,3.,.23)+band(q.x-1.4,3.,.23)+band(q.x-7.8,3.,.23))*band(q.y,6.,.20);
      }else{
        copper=band(abs(q.x)-2.75,2.25,.24)*band(q.y,3.,.2);
      }
      float F=dielectric(c);
      vec3 base=vec3(.048,.056,.066)+vec3(.34,.16,.049)*copper*step(.5,electrode)*showPads;
      vec3 window=sky*(F+.35*F*(1.-F)*(1.-F))+base*(1.-F)*(1.-F);
      l+=mix(.47*sky,window,inside);
    }else{
      l+=sky;
      if(twins>.5){
        l*=.53;
        l+=vec3(1.6,2.6,4.)*top(r,vec3(-8,46,-13),vec2(2.1,19),.45);
        l+=vec3(3.9,1.9,.43)*top(r,vec3(8,46,-13),vec2(1.9,20),.42);
        l+=vec3(.72,1.,1.2)*top(r,vec3(-18,26,-23),vec2(1.4,19),.23);
        l+=vec3(3.5,2.8,1.7)*top(r,vec3(-7,34,-30),vec2(16,1.5),.36);
      }
      l+=vec3(.7,.79,.94)*top(r,vec3(0,51,-37),vec2(44,10),2.);
      l+=vec3(.47,.53,.68)*top(r,vec3(-37,30,12),vec2(5,27),2.);
      l+=vec3(1.,.90,.76)*top(r,vec3(28,18,22),vec2(12,2),1.5);
      l+=vec3(8.,11.,14.)*top(r,vec3(0,10.81,-9.65),vec2(27.5,.325),.215)*strips;
      l+=vec3(14.,6.,2.5)*top(r,vec3(0,10.81,9.65),vec2(27.5,.325),.215)*strips;
    }
    if(drum){
      // In a section through the assembled cartridge, find the nearest
      // of the window, diaphragm and cylindrical side, then refract out.
      float A=max(dot(r.xy,r.xy),1e-7),B=dot(where.xy,r.xy);
      float side=(sqrt(max(0.,B*B+A*(576.-dot(where.xy,where.xy))))-B)/A;
      float cap=(13.-sign(r.z)*where.z)/max(abs(r.z),1e-6);
      vec3 hit=where+r*min(cap,side);
      vec3 norm=cap<side ? vec3(0.,0.,sign(r.z)):vec3(normalize(hit.xy),0.);
      vec3 outgoing=refract(r,-norm,bath);
      bool blocked=cap<side ? r.z<0. : abs(hit.z)>10.5;
      l=vec3(.011,.05,.082);
      if(!blocked && dot(outgoing,outgoing)>.5){
        l=.56*reflectedRoom(outgoing);
        float beam=band(outgoing.z,.19,.028)*band(outgoing.y,.55,.08);
        l+=beam*(outgoing.x>0.?vec3(2.7,4.,4.65):vec3(4.7,3.3,2.2));
        l+=vec3(2.6,2.55,2.3)*top(outgoing,vec3(0,95.,0.),vec2(47.,14.),2.);
      }
      if(separated>.001 || showPads<.5) l=reflectedRoom(r);
    }
    if(cup){
      // A 20 mm square oil bath. A parallel wall returns the same external
      // direction as oil to air. Track the reflected fraction to the next face.
      vec3 pos=where-vec3(0.,4.5,0.);
      vec3 dir=r;
      float throughput=1.;
      l=vec3(0.);
      for(int hit=0;hit<7;hit++){
        vec3 unit=sign(dir);
        vec3 times=(vec3(10.,4.5,10.)-unit*pos)/max(abs(dir),vec3(1e-6));
        vec3 axis=times.x<min(times.y,times.z)?vec3(unit.x,0.,0.):
          times.y<times.z?vec3(0.,unit.y,0.):vec3(0.,0.,unit.z);
        pos+=dir*min(times.x,min(times.y,times.z));
        float ci=abs(dot(dir,axis));
        float ct=sqrt(max(0.,1.-bath*bath*(1.-ci*ci)));
        float rs=(bath*ci-ct)/(bath*ci+ct);
        float rp=(ci-bath*ct)/(ci+bath*ct);
        float f=.5*(rs*rs+rp*rp);
        if(ct>0.){
          vec3 ray=refract(dir,-axis,bath);
          vec3 outLight=.94*reflectedRoom(ray);
          if(axis.z<-.5)outLight=vec3(.032,.036,.042)*(.95+.07*pos.y);
          if(axis.y<-.5){
            float ao=1.-.83*exp(-.18*dot(pos.xz,pos.xz));
            outLight=ao*(vec3(.115,.147,.165)+.32*reflectedRoom(vec3(ray.x,-ray.y,ray.z)));
          } else if(axis.z>-.5){
            vec3 source=pos+vec3(0.,4.5,0.);
            float tx=(sign(ray.x)*16.5-source.x)/max(abs(ray.x),.00001)*sign(ray.x);
            vec3 beam=source+tx*ray;
            float span=band(beam.z-6.,1.36,.29)*band(beam.y-12.,17.,1.);
            outLight+=span*(ray.x>0.?vec3(4.4,6.8,9.):vec3(10.,6.7,3.));
            outLight+=vec3(4.6,4.55,4.4)*top(ray,vec3(0,25.,-13.),vec2(11.5,6.5),.65);
          }
          l+=outLight*(1.-f)*throughput;
        }
        throughput*=f*.975;
        if(throughput<.005)break;
        dir=reflect(dir,axis);
      }
      l+=throughput*vec3(.057,.068,.079);
      if(separated>.001 || showPads<.5) l=reflectedRoom(r);
    }
    if(jar || lidOn){
      l=(separated>.001 || showPads<.5)?reflectedRoom(r):fromCell(where,r);
    }
    if(electrode>2.5){
      // First hit of the reflected ray with the floor or the concentric glass.
      // Only the static reference geometry casts these highlights.
      l=sky + vec3(.028);
      float b=dot(where.xz,r.xz), a=max(1.e-7,dot(r.xz,r.xz));
      float t=(-b+sqrt(max(0.,b*b+a*(16.-dot(where.xz,where.xz)))))/a;
      vec3 hit=where+r*t;
      float height=hit.y;
      if(height>=0. && height<=37. && showPads>.5 && separated<.001){
        vec3 axis=normalize(vec3(hit.x,0.,hit.z));
        vec3 glassRay=refract(r,-axis,1./1.5255);
        float A=max(1.e-6,dot(glassRay.xz,glassRay.xz)),B=dot(hit.xz,glassRay.xz);
        float end=height+glassRay.y*(sqrt(B*B+9.*A)-B)/A;
        float gold=electrode>3.5 ? band(end-8.925,4.925,.08)+band(end-18.925,4.775,.08) : band(end-5.85,1.85,.08)+band(end-10.85,2.85,.08)+band(end-18.85,4.85,.08);
        l=mix(l,vec3(1.,.64,.23)*(.285+sky*.45),clamp(gold,0.,1.));
      }else if(height<0. && r.y<-.0001 && separated<.001){
        float rr=length(where.xz+r.xz*(where.y/-r.y+1./sqrt(1.5255*1.5255-1.+r.y*r.y)));
        float inside=band(rr,1.9,.045)+band(rr-3.525,1.325,.05);
        if(electrode>4.5){
          float d=length(where.xz+r.xz*((where.y+3.)/-r.y+1./sqrt(1.5255*1.5255-1.+r.y*r.y)));
          float au=band(d,2.3,.045)+band(d-3.575,1.075,.045)+band(d-7.675,2.825,.045);
          l*=mix(vec3(.19,.146,.102),vec3(.95,.68,.32),au);
        }else l*=electrode>3.5 ? vec3(.32,.34,.42) : .35+inside*vec3(.8,.48,.18);
      }
      l+=vec3(1.,.83,.63)*top(r,vec3(-6,12.,16),vec2(.7,12),.4);
      l+=vec3(.76,.89,1.)*top(r,vec3(8,30.,30.),vec2(1.5,24),.6);
    }
    gl_FragColor=vec4(exposure*l*reflection(clamp(dot(eye,n),0.,1.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
 }
`;

export function polished(kind: Kind, sky?: T.DataTexture) {
  const diagnostic = kind === "reader";
  const dark = kind === "flare" || kind === "patch" || kind === "pulse";
  return new T.ShaderMaterial({
    uniforms: {
      electrode: {
        value:
          kind === "annular"
            ? 5
            : kind === "sleeve"
              ? 4
              : kind === "bounce"
                ? 3
                : diagnostic
                  ? 2
                  : kind === "gallium"
                    ? 1
                    : 0,
      },
      twins: { value: kind === "split" ? 1 : 0 },
      strips: { value: kind === "gallium" ? 1 : 0 },
      exposure: { value: dark ? 0.52 : diagnostic ? 0.96 : 1.1 },
      studio: { value: sky ?? null },
      hasSky: { value: !!sky },
      drum: { value: kind === "orbit" || kind === "orbitpair" || kind === "oildrum" },
      cup: {value:kind === "settled"},
      lidOn: {value:kind === "turn" || kind === "transit"},
      jar: {value:kind === "through" || kind === "memory" || kind === "vane" || kind==="quiet" || kind==="coin"},
      shutter: {value:kind === "vane" || kind==="quiet" || kind==="coin"},
      cassette:{value:kind==="quiet" || kind==="coin"},
      lowerRings: {value:kind === "memory"},
      bath: {value:kind === "turn" || kind === "transit" || kind === "oildrum" || kind === "settled" || kind === "through" || kind === "memory" || kind === "vane" || kind==="quiet" || kind==="coin"?1.403:1.47},
      heading: {
        value:
          ((kind === "bounce" || kind === "sleeve" || kind === "annular"
            ? 57
            : diagnostic
              ? 36
              : kind === "split"
                ? 143
                : kind === "bridge" || kind === "rings" || kind === "board"
                  ? 63
                  : 87) *
            Math.PI) /
          180,
      },
      depth: { value: diagnostic ? 5 : 0 },
      separated: { value: 0 },
      showPads: { value: 1 },
    },
    vertexShader,
    fragmentShader: alloy,
  });
}

export function molten(buffer: ArrayBuffer, material: T.ShaderMaterial) {
  const data = new Uint16Array(buffer);
  const geo = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(3 * vertexCount), 3);
  positions.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", positions);
  geo.setIndex(new T.BufferAttribute(indices(), 1));
  const mesh = new T.Mesh(geo, material);
  let last = -1;
  return {
    mesh,
    set(s: Setting) {
      mesh.visible = s.fusion >= 0;
      if (mesh.visible && s.fusion !== last) {
        surface(data, s.fusion, positions.array as Float32Array);
        positions.needsUpdate = true;
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
        last = s.fusion;
      }
      material.uniforms.strips.value = s.isolate || s.expanded ? 0 : 1;
      mesh.position.set(s.x, 0.001, 0);
    },
    dispose() {
      geo.dispose();
    },
  };
}
// Virtual observer in glycerol. Outgoing rays meet the liquid/air boundary
// of a square cell, including up to five total internal reflections.
// The PET slab and polarisation history are included only in the offline study.
const gas = `
 varying vec3 where,up,center;
 uniform float tone[50];
 uniform float gap;
 const float n=1.4746;
 float fresnel(float c,float eta){
    float s=eta*eta*max(0.,1.-c*c);
    if(s>=1.)return 1.;
    float t=sqrt(1.-s);
    float a=(eta*c-t)/(eta*c+t);
    float b=(c-eta*t)/(c+eta*t);
    return .5*(a*a+b*b);
 }
 float sampleCard(vec3 p,vec3 d){
   vec2 end=sign(d.xz)*vec2(25.+gap,25.);
   vec2 dist=(end-p.xz)/(d.xz+vec2(1.e-8));
   if(abs(d.x)<1.e-7)dist.x=1.e8;
   if(abs(d.z)<1.e-7)dist.y=1.e8;
   vec3 hit=p+d*min(dist.x,dist.y);
   if(hit.y<0.||hit.y>90.)return .15;
   if(dist.x>dist.y)return hit.z>0.&&abs(hit.x)<12.+gap?.15:.035;
   int k=int(floor((25.-hit.z+.3*(hit.y-40.))/2.));
   if(k<0||k>=25)return .035;
   return .035+.885*tone[k+(hit.x>0.?25:0)];
 }
 float source(vec3 p,vec3 d){
   float energy=1.,power=0.;
   for(int i=0;i<6;i++){
     vec3 vmax=mix(vec3(-16.75,0.,-16.75),vec3(16.75,80.,16.75),step(0.,d));
     vec3 time=(vmax-p)/(d+vec3(1.e-8));
     if(abs(d.x)<1.e-7)time.x=1.e8;
     if(abs(d.y)<1.e-7)time.y=1.e8;
     if(abs(d.z)<1.e-7)time.z=1.e8;
     float t=min(min(time.x,time.y),time.z);
     p+=d*t;
     if(time.y<=t){ power+=.15*energy;break; }
     vec3 face=time.x<time.z?vec3(-sign(d.x),0.,0.):vec3(0.,0.,-sign(d.z));
     float f=fresnel(clamp(-dot(face,d),0.,1.),n);
     if(f<1.)power+=energy*(1.-f)*sampleCard(p,refract(d,face,n));
     energy*=f;
     if(energy<.001)break;
     d=reflect(d,face);
   }
   return power;
 }
 void main(){
    vec3 N=normalize(where-center);
    vec3 d=normalize(where-cameraPosition);
    float kr=fresnel(clamp(-dot(d,N),0.,1.),n);
    float l=source(where,reflect(d,N))*kr;
    if(kr<.99999){
       vec3 v=refract(d,N,n);
       vec3 q=where-2.*dot(where-center,v)*v;
       vec3 inward=normalize(center-q);
       vec3 back=refract(v,inward,1./n);
       l+=source(q,back)*(1.-kr)*(1.-kr);
       v=reflect(v,inward);
       q-=2.*dot(q-center,v)*v;
       l+=source(q,refract(v,normalize(center-q),1./n))*(1.-kr)*(1.-kr)*kr;
    }
    gl_FragColor=vec4(vec3(1.,.99,.965)*l*3.2,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
 }
`;
export function airBoundary() {
  return new T.ShaderMaterial({
    uniforms: { tone: { value: data.levels }, gap: { value: 0 } },
    vertexShader,
    fragmentShader: gas,
    side: T.BackSide,
  });
}
