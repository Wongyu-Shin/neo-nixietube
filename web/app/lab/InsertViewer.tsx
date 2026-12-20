"use client";
import { useEffect, useRef, useState } from "react";
import { Picks, Range } from "./Instruments";
import { base } from "./ui";
import baseline from "./parts.json";
import sparse from "./sparse.json";

import aligned from "./s0.json";
import offset from "./s1.json";

export function Model({ coupon = false }: { coupon?: boolean }) {
  const [open, display] = useState(false),
    [index, select] = useState(coupon ? 3 : 11),
    [spacing, set] = useState(1.5);
  const [single, isolate] = useState(false),
    [info, report] = useState("");
  const [variant, switchTo] = useState(coupon ? 1 : 0);
  const parts = coupon ? (variant ? offset : aligned).groups : variant ? sparse : baseline;
  const revision = coupon ? "s" + variant : variant ? "r4c" : "r4";
  const host = useRef<HTMLDivElement>(null);
  const draw = useRef<((i: number, s: number, alone: boolean) => void) | null>(null);
  const current = useRef({ index, spacing, single });
  useEffect(() => {
    current.current = { index, spacing, single };
    draw.current?.(index, spacing, single);
  }, [index, spacing, single]);
  useEffect(() => {
    if (!open || !host.current) return;
    const element = host.current;
    let stopped = false,
      cleanup: () => void;
    const abort = new AbortController();
    async function load() {
      report(revision.toUpperCase() + " 삼각망을 읽고 있습니다.");
      const [T, { STLLoader }, { OrbitControls }, response] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/STLLoader.js"),
        import("three/examples/jsm/controls/OrbitControls.js"),
        fetch(base + "/lab/electrodes-" + revision + ".stl", {
          signal: abort.signal,
        }),
      ]);
      if (!response.ok) throw Error("STL");
      const bytes = await response.arrayBuffer();
      if (stopped) return;
      const canvas = document.createElement("canvas");
      if (!canvas.getContext("webgl2", { antialias: true, alpha: true })) throw Error("WebGL");
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, canvas });
      element.appendChild(canvas);
      const camera = new T.PerspectiveCamera(30, 1, 0.1, 500);
      if (coupon) camera.position.set(24, 13, -54);
      else camera.position.set(41, 16, 74);
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
      const controls = new OrbitControls(camera, canvas);
      controls.minDistance = 25;
      controls.maxDistance = 175;
      controls.enablePan = false;
      controls.update();
      const scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xfff5e6, 0xa0bbdb, 1.7));
      const lamp = new T.DirectionalLight(0xffedd9, 2.6);
      lamp.position.set(6, 8, 10);
      scene.add(lamp);
      const geometry = new STLLoader().parse(bytes);
      geometry.translate(0, 0, coupon ? -29 : -23).rotateX(-Math.PI / 2);
      const objects = parts.map((part) => {
        const g = new T.BufferGeometry();
        for (const key of ["normal", "position"]) g.setAttribute(key, geometry.getAttribute(key));
        g.setDrawRange(part.first, part.count);
        const m = new T.MeshStandardMaterial({ roughness: 0.45, metalness: 0.32, side: T.DoubleSide });
        const mesh = new T.Mesh(g, m);
        scene.add(mesh);
        return mesh;
      });
      const render = () => renderer.render(scene, camera);
      const adjust = () => {
        const w = element.clientWidth,
          h = element.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        render();
      };
      const observer = new ResizeObserver(adjust);
      observer.observe(element);
      controls.addEventListener("change", render);
      draw.current = (active, pitch, solo) => {
        objects.forEach((mesh, j) => {
          mesh.visible = !solo || active === j;
          mesh.position.z = solo ? 0 : coupon ? 0 : -(j - 5.5) * (pitch - 1.5);
          mesh.material.color.set(
            j === active ? 0xff732b : parts[j].name.startsWith("A") ? 0x798db2 : 0x99a0a5,
          );
          mesh.material.emissive.set(j === active ? 0x712900 : 0x000000);
        });
        render();
      };
      const p = current.current;
      draw.current(p.index, p.spacing, p.single);
      adjust();
      report("드래그로 회전하고 휠이나 두 손가락으로 확대하세요.");
      cleanup = () => {
        observer.disconnect();
        controls.dispose();
        draw.current = null;
        objects.forEach((o) => {
          o.geometry.dispose();
          o.material.dispose();
        });
        geometry.dispose();
        renderer.dispose();
        canvas.remove();
      };
    }
    load().catch(() => {
      if (!stopped) report("3D 화면을 열 수 없습니다. 도면과 STEP을 사용하세요.");
    });
    return () => {
      stopped = true;
      abort.abort();
      cleanup?.();
    };
  }, [open, revision, parts, coupon]);
  const part = parts[index];
  return (
    <div className="instrument">
      <button className="btn" aria-expanded={open} onClick={() => display(!open)}>
        {open ? "3D 뷰어 닫기" : coupon ? "시동 시편의 전극 4개를 3D로 보기" : "R4 전극 12개를 3D로 분해하기"}
      </button>
      {open && (
        <>
          <div style={{ marginTop: 18 }}>
            <Picks
              items={coupon ? ["S0 · 같은 높이", "S1 · 엇갈린 높이"] : ["A · 기본 망", "C · 가로살 축소"]}
              index={variant}
              set={switchTo}
            />
          </div>
          <div
            ref={host}
            style={{ width: "100%", height: info.startsWith("3D") ? 0 : 360, overflow: "hidden" }}
            aria-label="회전 가능한 전극 적층 모델"
          />
          <p className="hint" aria-live="polite">
            {info}
          </p>
          <Picks items={parts.map((x) => x.name)} index={index} set={select} />
          {coupon ? (
            <b>
              {
                [
                  "A1 · 주 양극 망",
                  "8 · 선택한 숫자 음극",
                  "K · 이웃 음극을 대신하는 탭",
                  "A2 · 공통 시동 전극",
                ][index]
              }
            </b>
          ) : (
            <b>
              {part.name.startsWith("A") ? "양극 망 " : "숫자 "}
              {part.name} · 앞에서 {index + 1}번째 · 핀 {part.pin}
            </b>
          )}
          <p className="hint">
            선택한 금속은 주황색입니다.{" "}
            {coupon
              ? "A2의 두 갈래가 8과 K를 각각 마주 봅니다."
              : "각 전극의 리드와 탭까지 같은 색으로 표시합니다."}
          </p>
          <label>
            <input type="checkbox" checked={single} onChange={() => isolate(!single)} />
            선택한 전극만 보기
          </label>
          {!single && !coupon && (
            <>
              <Range
                name="분해도 층 간격"
                unit="mm"
                min={1.5}
                max={5}
                step={0.1}
                value={spacing}
                update={set}
              />
              <p className="hint">1.5 mm가 설계 간격입니다. 더 벌리면 핀까지 각 층과 함께 이동합니다.</p>
            </>
          )}
        </>
      )}
    </div>
  );
}
