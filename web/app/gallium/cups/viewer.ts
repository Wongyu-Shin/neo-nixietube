import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { metalSurface, probe } from "../peel/mirror";
import { aim, belt, shift, visible, type Pose } from "./geometry";
import pack from "./pack.json";
export type Rig = { update: (p: Pose) => void; dispose: () => void; zoom: (factor: number) => void };
export async function init(
  host: HTMLDivElement,
  files: ArrayBuffer[],
  signal: AbortSignal,
  failed: () => void,
): Promise<Rig | undefined> {
  const assets = await Promise.all(files.map((b) => new GLTFLoader().parseAsync(b, "")));
  if (signal.aborted) return;
  const r = new T.WebGLRenderer({ alpha: true, antialias: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.06;
  const el = r.domElement;
  el.setAttribute("aria-label", "두 감지관, 수직 가이드와 왕복하는 유리판과 액체금속으로 구성된 장치");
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
  scene.background = new T.Color(0x142631);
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
  const solid = new T.Group();
  const cuts = new Set<string>();
  const items: { key: string; mesh: T.Mesh; slice: boolean }[] = [];
  const colors = new Map<string, T.Material>();
  function coating(g: string) {
    if (g === "drop") return optical;
    if (g === "tube")
      return new T.MeshPhysicalMaterial({
        ior: 1.46,
        transmission: 0.96,
        thickness: 0.68,
        color: 0xedfcff,
        roughness: 0.051,
        metalness: 0,
        attenuationColor: 0xa9d7ed,
        attenuationDistance: 2.2,
      });
    const metallic = ["shield", "gold", "wire", "clamp", "hub", "shank"].includes(g);
    return new T.MeshStandardMaterial({
      color: palette[g],
      metalness: metallic ? 0.82 : g.startsWith("channel") ? 0.53 : 0.17,
      roughness: metallic ? 0.26 : g === "belt" ? 0.71 : 0.38,
    });
  }
  for (const [i, a] of assets.entries()) {
    a.scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const key = obj.name,
        g = groups[key];
      if (!g) throw Error("알 수 없는 부품입니다.");
      if (i) cuts.add(key);
      materials.add(obj.material);
      meshes.add(obj.geometry);
      if (!colors.has(g)) colors.set(g, coating(g));
      obj.material = colors.get(g)!;
      materials.add(obj.material);
      // All triangles stay in the measured coordinate frame. Rebuild corner
      // normals so that the cut surfaces and the curved shells remain distinct.
      // The normal builder uses a 0.01-coordinate hash. Express the
      // model in mm first so a whole droplet never falls in one bucket.
      obj.geometry.scale(1000, 1000, 1000);
      obj.geometry = toCreasedNormals(obj.geometry, 0.56);
      meshes.add(obj.geometry);
      items.push({ mesh: obj, key, slice: i === 1 });
    });
    solid.add(a.scene);
  }
  scene.add(solid);
  const tickMat = new T.MeshStandardMaterial({ color: 0xffefa7, emissive: 0x332311 });
  materials.add(tickMat);
  const head = new T.BoxGeometry(0.88, 2.65, 0.12),
    tick = new T.SphereGeometry(0.43, 12, 8);
  meshes.add(head);
  meshes.add(tick);
  const ticks = Array.from({ length: 40 }, () => new T.Mesh(tick, tickMat));
  const pins = [new T.Mesh(head, tickMat), new T.Mesh(head, tickMat)];
  scene.add(...ticks, ...pins);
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
  function update(p: Pose) {
    const reset = !state || state.mode !== p.mode || p.reset !== state.reset;
    const dir = reset
      ? new T.Vector3()
          .fromArray(
            [
              [0, 0, 1],
              [0.32, 0.23, 1],
              [1, 0, 0.12],
              [0.14, 1, 0.1],
              [-0.31, -0.05, -1],
            ][p.angle],
          )
          .normalize()
      : cam.position.clone().sub(ctl.target).normalize();
    if (reset) cam.zoom = 1;
    state = p;
    for (const { key, mesh, slice } of items) {
      mesh.visible = visible(p, key) && slice === (p.cut && cuts.has(key));
      mesh.position.set(...shift(p, key));
    }
    const mark = (p.mode === "rig" || p.mode === "drive") && p.indicate;
    for (const [i, item] of ticks.entries()) {
      const [x, y] = belt(i * 20 + p.pos);
      item.visible = mark && Math.abs(y) < 180;
      item.position.set(x, y, -19.9);
    }
    for (const [i, item] of pins.entries()) {
      const a = p.pos / pack.radius;
      item.visible = mark;
      item.rotation.z = -a;
      item.position.set(pack.belt + 5 * Math.sin(a), pack.z * (2 * i - 1) + 5 * Math.cos(a), -18.92);
    }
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
