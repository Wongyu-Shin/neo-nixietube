import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { packs, pathAt, visible, type Key, type View } from "./pack";

const paints: Record<string, [number, number, number?]> = {
  glass: [0x96e2fc, 0.08, 0.42],
  plate: [0xc1a378, 0.6],
  case: [0x435a63, 0.59],
  foil: [0xffb576, 0.6],
  edge: [0xcd916a, 0.7],
  upper: [0x98b3c8, 0.55],
  lower: [0xc2d3d9, 0.6],
  channel: [0x49e2c3, 0.12],
  pool: [0x68ccbf, 0.17, 0.48],
  gas: [0xeaa27f, 0.27, 0.41],
  view: [0x3d8cac, 0.1, 0.42],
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
  const book = packs[key];
  const order: Record<string, (string | number)[]> = book.order;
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
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 1500);
  scene.environment = target.texture;
  scene.environmentIntensity = 0.86;
  const lamp = new T.DirectionalLight(0xe4f1ff, 1.55);
  lamp.position.set(21, 45, 34);
  scene.add(lamp);
  const cursor = new T.Mesh(
    new T.SphereGeometry(0.935, 24, 16),
    new T.MeshStandardMaterial({ color: 0xff6535, emissive: 0xa6350b, roughness: 0.35 }),
  );
  const positions: { m: T.Mesh; level: number; group: string; home: T.Vector3 }[] = [];
  const geometries = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>();
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    const part = order[node.name];
    if (!part) throw Error("알 수 없는 부품 " + node.name);
    const group = String(part[0]);
    const [color, metalness, opacity = 1] = paints[group];
    if (!node.geometry.getAttribute("normal")) node.geometry.computeVertexNormals();
    node.geometry.computeBoundingBox();
    materials.add(node.material);
    geometries.add(node.geometry);
    node.material = new T.MeshStandardMaterial({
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
  scene.add(model, cursor);
  el.replaceChildren(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "막과 통로를 회전하며 살펴보는 입체 모형");
  const nav = new OrbitControls(camera, renderer.domElement);
  nav.enablePan = false;
  nav.minZoom = 0.35;
  nav.maxZoom = 8;
  const draw = () => {
    if (!abort.aborted) renderer.render(scene, camera);
  };
  const box = new T.Box3();
  const diagonal = new T.Vector3();
  let old = -1;
  let stage = "";
  const fit = () => {
    if (box.isEmpty() || abort.aborted) return;
    const w = el.clientWidth || 300,
      h = el.clientHeight || 310;
    const length = box.getSize(diagonal).length();
    const extent =
      stage === "pair"
        ? 0.57 * Math.max(diagonal.y, diagonal.z, (diagonal.x * h) / w)
        : length * (stage === "solid" ? 0.47 : 0.43);
    const side = extent * Math.max(1, w / h),
      up = extent * Math.max(1, h / w);
    camera.left = -side;
    camera.right = side;
    camera.top = up;
    camera.bottom = -up;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  };
  const obs = new ResizeObserver(fit);
  obs.observe(el);
  nav.addEventListener("change", draw);
  renderer.domElement.addEventListener("webglcontextlost", lost);
  const change = (v: View) => {
    const focus = pathAt(book.length * v.cursor, book.turns);
    cursor.visible = v.stage === "path" || v.stage === "core";
    cursor.position.set(focus.x, focus.z, -focus.y);
    const split = v.stage === "solid" ? v.split : 0;
    const hinge = new T.Vector3(-0.0165, 0, -0.001 * (10.35 + 1.25 + 2.5 * v.step));
    for (const { m, group, level, home } of positions) {
      m.visible = visible(v, group, m.name);
      m.rotation.set(0, 0, 0);
      m.position.copy(home);
      if (v.stage === "pair" && group === "lower") {
        m.rotation.y = (-Math.PI * v.split) / 180;
        m.position.sub(hinge).applyQuaternion(m.quaternion).add(hinge);
      }
      m.position.z -= level * split * 0.001;
    }
    model.updateMatrixWorld(true);
    box.makeEmpty();
    for (const { m } of positions) if (m.visible) box.expandByObject(m);
    const aim = box.getCenter(new T.Vector3());
    const vector = camera.position.clone().sub(nav.target);
    if (old !== v.angle || stage !== v.stage) {
      vector.fromArray(
        [
          [1, 0.37, 1],
          [0, 0, 1],
          [1, 0.15, 0.025],
          [-0.4, 0.36, -1],
          [0, 1, 0.001],
        ][v.angle],
      );
      old = v.angle;
      stage = v.stage;
      camera.zoom = 1;
    }
    nav.target.copy(aim);
    camera.position.copy(aim).addScaledVector(vector.normalize(), 290);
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
    cursor.geometry.dispose();
    cursor.material.dispose();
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
