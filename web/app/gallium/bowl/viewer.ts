import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { metalSurface, probe } from "../peel/mirror";
import { aim, angles, faces, opticalCenter, part, positions, rest, start, type Pose } from "./geometry";
import shapes from "./shapes.json";
import pack from "./pack.json";
export type Rig = { update: (p: Pose) => void; dispose: () => void; zoom: (factor: number) => void };
export async function init(
  host: HTMLDivElement,
  file: ArrayBuffer,
  signal: AbortSignal,
  failed: () => void,
): Promise<Rig | undefined> {
  const asset = await new GLTFLoader().parseAsync(file, "");
  if (signal.aborted) return;
  const r = new T.WebGLRenderer({ alpha: true, antialias: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.06;
  const el = r.domElement;
  el.setAttribute("aria-label", "회전축이 원의 중심과 어긋난 금속 방울 관찰 장치");
  el.setAttribute("role", "img");
  el.addEventListener("webglcontextlost", failed);
  host.replaceChildren(el);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-5, 5, 5, -5, 0.2, 2200);
  const env = new RoomEnvironment(),
    gen = new T.PMREMGenerator(r),
    room = gen.fromScene(env, 0.035);
  env.dispose();
  gen.dispose();
  scene.background = new T.Color(0x10212b);
  scene.environment = room.texture;
  scene.environmentIntensity = 0.76;
  function light(x: number, y: number, z: number, c: number, intensity: number) {
    const a = new T.DirectionalLight(c, intensity);
    a.position.set(x, y, z);
    scene.add(a);
  }
  light(-3, 4, 2, 0xffd2ac, 2.1);
  light(4, 1, 3, 0xbee8ff, 1.83);
  light(0, -3, -1, 0x74c4ff, 1.2);
  const ctl = new OrbitControls(cam, el);
  ctl.enableDamping = false;
  ctl.enablePan = false;
  ctl.minZoom = 0.35;
  ctl.maxZoom = 16;
  const palette: Record<string, number> = pack.colors;
  const groups: Record<string, string> = pack.parts;
  const materials = new Set<T.Material>(),
    meshes = new Set<T.BufferGeometry>();
  const optical = metalSurface();
  optical.uniforms.bare.value = true;

  const items: { key: string; mesh: T.Mesh }[] = [];
  const colors = new Map<string, T.Material>();
  function coat(g: string) {
    if (g === "window")
      return new T.MeshPhysicalMaterial({
        ior: 1.49,
        transmission: 0.97,
        thickness: 0.7,
        color: 0xf3faff,
        attenuationColor: 0xb3e9ef,
        attenuationDistance: 3,
        roughness: 0.023,
        metalness: 0,
      });
    if (["warm", "cool", "sky"].includes(g))
      return new T.MeshStandardMaterial({ color: palette[g], emissive: palette[g], emissiveIntensity: 1.25 });
    const conductor = ["gold", "band", "mirror", "liner"].includes(g);
    return new T.MeshStandardMaterial({
      color: palette[g],
      metalness: conductor ? 0.93 : g === "barrel" ? 0.42 : 0.13,
      roughness: g === "mirror" ? 0.066 : conductor ? 0.22 : g === "barrel" ? 0.26 : 0.44,
    });
  }
  const pos = new T.BufferAttribute(positions(shapes.forms[rest - start]), 3);
  const fluid = new T.BufferGeometry();
  fluid.setIndex(faces());
  fluid.setAttribute("position", pos);
  fluid.computeVertexNormals();
  const drop = new T.Mesh(fluid, optical);
  meshes.add(fluid);
  materials.add(optical);
  asset.scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const key = o.name,
      g = groups[key];
    if (!g) throw Error("알 수 없는 형상입니다.");
    materials.add(o.material);
    meshes.add(o.geometry);
    if (key === "bead") {
      o.visible = false;
      return;
    }
    if (!colors.has(g)) colors.set(g, coat(g));
    o.material = colors.get(g)!;
    materials.add(o.material);
    o.geometry.scale(1000, 1000, 1000);
    o.geometry = toCreasedNormals(o.geometry, 0.52);
    meshes.add(o.geometry);
    items.push({ key, mesh: o });
  });
  if (items.length !== pack.fixed.length + pack.moving.length)
    throw Error("연구용 조립도의 버전이 달라졌습니다.");
  scene.add(asset.scene, drop);
  let lastFrame = rest;
  let state: Pose | undefined;
  const draw = () => {
    if (!signal.aborted && state) r.render(scene, cam);
  };
  function resize() {
    if (!state || signal.aborted) return;
    const w = host.clientWidth || 350,
      h = host.clientHeight || 255;
    const a = aim(state);
    const span = Math.max(a.h, (a.w * h) / w) / 2;
    cam.left = (-span * w) / h;
    cam.right = -cam.left;
    cam.bottom = -span;
    cam.top = span;
    cam.updateProjectionMatrix();
    if (el.width !== Math.floor(w * r.getPixelRatio()) || el.height !== Math.floor(h * r.getPixelRatio()))
      r.setSize(w, h, false);
    draw();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(host);
  ctl.addEventListener("change", draw);
  let sky: T.Texture | undefined, studio: T.WebGLRenderTarget | undefined;
  probe(signal)
    .then((t) => {
      if (signal.aborted) {
        t.dispose();
        return;
      }
      sky = t;
      optical.uniforms.sky.value = t;
      optical.uniforms.loaded.value = true;
      const bake = new T.PMREMGenerator(r);
      try {
        studio = bake.fromEquirectangular(t);
        scene.environment = studio.texture;
        scene.environmentIntensity = 0.68;
      } finally {
        bake.dispose();
      }
      draw();
    })
    .catch(() => {});

  const pivot = new T.Vector3(0, pack.apex, 0);
  function update(p: Pose) {
    const reset = !state || state.reset !== p.reset || p.mode !== state.mode;
    const dir = reset
      ? new T.Vector3().fromArray(angles[p.camera]).normalize()
      : cam.position.clone().sub(ctl.target).normalize();
    if (reset) cam.zoom = 1;
    state = p;
    const { r, phase, cx, cy } = opticalCenter(p);
    for (const { key, mesh } of items) {
      const { shown, moving, depth } = part(p, key);
      mesh.visible = shown;
      if (!moving) continue;
      mesh.rotation.z = -T.MathUtils.degToRad(r);
      mesh.position.copy(pivot).negate().applyQuaternion(mesh.quaternion).add(pivot);
      mesh.position.z += depth;
    }
    const frame = p.film ? p.i : rest;
    if (frame !== lastFrame) {
      positions(shapes.forms[frame - start], pos.array as Float32Array<ArrayBuffer>);
      pos.needsUpdate = true;
      fluid.computeVertexNormals();
      fluid.computeBoundingSphere();
      lastFrame = frame;
    }
    drop.position.set(cx, cy, part(p, "bead").depth);
    drop.rotation.z = -T.MathUtils.degToRad(phase);
    ctl.target.fromArray(aim(p).where);
    cam.position.copy(ctl.target).addScaledVector(dir, 960);
    ctl.update();
    resize();
  }
  return {
    update,
    zoom(factor: number) {
      cam.zoom = Math.min(16, Math.max(0.35, cam.zoom * factor));
      cam.updateProjectionMatrix();
      draw();
    },
    dispose() {
      watcher.disconnect();
      ctl.dispose();
      el.removeEventListener("webglcontextlost", failed);
      for (const a of materials) a.dispose();
      for (const g of meshes) g.dispose();
      room.dispose();
      studio?.dispose();
      sky?.dispose();
      r.dispose();
      el.remove();
    },
  };
}
