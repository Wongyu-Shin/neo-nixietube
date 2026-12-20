import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { vertexShader, gasShader, wallShader } from "./shaders";

export type Settings = { digit: number; wall: boolean; power: boolean; isolate: boolean };
export type Viewer = {
  dispose: () => void;
  set: (s: Settings) => void;
  look: (angle: number) => void;
  zoom: (factor: number) => void;
};

export async function buildViewer(
  host: HTMLDivElement,
  data: ArrayBuffer,
  signal: AbortSignal,
  fail: () => void,
): Promise<Viewer | undefined> {
  const model = (await new GLTFLoader().parseAsync(data, "")).scene;
  if (signal.aborted) return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: false });
  if (!context || !context.getExtension("EXT_color_buffer_float")) throw Error("HDR");
  const renderer = new T.WebGLRenderer({ canvas, context });
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new T.Scene(),
    outer = new T.Scene(),
    volume = new T.Scene();
  const glass = new T.Group();
  model.scale.setScalar(1000);
  scene.add(model);
  outer.add(glass);
  scene.background = new T.Color(0x030406);
  const camera = new T.PerspectiveCamera(24, 1, 1, 600);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 42;
  controls.maxDistance = 300;
  controls.enablePan = false;
  controls.rotateSpeed = 0.72;
  const parts: T.Mesh[] = [],
    allMaterials = new Set<T.Material>();
  model.traverse((o) => {
    if (o instanceof T.Mesh) {
      parts.push(o);
      allMaterials.add(o.material);
    }
  });
  const wall = parts.find((m) => m.userData.wall)!;
  const gas = parts.find((m) => m.userData.pairs);
  const center = gas ? 22 : 19.85;
  const lamps: number[] = wall.userData.lights;
  const hd = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthTexture: new T.DepthTexture(1, 1) });
  const second = gas ? new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType }) : null;
  const size = new T.Vector2(),
    vp = new T.Matrix4(),
    undo = new T.Matrix4();
  const uniforms = { size: { value: size }, source: { value: hd.texture } };
  model.updateMatrixWorld(true);
  glass.attach(wall);
  const lens = new T.ShaderMaterial({
    uniforms: {
      ...uniforms,
      source: { value: hd.texture },
      eta: { value: gas ? 1.48015 : 1.4714 },
      shoulder: { value: gas ? 35 : 36 },
      vp: { value: vp },
      lamps: { value: new Float32Array(lamps) },
    },
    vertexShader,
    fragmentShader: wallShader,
  });
  wall.material = lens;
  allMaterials.add(lens);
  if (gas) {
    const p = gas.userData.pairs;
    const poles = Array.from({ length: 6 }, (_, i) => new T.Vector3(p[3 * i], p[3 * i + 2], -p[3 * i + 1]));
    volume.attach(gas);
    volume.background = hd.texture;
    gas.material = new T.ShaderMaterial({
      uniforms: {
        ...uniforms,
        poles: { value: poles },
        undo: { value: undo },
        zMap: { value: hd.depthTexture },
      },
      vertexShader,
      fragmentShader: gasShader,
    });
    allMaterials.add(gas.material);
  }
  const neon = new T.MeshBasicMaterial({ color: new T.Color(10, 0.79, 0.009) });
  allMaterials.add(neon);
  const contacts: T.Vector3[] = gas
    ? Array.from({ length: 3 }, (_, i) => {
        const p = gas.userData.pairs;
        return new T.Vector3(p[i * 6], p[i * 6 + 2], -p[i * 6 + 1]);
      })
    : [];
  const origin = new T.Vector3(0, center, 0);
  const panels = new T.Scene();
  for (let i = 0; i < lamps.length; i += 9) {
    const [x, y, z, w, h, p, r, g, b] = lamps.slice(i, i + 9);
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(r, g, b).multiplyScalar((p / (w * h)) * 0.105),
        side: T.DoubleSide,
      }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(origin);
    panels.add(panel);
  }
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromScene(panels, 0, 0.1, 200, { position: origin, size: 128 });
  scene.environment = environment.texture;
  panels.children.forEach((p) => {
    if (p instanceof T.Mesh) {
      p.geometry.dispose();
      p.material.dispose();
    }
  });
  generator.dispose();
  const fill = new T.HemisphereLight(0xfff0e3, 0x8392aa, 0.42);
  scene.add(fill);
  const local = Array.from({ length: gas ? 3 : 2 }, (_, i) => {
    const light = new T.PointLight(gas ? 0x856aff : 0xff590a, gas ? 5 : 8, 21);
    if (gas) light.position.copy(contacts[i]);
    scene.add(light);
    return light;
  });
  const composer = new EffectComposer(renderer);
  const render = new RenderPass(outer, camera);
  const flare = new UnrealBloomPass(new T.Vector2(16, 16), 0.052, 0.08, 1.25);
  const output = new OutputPass();
  composer.addPass(render);
  composer.addPass(flare);
  composer.addPass(output);
  let raf = 0,
    failed = false;
  function draw() {
    raf = 0;
    if (signal.aborted || failed) return;
    try {
      camera.updateMatrixWorld();
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      undo.copy(vp).invert();
      renderer.setRenderTarget(hd);
      renderer.render(scene, camera);
      const glow = second && gas?.visible;
      if (glow) {
        renderer.setRenderTarget(second);
        renderer.render(volume, camera);
      }
      outer.background = lens.uniforms.source.value = glow ? second.texture : hd.texture;
      renderer.setRenderTarget(null);
      composer.render();
    } catch {
      failed = true;
      fail();
    }
  }
  function requestDraw() {
    if (!raf) raf = requestAnimationFrame(draw);
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, Math.sqrt(1350000 / (w * h)));
    size.set(Math.round(w * ratio), Math.round(h * ratio));
    renderer.setSize(size.x, size.y, false);
    composer.setSize(size.x, size.y);
    hd.setSize(size.x, size.y);
    second?.setSize(size.x, size.y);
    camera.aspect = w / h;
    camera.fov = 24 / Math.min(1, camera.aspect * 1.55);
    camera.updateProjectionMatrix();
    requestDraw();
  }
  function look(angle: number) {
    const r = (angle * Math.PI) / 180;
    controls.target.copy(origin);
    camera.position.set(160 * Math.sin(r), 29, 160 * Math.cos(r));
    controls.update();
    requestDraw();
  }
  function set(settings: Settings) {
    const { digit, wall: show, power, isolate } = settings;
    glass.visible = show && !isolate;
    parts.forEach((m) => {
      const u = m.userData;
      if (m === wall) return;
      if (m === gas) {
        m.visible = power;
        return;
      }
      if (u.glow !== undefined) {
        m.material = neon;
        m.visible = power && u.glow === digit;
        return;
      }
      m.visible =
        !isolate ||
        (gas
          ? contacts.some((p) => p.distanceTo(m.getWorldPosition(new T.Vector3())) < 0.01)
          : u.cathode === digit);
    });
    local.forEach((l, i) => {
      l.visible = power;
      if (!gas) l.position.set(0, 16.5 + i * 10, 4.5 - [8, 1, 0, 4, 7, 2, 5, 6, 9, 3].indexOf(digit));
    });
    requestDraw();
  }
  canvas.addEventListener("webglcontextlost", fail);
  controls.addEventListener("change", requestDraw);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  host.appendChild(canvas);
  look(8);
  resize();
  return {
    set,
    look,
    zoom(factor) {
      camera.position.sub(origin).multiplyScalar(factor).add(origin);
      controls.update();
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", fail);
      controls.dispose();
      canvas.remove();
      for (const geometry of new Set(parts.map((p) => p.geometry))) geometry.dispose();
      allMaterials.forEach((m) => m.dispose());
      hd.dispose();
      second?.dispose();
      environment.dispose();
      flare.dispose();
      output.dispose();
      render.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
