import * as T from "three";
import { turning } from "./turn";
import { arrangeLoupe, loupeFrame, loupeMaterial, loupeViews } from "./loupeView";
import { between, contactGeometry } from "./bridge";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { pairOffset, partsOffset, trajectory } from "./wheel";
import { guidePath } from "./edgePath";
import { airBoundary, polished, molten } from "./liquid";
import { wakeLayer } from "./flare";
import { combLayer, combExposure } from "./comb";
import { emissionLayer } from "./emission";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type Kind =
  | "pressure"
  | "mirror"
  | "bubble"
  | "flare"
  | "pulse"
  | "patch"
  | "reader"
  | "bridge"
  | "rings"
  | "split"
  | "bounce"
  | "sleeve"
  | "annular"
  | "orbit"
  | "orbitpair"
  | "oildrum"
  | "quiet"
  | "coin"
  | "vane"
  | "through"
  | "memory"
  | "turn"
  | "transit"
  | "loupe"
  | "settled"
  | "board"
  | "comb"
  | "emitter"
  | "gallium"
  | "p10"
  | "prism"
  | "single"
  | "fixture"
  | "bench";
export type Setting = {
  rear?: boolean;
  rays?: boolean;
  stretch?: number;
  rim?: number;
  gap?: number;
  tick?: number;
  fusion: number;
  digit: number;
  x: number;
  expanded: number;
  clear: boolean;
  focus: boolean;
  isolate: boolean;
  far: boolean;
  torr: 20 | 40;
  side: "top" | "under" | "off";
};
export type Assembly = {
  dispose: () => void;
  change: (s: Setting) => void;
  look: (pos: number) => void;
  zoom: (f: number) => void;
};

export async function assembly(
  host: HTMLDivElement,
  kind: Kind,
  buffer: ArrayBuffer,
  abort: AbortSignal,
  fail: () => void,
  data?: ArrayBuffer,
  probe?: ArrayBuffer,
): Promise<Assembly | undefined> {
  const geometry = (await new GLTFLoader().parseAsync(buffer, "")).scene;
  const parts: { mesh: T.Mesh; origin: T.Vector3; group: string }[] = [];
  const materials = new Set<T.Material>();
  const metals = new Map<number, T.MeshStandardMaterial>();
  const comb = kind === "comb";
  const emission = data && comb ? combLayer(data) : data && kind === "emitter" ? emissionLayer(data) : undefined;
  const moving = kind === "patch" || kind === "pulse";
  const wake = data && (kind === "flare" || moving) ? wakeLayer(data, moving, kind === "pulse") : undefined;
  const pressure = kind === "pressure",
    reader = kind === "reader",
    bridge = kind === "bridge",
    rings = kind === "rings",
    board = kind === "board",
    split = kind === "split",
    quiet = kind === "quiet" || kind === "coin",
    vane = kind === "vane" || quiet,
    cell = kind === "through" || kind === "memory",
    loupe=kind==="loupe", transit=kind==="transit"||loupe, turn = kind === "turn" || transit,
    settled = kind === "settled" || cell || vane || turn,
    oil = kind === "oildrum", pairFilm = oil || kind === "orbitpair",
    wheel = kind === "orbit" || pairFilm,
    annular = kind === "annular",
    bounce = kind === "bounce" || kind === "sleeve" || annular,
    opposed = kind === "mirror",
    bubble = kind === "bubble",
    orb = kind === "gallium" || kind === "flare" || moving,
    panel = comb || kind === "p10" || kind === "fixture" || kind === "emitter",
    single = kind === "single",
    bench = kind === "bench";
  let sky: T.DataTexture | undefined;
  if (probe && !abort.aborted) {
    const hdr = new HDRLoader().setDataType(T.HalfFloatType).parse(probe);
    sky = new T.DataTexture(hdr.data, hdr.width, hdr.height, T.RGBAFormat, T.HalfFloatType);
    sky.colorSpace = T.LinearSRGBColorSpace;
    sky.flipY = true;
    sky.wrapS = T.RepeatWrapping;
    sky.magFilter = T.LinearFilter;
    sky.minFilter = T.LinearMipMapLinearFilter;
    sky.generateMipmaps = true;
    sky.needsUpdate = true;
  }
  const mirror =
    (settled && !loupe) || wheel || orb || pressure || reader || bridge || rings || board || split || bounce
      ? polished(kind, sky)
      : undefined;
  const air = bubble ? airBoundary() : undefined;
  const flow = kind === "gallium" && data && mirror ? molten(data, mirror) : undefined;
  const detach = turn && data ? turning(data,transit) : undefined;
  const tint = new T.Color(0xff5c14);
  geometry.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const group: string = o.userData.group;
    if (detach && group === "drop") {
      o.geometry.dispose();
      o.geometry = detach.shape;
    }
    const old = o.material as T.MeshStandardMaterial;
    materials.add(old);
    if (comb && group === "row") {
      old.color.setRGB(.63,.59,.51);
      old.metalness=.86;
      old.roughness=.35;
    }
    if (comb && (group === "mask" || group === "back")) {
      old.color.setRGB(.075,.087,.095);
      old.roughness=.49;
    }
    if (board || split || bounce || wheel || settled || comb) old.side = T.FrontSide;
    if (rings) {
      old.side = T.FrontSide;
      // The cured joint touches the back of a 200 nm film. At grazing angles
      // these triangles can land in the same depth sample on mobile GPUs.
      if (group.endsWith("-adhesive")) {
        old.polygonOffset = true;
        old.polygonOffsetFactor = 1;
        old.polygonOffsetUnits = 2;
      }
      if (group.endsWith("-sense")) old.color.setRGB(0.98, 0.59, 0.23);
      if (group.endsWith("-reference")) old.color.setRGB(1, 0.8, 0.42);
    }
    if (group === "digit" && kind === "p10") {
      const m = old.clone();
      o.material = m;
      materials.add(m);
      metals.set(o.userData.digit, m);
    } else if (loupe) {
      const coating = loupeMaterial(group, o.name);
      if (coating) {
        o.material = coating;
        materials.add(coating);
        o.renderOrder = 2;
      } else if (group==="drop") {
        old.metalness=1;
        old.roughness=.084;
        old.color.setRGB(.89,.93,.94);
      }
    } else if (
      (bounce && ["glass", "guard", "shield"].includes(group)) ||
      (split && /\.(glass|lid|button)$/.test(group)) ||
      (board && (group.endsWith("-glass") || group.endsWith("-spacer"))) ||
      (group === "membrane" && !wheel) ||
      (wheel && group === "cell") ||
      group === "liquid" ||
      group === "window" ||
      group === "floor" ||
      (group === "back" && !comb)
    ) {
      const m = new T.MeshStandardMaterial({
        color: 0xaacef6,
        roughness: 0.16,
        metalness: 0.5,
        transparent: true,
        opacity: turn ? .077 : cell ? .158 : settled ? .047 : wheel ? (group==="cell"?.17:.034) : bounce
          ? group === "shield"
            ? 0.068
            : group === "guard"
              ? 0.19
              : 0.17
          : split
            ? group.endsWith(".button")
              ? 0.44
              : group.endsWith(".lid")
                ? 0.105
                : 0.15
            : board
              ? group.endsWith("-glass")
                ? 0.195
                : 0.34
              : group === "membrane"
                ? 0.097
                : group === "back"
                  ? 0.15
                  : group === "floor" && orb
                    ? 0.09
                    : bubble
                      ? 0.025
                      : 0.044,
        depthWrite: false,
        side: rings || board || split || bounce || wheel || settled ? T.FrontSide : T.DoubleSide,
      });
      o.material = m;
      materials.add(m);
      o.renderOrder = group === "floor" ? 1 : 2;
    } else if ((group === "drop" || (split && (group === "l" || group === "r"))) && (air || mirror)) {
      const material = (air ?? mirror)!;
      o.material = material;
      materials.add(material);
    } else if (group === "drop" && !orb) {
      const m = new T.MeshStandardMaterial({
        color: 0xe5f2fc,
        roughness: 0.14,
        metalness: 0.62,
        side: rings || board || split || bounce || wheel || settled ? T.FrontSide : T.DoubleSide,
      });
      o.material = m;
      materials.add(m);
    } else if (group === "light") {
      old.emissiveIntensity = 1.3;
    }
    parts.push({ mesh: o, origin: o.position.clone(), group });
  });
  const guidance = board ? new T.Group() : null;
  if (guidance) {
    const path = guidePath();
    for (const [x, color] of [
      [4.7, 0xff613c],
      [-4.7, 0xff613c],
      [5, 0x46dfe7],
    ]) {
      const material = new T.MeshBasicMaterial({ color, toneMapped: false });
      materials.add(material);
      const points = path.map(([y, z]) => new T.Vector3(x, -z, -y));
      for (let i = 1; i < points.length; i++) {
        const entry = points[i - 1],
          exit = points[i],
          axis = exit.clone().sub(entry);
        const mark = new T.Mesh(new T.CylinderGeometry(0.037, 0.037, axis.length(), 8), material);
        mark.position.copy(entry).lerp(exit, 0.5);
        mark.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
        guidance.add(mark);
        if (i > 1 && i < points.length - 2) {
          const hit = new T.Mesh(new T.SphereGeometry(0.074, 10, 8), material);
          hit.position.copy(exit);
          guidance.add(hit);
        }
      }
    }
  }
  function release() {
    guidance?.children.forEach((m) => {
      if (m instanceof T.Mesh) m.geometry.dispose();
    });
    sky?.dispose();
    wake?.dispose();
    emission?.dispose();
    flow?.dispose();
    parts.forEach(({ mesh }) => mesh.geometry.dispose());
    const textures = new Set<T.Texture>();
    materials.forEach((m) => {
      for (const param of Object.values(m)) if (param instanceof T.Texture) textures.add(param);
      m.dispose();
    });
    textures.forEach((t) => t.dispose());
  }
  if (abort.aborted) {
    release();
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-label", "드래그로 회전하는 조립 모형");
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) {
    release();
    throw Error("WebGL2");
  }
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  const exposure = comb ? combExposure(renderer) : undefined;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.04;
  const scene = new T.Scene();
  const environment = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const target = sky ? pmrem.fromEquirectangular(sky) : pmrem.fromScene(environment, 0.028);
  scene.environment = target.texture;
  scene.environmentIntensity =
    board || rings || split || bounce || wheel || settled ? 0.88 : sky ? 0.53 : panel || orb ? 0.36 : 0.49;
  if (sky) scene.environmentRotation.y = comb || loupe ? -0.75 : mirror!.uniforms.heading.value;
  if (comb) scene.environmentIntensity=.86;
  environment.dispose();
  pmrem.dispose();
  scene.background = new T.Color(0x0a0c10);
  geometry.scale.setScalar(1000);
  scene.add(geometry);
  if (guidance) scene.add(guidance);
  if (emission) scene.add(emission.mesh);
  if (flow) scene.add(flow.mesh);
  if (wake) scene.add(wake.mesh);
  const key = new T.DirectionalLight(0xffe1c6, 1.17);
  key.position.set(-42, 34, 69);
  const edge = new T.DirectionalLight(0xb5d9ff, 1.28);
  edge.position.set(36, 27, -12);
  scene.add(key, edge);
  if (annular || vane) {
    // Illuminate the connector labels when the PCB is flipped over.
    const under = new T.DirectionalLight(0xfaf6ea, 2.2);
    under.position.set(12, -46, 6);
    scene.add(under);
  }
  const camera = new T.PerspectiveCamera(
    25,
    1,
    board || rings || split || bounce ? 3 : 0.2,
    board || rings || split || bounce ? 650 : 1800,
  );
  const control = new OrbitControls(camera, canvas);
  control.enablePan = false;
  control.rotateSpeed = 0.67;
  control.minDistance = 11;
  control.maxDistance = bench || loupe ? 1200 : 520;
  const dirs = loupe ? loupeViews : quiet ? [[.295,.37,1],[0,.014,1],[0,1,.0001],[0,-1,.0001]] : vane ? [[-.39,.68,1],[.015,.024,1],[0,1,.0001],[0,-1,.0001]] : cell ? [[.285,.34,1],[0,.009,1],[0,1,.0001],[0,-1,.0001]] : settled ? [[.275,.27,1],[0,.013,1],[0,1,.0001]]:wheel?[[.34,.23,1],[0,0,1],[1,.17,.07],[-.46,.2,-1]] : annular
    ? [
        [0.28, 0.29, 1],
        [0, 0, 1],
        [1, 0, 0.02],
        [0, 1, 0.0001],
        [0, -1, -0.0001],
      ]
    : bounce
      ? [
          [0.23, 0.17, 1],
          [0, 0, 1],
          [1, 0, 0.02],
        ]
      : split
        ? [
            [0.35, 0.89, 1],
            [0, 1, 0.0001],
            [0, 0, 1],
          ]
        : pressure
          ? [
              [0.43, 0.7, 1],
              [0, 1, 0.001],
              [0.2, 0.2, 1],
            ]
          : board
            ? [
                [0.29, 0.37, 1],
                [0, 1, 0.0001],
                [0, 0, 1],
              ]
            : rings
              ? [
                  [0.32, 0.13, 1],
                  [0, 1, 0.001],
                  [0, 0, 1],
                ]
              : bridge
                ? [
                    [0.36, 0.89, 1],
                    [0, 1, 0.001],
                    [0.17, 0.052, 1],
                  ]
                : opposed || reader
                  ? [
                      [0.54, 0.55, 1],
                      [0, 1, 0.001],
                      [0.23, 0.14, 1],
                    ]
                  : bubble
                    ? [
                        [0.28, 0.35, 1],
                        [0, 0, 1],
                        [1, 0.36, 0.67],
                      ]
                    : bench
                      ? [
                          [-0.26, 0.45, 1],
                          [0, 0, 1],
                          [1, 0.25, 0.17],
                        ]
                      : single
                        ? [
                            [1, 0.55, 1],
                            [0, 0.001, 1],
                            [1, 0.2, 0.23],
                          ]
                        : orb
                          ? [
                              [-0.21, 1, 0.55],
                              [0, 1, 0.0001],
                              [0.7, 0.25, 1],
                            ]
                          : [
                              [-0.32, 0.29, 1],
                              [0, 0, 1],
                              [1, 0.23, 0.31],
                            ];
  let current: Setting | undefined,
    index = 0;
  const draw = () => {
    if (!abort.aborted) {
      if (exposure) exposure.draw(scene,camera);
      else renderer.render(scene, camera);
    }
  };
  const aim = () => {
    const pcb = (vane || annular) && current?.isolate;
    if (vane) geometry.rotation.y = pcb && index===3 ? Math.PI : 0;
    const close = !pcb && !!current?.focus;
    const rimView =
      board && index === 2 && current?.rim !== undefined && close && !current.expanded && !current.isolate;
    const fov = rimView ? 1.72 : 25;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const position=wheel ? trajectory(current?.x??0,pairFilm,oil) : undefined;
    const studio = loupe ? loupeFrame(current,index,camera.aspect,geometry) : undefined;
    const centre = studio ? studio.centre : quiet ? pcb ? new T.Vector3(0,-.45,0) : close
      ? new T.Vector3(0,8.57,0)
      : new T.Vector3(0,4.7+(current?.expanded??0)*.118,0) : vane ? pcb ? new T.Vector3(0,-.45,0) : close
      ? new T.Vector3(0,9.25+(current?.expanded??0)*.23,0)
      : new T.Vector3(20.5,3.7+(current?.expanded??0)*.112,0) : cell ? new T.Vector3(0,close ? kind === "through" ? (current?.x ?? 4.5) : 1.73 : 4.5,0) : turn ? new T.Vector3(0,close && !transit ? 6.85 : 4.5,0) : settled ? new T.Vector3(0,close ? 1.73 : 3,0) : position
      ? close ? new T.Vector3(position.x,position.y,position.z)
              : new T.Vector3(0,current?.isolate?0:-11,-8+(current?.expanded??0)*(pairFilm?.29:.05))
      : pcb
      ? new T.Vector3(0, -4.43 - (current?.expanded ?? 0) * 0.155, 0)
      : bounce
        ? new T.Vector3(
            0,
            close ? (current?.x ?? 2) : 18.5 - (current?.expanded ?? 0) * (annular ? 0.075 : 0.035),
            0,
          )
        : split
          ? new T.Vector3(0, 0, close ? (current?.x ?? 14) - 7 : 0)
          : board
            ? rimView
              ? new T.Vector3(4.17, 0.53, 0)
              : new T.Vector3(0, current?.rim ? 0.53 : 0.54, 0)
            : rings
              ? new T.Vector3(0, (current?.gap ?? 3) * 0.5, 0)
              : bridge
                ? new T.Vector3(
                    close ? (current?.x ?? 0) : 0,
                    close
                      ? (current?.gap === 9 ? 1.8 : (current?.gap ?? 3) * 0.5) -
                          (current?.expanded ?? 0) / 100
                      : 2,
                    0,
                  )
                : pressure
                  ? new T.Vector3(0, 1, 0)
                  : bubble
                    ? new T.Vector3(0, close ? 40 + (current?.x ?? 0) : 55, 0)
                    : moving
                      ? new T.Vector3(0, close ? 1.2 : -2, 0)
                      : wake
                        ? new T.Vector3(close ? -1.75 : 0, close ? 0.6 : -3, 0)
                        : emission && close
                          ? emission.mesh.position.clone()
                          : bench
                            ? close
                              ? new T.Vector3(124, -25, 0)
                              : new T.Vector3(12, -29, 0)
                            : orb
                              ? new T.Vector3(current && close ? current.x : 0, 2, 0)
                              : new T.Vector3();
    const dir = new T.Vector3(...dirs[index]).normalize();
    const explosion=(current?.expanded??0)/100;
    const vertical = studio ? studio.height : comb ? close ? 22 : 71+explosion*9 : quiet ? pcb ? 37 : close ? 6.25 : 41+explosion*39 : vane ? pcb ? 37 : close ? 6.7 : 53+explosion*41 : cell ? close ? 5.95 : (index>=2?28:21)+explosion*27 : turn ? close ? transit?11.5:5.88 : (index===2 ? 28 : 29)+explosion*31 : settled ? close ? 5.55 : 36+explosion*24 : wheel ? close ? 18 : (current?.isolate ? 76:110)+explosion*37 : pcb
      ? 36
      : bounce
        ? close
          ? 6.5
          : (annular ? 63 : 55) + (current?.expanded ?? 0) * (annular ? 0.24 : 0.16)
        : split
          ? close
            ? index === 1
              ? 15
              : 9
            : index === 1
              ? 55
              : index === 2
                ? 14 + (current?.expanded ?? 0) * 0.58
                : 65 + (current?.expanded ?? 0) * 0.36
          : rimView
            ? 1.83
            : board
              ? close
                ? index === 1
                  ? 15.3
                  : 8.3
                : index === 1
                  ? 36
                  : index === 2
                    ? 10 + (current?.expanded ?? 0) * 0.23
                    : 24 + (current?.expanded ?? 0) * 0.22
              : rings
                ? close
                  ? 9
                  : index === 1
                    ? 25
                    : 16.5 + (current?.expanded ?? 0) * 0.125
                : bridge
                  ? close
                    ? 12
                    : 48
                  : pressure
                    ? close
                      ? 6
                      : 16
                    : reader
                      ? close
                        ? 23
                        : 58
                      : opposed
                        ? close
                          ? 16
                          : 43
                        : bubble
                          ? close
                            ? 10
                            : 177
                          : moving
                            ? close
                              ? 13.5
                              : 37
                            : wake
                              ? close
                                ? 12
                                : 56
                              : bench
                                ? close
                                  ? 92
                                  : 201
                                : close
                                  ? emission
                                    ? 21
                                    : single
                                      ? 8
                                      : orb
                                        ? 11
                                        : 43
                                  : orb
                                    ? 78
                                    : single
                                      ? 113
                                      : 94;
    const horizontal = studio ? studio.width : comb ? close ? 17.5 : 68+explosion*25 : quiet ? pcb ? 37 : close ? 8.6 : 52 : vane ? pcb ? 37 : close ? 9 : 96+explosion*4 : cell ? close ? 8.65 : 29 : turn ? close ? transit?9.0:7.0 : 33 : settled ? close ? 6.95 : 39 : wheel ? close ? 21 : (current?.isolate ? 73:118)+explosion*(pairFilm?143:87) : pcb
      ? 36
      : bounce
        ? close
          ? 9
          : (annular ? 45 : 25) + (current?.expanded ?? 0) * (annular ? 0.32 : 0.46)
        : split
          ? close
            ? 24
            : index === 1
              ? 46
              : 58
          : rimView
            ? 3.2
            : board
              ? close
                ? 14
                : index === 1
                  ? 35
                  : 44
              : rings
                ? close
                  ? 12
                  : 25
                : bridge
                  ? close
                    ? 17
                    : 59
                  : pressure
                    ? close
                      ? 8
                      : 17
                    : reader
                      ? close
                        ? 23
                        : 58
                      : opposed
                        ? close
                          ? 22
                          : 46
                        : bubble
                          ? close
                            ? 14
                            : 155
                          : moving
                            ? close
                              ? 25
                              : 50
                            : wake
                              ? close
                                ? 18
                                : 73
                              : bench
                                ? close
                                  ? 113
                                  : 380
                                : close
                                  ? emission
                                    ? 23
                                    : single
                                      ? 10
                                      : orb
                                        ? 15
                                        : 53
                                  : single
                                    ? 157
                                    : 104;
    const d = Math.max(vertical, horizontal / camera.aspect) / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.position.copy(centre).addScaledVector(dir, Math.min(d, bench || loupe ? 1190 : 500));
    control.target.copy(centre);
    control.update();
    draw();
  };
  let disposed = false;
  host.appendChild(canvas);
  const resize = () => {
    if (!host.clientWidth || !host.clientHeight || disposed) return;
    renderer.setSize(host.clientWidth, host.clientHeight);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    aim();
  };
  canvas.addEventListener("webglcontextlost", fail);
  control.addEventListener("change", draw);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let gap = 0,
    contact = -1;
  function change(s: Setting) {
    if (annular && !s.isolate && index >= 3) index = 0;
    const move =
      !current ||
      ((bridge || rings || board) &&
        (s.gap !== current.gap || ((s.focus || rings || board) && s.expanded !== current.expanded))) ||
      ((split || bounce || wheel || settled || comb) && s.expanded !== current.expanded) ||
      (loupe && (s.isolate!==current.isolate || s.rear!==current.rear)) ||
      (wheel && s.isolate!==current.isolate) ||
      ((annular || vane) && s.isolate !== current.isolate) ||
      (board && (s.rim !== current.rim || s.isolate !== current.isolate)) ||
      current.focus !== s.focus ||
      (s.focus && !moving && !turn && (current.x !== s.x || current.digit !== s.digit));
    emission?.set(s.digit, comb && s.isolate ? 100 : s.expanded);
    wake?.set(s);
    flow?.set(s);
    detach?.set(s.x,s.tick===1);
    if (mirror) {
      mirror.uniforms.depth.value = quiet ? 30 : reader || vane ? s.x : 0;
      mirror.uniforms.separated.value = s.expanded / 100;
      mirror.uniforms.showPads.value = settled ? Number(!s.clear && !s.isolate) : wheel || bounce ? Number(!s.clear) : s.isolate ? 0 : 1;
    }
    if (air) air.uniforms.gap.value = s.expanded * 0.4;
    if (guidance) {
      guidance.visible = !!s.rays && !s.isolate;
      guidance.position.y = (-2.6 * s.expanded) / 100;
    }
    const track = wheel && s.focus && current?.focus && current.expanded===s.expanded && s.isolate===current.isolate;
    const point = wheel ? trajectory(s.x,pairFilm,oil) : undefined;
    current = s;
    for (const { mesh: m, origin, group: g } of parts) {
      m.visible =
        !((g === "window" || g === "lid") && s.clear) &&
        !(
          s.isolate &&
          (bench
            ? g !== "trace" && g !== "floor" && g !== "drop"
            : panel
              ? g !== "digit" && g !== "screen"
              : orb
                ? g !== "drop" && g !== "pad"
                : g !== "drop" && g !== "post" && g !== "clamp")
        );
      m.position.copy(origin);
      const d = s.expanded / 100000;
      if (comb) {
        m.visible = s.isolate ? g === "row" : !(s.clear && g === "window");
        const z: Record<string, number> = {back:-23, row:-10, mask:1, cathode:13, wire:13, window:26};
        m.position.z += (z[g] ?? 0) * d;
      } else if (quiet) {
        const bottom=["pcb","seat","shim"].includes(g) || m.name==="base";
        m.visible = s.isolate ? g==="pcb" : !(s.clear && !bottom) && !(s.focus && ["upper","cap"].includes(g));
        const offset: Record<string,number>={bottom:14,lid:19};
        const levels: Record<string,number>={seat:11,post:16,fastener:29,cap:25,upper:22,window:16,drop:16,shim:5,bottom:-6};
        m.position.y += (offset[m.name] ?? levels[g] ?? 0)*d;
      } else if (vane) {
        const cover = ["drop","window","upper"].includes(g) || m.name==="bezel";
        m.visible = s.isolate ? g==="pcb" : !(s.clear && cover) && !(s.focus && g==="upper");
        if (g==="slide") m.position.x += s.x*.001;
        const offset: Record<string,number>={bezel:18,lid:28,bottom:20};
        const lift = offset[m.name] ?? (g==="window" || g==="drop" ? 23 : g==="upper" ? 34 : g==="support" ? -12 : g==="slide" ? 10 : 0);
        m.position.y+=lift*d;
      } else if (cell) {
        m.visible = !(s.isolate && g !== "drop") && !(s.clear && g === "window");
        if (g === "drop" && kind === "through") m.position.y = s.x * .001;
        if (g === "upper") m.position.y += d*12;
        if (g === "lower") m.position.y -= d*12;
        if (m.name === "floor") m.position.y -= d*6;
        if (m.name === "lid") m.position.y += d*6;
      } else if (loupe) {
        arrangeLoupe(m,g,s,d);
      } else if (turn) {
        m.visible = !(s.isolate && g !== "drop") && !(s.clear && g === "window");
        if (g === "case") m.position.y += (origin.y > .0045 ? 14 : -14)*d;
        if (m.name === "Ceiling") m.position.y += 7*d;
        if (m.name === "Floor") m.position.y -= 7*d;
      } else if (settled) {
        m.visible = !(s.isolate && g !== "drop") && !(s.clear && g === "window");
        if(g==="window") m.position.y += d*10;
        if(g==="case") m.position.y -= d*12;
      } else if (point) {
        const rest=["fork","plinth","line","pad","cap","motor","shaft"].includes(m.name);
        m.visible=!(s.isolate && rest) && !(s.clear && (g==="cell" || g==="window"));
        if(g==="drop") {
          m.position.set(point.x*.001,point.y*.001,point.z*.001);
        } else {
          m.position.z += ((pairFilm ? pairOffset:partsOffset)[m.name] || 0) * d;
          if (["line","plinth","pad"].includes(m.name)) m.position.y-=d*18;
        }
      } else if (bounce) {
        const sleeve = g === "sense" || g === "guard";
        const visible =
          !s.isolate || (annular ? g === "pcb" : g === "drop" || g === "sense" || g === "ground");
        m.visible = visible && !(s.clear && (g === "shield" || sleeve));
        if (g === "drop") {
          const stretch = s.stretch ?? 1;
          m.position.y = s.x * 0.001;
          m.scale.set(0.001 / Math.sqrt(stretch), 0.001 * stretch, 0.001 / Math.sqrt(stretch));
        } else {
          const offsets: Record<string, number> = {
            lid: 6,
            floor: -3.5,
            disk: -7.5,
            skirt: -7.5,
            band1: -3,
            band2: kind === "sleeve" || annular ? 3 : 0,
            band3: 3,
            guard: 6,
            seat: -10.5,
            cap: 3,
            back: -2,
          };
          m.position.x += (g === "shield" ? 24 : sleeve ? -18 : 0) * d;
          m.position.y += (g === "pcb" ? -15.5 : (offsets[m.name] ?? 0)) * d;
        }
      } else if (split) {
        if (g === "l" || g === "r") {
          // GLB uses the final centres in metres, CAD travel is along -Y.
          m.visible = true;
          m.position.z += (s.x - 14) * 0.001;
          m.position.x += (g === "l" ? -1 : 1) * (Math.min(1, s.x / 6) - 1) * 0.0006;
        } else {
          const [face, layer] = g.split(".");
          const sign = Number(face.slice(1));
          const pad = layer === "left" || layer === "right";
          // Remove the opaque rim and supports to expose the aperture in side view.
          m.visible =
            !(s.clear && sign === 1) &&
            (!s.isolate || pad) &&
            (index !== 2 || s.expanded !== 0 || pad || layer === "glass");
          m.position.y +=
            sign *
            (layer === "base" || layer === "lid" ? 17 : layer === "corner" || layer === "button" ? 11 : 6) *
            d;
        }
      } else if (board) {
        const upper = g.startsWith("top-"),
          layer = g.replace(/^(top|bottom)-/, "");
        m.visible =
          (!s.isolate || ["R", "Q", "R-trace", "Q-trace", "Q-barrel", "R-barrel"].includes(layer)) &&
          !(s.clear && upper);
        if (layer === "drop" && (s.rim !== undefined || contact >= 0)) {
          if (contact !== (s.rim ?? 0)) {
            contact = s.rim ?? 0;
            m.geometry.dispose();
            m.geometry = contactGeometry(contact);
          }
          const height = contact ? 1.06 : 1.08;
          m.scale.set(0.001, 0.001 * (1 - 0.002 / height), 0.001);
          m.rotation.set(0, 0, 0);
          m.position.set(0, 0.000001, 0);
        }
        if (upper && s.rim) m.position.y -= 0.00002;
        if (layer !== "drop")
          m.position.y += (upper ? 1 : -1) * d * (layer === "glass" ? 2.6 : layer === "spacer" ? 5.2 : 8.5);
      } else if (rings) {
        const h = s.gap ?? 3;
        const upper = g === "window" || g.startsWith("top-");
        const layer = g.split("-")[1] ?? "glass";
        m.visible =
          (!s.isolate || ["drop", "sense", "reference"].includes(g === "drop" ? g : layer)) &&
          !(s.clear && upper);
        if (g === "drop") {
          if (h !== gap && data) {
            m.geometry.dispose();
            m.geometry = between(data, h, true);
            gap = h;
          }
          m.scale.setScalar(0.001);
          m.rotation.set(0, 0, 0);
          m.position.set(0, 0, 0);
        } else {
          if (upper) m.position.y += (h - 3) * 0.001;
          const dz = (
            {
              glass: 1.45,
              sense: 3.6,
              reference: 4.3,
              inner: 3,
              outer: 3,
              adhesive: 5.35,
              seat: 6.6,
            } as Record<string, number>
          )[layer];
          m.position.y += (upper ? 1 : -1) * d * (dz ?? 0);
        }
      } else if (bridge) {
        m.visible = (!s.isolate || g === "drop") && !(s.clear && (g === "mask" || g === "index"));
        // The opaque spacer conceals the full droplet at a grazing angle.
        if (g === "lid" && (s.focus || index === 2)) m.visible = false;
        const h = s.gap ?? 3;
        if (g === "drop") {
          if (h !== gap && data) {
            m.geometry.dispose();
            m.geometry = between(data, h);
            gap = h;
          }
          m.scale.setScalar(0.001);
          m.rotation.set(0, 0, 0);
          m.position.set(s.x * 0.001, 0, 0);
        }
        if (g === "lid") m.scale.y = (m.scale.x * h) / 3;
        if (["mask", "window", "index"].includes(g)) m.position.y += (h - 3) * 0.001;
        m.position.y +=
          (
            {
              foot: -9,
              carrier: -7,
              rail: -7,
              screen: -7,
              seat: -7,
              floor: -1,
              drop: -1,
              lid: 5,
              window: 11,
              mask: 16,
              index: 16,
            } as Record<string, number>
          )[g] * d || 0;
        if (g === "lid") m.position.z -= 10 * d;
      } else if (reader) {
        m.visible =
          (!s.isolate || ["via", "lower", "lead"].includes(g)) &&
          !(s.clear && ["rail", "lid", "window"].includes(g));
        if (["lower", "lowerguard", "case", "lead", "via"].includes(g)) m.position.y += (5 - s.x) * 0.001;
        if (g === "rail" && m.name.startsWith("lower")) {
          // Frame spans z=-6 to -1 mm in a mesh local to the assembly origin.
          const scale = s.x / 5;
          m.scale.y = m.scale.x * scale;
          m.position.y -= (1 - scale) * 0.001;
        }
        m.position.y +=
          (
            {
              window: 17,
              lid: 11,
              floor: 4,
              drop: 4,
              rail: -3,
              lower: -10,
              lowerguard: -10,
              case: -10,
              lead: -10,
              via: -10,
            } as Record<string, number>
          )[g] * d || 0;
      } else if (opposed) {
        m.visible =
          !(s.isolate && g !== "upper" && g !== "lower") && !(s.clear && (g === "case" || g === "lid"));
        m.position.y +=
          (
            { case: -9, lower: -4, lowerguard: -4, upper: 5, upperguard: 5, window: 7.5, lid: 10 } as Record<
              string,
              number
            >
          )[g] * d || 0;
        if (g === "rail") m.position.x += d * (m.name.endsWith("1") ? -2.5 : 2.5);
      } else if (pressure) {
        m.visible = !(s.isolate && !["membrane", "drop"].includes(g)) && !(s.clear && g === "lid");
        m.position.y +=
          ({ floor: -3.02, rail: -1.72, lid: 1.62, drop: 3.7 } as Record<string, number>)[g] * d || 0;
      } else if (bubble) {
        if (g === "drop") m.position.y += s.x * 0.001;
        if (g === "liquid" && s.clear) m.visible = false;
        if (g === "case") m.position.y -= d * 16;
        if (g === "card") m.position.z -= d * 34;
        if (g === "left" || g === "right") m.position.x += d * (g === "left" ? -40 : 40);
      } else if (moving) {
        m.visible = !(s.clear && g === "index") && (!s.isolate || g === "drop" || g === "floor");
        if (g === "drop") m.position.x = s.x * 0.001;
        m.position.y += ({ drop: 7, index: -2, seat: -4, carrier: -6 } as Record<string, number>)[g] * d || 0;
      } else if (wake) {
        m.visible =
          !(s.isolate && !["drop", "floor", "back"].includes(g)) &&
          !(s.clear && g === "floor") &&
          !(g === "stop" && !s.far);
        m.position.y +=
          ({ floor: 13, drop: 13, clamp: 5, back: 1, stop: -4, carrier: -11 } as Record<string, number>)[g] *
            d || 0;
        if (!s.far && (g === "back" || g === "carrier")) m.position.y += 0.00155;
      } else if (bench) {
        m.position.y += ({ window: 42, lid: 17, case: -25 } as Record<string, number>)[g] * d || 0;
      } else if (panel) {
        m.position.z +=
          (
            { window: 30, lid: 26, screen: 15, rail: 8, digit: 2, clamp: 5, case: -9 } as Record<
              string,
              number
            >
          )[g] * d || 0;
      } else if (orb) {
        if (g === "drop") {
          m.position.x += s.x * 0.001;
          if (flow && s.fusion >= 0) m.visible = false;
        }
        m.position.y +=
          ({ window: 20, clamp: 7, case: -12, pad: -5, light: 21 } as Record<string, number>)[g] * d || 0;
      } else if (single) {
        m.position.y += ({ window: 4, drop: 24, case: -16 } as Record<string, number>)[g] * d || 0;
        if (g === "card") m.position.z -= d * 19;
      } else {
        const offset = ({ window: -19, floor: 19, light: 23, case: -8 } as Record<string, number>)[g] || 0;
        m.position.x += offset * d;
        m.position.z -= offset * d;
      }
    }
    metals.forEach((m, i) => {
      m.emissive.copy(tint);
      m.emissiveIntensity = i === s.digit ? 3.1 : 0;
    });
    if (track && point) {
      const next=new T.Vector3(point.x,point.y,point.z);
      camera.position.add(next.clone().sub(control.target));
      control.target.copy(next);
      control.update();
      draw();
    } else if (move) aim();
    else draw();
  }
  return {
    change,
    look(n) {
      index = n;
      if ((bridge || split) && current) change(current);
      aim();
    },
    zoom(f) {
      const dir = camera.position.clone().sub(control.target);
      camera.position.copy(control.target).add(dir.multiplyScalar(f));
      control.update();
      draw();
    },
    dispose() {
      disposed = true;
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", fail);
      control.removeEventListener("change", draw);
      control.dispose();
      release();
      target.dispose();
      exposure?.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
