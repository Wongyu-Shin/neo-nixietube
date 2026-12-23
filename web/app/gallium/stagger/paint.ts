import * as T from "three";
import traces from "./traces.json";
import { example, type State } from "./scene";

// Place the ribbon on the cylindrical wall, following the calculated
// trailing contact line. World units are mm, Y up, model Y = -world Z.
export function overlay(scene: T.Scene) {
  const group = new T.Group();
  scene.add(group);
  let dirty = "";
  function clear() {
    for (const child of group.children) {
      if (child instanceof T.Mesh) {
        child.geometry.dispose();
        child.material.dispose();
      }
    }
    group.clear();
  }
  function build(s: State) {
    clear();
    const profiles = example(s.kind, s.mode);
    const rim = traces[s.kind].stencil;
    for (let track = 0; track < 2; track++) {
      const sign = track === 0 ? 1 : -1;
      for (let n = 0; n < 60; n++) {
        const level = profiles[track][n];
        if (level === 0) continue;
        const points: number[] = [],
          tri: number[] = [];
        rim.forEach(([dx, sin, cos], j) => {
          for (const x of [n - 30, n - 29]) points.push(x + dx, 1.004 * cos, -sign * (1.5 + 1.004 * sin));
          if (!j) return;
          const k = 2 * j;
          tri.push(k - 2, k - 1, k, k, k - 1, k + 1);
        });
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
        g.setIndex(tri);
        const color = new T.Color(level > 0 ? 0xff833d : 0x32f3df).multiplyScalar(
          0.18 + 0.82 * Math.sqrt(Math.abs(level)),
        );
        const m = new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide });
        const mesh = new T.Mesh(g, m);
        mesh.userData.release = n - 29;
        group.add(mesh);
      }
    }
  }
  return {
    change(s: State, b: T.Box3) {
      const id = s.kind + "-" + s.mode;
      if (id !== dirty) {
        build(s);
        dirty = id;
      }
      group.visible = s.stage === "map" || s.stage === "all";
      for (const mesh of group.children) mesh.visible = mesh.userData.release <= s.pos;
      if (s.stage === "map" || s.stage === "pair") {
        b.min.set(-13, -1.2, -2.65);
        b.max.set(13, 4.1, 2.65);
      }
      if (s.stage === "all") {
        b.min.set(-33, -1.2, -2.65);
        b.max.set(33, 4.1, 2.65);
      }
    },
    dispose() {
      clear();
      scene.remove(group);
    },
  };
}
