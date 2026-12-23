import * as T from "three";
import displays from "../planar/comb-light.json";

// Coordinates in mm, relative to the centre of the selected numeral.
// March only through gas. The rear sheet is opaque in the assembled view.
const vertexShader = `
varying vec3 start;
void main(){
  start=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const fragmentShader = `
uniform highp sampler3D light;
uniform sampler2D masks;
uniform float digit, peak;
uniform vec3 origin,tint;
varying vec3 start;
void main(){
  vec3 ray=normalize(origin+start-cameraPosition);
  vec3 halfSize=vec3(14.4,9.,.95);
  vec3 farFace=mix(-halfSize,halfSize,step(vec3(0.),ray));
  vec3 steps=(farFace-start)/(ray+vec3(1e-8));
  float len=max(0.,min(steps.x,min(steps.y,steps.z)));
  float count=clamp(ceil(len/.05),2.,160.);
  float ds=len/count;
  float total=0.;
  for(int i=0;i<160;i++){
    if(float(i)>=count)break;
    vec3 local=start+(float(i)+.5)*ds*ray;
    vec3 pos=origin+local;
    vec2 st=pos.xy/vec2(50.,44.)+.5;
    if(any(lessThan(st,vec2(0.)))||any(greaterThan(st,vec2(1.))))continue;
    float bits=floor(texture2D(masks,st).r*255.+.5);
    if (pos.z>=-.2 && pos.z<=0. && mod(bits,2.)>.5)break;
    if (pos.z>=.3 && pos.z<=.4 && bits>1.5)break;
    vec3 uv=.5+.5*local/halfSize;
    uv.z=(digit+clamp(uv.z,.5/19.,18.5/19.))*.1;
    float f=texture(light,uv).r;
    total+=f*f;
  }
  gl_FragColor=vec4(peak*total*ds*tint,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function combLayer(buffer: ArrayBuffer) {
  const first = 144 * 90 * 19 * displays.length;
  if (buffer.byteLength !== first + 500 * 440) throw Error("Unexpected neon texture length");
  const light = new T.Data3DTexture(new Uint8Array(buffer, 0, first), 144, 90, 19 * displays.length);
  light.format = T.RedFormat;
  light.magFilter = light.minFilter = T.LinearFilter;
  light.unpackAlignment = 1;
  light.needsUpdate = true;
  const masks = new T.DataTexture(new Uint8Array(buffer, first), 500, 440, T.RedFormat);
  masks.magFilter = masks.minFilter = T.NearestFilter;
  masks.needsUpdate = true;
  const origin = new T.Vector3(),
    tint = new T.Vector3();
  const uniforms = {
    light: { value: light },
    masks: { value: masks },
    origin: { value: origin },
    tint: { value: tint },
    peak: { value: 1 },
    digit: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const mesh = new T.Mesh(new T.BoxGeometry(28.8, 18, 1.9), material);
  mesh.name = "Heated column • neon";
  return {
    mesh,
    set(index: number, expanded: number) {
      const d = displays[index];
      mesh.visible = expanded === 0;
      origin.set(d.center[0], d.center[1], 0.35);
      mesh.position.copy(origin);
      tint.fromArray(d.tint);
      uniforms.peak.value = d.peak;
      uniforms.digit.value = index;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      light.dispose();
      masks.dispose();
    },
  };
}

// Add reflected and emitted radiances in linear space. Tone mapping the
// glow independently exaggerates weak spill on a bright metal stroke.
export function combExposure(renderer: T.WebGLRenderer) {
  const half = renderer.extensions.has("EXT_color_buffer_float");
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: half ? T.HalfFloatType : T.UnsignedByteType,
    samples: Math.min(renderer.capabilities.maxSamples, 2),
    depthBuffer: true,
  });
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const screen = new T.Scene();
  const plane = new T.PlaneGeometry(2, 2);
  const material = new T.MeshBasicMaterial({ map: frame.texture, depthWrite: false, depthTest: false });
  const quad = new T.Mesh(plane, material);
  quad.position.z = -1;
  screen.add(quad);
  const viewport = new T.Vector2();
  return {
    draw(scene: T.Scene, camera: T.PerspectiveCamera) {
      renderer.getDrawingBufferSize(viewport);
      if (viewport.x < 1 || viewport.y < 1) return;
      frame.setSize(viewport.x, viewport.y);
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, ortho);
    },
    dispose() {
      plane.dispose();
      material.dispose();
      frame.dispose();
    },
  };
}
