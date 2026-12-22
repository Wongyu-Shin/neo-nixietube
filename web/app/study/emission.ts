import * as T from "three";
import volume from "../planar/volume.json";

const vertexShader = `
  varying vec3 spot;
  void main(){
    spot=position;
    gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;

// March through a small box immediately above the chosen numeral, stopping
// on its far face. Opaque screen geometry writes depth before this pass.
const fragmentShader = `
  uniform highp sampler3D field;
  uniform float digit, peak;
  uniform vec3 origin,tint;
  varying vec3 spot;
  void main(){
    vec3 r=normalize(spot+origin-cameraPosition);
    vec3 box=vec3(6.,7.2,.75);
    vec3 cap=mix(-box,box,step(0.,r));
    vec3 reach=(cap-spot)/(r+vec3(1e-9));
    float ds=max(0.,min(reach.x,min(reach.y,reach.z)))/36.;
    float sum=0.;
    for(int i=0;i<36;i++){
      vec3 p=.5+.5*(spot+(float(i)+.5)*r*ds)/box;
      p.z=(digit+clamp(1.-p.z,.5/15.,14.5/15.))*.1;
      float f=texture(field,p).r;
      sum+=f*f;
    }
    gl_FragColor=vec4(4.*ds*peak*sum*tint,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function emissionLayer(buffer: ArrayBuffer) {
  if (buffer.byteLength !== 60 * 72 * 15 * volume.length) throw Error("volume texture");
  const texture = new T.Data3DTexture(new Uint8Array(buffer), 60, 72, 15 * volume.length);
  texture.format = T.RedFormat;
  texture.type = T.UnsignedByteType;
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  const origin = new T.Vector3(),
    tint = new T.Vector3();
  const uniforms = {
    origin: { value: origin },
    tint: { value: tint },
    digit: { value: 0 },
    peak: { value: 1 },
    field: { value: texture },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const mesh = new T.Mesh(new T.BoxGeometry(12, 14.4, 1.5), material);
  mesh.name = "Direct 3p emission";
  return {
    mesh,
    set(index: number, expanded: number) {
      const sample = volume[index];
      mesh.visible = expanded === 0;
      origin.set(12 * ((index % 5) - 2), index < 5 ? 8.6 : -8.6, 0.95);
      mesh.position.copy(origin);
      uniforms.digit.value = index;
      uniforms.peak.value = sample.scale;
      tint.fromArray(sample.tint);
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
