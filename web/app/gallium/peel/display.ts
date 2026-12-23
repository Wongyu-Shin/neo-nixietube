import * as T from "three";
import { metalSurface, reflection, probe } from "./mirror";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { solid, reflectance, type Profile } from "./solid";

export type Stage = {
  p: Profile;
  index: number;
  pads: boolean;
  open: boolean;
  movie: string;
  shift: number;
  center: number;
  bare: boolean;
};
export type World = ReturnType<typeof create>;
function geometry(p: Profile, n = 96) {
  const { v, tri } = solid(p, n);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}
function egain() {
  return new T.MeshStandardMaterial({
    metalness: 1,
    roughness: 0.085,
    color: new T.Color(reflectance(630), reflectance(550), reflectance(460)),
  });
}
export async function encodeDrop(p: Profile) {
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const o = new T.Mesh(geometry(p, 144), egain());
  o.name = "EGaIn";
  o.scale.setScalar(0.001);
  try {
    return (await new GLTFExporter().parseAsync(o, { binary: true })) as ArrayBuffer;
  } finally {
    o.geometry.dispose();
    o.material.dispose();
  }
}

export function create(host: HTMLDivElement, lost: () => void) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x101820);
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", "논문 영상에서 복원한 은빛 액체 다리와 전극 3D 모형");
  canvas.addEventListener("webglcontextlost", lost);
  host.appendChild(canvas);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-3, 3, 2, -2, 0.1, 100);
  const ctl = new OrbitControls(camera, canvas);
  ctl.enablePan = false;
  ctl.enableZoom = false;
  const env = new RoomEnvironment(),
    pm = new T.PMREMGenerator(renderer);
  const target = pm.fromScene(env, 0.03);
  env.dispose();
  pm.dispose();
  scene.environment = target.texture;
  scene.environmentIntensity = 0.63;
  const addLight = (x: number, y: number, z: number, color: number, power: number) => {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  };
  addLight(4, 4, -2, 0x91deff, 1.9);
  addLight(-2, 1, 4, 0xffd3a1, 2.1);
  addLight(-2, 6, -4, 0xf1fbff, 1.35);
  const matte = new T.MeshStandardMaterial({ color: 0x284344, roughness: 0.47, metalness: 0.43 });
  const nickel = new T.MeshStandardMaterial({ color: 0xabb1ba, roughness: 0.26, metalness: 0.89 });
  const windowPane = new T.MeshPhysicalMaterial({
    color: 0xd3f6ff,
    transparent: true,
    roughness: 0.06,
    opacity: 0.065,
    metalness: 0.04,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const gold = new T.MeshStandardMaterial({ color: 0xefb25c, metalness: 0.91, roughness: 0.25 });
  const copper = new T.MeshStandardMaterial({ color: 0xe67d47, metalness: 0.84, roughness: 0.26 });
  const metal = metalSurface(),
    drop = new T.Mesh(new T.BufferGeometry(), metal);
  const upper = new T.Group(),
    board = new T.Group();
  const grip = new T.Mesh(new T.CylinderGeometry(1, 1, 3.8, 96), nickel);
  grip.position.y = 1.96;
  upper.add(grip);
  const tip = new T.Mesh(new T.CylinderGeometry(1, 1, 0.06, 96), matte);
  tip.position.y = 0.03;
  upper.add(tip);
  const slide = new T.Mesh(new T.BoxGeometry(6, 0.17, 6), windowPane);
  slide.position.y = -0.085;
  const disk = new T.Mesh(new T.CylinderGeometry(2.92, 2.92, 0.4, 128), matte);
  disk.position.y = -0.21;
  board.add(disk);
  for (const [r, R] of [
    [0, 0.45],
    [0.55, 1.05],
    [1.15, 1.85],
    [1.95, 2.85],
  ]) {
    const ring = new T.Mesh(new T.RingGeometry(r, R, 128), r === 0.55 ? copper : r > 1.9 ? nickel : gold);
    ring.rotation.x = -Math.PI / 2;
    board.add(ring);
  }
  scene.add(upper, board, slide, drop);
  const mirror = new T.WebGLRenderTarget(1, 1, {
    type: renderer.extensions.has("EXT_color_buffer_float") ? T.HalfFloatType : T.UnsignedByteType,
    depthBuffer: true,
  });
  const front = reflection(mirror);
  const glass = new T.Mesh(new T.PlaneGeometry(6, 6), front);
  glass.rotation.x = -Math.PI / 2;
  glass.renderOrder = 5;
  scene.add(glass);
  const reflected = new T.Scene(),
    pair = new T.Group();
  const other = drop.clone(),
    tool = upper.clone();
  reflected.environment = scene.environment;
  reflected.environmentIntensity = scene.environmentIntensity;
  pair.add(other, tool);
  pair.scale.y = -1;
  reflected.add(pair);
  const abort = new AbortController();
  let sky: T.DataTexture | undefined;
  probe(abort.signal)
    .then((t) => {
      if (abort.signal.aborted) {
        t.dispose();
        return;
      }
      sky = t;
      metal.uniforms.sky.value = t;
      metal.uniforms.loaded.value = true;
      draw();
    })
    .catch(() => {
      /* Area lights remain available offline. */
    });
  let reflections = true;
  let h = 3.95,
    focus = 0.9,
    zoom = 1;
  function draw() {
    glass.visible = slide.visible && reflections && camera.position.y > ctl.target.y + 0.01;
    if (glass.visible) {
      metal.uniforms.flipY.value = -1;
      renderer.setRenderTarget(mirror);
      renderer.setClearColor(0x546a72);
      renderer.render(reflected, camera);
      renderer.setRenderTarget(null);
      metal.uniforms.flipY.value = 1;
      renderer.setClearColor(0x101820);
    }
    renderer.render(scene, camera);
  }
  function resize() {
    const w = Math.max(1, host.clientWidth),
      height = Math.max(1, host.clientHeight);
    renderer.setSize(w, height, false);
    mirror.setSize(Math.min(1360, canvas.width), Math.min(960, canvas.height));
    front.uniforms.size.value.set(canvas.width, canvas.height);
    const y = h / 2 / zoom,
      x = (y * w) / height;
    Object.assign(camera, { left: -x, right: x, top: y, bottom: -y });
    camera.updateProjectionMatrix();
    draw();
  }
  function aim(angle: number, up: number) {
    camera.position.set(12 * Math.sin(angle), focus + up, 12 * Math.cos(angle));
    ctl.target.set(0, focus, 0);
    ctl.update();
    draw();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  ctl.addEventListener("change", draw);
  aim(-0.46, 2.95);
  resize();
  return {
    lighting(angle: number, film: number, include: boolean) {
      metal.uniforms.heading.value = (angle * Math.PI) / 180;
      metal.uniforms.film.value = film;
      reflections = include;
      draw();
    },
    zoom(value: number) {
      zoom = value;
      resize();
    },
    aim(v: number) {
      aim(v, v === 0 ? 0 : 3.8);
    },
    change(s: Stage) {
      const p = s.p,
        j = p.r.length - 1;
      const next = s.open ? 0.24 : s.movie === "1" ? 1.64 : s.movie === "3" ? 1.14 : 0.92;
      if (next !== focus) {
        camera.position.y += next - focus;
        focus = next;
        ctl.target.y = focus;
        ctl.update();
      }
      h = s.open ? 5.95 : s.movie === "1" ? 6.45 : s.movie === "3" ? 4.6 : 3.95;
      drop.geometry.dispose();
      drop.geometry = geometry(p);
      upper.position.set(p.x[j], p.z[j], 0);
      upper.scale.set(p.r[j], 1, p.b[j]);
      slide.visible = !s.bare;
      upper.visible = !s.bare;
      board.visible = s.pads && !s.bare;
      board.position.set(s.center + s.shift, s.open ? -1.5 : -0.181, 0);
      metal.uniforms.centre.value.set(board.position.x, board.position.y);
      metal.uniforms.pads.value = board.visible;
      metal.uniforms.bare.value = s.bare;
      other.geometry = drop.geometry;
      tool.position.copy(upper.position);
      tool.scale.copy(upper.scale);
      tool.visible = upper.visible;
      resize();
    },
    dispose() {
      abort.abort();
      sky?.dispose();
      front.dispose();
      mirror.dispose();
      resizeObserver.disconnect();
      ctl.removeEventListener("change", draw);
      ctl.dispose();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      for (const v of [matte, nickel, windowPane, gold, copper, metal]) v.dispose();
      target.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      renderer.dispose();
      canvas.remove();
    },
  };
}
