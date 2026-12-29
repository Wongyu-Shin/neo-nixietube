import * as THREE from "three"
import { HDRLoader } from "three/addons/loaders/HDRLoader.js"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { OrbitControls } from "three/addons/controls/OrbitControls.js"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { metalHeights, vertex } from "./fountain/rock/mesh"
import { fiberSurface } from "./fountain/fiber/mesh"
import { plan, url } from "./paths"
import { offset as paperOffset } from "./fountain/bottle/fitting"
import dry from "./data/dry.json"

export type Kind =
  | "bank"
  | "cards"
  | "pair"
  | "three"
  | "column"
  | "matrix"
  | "rim"
  | "rig"
  | "relay"
  | "paper"
  | "wave"
  | "beat"
  | "mock"
  | "swing"
  | "scope"
  | "rod"
  | "rock"
  | "orbit"
  | "lateral"
  | "liner"
  | "bottle"
  | "probe"
  | "coin"
  | "sole"
  | "gauge"
  | "single"
  | "sectors"
  | "cup"
  | "coupon"
  | "pail"
  | "fiber"
export type Surface = { radii: number[]; line: number[]; ray?: number[][] }
export type Settings = {
  digit: number
  amount: number
  mode: string
  pose: number
  turn: number
  lift: number
  pixels?: boolean[]
  surface?: Surface
}
type Obj = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
const centers: Record<Kind, number> = {
  bank: -6.75,
  cards: -9,
  pair: -0.75,
  three: -1.5,
  column: 0,
  matrix: 0,
  rim: -6.75,
  rig: 0,
  relay: 0,
  paper: 0,
  wave: 0,
  beat: 0,
  mock: 0,
  swing: 0,
  scope: 0,
  rod: 0,
  rock: 0,
  orbit: 0,
  lateral: 0,
  liner: 0,
  bottle: 0,
  probe: 0,
  coin: 0,
  sole: 0,
  gauge: 0,
  single: 0,
  sectors: 0,
  cup: 0,
  coupon: 0,
  pail: 0,
  fiber: 0,
}
const wire = (key: Kind) => ["bank", "three", "pair", "cards", "rim"].includes(key)
function liquid(o: Obj, { radii, line }: Surface) {
  const p = o.geometry.getAttribute("position")
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 11) continue
    const r = Math.hypot(p.getX(i), p.getZ(i))
    let j = 1
    while (j + 1 < radii.length && r > radii[j]) j++
    const k = (r - radii[j - 1]) / (radii[j] - radii[j - 1])
    p.setY(i, 21 + line[j - 1] * (1 - k) + line[j] * k)
  }
  p.needsUpdate = true
  o.geometry.computeVertexNormals()
}
function dispose(root: THREE.Object3D) {
  root.traverse((child) => {
    const o = child as Obj
    if (!o.isMesh && !(child as THREE.LineSegments).isLineSegments) return
    o.geometry.dispose()
    const mats = Array.isArray(o.material) ? o.material : [o.material]
    for (const mat of mats) {
      mat.map?.dispose()
      mat.dispose()
    }
  })
}

// Each tile stores sqrt(illuminance) in an 8-bit grey image. Reconstruct
// a relative linear intensity before Three samples it with sRGB decoding.
async function receiver(kind: Kind) {
  const img = new Image()
  img.src = url(kind === "paper" ? "/views/dry-strip.png" : "/views/irradiance.png")
  await img.decode()
  const c = document.createElement("canvas")
  c.width = img.width
  c.height = img.height
  const g = c.getContext("2d")!
  g.drawImage(img, 0, 0)
  const pixels = g.getImageData(0, 0, c.width, c.height)
  const data = pixels.data
  const color = new THREE.Color()
  for (let i = 0; i < data.length; i += 4) {
    color.setScalar((data[i] / 255) ** 2).convertLinearToSRGB()
    data[i] = data[i + 1] = data[i + 2] = Math.round(255 * color.r)
  }
  g.putImageData(pixels, 0, 0)
  const texture = new THREE.CanvasTexture(c)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = false
  texture.minFilter = THREE.LinearFilter
  texture.repeat.set(19 / c.width, 119 / c.height)
  return texture
}
// The metal sees a Cycles panorama from just above its calculated centre.
// Use the studio scene only for the metal: the panorama was shot inside the glass.
function metalEnvironment(raw: ReturnType<HDRLoader["parse"]>, generator: THREE.PMREMGenerator) {
  const tex = new THREE.DataTexture(raw.data, raw.width, raw.height, THREE.RGBAFormat, raw.type)
  tex.colorSpace = THREE.LinearSRGBColorSpace
  tex.flipY = true
  tex.minFilter = tex.magFilter = THREE.LinearFilter
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.needsUpdate = true
  try {
    return generator.fromEquirectangular(tex)
  } finally {
    tex.dispose()
  }
}

export async function createViewer(host: HTMLElement, kind: Kind, signal: AbortSignal) {
  const file = url("/views/" + kind + ".glb")
  const buffer = await (await fetch(file, { signal })).arrayBuffer()
  signal.throwIfAborted()
  const oneCoil = kind === "single" || kind === "sectors" || kind === "cup" || kind === "fiber"
  const freeSurface = kind === "rock" || kind === "orbit" || oneCoil
  const mesh = freeSurface
    ? await (await fetch(plan(kind + "-surface.f32"), { signal })).arrayBuffer()
    : null
  const fiber = kind === "fiber" && mesh ? fiberSurface(mesh) : null
  const shape = freeSurface && mesh ? (kind === "fiber" ? fiber!.at : metalHeights(mesh, kind)) : null
  const studio = oneCoil
    ? new HDRLoader().parse(
        await (
          await fetch(
            url("/views/" + (kind === "cup" || kind === "fiber" ? kind : "single") + "-studio.hdr"),
            { signal },
          )
        ).arrayBuffer(),
      )
    : null
  const radiance = kind === "relay" || kind === "paper" ? await receiver(kind) : null
  const model = (await new GLTFLoader().parseAsync(buffer, "")).scene
  if (signal.aborted) {
    radiance?.dispose()
    dispose(model)
    return
  }
  const scene = new THREE.Scene()
  const dryFixture = kind === "gauge" || kind === "probe" || kind === "coin" || kind === "sole"
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" })
  const canvas = renderer.domElement
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure =
    kind === "rod" || freeSurface || kind === "lateral"
      ? 0.79
      : kind === "swing"
        ? 0.76
        : kind === "mock" || kind === "liner" || kind === "bottle" || dryFixture
          ? 0.53
          : kind === "beat"
            ? 0.86
            : 1.12
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
  const room = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const env = generator.fromScene(room, 0.03)
  const reflected = studio ? metalEnvironment(studio, generator) : null
  scene.environment = env.texture
  scene.environmentIntensity = 0.78
  room.dispose()
  generator.dispose()
  const light = new THREE.DirectionalLight(0xffead4, 1.75)
  light.position.set(1, 2, 3)
  const rim = new THREE.DirectionalLight(0xbcdcff, 2.1)
  rim.position.set(-2, 0.4, -1)
  scene.add(light, rim, new THREE.HemisphereLight(0xe1f0ff, 0x736252, 0.89))
  const pivot = new THREE.Group()
  pivot.add(model)
  scene.add(pivot)
  const bounds = new THREE.Box3().setFromObject(model)
  const size = bounds.getSize(new THREE.Vector3())
  const center = bounds.getCenter(new THREE.Vector3())
  const vessel = kind === "column" || kind === "relay" || kind === "wave" || kind === "beat"
  if (vessel) center.set(0, 0.07, 0)
  if (kind === "beat") center.set(0, 0.018, 0)
  if (kind === "wave") center.set(0, 0.004, 0)
  if (kind === "paper") center.set(0, 0.054, -0.009)
  if (kind === "rig") center.set(0, 0.017, -0.004)
  if (wire(kind)) center.set(0, 0, centers[kind] * 0.001)
  model.position.copy(center).negate()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.0005, 8)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.enableDamping = false
  orbit.zoomSpeed = 0.72
  orbit.rotateSpeed = 0.65
  orbit.enableZoom = false
  let invalidated = 0,
    alive = true
  const redraw = () => {
    if (invalidated || !alive) return
    invalidated = requestAnimationFrame(() => {
      if (alive) {
        renderer.render(scene, camera)
        canvas.dataset.ready = "true"
      }
      invalidated = 0
    })
  }
  orbit.addEventListener("change", redraw)
  const entries: {
    o: Obj
    material: THREE.MeshStandardMaterial
    color: THREE.Color
    p: THREE.Vector3
    rotation: THREE.Euler
  }[] = []
  const originals = new Set<THREE.Material>()
  model.traverse((child) => {
    const o = child as Obj
    if (!o.isMesh) return
    originals.add(o.material)
    const mat = (o.material = o.material.clone())
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox()
    if (
      kind === "beat" ||
      kind === "mock" ||
      kind === "swing" ||
      kind === "scope" ||
      kind === "rod" ||
      kind === "lateral" ||
      kind === "liner" ||
      kind === "bottle" ||
      dryFixture ||
      freeSurface
    )
      o.userData.group ??= o.parent?.userData.group
    const k = o.userData.group
    if (reflected && (k === "rock" || k === "wet")) {
      mat.envMap = reflected.texture
      mat.envMapIntensity = 0.83
    }
    if (kind === "lateral" && k === "thread") {
      // One-pixel centreline for the full-length view, where wire width is subpixel.
      const box = o.geometry.boundingBox!
      const z = (box.min.z + box.max.z) / 2
      o.add(
        new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, box.min.y, z),
            new THREE.Vector3(0, box.max.y, z),
          ]),
          new THREE.LineBasicMaterial({ color: 0xe4d6b6, toneMapped: false }),
        ),
      )
    }
    if (["lower", "upper"].includes(k)) {
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(o.geometry, 25),
        new THREE.LineBasicMaterial({
          color: 0xa8d9e3,
          transparent: true,
          opacity: 0.23,
          depthWrite: false,
        }),
      )
      o.add(outline)
    }
    if (
      ["lower", "upper", "window", "glass", "vial", "dome", "water"].includes(k) ||
      (kind === "fiber" && ["fiber", "guard"].includes(k))
    ) {
      if ("transmission" in mat) mat.transmission = 0
      mat.transparent = true
      mat.depthWrite = false
      mat.opacity = k === "window" ? 0.085 : kind === "bank" || kind === "rim" ? 0.073 : 0.17
      mat.color.set(k === "water" ? 0x67bed0 : 0x486578)
      if (k === "water") mat.opacity = 0.8
      mat.roughness = 0.2
      mat.metalness = 0.48
    }
    if (fiber && k === "fiber") {
      mat.color.set(0x92f6ed)
      mat.metalness = 0.28
      mat.opacity = 0.83
    }
    if (fiber && (k === "rock" || k === "wet")) {
      const p = o.geometry.getAttribute("position")
      o.userData.sample = Int32Array.from({ length: p.count }, (_, i) =>
        k === "wet" && p.getY(i) < 6 ? -1 : fiber.vertex(p.getX(i), p.getZ(i)),
      )
    }
    entries.push({
      o,
      material: mat,
      color: mat.color.clone(),
      p: o.position.clone(),
      rotation: o.rotation.clone(),
    })
  })
  for (const m of originals) m.dispose()
  const segments = radiance
    ? Array.from({ length: kind === "paper" ? 3 : 7 }, (_, i) => {
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.00023, 0.00023, 1, 12),
          new THREE.MeshBasicMaterial({
            color: i < (kind === "paper" ? 2 : 4) ? 0xffc279 : 0xff7836,
            toneMapped: false,
          }),
        )
        model.add(beam)
        beam.visible = false
        return beam
      })
    : []
  const fit = () => {
    const radius =
      kind === "liner"
        ? 0.0225 * Math.max(1, 1 / camera.aspect)
        : detail
          ? span * Math.max(1, 1 / camera.aspect)
          : Math.max(size.y, size.x / camera.aspect, size.z) * 0.62
    return radius / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  }
  let fov = 1,
    view = -1,
    detail = "",
    span = 0
  let swingSide = -1
  function home(pose: number) {
    const angle =
      kind === "fiber" && detail === "봉 확대"
        ? [-0.48, 0.48, 1]
        : kind === "fiber" && detail === "고정부"
          ? [0.45, 1, 0.44]
          : oneCoil
            ? detail === "외관"
              ? [0.71, 0.34, 1]
              : detail === "코일"
                ? [0.48, 0.56, 1]
                : detail === "압력 경계"
                  ? [0.26, 0.24, 1]
                  : [0.04, 0.65, 1]
            : kind === "sole"
              ? detail === "원통"
                ? [0.72, 0.32, 1]
                : detail === "선 출구"
                  ? [-1, 0.24, 0.45]
                  : detail === "맞물림"
                    ? [0.02, 1, 0.17]
                    : [-0.48, 0.53, 1]
              : kind === "coin"
                ? detail === "동전 확대"
                  ? [0.2, 0.64, 1]
                  : [0.49, 0.41, 1]
                : kind === "probe"
                  ? detail === "두 판"
                    ? [0.5, 0.34, 1]
                    : [0.24, 0.92, 1]
                  : kind === "bottle"
                    ? detail === "구멍 확대"
                      ? [-0.18, 1, 0.33]
                      : [0.19, 0.39, 1]
                    : kind === "lateral"
                      ? detail === "표식"
                        ? [0.014, 0.018, 1]
                        : [0.25, 0.28, 1]
                      : freeSurface
                        ? detail === "외관"
                          ? [0.19, 0.2, 1]
                          : [0.1, 0.64, 1]
                        : kind === "rod"
                          ? detail === "외관"
                            ? [0.21, 0.21, 1]
                            : detail === "시험대"
                              ? [0.79, 0.49, 1]
                              : detail === "한 코일"
                                ? [0.68, 0.47, 1]
                                : detail === "액면"
                                  ? [0.18, 0.59, 1]
                                  : [0.62, 0.9, 1]
                          : kind === "scope"
                            ? detail === "전체 배치"
                              ? [0.83, 1.13, 1]
                              : detail === "물과 눈금"
                                ? [0.18, 0.13, 1]
                                : [0.32, 0.52, 1]
                            : kind === "swing"
                              ? detail === "표식"
                                ? [0, 0, 1]
                                : swingSide > 0
                                  ? [-0.67, 0.32, 1]
                                  : [0.67, 0.32, 1]
                              : detail === "광선"
                                ? [-1, 0.03, 0.16]
                                : kind === "paper"
                                  ? [0.29, 0.32, 1]
                                  : kind === "mock"
                                    ? [0.16, 0.5, 1]
                                    : vessel
                                      ? detail === "액면"
                                        ? [0.14, 0.91, 1]
                                        : kind === "beat"
                                          ? detail === "단면"
                                            ? [0.105, 0.092, 1]
                                            : [0.3, 0.34, 1]
                                          : kind === "wave"
                                            ? [0.08, 0.26, 1]
                                            : detail
                                              ? [0.78, 0.54, 1]
                                              : [0.29, 0.18, 1]
                                      : kind === "rig"
                                        ? [0.9, 0.72, 1]
                                        : kind === "matrix"
                                          ? [0.26, 0.32, 1]
                                          : kind === "liner"
                                            ? [-0.75, 1.27, 0.64]
                                            : [0.56, -0.34, 1]
    const raw =
      kind === "pail"
        ? [
            [0.38, 0.49, 1],
            [0, 0, 1],
            [1, 0, 0.0001],
            [0.0001, 1, 0.0001],
          ][pose % 4]
        : kind === "coupon"
          ? [
              [0.31, 0.16, 1],
              [0, 0, 1],
              [1, 0, 0.00001],
              [0.001, 1, 0.001],
            ][pose % 4]
          : kind === "gauge"
            ? [
                [0.35, 0.33, 1],
                [0, 0, 1],
                [1, 0, 0.00001],
                [0.02, 1, 0.02],
              ][pose % 4]
            : kind === "sole"
              ? [angle, [1, 0, 0.00001], [0, 0, 1], [0.01, 1, 0.01]][pose % 4]
              : [angle, [0, 0, 1], [1, 0, 0.00001], [0.1, 1, 0.05]][pose % 4]
    camera.position.set(raw[0], raw[1], raw[2]).normalize().multiplyScalar(fov)
    camera.up.set(0, 1, 0)
    orbit.target.set(0, 0, 0)
    orbit.update()
    redraw()
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = host
    if (!w || !h) return
    const zoom = camera.position.length() / fov
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    fov = fit()
    orbit.minDistance = fov * 0.2
    orbit.maxDistance = fov * 3.8
    if (view >= 0) camera.position.setLength(fov * zoom)
    else home(0)
    orbit.update()
    redraw()
  }
  function update(s: Settings) {
    if (kind === "swing" && swingSide !== s.digit) {
      swingSide = s.digit
      view = -1
    }
    const focus =
      freeSurface ||
      kind === "lateral" ||
      kind === "bottle" ||
      kind === "coupon" ||
      kind === "pail" ||
      dryFixture
        ? s.mode
        : kind === "rod"
          ? s.mode || "외관"
          : kind === "scope" || kind === "swing"
            ? s.mode
            : kind === "mock"
              ? "모형"
              : kind === "wave" || (kind === "beat" && s.mode === "단면")
                ? s.mode
                : (radiance && s.mode === "광선") ||
                    (vessel && (s.mode === "액면" || s.mode === "하단 확대")) ||
                    (kind === "rig" && s.mode === "고리만")
                  ? s.mode
                  : ""
    if (focus !== detail) {
      detail = focus
      span = oneCoil
        ? detail === "외관"
          ? kind === "cup"
            ? 0.061
            : 0.085
          : detail === "코일"
            ? 0.047
            : detail === "압력 경계"
              ? 0.071
              : 0.0163
        : kind === "sole"
          ? detail === "원통"
            ? 0.085
            : detail === "층 분리"
              ? 0.056
              : 0.047
          : kind === "coin"
            ? detail === "동전 확대"
              ? 0.03
              : 0.081
            : kind === "probe"
              ? detail === "층 벌리기"
                ? 0.042
                : 0.081
              : kind === "bottle"
                ? detail === "구멍 확대"
                  ? 0.024
                  : 0.093
                : freeSurface
                  ? detail === "외관"
                    ? 0.068
                    : 0.0175
                  : kind === "lateral"
                    ? detail === "전체 길이"
                      ? 0.37
                      : detail === "표식"
                        ? 0.0087
                        : 0.052
                    : kind === "rod"
                      ? detail === "액면"
                        ? 0.021
                        : detail === "외관"
                          ? 0.069
                          : detail === "바닥"
                            ? 0.038
                            : detail === "한 코일"
                              ? 0.046
                              : 0.079
                      : kind === "scope"
                        ? detail === "전체 배치"
                          ? 0.221
                          : detail === "물과 눈금"
                            ? 0.044
                            : 0.092
                        : kind === "swing"
                          ? detail === "전체"
                            ? 0.123
                            : detail === "표식"
                              ? 0.03
                              : 0.057
                          : kind === "mock"
                            ? 0.085
                            : kind === "beat" && detail === "단면"
                              ? 0.047
                              : kind === "wave" && detail !== "액면"
                                ? 0.044
                                : detail === "광선"
                                  ? kind === "paper"
                                    ? 0.065
                                    : 0.058
                                  : detail === "액면"
                                    ? 0.013
                                    : kind === "rig"
                                      ? 0.016
                                      : 0.051
      model.position.copy(center).negate()
      if (kind === "pail") {
        span = detail === "펼치기" ? 0.076 : 0.071
        model.position.set(0, -0.063, 0)
      } else if (kind === "coupon") {
        span = detail === "접점 확대" ? 0.0056 : 0.0175
        model.position.set(0, detail === "층 분리" ? -0.0054 : -0.0025, 0)
      } else if (kind === "gauge") {
        span = detail === "바닥 깊이" ? 0.047 : detail === "눈금 확대" ? 0.02 : 0.036
        model.position.set(0, detail === "바닥 깊이" ? -0.041 : detail === "눈금 확대" ? -0.018 : -0.03, 0)
      } else if (kind === "sole")
        model.position.set(0, detail === "원통" ? -0.035 : detail === "층 분리" ? 0.002 : 0.014, 0)
      else if (kind === "probe") model.position.y = -0.012
      else if (kind === "bottle") model.position.set(0, detail === "구멍 확대" ? -0.1 : -0.05, 0)
      else if (kind === "fiber" && detail === "봉 확대") {
        span = 0.00245
        model.position.set(-0.006, -0.0112, 0)
      } else if (kind === "fiber" && detail === "고정부") {
        span = 0.017
        model.position.set(0, -0.064, 0)
      } else if (oneCoil)
        model.position.set(
          0,
          detail === "외관"
            ? kind === "cup"
              ? -0.015
              : -0.038
            : detail === "코일"
              ? 0.014
              : detail === "압력 경계"
                ? -0.052
                : kind === "cup" || kind === "fiber"
                  ? -0.01
                  : -0.014,
          0,
        )
      else if (freeSurface) model.position.set(0, detail === "외관" ? -0.021 : -0.009, 0)
      else if (kind === "lateral")
        model.position.set(
          0,
          detail === "전체 길이" ? -0.3 : detail === "표식" ? -0.013 : 0,
          detail === "표식" ? -0.0074 : 0,
        )
      else if (kind === "rod") {
        model.position.set(
          0,
          detail === "외관"
            ? -0.021
            : detail === "바닥"
              ? 0.014
              : detail === "액면"
                ? -0.008
                : detail === "한 코일"
                  ? 0
                  : -0.01,
          detail === "시험대" ? 0.018 : 0,
        )
      } else if (kind === "wave" && detail !== "액면") model.position.set(0, -0.004, 0)
      else if (kind === "scope") {
        if (detail === "전체 배치") model.position.set(-0.009, -0.059, -0.064)
        else if (detail === "물과 눈금") model.position.set(-0.009, -0.06, 0)
        else model.position.set(-0.003, -0.072, 0)
      } else if (kind === "swing")
        model.position.set(0, detail === "전체" ? -0.103 : -0.04, detail === "표식" ? -0.01752 : 0)
      else if (kind === "mock") model.position.set(0, -0.056, 0)
      else if (kind === "beat" && detail === "단면") model.position.set(0, -0.0175, 0)
      else if (detail === "광선") model.position.set(0, -0.054, 0.009)
      else if (detail) model.position.set(0, detail === "액면" ? -0.021 : -0.0045, 0)
      view = -1
      resize()
    }
    if (kind === "coin")
      model.position.set(0, detail === "동전 확대" ? -0.021 - 0.001 * s.lift : -0.011 - 0.0005 * s.lift, 0)
    if (kind === "probe")
      model.position.set(
        detail === "층 벌리기" ? -s.amount * 0.001 : 0,
        detail === "두 판" ? -0.012 - 0.0005 * s.lift : detail === "층 벌리기" ? -0.014 : -0.004,
        detail === "층 벌리기" ? -0.008 : 0,
      )
    if (kind === "bottle" && detail !== "구멍 확대") {
      const height = Math.max(100.1, s.amount)
      const fitSpan = Math.max(0.087, 0.00064 * height)
      model.position.y = -height * 0.0005
      if (span !== fitSpan) {
        span = fitSpan
        resize()
      }
    }
    if (s.pose !== view) {
      view = s.pose
      home(view)
    }
    if (radiance) {
      const n = Math.round(s.turn) % (kind === "paper" ? 2 : 72)
      radiance.offset.set(
        ((n % 12) * 20 + 0.5) / radiance.image.width,
        (Math.floor(n / 12) * 120 + 0.5) / radiance.image.height,
      )
      const ray = (kind === "paper" ? dry[n].ray : s.surface?.ray)?.map(
        ([y, z]) => new THREE.Vector3(0, z * 0.001, y * 0.001),
      )
      segments.forEach((segment, i) => {
        segment.visible = !!ray && detail === "광선"
        if (!segment.visible || !ray) return
        const start = ray[i],
          end = ray[i + 1]
        segment.position.lerpVectors(start, end, 0.5)
        segment.scale.y = start.distanceTo(end)
        segment.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          end.clone().sub(start).normalize(),
        )
      })
    }
    for (const { o, material: m, color, p, rotation } of entries) {
      const k = o.userData.group,
        n = o.userData.digit
      o.position.copy(p)
      o.rotation.copy(rotation)
      m.color.copy(color)
      o.visible = true
      m.emissive.setHex(0)
      m.emissiveIntensity = 1
      if (kind === "pail") {
        if (k === "slide" || k === "target") o.position.y += 40 - s.lift
        if (detail === "앞면 열기" && (k.endsWith("Front") || k.endsWith("Side"))) o.visible = false
        if (detail === "펼치기") {
          o.position.x += k.startsWith("guard") ? -43 : k.startsWith("pail") ? 17 : 60
        }
        if (k === "target") {
          m.emissive.setHex(0xff730b)
          m.emissiveIntensity = 0.38
        }
        continue
      }
      if (kind === "coupon") {
        const separated = detail === "층 분리"
        if (k.startsWith("jaw")) o.visible = detail === "조립"
        if (k === "head" || k === "base") o.visible = detail !== "전극 제거" && detail !== "접점 확대"
        if (["upper", "head", "jawhead"].includes(k))
          o.position.y += s.lift - 2 + (separated ? s.amount * 6 : 0)
        if (separated && (k === "head" || k === "base"))
          o.position.y += s.amount * (k === "head" ? 3.5 : -3.5)
        if (k === "alloy") {
          m.metalness = 1
          m.roughness = 0.16
          m.envMapIntensity = 1.5
        }
        continue
      }
      if (kind === "gauge") {
        const depth = detail === "바닥 깊이"
        if (k === "measure") {
          o.visible = depth
          o.position.x += s.lift - 20
          o.position.y += 2
        }
        if (k === "water") {
          o.visible = !depth
          m.opacity = 0.65
          const attr = o.geometry.getAttribute("position")
          const before = o.userData.level ?? 18
          const now = 6 + 12 * s.digit
          if (before !== now) {
            for (let j = 0; j < attr.count; j++) {
              const y = attr.getY(j)
              if (y > 3) attr.setY(j, y + now - before)
            }
            attr.needsUpdate = true
            o.geometry.computeVertexNormals()
            o.geometry.computeBoundingSphere()
            o.userData.level = now
          }
        }
        if (k === "vial") m.opacity = 0.12
        continue
      }
      if (kind === "sole") {
        const open = detail === "층 분리"
        if (k === "paper") o.visible = detail === "원통"
        if (k === "shell") o.visible = detail === "원통" || detail === "선 출구" || detail === "맞물림"
        if (k === "seat") o.visible = detail === "원통" || detail === "선 출구"
        if (k === "ring-upper") o.visible = detail !== "코일"
        if (open) {
          const shift =
            k === "ring-upper"
              ? 28
              : k === "ring-lower"
                ? 3
                : k === "post" || k === "wrap"
                  ? 1
                  : k === "coils"
                    ? 4.5 + 6.5 * n
                    : 0
          o.position.y += shift * s.amount
        }
        continue
      }
      if (freeSurface && shape) {
        if (k === "rock" || k === "wet") {
          const h = shape(s.turn)
          const p = o.geometry.getAttribute("position")
          for (let i = 0; i < p.count; ++i) {
            if (kind === "fiber") {
              const j = o.userData.sample[i]
              if (j >= 0) p.setY(i, h[j])
            } else {
              if (k === "wet" && p.getY(i) < (kind === "cup" ? 6 : oneCoil ? 10 : 7)) continue
              p.setY(i, h[vertex(p.getX(i), p.getZ(i), kind)])
            }
          }
          p.needsUpdate = true
          o.geometry.computeVertexNormals()
          if (kind === "single") o.scale.x = o.scale.z = s.turn >= 192 ? 11.471 / 11.496 : 1
        }
        if (detail === "금속만") o.visible = k === "rock" || k === "wet"
        if (k === "glass" || k === "vial") m.opacity = detail === "액면" ? 0.074 : 0.15
        if (oneCoil) {
          if (detail === "코일")
            o.visible = ["post", "coils", "wrap", "base", "ring-lower", "shim"].includes(k)
          if (detail === "압력 경계") {
            o.visible = ["feet", "glass", "vial", "wet", "rock"].includes(k)
            if (k === "glass") m.color.set(0x478eb6)
            if (k === "vial") m.color.set(0xfdb35e)
          }
          if (detail === "액면") o.visible = ["vial", "wet", "rock"].includes(k)
          if (fiber) {
            if (detail === "액면") o.visible ||= k === "fiber"
            if (detail === "봉 확대") o.visible = ["rock", "wet", "fiber"].includes(k)
            if (detail === "고정부") o.visible = ["vial", "fiber", "latch", "grip"].includes(k)
          }
          continue
        }
      }
      if (kind === "coin") {
        if (["board1", "blank", "lip", "lid"].includes(k)) o.position.y += s.lift
        if (k === "lid") o.visible = detail === "덮개 닫기"
        if (k === "blank") {
          o.visible = s.digit === 2
          if (detail === "동전 확대") o.position.y += 4 + 5 * n
        }
        if (k === "risers") o.scale.y = (16.2 + s.lift) / 16.2
      }
      if (kind === "probe") {
        const open = detail === "층 벌리기"
        o.visible = detail === "두 판" || (!open && k === "board0") || k === "pair72"
        if (k === "pair72" || k === "pair24") o.position.x += (k === "pair72" ? s.amount : s.digit) - 10
        if (k === "board1" || k === "pair24") o.position.y += s.lift
        if (k === "risers") o.scale.y = (15.2 + s.lift) / 15.2
        if (open && k === "pair72") {
          if (n != null) o.position.y += n * 6
          else o.visible = o.name === "pair72base"
        }
      }
      if (kind === "bottle") {
        const delta = paperOffset(k, s.digit, s.lift)
        if (delta) o.position.set(p.x + delta[0], p.y + delta[1], p.z + delta[2])
      }
      if (kind === "liner") o.position.y += (k === "insert" ? 0.5 : -0.5) * s.lift
      if (kind === "lateral") {
        if (k === "float") o.position.x += s.turn
        if (k === "thread") {
          o.rotation.z += s.turn / 600
          o.position.x += (s.turn * 621.25) / 600
          o.children[0].visible = detail === "전체 길이"
        }
        if (k === "hanger") o.visible = detail === "전체 길이"
      }
      if (kind === "rod") {
        const witness = detail === "시험대",
          dry = detail === "바닥" || detail === "한 코일" || witness
        if (["arm", "height", "rotor", "thread"].includes(k)) {
          o.visible = witness
          if (k === "height") o.visible = witness && s.lift >= [2, 5, 9][n]
          else o.position.y += s.lift
          if (k === "rotor") o.rotation.y = THREE.MathUtils.degToRad(s.turn)
        }
        if (k === "glass" || k === "pool" || k === "shell") o.visible = !dry
        if (k === "post" && s.digit === 0) {
          m.color.setHex(0xe5a746)
          m.metalness = 0
        } else if (k === "post") m.metalness = 0.44
        if (detail === "한 코일" && n === 3) {
          if (k === "post") o.position.y += s.amount * 0.12
          if (k === "washer") o.position.y += s.amount * 0.25
          if (k === "spool" || k === "winding") o.position.y += s.amount * 0.3
          if (k === "lead" && s.amount > 0) o.visible = false
        }
      }
      if (kind === "scope") {
        if (k === "camera" || k === "guide") o.visible = detail === "전체 배치"
        if (k === "shade") o.visible = detail === "전체 배치"
        if (k === "slit" && s.amount !== 0) {
          const angle = THREE.MathUtils.degToRad(s.amount)
          o.rotation.y += angle
        }
      }
      if (kind === "swing") {
        const side = s.digit === 1 ? 1 : -1
        if (k === "axis") {
          if (side > 0) o.rotation.y = Math.PI
          o.position.x += side * (s.lift - 8)
        }
        if (k === "hoop") o.position.x += s.turn
        if (k === "cord") {
          const arr = o.geometry.getAttribute("position")
          const rest = (o.userData.undisturbed ??= Array.from({ length: arr.count }, (_, i) => arr.getX(i)))
          for (let i = 0; i < arr.count; i++) arr.setX(i, rest[i] + (s.turn * (204.03 - arr.getY(i))) / 150)
          arr.needsUpdate = true
        }
      }
      if (kind === "mock") {
        if (k === "top") o.position.y += Math.max(0, s.amount - 50) * 0.32
        if (k === "roll") o.position.y += s.amount <= 50 ? s.amount * 0.9 : 45 + 0.32 * (s.amount - 50)
      }
      if (wire(kind)) {
        if (kind === "rim") {
          if (s.mode === "기본 열 장" && (k === "anode" || (k === "lower" && p.z > 2))) o.visible = false
          if (
            s.mode !== "앞뒤" &&
            (k === "rear" || (k === "upper" && p.z < -15) || (k === "base" && p.z < -15))
          )
            o.visible = false
          if (k === "anode" || k === "rear") {
            m.emissive.set(0x228fd7)
            m.emissiveIntensity = 1.02
            m.color.setHex(0x142d42)
          }
        }
        if (s.mode === "선만" && k !== "wire") o.visible = false
        if (s.mode === "한 층" && (n !== s.digit || k !== "wire")) o.visible = false
        if (k === "wire" && n === s.digit) {
          m.emissive.set(0xff6226)
          m.emissiveIntensity = 1.12
          m.toneMapped = false
          m.metalness = 1
          m.color.setHex(0x0a0604)
          m.roughness = 0.62
        } else if (k === "wire") {
          m.toneMapped = true
          m.metalness = 0.86
          m.roughness = 0.36
          m.color.multiplyScalar(kind === "cards" ? 0.54 : 0.3)
        }
        // Swept wires have their Z coordinate baked into the mesh.
        const z = k === "wire" || k === "anode" || k === "rear" ? o.geometry.boundingBox!.min.z + 0.2 : p.z
        o.position.z +=
          ((z - centers[kind]) * s.amount * (kind === "pair" ? 5 : kind === "three" ? 4 : 1)) / 28
      }
      if (kind === "matrix") {
        o.position.z += ((o.userData.shift ?? 0) * s.amount) / 100
        if (k === "spot") {
          o.visible = !!s.pixels?.[o.userData.digit]
          if (o.visible) {
            m.emissive.set(0xff4e04)
            m.emissiveIntensity = 4
          }
        }
      }
      if (k === "screen" && radiance) {
        m.polygonOffset = true
        m.polygonOffsetFactor = -1
        m.polygonOffsetUnits = -5
        m.color.setHex(kind === "paper" ? 0x534536 : 0x221910)
        m.emissiveMap = radiance
        m.emissive.setHex(0xff8032)
        m.emissiveIntensity = kind === "paper" ? 12 : 46
      }
      if (kind === "paper") {
        if (s.mode === "광선" && (k === "cheek" || k === "channel")) o.visible = false
        if (k === "cheek") o.position.x += n * s.amount * 0.16
        if (k === "pupil") o.position.z -= 0.07
        if (k === "film") {
          const choice = dry[s.turn]
          const tilt = THREE.MathUtils.degToRad(choice.tilt)
          const depth = Math.hypot(p.y - dry[0].z, p.z)
          o.rotation.x = -tilt
          o.position.y = choice.z - depth * Math.cos(tilt)
          o.position.z = depth * Math.sin(tilt)
        }
      }
      if (vessel || kind === "rig") {
        if (k === "stator") {
          const d = s.amount * 0.16
          o.position.x += d * Math.cos((n * Math.PI) / 2)
          o.position.z -= d * Math.sin((n * Math.PI) / 2)
        }
        if (kind === "rig") {
          const offset = s.mode === "조립" ? s.lift : 0
          if (k === "shim") o.visible = offset >= 4 * n
          if (["rotor", "thread", "holder"].includes(k)) o.position.y += offset
          if (k === "rotor") o.rotation.y = (s.turn * Math.PI) / 180
          if (s.mode === "고리만" && k !== "rotor" && k !== "thread") o.visible = false
          if (s.mode === "코일만" && k !== "stator" && k !== "socket") o.visible = false
        } else {
          if (s.mode === "광선")
            o.visible = ["lightpath", "glass", "meniscus", "screen", "pupil"].includes(k)
          else if (s.mode === "압력 경계") o.visible = ["valve", "glass", "meniscus"].includes(k)
          else if (s.mode === "액면") o.visible = k === "meniscus" || k === "glass"
          else if (s.mode !== "외관" && ["skin", "hood", "back"].includes(k)) o.visible = false
          if (s.mode === "하단 확대" && k === "valve") o.visible = false
          if (k === "glass") {
            const mark = s.mode === "압력 경계"
            m.opacity = mark ? 0.37 : s.mode === "액면" ? 0.075 : 0.155
            m.color.set(mark ? 0x55c7e7 : 0x7498a6)
            if (mark) {
              m.emissive.setHex(0x2faac4)
              m.emissiveIntensity = 0.42
            }
          }
          if (k === "meniscus" && s.surface) liquid(o, s.surface)
          if (kind === "beat" && k) {
            const back = k.replace(/^front/, "")
            if (s.mode === "단면" && k.startsWith("front")) o.visible = false
            if (back === "body" || back === "drive") o.position.y += 4 - s.lift
            if ((back === "lift1" && s.lift < 2) || (back === "lift2" && s.lift < 4)) o.visible = false
          }
          if (kind === "wave") {
            if (s.mode === "코일과 자석") o.visible = ["drive", "disc", "balance"].includes(k)
            if (k === "balance" && s.digit === 0) m.color.set(0x333639)
            if (k === "balance" && s.digit > 0 && m.metalness > 0.5) {
              m.color.set(s.digit === 1 ? 0xc85d22 : 0x26628f)
              m.emissive.set(s.digit === 1 ? 0x6a2204 : 0x0b3961)
              m.emissiveIntensity = 0.5
            }
          }
        }
      }
    }
    redraw()
  }
  const observer = new ResizeObserver(resize)
  host.appendChild(canvas)
  resize()
  observer.observe(host)
  function close() {
    alive = false
    cancelAnimationFrame(invalidated)
    observer.disconnect()
    orbit.dispose()
    dispose(model)
    radiance?.dispose()
    env.dispose()
    reflected?.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
  signal.addEventListener("abort", close, { once: true })
  return {
    update,
    home,
    zoom: (factor: number) => {
      camera.position.multiplyScalar(factor)
      orbit.update()
      redraw()
    },
  }
}
