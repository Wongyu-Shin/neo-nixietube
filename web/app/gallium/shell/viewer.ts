import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { metalSurface, probe } from "../peel/mirror";
import { axes, current, decode, frame, length, paint, triangles, type Pose } from "./surface";
export type ProbeReading = { p: number; h: number; radius: number; x: number; z: number };
export type Rig = { update: (p: Pose) => void; dispose: () => void; zoom: (by: number) => void };
export async function init(
  host: HTMLDivElement,
  file: ArrayBuffer,
  map: ArrayBuffer,
  signal: AbortSignal,
  failed: () => void,
  read: (v: ProbeReading) => void,
): Promise<Rig | undefined> {
  const values = decode(map);
  const asset = await new GLTFLoader().parseAsync(file, "");
  if (signal.aborted) return;
  const found: T.Mesh[] = [];
  asset.scene.traverse((o) => {
    if (o instanceof T.Mesh) found.push(o);
  });
  if (
    found.length !== 4 ||
    !["metal", "left", "right"].every((n) => found.some((x) => x.name === n)) ||
    !found.some((x) => x.name === "slide" || x.name === "glass")
  )
    throw Error("시편 형상이 맞지 않습니다.");
  const r = new T.WebGLRenderer({ alpha: true, antialias: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.06;
  const el = r.domElement;
  el.setAttribute("aria-label", "유리 안쪽 금속 방울의 모양과 전기 압력, 바깥의 두 전극");
  el.setAttribute("role", "img");
  el.addEventListener("webglcontextlost", failed);
  host.replaceChildren(el);
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-5, 5, 5, -5, 0.025, 80);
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
  ctl.maxZoom = 8;

  const optical = metalSurface();
  optical.uniforms.bare.value = true;
  optical.uniforms.film.value = 0;
  const foil = new T.MeshStandardMaterial({ color: 0xfbc274, roughness: 0.184, metalness: 0.96 });
  const glass = new T.MeshPhysicalMaterial({
    ior: 1.497,
    transmission: 0.984,
    thickness: 0.1,
    roughness: 0.009,
    color: 0xf6fdff,
    side: T.DoubleSide,
  });
  const pressure = new T.MeshBasicMaterial({ vertexColors: true });
  const materials = new Set<T.Material>([optical, foil, glass, pressure]);
  const xyz = new Float32Array(3 * length),
    rgb = new Float32Array(3 * length);
  const heights = new Float32Array(length),
    pressures = new Float32Array(length);
  const solid = new T.BufferGeometry();
  const pos = new T.BufferAttribute(xyz, 3),
    col = new T.BufferAttribute(rgb, 3);
  solid.setIndex(new T.BufferAttribute(triangles(), 1));
  solid.setAttribute("position", pos);
  solid.setAttribute("color", col);
  const meshes = new Set<T.BufferGeometry>([solid]);
  const bead = new T.Mesh<T.BufferGeometry, T.Material>(solid, optical);
  scene.add(bead);
  for (const o of found) {
    if (Array.isArray(o.material)) o.material.forEach((m) => materials.add(m));
    else materials.add(o.material);
    meshes.add(o.geometry);
    if (o.name === "metal") {
      o.visible = false;
      continue;
    }
    o.geometry.scale(1000, 1000, 1000);
    o.geometry = toCreasedNormals(o.geometry, 0.52);
    meshes.add(o.geometry);
    o.material = o.name === "left" || o.name === "right" ? foil : glass;
  }
  scene.add(asset.scene);
  let state: Pose | undefined;
  const draw = () => {
    if (!signal.aborted && state) r.render(scene, cam);
  };
  function resize() {
    if (!state || signal.aborted) return;
    const w = host.clientWidth || 350,
      h = host.clientHeight || 255;
    const a = frame(state);
    const span = Math.max(a.span, (a.width * h) / w) / 2;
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

  const gradient = [0x132b4a, 0x138993, 0x5cdec0, 0xfad66e, 0xfa683a, 0xfff3dd].map((x) => new T.Color(x));
  const sample = new T.Color();
  function update(p: Pose) {
    const a = frame(p),
      row = current(p);
    const reset = !state || state.turn !== p.turn || p.lens !== state.lens || p.cell !== state.cell;
    const dir = reset
      ? new T.Vector3().fromArray(axes[p.camera]).normalize()
      : cam.position.clone().sub(ctl.target).normalize();
    if (reset) cam.zoom = 1;
    if (!state || p.step !== state.step || p.cell !== state.cell || p.lens !== state.lens) {
      paint(values, row, xyz, pressures, heights, p.lens === "shape");
      pos.needsUpdate = true;
      solid.computeVertexNormals();
      solid.computeBoundingSphere();
      if (p.lens === "field") {
        for (let i = 0; i < length; i++) {
          const fraction =
            Math.min(1, Math.sqrt(pressures[i] / (row.maxPressure || 1))) * (gradient.length - 1);
          const a = Math.min(gradient.length - 2, Math.floor(fraction));
          sample.lerpColors(gradient[a], gradient[a + 1], fraction - a).toArray(rgb, 3 * i);
        }
        col.needsUpdate = true;
      }
    }
    for (const item of found) {
      if (item.name === "metal") continue;
      const isGlass = item.material === glass;
      item.visible = !a.detail;
      if (isGlass) {
        glass.thickness = row.thickness;
        item.position.y = 0;
      } else item.position.y = a.foils;
    }
    bead.material = p.lens === "field" ? pressure : optical;
    bead.position.y = a.bead;
    ctl.target.set(0, a.centre, 0);
    cam.position.copy(ctl.target).addScaledVector(dir, 30);
    state = p;
    ctl.update();
    resize();
  }
  let start: T.Vector2 | undefined;
  function down(e: PointerEvent) {
    start = new T.Vector2(e.clientX, e.clientY);
  }
  const ray = new T.Raycaster();
  function inspect(e: PointerEvent) {
    if (!start || start.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 5 || !state || !frame(state).detail)
      return;
    const b = el.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2((2 * (e.clientX - b.left)) / b.width - 1, 1 - (2 * (e.clientY - b.top)) / b.height),
      cam,
    );
    const hit = ray.intersectObject(bead, false)[0];
    if (!hit?.face) return;
    const { a, b: j, c } = hit.face;
    const node = (i: number) => new T.Vector3().fromBufferAttribute(pos, i);
    const at = bead.worldToLocal(hit.point.clone());
    const w = T.Triangle.getBarycoord(at, node(a), node(j), node(c), new T.Vector3());
    if (!w) return;
    const amount = (v: Float32Array) => w.x * v[a] + w.y * v[j] + w.z * v[c];
    const h = amount(heights);
    const truePoint = at.normalize().multiplyScalar(current(state).a * 1000 + h);
    read({
      p: amount(pressures),
      h,
      radius: Math.hypot(truePoint.x, truePoint.z),
      x: truePoint.x,
      z: -truePoint.z,
    });
  }
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointerup", inspect);
  return {
    update,
    zoom(factor: number) {
      cam.zoom = Math.min(8, Math.max(0.35, cam.zoom * factor));
      cam.updateProjectionMatrix();
      draw();
    },
    dispose() {
      watcher.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", inspect);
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
