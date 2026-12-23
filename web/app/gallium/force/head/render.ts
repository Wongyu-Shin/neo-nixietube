import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { order, offset, show, type Key, type View } from "./geometry";
const paints: Record<string, [number, number, number?]> = {
  steel: [0xb7c5d1, 0.86],
  bond: [0x643e2e, 0.4],
  foil: [0xadc9db, 0.85],
  housing: [0x8096a4, 0.74],
  glass: [0x8ff2f7, 0.15, 0.45],
  gas: [0xf18f3a, 0.16, 0.65],
  air: [0x6d9bff, 0.12, 0.55],
  vent: [0x48ebcc, 0.17],
  shim: [0x7b919c, 0.65],
  pad: [0xdfab46, 0.73],
  pickup: [0xffc25a, 0.65],
  pcb: [0x146353, 0.14],
  slate: [0x1f3d68, 0.12],
  test: [0xf19a68, 0.72],
};
export type Engine = { change: (v: View) => void; dispose: () => void; zoom: (scale: number) => void };
export async function start(
  el: HTMLDivElement,
  source: ArrayBuffer,
  key: Key,
  abort: AbortSignal,
  lost: () => void,
): Promise<Engine | undefined> {
  const model = (await new GLTFLoader().parseAsync(source, "")).scene;
  if (abort.aborted) return;
  const parts = order(key);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.09;
  const environment = new RoomEnvironment();
  const gen = new T.PMREMGenerator(renderer),
    target = gen.fromScene(environment, 0.04);
  environment.dispose();
  gen.dispose();
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34, 1, 1, 1500);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.86;
  const lamp = new T.DirectionalLight(0xe4f1ff, 1.55);
  lamp.position.set(21, 45, 34);
  scene.add(lamp);
  for (const [x, y, z, color, power] of [
    [-22, 26, 26, 0xffdfb4, 4200],
    [42, -4, -13, 0x9ddaff, 2900],
    [0, -25, 45, 0xffe4cc, 1300],
  ]) {
    const a = new T.PointLight(color, power);
    a.position.set(x, y, z);
    scene.add(a);
  }
  const positions: { m: T.Mesh; level: number; group: string; home: T.Vector3 }[] = [];
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>();
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const part = parts[node.name];
    if (!part) throw Error("알 수 없는 부품 " + node.name);
    const group = String(part[0]);
    const [color, metalness, opacity = 1] = paints[group];
    if (!node.geometry.getAttribute("normal")) node.geometry.computeVertexNormals();
    node.geometry.computeBoundingBox();
    materials.add(node.material);
    geometries.add(node.geometry);
    node.material = new T.MeshStandardMaterial({
      flatShading: true,
      color,
      metalness,
      roughness: 0.32,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
    });
    materials.add(node.material);
    positions.push({ m: node, group, level: Number(part[1]), home: node.position.clone() });
  });
  model.scale.setScalar(1000);
  scene.add(model);
  el.replaceChildren(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "공기 통로와 연속막을 회전하며 살펴보는 검출기 모형");
  const nav = new OrbitControls(camera, renderer.domElement);
  nav.enablePan = true;
  nav.minDistance = 33;
  nav.maxDistance = 570;
  const distance = 207;
  const draw = () => {
    if (!abort.aborted) renderer.render(scene, camera);
  };
  const box = new T.Box3();
  const diagonal = new T.Vector3();
  let old = -1,
    revision = -1;
  let stage = "";
  const fit = () => {
    if (box.isEmpty() || abort.aborted) return;
    const w = el.clientWidth || 300,
      h = el.clientHeight || 310;
    const length = box.getSize(diagonal).length();
    const extent =
      stage === "detail"
        ? 2.1
        : stage === "electrodes"
          ? 0.55 * Math.max(diagonal.y, diagonal.x)
          : Math.max(diagonal.y * 0.61, length * 0.36);
    const side = extent * Math.max(1, w / h, stage === "detail" ? 1 : (0.54 * length) / extent),
      up = (side * h) / w;
    camera.aspect = w / h;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(up / distance));
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  };
  const obs = new ResizeObserver(fit);
  obs.observe(el);
  nav.addEventListener("change", draw);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  const change = (v: View) => {
    for (const { m, group, level, home } of positions) {
      m.visible = show(v, group, level);
      m.position.copy(home);
      m.position.z -= offset(v, m.name, level) * 0.001;
      if (group === "air") {
        m.scale.z = v.gap / 65;
      }
    }
    model.updateMatrixWorld(true);
    box.makeEmpty();
    for (const { m } of positions) if (m.visible) box.expandByObject(m);
    const aim = v.stage === "detail" ? new T.Vector3(0, 5, -0.45) : box.getCenter(new T.Vector3());
    const vector = camera.position.clone().sub(nav.target);
    if (old !== v.angle || stage !== v.stage || revision !== v.reset) {
      revision = v.reset;
      vector.fromArray(
        [
          [1, 0.27, 0.53],
          [0, 0, 1],
          [1, 0, 0],
          [-0.36, 0.27, -1],
          [0, 1, 0.001],
        ][v.angle],
      );
      old = v.angle;
      stage = v.stage;
      camera.zoom = 1;
    }
    nav.target.copy(aim);
    camera.position.copy(aim).addScaledVector(vector.normalize(), distance);
    nav.update();
    fit();
  };
  const dispose = () => {
    renderer.domElement.removeEventListener("webglcontextlost", lost);
    obs.disconnect();
    nav.dispose();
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
      camera.zoom = T.MathUtils.clamp(camera.zoom * f, 0.35, 8);
      camera.updateProjectionMatrix();
      draw();
    },
  };
}
