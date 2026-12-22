"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import type { Viewer as Controller } from "./scene";
import { base, Icon } from "../lab/ui";
import Assembly,{Subjects,subjects} from "../study/Assembly";

const files = base + "/optics/";
const order = [8, 1, 0, 4, 7, 2, 5, 6, 9, 3];

export default function Viewer() {
  const q = useSearchParams();
  const study=q.get("model")??"gallium";
  const model = study === "baro" ? "baro" : "nixie";
  const n = q.get("digit");
  const initial = n && /^[0-9]$/.test(n) ? Number(n) : 8;
  if (study==="board"||study==="pulse"||study==="rings"||study==="bridge"||study==="reader"||study==="patch"||study==="pressure"||study==="mirror"||study==="bubble"||study==="flare"||study==="emitter"||study==="bench" || study==="fixture" || study==="gallium" || study==="p10" || study==="prism" || study==="single"){
    const v=subjects[study];
    return <div className="scope limit">
      <header><div><span className="code">3D STUDY &nbsp; / &nbsp; {study.toUpperCase()}</span>
        <h1>3D 관찰실</h1></div><Link className="btn" href={v.url}>{v.name} 연구 <Icon name="arrow"/></Link></header>
      <Subjects active={study}/>
      <Assembly key={study+initial} kind={study} digit={initial}/>
    </div>;
  }
  return <Scope key={model + initial} model={model} initial={initial} />;
}
function Scope({ model, initial }: { model: "nixie" | "baro"; initial: number }) {
  const baro = model === "baro";
  const [digit, pick] = useState(initial),
    [on, light] = useState(true);
  const [wall, cover] = useState(true),
    [alone, isolate] = useState(false);
  const [live, mode] = useState(true),
    [step, rotate] = useState(0),
    [loaded, ready] = useState(false),
    [error, report] = useState(false);
  const ref = useRef<HTMLDivElement>(null),
    controller = useRef<Controller | null>(null);
  const config = useRef({ digit, wall, power: on, isolate: alone });
  const drag = useRef({ x: 0, index: 0 });
  const angle = (8 + 10 * step) % 360;
  useEffect(() => {
    config.current = { digit, wall, power: on, isolate: alone };
    controller.current?.set(config.current);
  }, [digit, on, wall, alone]);
  useEffect(() => {
    if (!live || !ref.current) return;
    const host = ref.current;
    const abort = new AbortController();
    const fail = () => {
      if (!abort.signal.aborted) {
        report(true);
        mode(false);
      }
    };
    async function init() {
      const [{ buildViewer }, res] = await Promise.all([
        import("./scene"),
        fetch(files + model + ".glb", { signal: abort.signal }),
      ]);
      if (!res.ok) throw Error("glb");
      const data = await res.arrayBuffer();
      if (abort.signal.aborted) return;
      const engine = await buildViewer(host, data, abort.signal, fail);
      if (!engine) return;
      if (abort.signal.aborted) {
        engine.dispose();
        return;
      }
      controller.current = engine;
      engine.set(config.current);
      ready(true);
    }
    init().catch(fail);
    return () => {
      abort.abort();
      controller.current?.dispose();
      controller.current = null;
    };
  }, [model, live]);
  useEffect(() => {
    if (live) return;
    for (const k of [-2, -1, 1, 2]) {
      const photo = new Image();
      photo.src = files + "orbit/" + model + "-" + ((step + 36 + k) % 36) + ".webp";
    }
  }, [live, step, model]);
  const screen = baro ? "구리 비교군" : "적층 닉시관";
  const frame = files + "orbit/" + model + "-" + step + ".webp";
  return (
    <div className={"scope limit" + (baro ? " violet" : "")}>
      <header>
        <div>
          <span className="code">OPTICAL STUDY &nbsp; / &nbsp; {baro ? "02" : "01"}</span>
          <h1>3D 관찰실</h1>
        </div>
        <Link className="btn" href={baro?"/barometric":"/nixie"}>비교 설계 <Icon name="arrow"/></Link>
      </header><Subjects active={model}/>
      <div className="desk">
        <div className="viewport">
          <div className="readout">
            <i />
            {live ? "WEBGL  /  3D" : "CYCLES  /  " + angle + "°"}
          </div>
          {live ? (
            <div className="object" ref={ref} role="img" aria-label={screen + "의 자유 회전 3D 모형"} />
          ) : null}
          {(!loaded || !live) && (
            <img
              className="orbitFrame"
              src={live ? files + model + "-8-8.webp" : frame}
              alt={screen + " 광선 추적 시점 " + (live ? 8 : angle) + "도"}
              draggable={false}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, index: step };
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  rotate(
                    (((drag.current.index + Math.round((drag.current.x - e.clientX) / 10)) % 36) + 36) % 36,
                  );
                }
              }}
            />
          )}
          <div className="cameraRow">
            {live ? (
              <>
                <button aria-label="축소" onClick={() => controller.current?.zoom(1.2)}>
                  −
                </button>
                <button aria-label="확대" onClick={() => controller.current?.zoom(0.82)}>
                  +
                </button>
                <button aria-label="시점 초기화" onClick={() => controller.current?.look(8)}>
                  <Icon name="reset" />
                </button>
              </>
            ) : (
              <>
                <button aria-label="이전 각도" onClick={() => rotate((step + 35) % 36)}>
                  ←
                </button>
                <button aria-label="다음 각도" onClick={() => rotate((step + 1) % 36)}>
                  →
                </button>
              </>
            )}
          </div>
          <div className="dragHint" aria-live="polite">
            {live
              ? loaded
                ? "드래그로 회전 · 휠이나 두 손가락으로 확대"
                : "3D 형상을 읽고 있습니다"
              : "좌우로 드래그해 회전"}
          </div>
        </div>
        <div className="deskPanel">
          <h2>{screen}</h2>
          <div className="choice">
            <button
              aria-pressed={live}
              onClick={() => {
                if (live) return;
                ready(false);
                mode(true);
                report(false);
              }}
            >
              자유 회전
            </button>
            <button aria-pressed={!live} onClick={() => mode(false)}>
              광선 추적
            </button>
          </div>
          {error && (
            <p role="status">
              이 기기에서 실시간 3D를 열 수 없어 같은 장면의 광선 추적 결과로 전환했습니다. 자유 회전을 누르면
              다시 시도합니다.
            </p>
          )}
          {live ? (
            <>
              {!baro && (
                <div className="dial">
                  {Array.from({ length: 10 }, (_, n) => (
                    <button
                      key={n}
                      aria-pressed={digit === n}
                      onClick={() => {
                        pick(n);
                        light(true);
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
              <fieldset className="switches">
                <label>
                  <input type="checkbox" checked={on} onChange={(e) => light(e.target.checked)} />
                  {baro ? "입자 주변의 섬광" : "선택한 숫자 점등"}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={wall && !alone}
                    disabled={alone}
                    onChange={(e) => cover(e.target.checked)}
                  />
                  유리 외피
                </label>
                <label>
                  <input type="checkbox" checked={alone} onChange={(e) => isolate(e.target.checked)} />
                  {baro ? "발광원 세 쌍만 보기" : "선택한 숫자만 보기"}
                </label>
              </fieldset>
              <div className="choice views">
                {["정면", "측면", "후면"].map((v, i) => (
                  <button key={v} onClick={() => controller.current?.look(90 * i)}>
                    {v}
                  </button>
                ))}
              </div>
              <div className="fieldNote">
                <b>{baro ? "지름 2.8 mm · 구리 구" : "앞에서 " + (order.indexOf(digit) + 1) + "번째 음극"}</b>
                <p>
                  {baro
                    ? "구리 구가 유리에서 떨어진 순간입니다. 옆으로 돌리면 입자와 벽면 사이의 공간에 분포한 빛을 볼 수 있습니다."
                    : "앞쪽 양극 망과 이 숫자의 중심면 간격은 " +
                      (1.6 + order.indexOf(digit)).toFixed(1) +
                      " mm입니다. 8과 3을 옆에서 번갈아 켜 보세요."}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="angleDial">
                <label htmlFor="az">
                  카메라 방위각 <b>{angle}°</b>
                </label>
                <input
                  type="range"
                  id="az"
                  min={0}
                  max={35}
                  value={step}
                  onChange={(e) => rotate(+e.target.value)}
                />
              </div>
              <div className="fieldNote">
                <b>36개 시점 · 최대 48 샘플 / 픽셀</b>
                <p>
                  Blender Cycles에서 카메라를 10°씩 옮겨 빛의 경로를 다시 계산했습니다.{" "}
                  {baro
                    ? "입자와 벽 사이에 같은 전하 분포를 둡니다."
                    : "앞쪽의 8을 켠 채 관을 한 바퀴 돕니다."}{" "}
                  유리 모서리에서 반사와 굴절이 어떻게 달라지는지 보세요.
                </p>
              </div>
              <a className="stillLink" href={frame} download>
                이 시점 저장 <Icon name="download" size={16} />
              </a>
            </>
          )}
          <a className="btn" href={files + model + ".glb"} download>
            <Icon name="download" size={16} />
            3D 형상 내려받기 · GLB
          </a>
        </div>
      </div>
      <div className="viewerNotes">
        <section>
          <h2>이 장면에서 확인할 것</h2>
          {baro ? (
            <p>
              구리 구와 유리벽에 부호가 다른 전하를 가정했습니다. 구 세 개와 벽의 전하 세 곳을 짝짓고 각 쌍이
              만드는 국소 전기장이 강할수록 밝아지게 했습니다. 실제 시험은 한 알부터 시작해 구가 부딪칠 때의
              반사광과 기체 섬광을 구별합니다.
            </p>
          ) : (
            <p>
              외경 25 mm의 유리 속에 숫자 열 개를 1 mm 간격으로 쌓은 기준 모델입니다. 3의 앞에 아홉 개의
              음극이 있어 방향을 조금만 바꿔도 획이 잘립니다. 새 설계 R4에서는 전극과 망의 위치, 숫자 순서를
              함께 바꿉니다.
            </p>
          )}
          <Link href={baro ? "/action-plan#flash" : "/nixie#r4"}>
            {baro ? "섬광 판정 실험" : "R4 설계 12개 부품 분해하기"} →
          </Link>
        </section>
        <section>
          <h2>두 화면을 비교하는 법</h2>
          <p>
            한 Blender 장면에서 외피와 내부 부품을 만들었습니다. 자유 회전은 웹에서 3차원 삼각형을 다시
            그리고, 광선 추적은 다중 반사와 기체 속 빛의 누적까지 계산해 둔 결과를 보여 줍니다.{" "}
            {baro ? "입자 위치" : "숫자 8"}와 처음 시점 8°를 맞춰 두 방식을 비교하세요.
          </p>
          <Link href="/review#optics">굴절률과 광원 설정 →</Link>
        </section>
      </div>
      <details>
        <summary>실시간 화면은 어떤 물리를 계산하나요?</summary>
        <p>
          금속의 반사에는 표면 거칠기와 Blender 장면의 면광원 13개를 사용합니다. 직선 유리벽에 들어가는 광선은
          스넬 법칙으로 방향을 꺾고 반지름 11 mm의 안쪽 원통과 만나는 위치에서 다시 굴절시킵니다. 두 경계에서
          프레넬 식으로 반사율을 계산합니다.
        </p>
        <p>
          실시간 화면은 굴절 뒤 관 중심 깊이의 영상을 다시 읽습니다. 화면 밖으로 굽거나 여러 번 반사된 빛과
          곡면 끝의 정확한 상은 광선 추적 탭에서 비교하세요. 돌출부를 포함한 전체 유리 형상은 두 모드에서
          공유합니다.
        </p>
        <p>
          {baro
            ? "셀 안에서 카메라 방향으로 최대 96개 지점의 발광을 더합니다. 구리 표면의 깊이가 광선을 막습니다. GLB에는 입자·전하 쌍의 좌표를 담고, 발광 분포는 이 페이지의 셰이더가 계산합니다."
            : "실시간 화면에서는 숫자 주변의 발광층을 두께가 정해진 발광 표면으로 표시합니다. 광선 추적에서는 니켈 선재 바깥을 지나는 거리에 따라 체적 발광을 누적합니다."}{" "}
          점등은 선택한 광원 조건을 적용하는 스위치입니다. 전압과 빛의 발생 조건은 별도로 검증합니다.
        </p>
        <Link href={baro ? "/barometric#pulse" : "/discharge#avalanche"}>
          방전이 시작되는 조건 계산하기 →
        </Link>
      </details>
    </div>
  );
}
