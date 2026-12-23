import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import pack from "./pack.json";
import { offset, beams, bank, show, type View } from "./geometry";
const paints: Record<string, number[]> = pack.paint;
export type Engine = { change: (v: View) => void; dispose: () => void; zoom: (scale: number) => void };
export async function start(
  el: HTMLDivElement,
  source: ArrayBuffer,

  abort: AbortSignal,
  lost: () => void,
): Promise<Engine | undefined> {
  const model = (await new GLTFLoader().parseAsync(source, "")).scene;
  if (abort.aborted) return;
  const parts: Record<string, (number | string)[]> = pack.parts;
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
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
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
      roughness: node.name === "vertical" ? 0.71 : 0.32,
      envMapIntensity: node.name === "vertical" ? 0.18 : 0.86,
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
  renderer.domElement.setAttribute(
    "aria-label",
    "전반사 측정대와 액정 센서의 부품 190개를 회전하며 살펴보는 입체 모형",
  );
  const nav = new OrbitControls(camera, renderer.domElement);
  nav.enablePan = true;
  const rays = beams.map((points, i) => {
    const ray = new T.Group();
    const mat = new T.MeshBasicMaterial({ color: i ? 0xffe142 : 0xff742e, toneMapped: false });
    materials.add(mat);
    for (let j = 1; j < points.length; j++) {
      const a = new T.Vector3(points[j - 1][0], points[j - 1][1], 0),
        b = new T.Vector3(points[j][0], points[j][1], 0);
      const dir = b.clone().sub(a);
      const g = new T.CylinderGeometry(0.92, 0.92, dir.length(), 10);
      geometries.add(g);
      const link = new T.Mesh(g, mat);
      link.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
      link.position.copy(a).lerp(b, 0.5);
      ray.add(link);
    }
    scene.add(ray);
    return ray;
  });
  nav.minZoom = 0.3;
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
      h = el.clientHeight || 308;
    const d = box.getSize(new T.Vector3());
    const whole = stage === "whole";
    const planar = stage === "cal" || stage === "ips";
    const tall = planar ? d.z : whole ? d.y : Math.max(d.y, d.z, 0.8 * d.x);
    const half = (whole ? 0.56 : stage === "stack" ? 0.725 : 0.63) * Math.max(tall, (Math.max(d.x, d.z) * h) / w);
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
  const change = (v: View) => {
    for (const { m, group, level, home } of positions) {
      m.visible = show(v, level);
      m.position.copy(home);
      m.position.y += 0.001 * offset(v, level);
      if (group === "cal") {
        const mat = m.material as T.MeshStandardMaterial;
        const on = v.stage === "cal" && bank(m.name) === v.bank;
        mat.color.setHex(on ? 0xffb953 : v.stage === "cal" ? 0x608496 : paints.cal[0]);
        mat.emissive.setHex(on ? 0xff4300 : 0);
        mat.envMapIntensity = v.stage === "cal" ? 0.18 : 0.86;
      }
    }
    rays.forEach((r, i) => (r.visible = v.stage === "whole" && (v.beam === "AB" || v.beam === "AB"[i])));
    model.updateMatrixWorld(true);
    box.makeEmpty();
    for (const { m } of positions) if (m.visible) box.expandByObject(m);
    const c = box.getCenter(new T.Vector3());
    const reset = stage !== v.stage || revision !== v.reset;
    const aim = reset
      ? new T.Vector3().fromArray(
          [
            [0, 0.03, 1],
            [0.48, 0.5, 1],
            [0, 1, 0.0001],
            [1, 0.02, 0],
            [0, 0.06, -1],
          ][v.angle],
        )
      : camera.position.clone().sub(nav.target);
    if (reset) camera.zoom = 1;
    stage = v.stage;
    revision = v.reset;
    nav.target.copy(c);
    camera.position.copy(c).addScaledVector(aim.normalize(), 870);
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
      camera.zoom = T.MathUtils.clamp(camera.zoom * f, nav.minZoom, nav.maxZoom);
      camera.updateProjectionMatrix();
      draw();
    },
  };
}
