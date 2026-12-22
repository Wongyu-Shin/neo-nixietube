import * as T from "three";
import backing from "../gallium/flare.json";
import pulse from "../gallium/pulse-light.json";
import patch from "../gallium/patch-light.json";
import shapes from "../gallium/profiles.json";
import type { Setting } from "./engine";

// The metal intersects the volume box. Stop a ray on its actual axisymmetric
// surface, even when the near face of the box is in front of the drop.
function radii() {
  const { points, height, diameter } = shapes.shapes[1];
  const samples = new Uint8Array(256);
  const radius = diameter / 2;
  let j = points.length - 1;
  for (let i = 0; i < 256; i++) {
    const h = ((i + 0.5) * height) / 256;
    while (j > 1 && points[j - 1][1] < h) j--;
    const [r, z] = points[j],
      [rr, zz] = points[j - 1];
    samples[i] = Math.round((255 * (r + ((rr - r) * (h - z)) / (zz - z))) / radius);
  }
  const solid = new T.DataTexture(samples, 256, 1, T.RedFormat);
  solid.magFilter = solid.minFilter = T.LinearFilter;
  solid.needsUpdate = true;
  return { solid, radius, height };
}

export function wakeLayer(buffer: ArrayBuffer, moving = false, transient = false) {
  const sources = transient ? pulse : moving ? patch : backing;
  const width = moving ? 110 : 80;
  const depth = sources.reduce((n, item) => n + item.depth, 0);
  if (buffer.byteLength !== width * 60 * 2 * depth) throw Error("volume");
  const tex = new T.Data3DTexture(new Uint8Array(buffer), width, 60, depth);
  tex.format = T.RGFormat;
  tex.type = T.UnsignedByteType;
  tex.unpackAlignment = 1;
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  const { solid, radius, height } = radii();
  const origin = new T.Vector3(),
    size = new T.Vector3(),
    range = new T.Vector3();
  const uniforms = {
    field: { value: tex },
    dropX: { value: 0 },
    exposure: { value: transient ? pulse[0].gain : moving ? 0.00037 : 0.00055 },
    surface: { value: solid },
    origin: { value: origin },
    size: { value: size },
    levels: { value: range },
    profile: { value: new T.Vector2(radius, height) },
    atlas: { value: depth },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
   varying vec3 startAt;
   uniform vec3 size;
   void main() {
     startAt=position*size;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
    fragmentShader: `
    uniform highp sampler3D field;
    uniform sampler2D surface;
    uniform vec3 size,origin,levels;
    uniform vec2 profile;
    uniform float atlas,dropX,exposure;
    varying vec3 startAt;
    void main(){
     vec3 dir=normalize(origin+startAt-cameraPosition);
     vec3 limit=mix(-.5*size,.5*size,step(0.,dir));
     vec3 delta=(limit-startAt)/(dir+vec3(1e-9));
     float stepMm=max(0.,min(delta.x,min(delta.y,delta.z)))/60.;
     vec2 total=vec2(0.);
     for(int k=0;k<60;k++){
       vec3 p=startAt+(float(k)+.5)*stepMm*dir;
       vec3 v=p+origin;
       if(v.y>=0. && v.y<=profile.y && length(v.xz-vec2(dropX,0.))<=profile.x*texture(surface,vec2(v.y/profile.y,.5)).r)break;
       vec3 uv=.5+p/size;
       float z=(levels.x+clamp(uv.y*levels.y,.5,levels.y-.5))/atlas;
       vec2 f=texture(field,vec3(uv.x,1.-uv.z,z)).rg;
       total+=f*f;
     }
     gl_FragColor=vec4(total*levels.z*stepMm*exposure,0.,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), material);
  mesh.name = "Neon 3p distribution";
  mesh.renderOrder = 3;
  return {
    mesh,
    set(s: Setting) {
      mesh.visible = s.side !== "off" && s.expanded === 0;
      if (!mesh.visible) return;
      const item = transient
        ? pulse[s.tick ?? 5]
        : moving
          ? patch.find((p) => p.x === s.x && p.p === s.torr)
          : backing[(s.far ? 2 : 0) + (s.side === "under" ? 1 : 0)];
      if (!item) throw Error("Missing transport run");
      uniforms.dropX.value = moving ? s.x : 0;
      const [x, y, h] = item.extent;
      origin.set(item.lower[0] + x / 2, s.side === "under" ? -0.15 - h / 2 : h / 2, -item.lower[1] - y / 2);
      size.set(x, h, y);
      range.set(item.offset, item.depth, item.scale);
      mesh.position.copy(origin);
      mesh.scale.copy(size);
    },
    dispose() {
      mesh.geometry.dispose();
      tex.dispose();
      solid.dispose();
      material.dispose();
    },
  };
}
