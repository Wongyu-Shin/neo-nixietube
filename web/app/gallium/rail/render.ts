import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import pack from "./pack.json";
import { shift, visibility, type State } from "./view";
export type Engine<V = State> = {
  change: (v: V) => void;
  dispose: () => void;
  zoom: (scale: number) => void;
};
export async function start(
  el: HTMLDivElement,
  source: ArrayBuffer,
  abort: AbortSignal,
  lost: () => void,
): Promise<Engine | undefined> {
  return mount<State>(el, source, abort, lost, {
    pack,
    shift,
    visibility,
    label: "두 지지선, 은빛 방울과 광원 3D 조립도",
  });
}

type Pose = Pick<State, "angle" | "pos" | "wet" | "lift" | "reset"> & { stage: string };
export async function mount<V extends Pose>(
  el: HTMLDivElement,
  source: ArrayBuffer,
  abort: AbortSignal,
  lost: () => void,
  options: {
    pack: { parts: Record<string, string>; colors: Record<string, number> };
    shift: (v: V, key: string, group: string) => number[];
    visibility: (v: V, key: string, group: string) => boolean;
    overlay?: (scene: T.Scene) => { change: (v: V, bounds: T.Box3) => void; dispose: () => void };
    label: string;
  },
): Promise<Engine<V> | undefined> {
  const model = (await new GLTFLoader().parseAsync(source, "")).scene;
  if (abort.aborted) return;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const environment = new RoomEnvironment();
  const gen = new T.PMREMGenerator(renderer),
    target = gen.fromScene(environment, 0.04);
  environment.dispose();
  gen.dispose();
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.65;
  const lamp = new T.DirectionalLight(0xe4f1ff, 1.55);
  lamp.position.set(21, 45, 34);
  scene.add(lamp);
  for (const [x, y, z, color, power] of [
    [-44, 36, 52, 0xffdfb4, 2600],
    [66, 30, -28, 0x9ddaff, 3600],
    [0, -25, 45, 0xffe4cc, 1300],
  ]) {
    const a = new T.PointLight(color, power);
    a.position.set(x, y, z);
    scene.add(a);
  }

  const groups: Record<string, string> = options.pack.parts;
  const colors: Record<string, number> = options.pack.colors;
  const positions: { m: T.Mesh; group: string; key: string }[] = [];
  const materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>();
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const key = node.name;
    const group = groups[key];
    if (!group) throw new Error(key);
    const bead = group === "drop",
      tube = group === "tube",
      glass = group === "window";
    const alpha = glass ? 0.095 : tube ? 0.3 : 1;
    const emit = ["amber", "sky", "jade"].includes(group);
    if (!node.geometry.getAttribute("normal")) node.geometry.computeVertexNormals();
    if (bead) {
      const original = node.geometry;
      const geom = original.index ? original.toNonIndexed() : original;
      const pos = geom.getAttribute("position");
      const rgb = new Float32Array(pos.count * 3).fill(1);
      const marked = new T.Color(0xff8b3d);
      // Only triangles with all three corners on the support cylinder
      // belong to the wet cap. The rendering mesh uses metres, Y up.
      const onWall = (i: number) =>
        Math.abs(Math.hypot(1000 * pos.getY(i), Math.abs(1000 * pos.getZ(i)) - 1.5) - 1) < 0.00002;
      for (let i = 0; i < pos.count; i += 3)
        if (onWall(i) && onWall(i + 1) && onWall(i + 2)) {
          for (let j = i; j < i + 3; j++) marked.toArray(rgb, j * 3);
        }
      geom.setAttribute("color", new T.BufferAttribute(rgb, 3));
      geometries.add(original);
      node.geometry = geom;
    }
    node.geometry.computeBoundingBox();
    materials.add(node.material);
    geometries.add(node.geometry);
    node.material = new T.MeshStandardMaterial({
      flatShading: !(tube || bead || group === "core"),
      color: tube ? 0x709fc7 : group === "core" ? 0x855229 : colors[group],
      metalness: bead ? 0.99 : group === "gold" ? 0.92 : group === "wood" ? 0.08 : 0.26,
      envMapIntensity: bead ? 1.05 : tube ? 0.25 : 0.46,
      roughness: bead ? 0.078 : glass ? 0.13 : tube ? 0.21 : 0.39,
      emissive: emit ? colors[group] : 0,
      emissiveIntensity: emit ? 0.64 : 0,
      transparent: alpha < 1,
      opacity: alpha,
      depthWrite: alpha === 1,
      side: alpha < 1 ? T.FrontSide : T.DoubleSide,
    });
    materials.add(node.material);
    positions.push({ m: node, key, group });
  });
  model.scale.setScalar(1000);
  scene.add(model);
  const overlay = options.overlay?.(scene);
  el.replaceChildren(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", options.label);
  renderer.domElement.setAttribute("role", "img");
  const nav = new OrbitControls(camera, renderer.domElement);
  nav.enableDamping = false;
  nav.enablePan = false;
  nav.minZoom = 0.36;
  nav.maxZoom = 20;
  const draw = () => {
    if (!abort.aborted) renderer.render(scene, camera);
  };
  let stage = "",
    revision = -1;
  const box = new T.Box3();
  function fit() {
    if (box.isEmpty() || abort.aborted) return;
    const w = el.clientWidth || 320,
      h = el.clientHeight || 300;
    const d = box.getSize(new T.Vector3());
    const span = (x: number, y: number, z: number) => {
      const a = new T.Vector3(x, y, z).applyQuaternion(camera.quaternion);
      return Math.abs(a.x) * d.x + Math.abs(a.y) * d.y + Math.abs(a.z) * d.z;
    };
    const half =
      0.56 *
      Math.max(span(0, 1, 0), (span(1, 0, 0) * h) / w, stage === "tube" ? 10 : stage === "whole" ? 48 : 0);
    camera.top = half;
    camera.bottom = -half;
    camera.right = (half * w) / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  }
  const obs = new ResizeObserver(fit);
  obs.observe(el);
  nav.addEventListener("change", draw);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  const change = (v: V) => {
    for (const { m, key, group } of positions) {
      m.visible = options.visibility(v, key, group);
      if (group === "drop") {
        const mat = m.material as T.MeshStandardMaterial;
        const wet = v.wet && (v.stage === "tube" || v.stage === "single");
        if (wet !== mat.vertexColors) {
          mat.vertexColors = wet;
          mat.needsUpdate = true;
        }
      }
      m.position.fromArray(options.shift(v, key, group)).multiplyScalar(0.001);
    }
    model.updateMatrixWorld(true);
    box.makeEmpty();
    for (const { m } of positions) if (m.visible) box.expandByObject(m);
    if (v.stage === "tube") {
      box.min.set(v.pos - 6, -2, -3.5);
      box.max.set(v.pos + 6, 5 + v.lift, 3.5);
    }
    if (v.stage === "pickup") {
      box.min.set(v.pos - 7, -1.5, -3.5);
      box.max.set(v.pos + 7, 5.7, 3.5);
    }
    if (v.stage === "exit") {
      box.min.set(47, -6, -6);
      box.max.set(65, 6, 6);
    }
    overlay?.change(v, box);
    const c = box.getCenter(new T.Vector3());
    const reset = stage !== v.stage || revision !== v.reset;
    const dir = reset
      ? new T.Vector3().fromArray(
          [
            [0, 0.08, 1],
            [0.34, 0.48, 1],
            [0, 1, 0.0001],
            [1, 0, 0],
            [0.44, -1, 0.38],
            [0, 0.08, -1],
          ][v.angle],
        )
      : camera.position.clone().sub(nav.target);
    if (reset) camera.zoom = 1;
    stage = v.stage;
    revision = v.reset;
    nav.target.copy(c);
    camera.position.copy(c).addScaledVector(dir.normalize(), 300);
    nav.update();
    fit();
  };
  const dispose = () => {
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    obs.disconnect();
    nav.dispose();
    overlay?.dispose();
    target.dispose();
    for (const m of materials) m.dispose();
    for (const g of geometries) g.dispose();

    renderer.dispose();
    renderer.domElement.remove();
  };
  return {
    change,
    dispose,
    zoom: (f) => {
      camera.zoom = T.MathUtils.clamp(camera.zoom * f, nav.minZoom, nav.maxZoom);
      camera.updateProjectionMatrix();
      draw();
    },
  };
}
