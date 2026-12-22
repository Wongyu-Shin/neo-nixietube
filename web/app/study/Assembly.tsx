"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { base, Icon } from "../lab/ui";
import fusion from "../gallium/fusion.json";
import patchLight from "../gallium/patch-light.json";
import type { Kind, Assembly as Api, Setting } from "./engine";
import s from "./study.module.css";

export const subjects = {
  reader: {
    url: "/gallium/reader",
    name: "세 판으로 읽기",
    image: "reader-macro",
    shots: ["reader-open", "reader-1", "reader-macro", "reader-pads"],
    steps: ["층별 구조", "조립 상태", "방울과 세 판", "구리 전극"],
  },
  pressure: {
    url: "/gallium/pressure",
    name: "방울과 막",
    image: "pressure-1",
    shots: ["pressure-1", "pressure-open", "pressure-side", "pressure-macro", "pressure-slot"],
    steps: ["막을 누를 때", "층별 구조", "옆면", "지름 0.10 mm", "지름 0.15 mm"],
  },
  mirror: {
    url: "/gallium/sign",
    name: "양면 전극",
    image: "mirror-open",
    shots: ["mirror-open", "mirror-1", "mirror-macro", "mirror-side"],
    steps: ["층별 구조", "양쪽 패턴", "배선", "판 사이 틈"],
  },
  bubble: {
    url: "/prism/bubble",
    name: "기포와 빛",
    image: "bubble-open",
    shots: [
      "bubble-open",
      "bubble-room",
      "bubble-front",
      "bubble-macro",
      "bubble-bands",
      "bubble-metal",
      "bubble-edge",
      "bubble-reflect",
      "bubble-white",
    ],
    steps: ["분해", "책상 위", "정면", "농도 조절", "두 줄", "금속 기준", "사선", "반사광만", "흰 면"],
  },
  patch: {
    url: "/gallium/patch",
    name: "방울과 자국",
    image: "patch-macro-6",
    shots: [
      "patch-macro-6",
      "patch-macro-0",
      "patch-macro-7",
      "patch-long-10",
      "patch-long-14",
      "patch-side-6",
      "patch-dark-0",
      "patch-front-0",
    ],
    steps: [
      "2 mm · 20 Torr",
      "0 mm · 20 Torr",
      "2 mm · 40 Torr",
      "4 mm · 20 Torr",
      "8 mm · 20 Torr",
      "2 mm 옆면",
      "발광 끔",
      "시험판",
    ],
  },
  flare: {
    url: "/gallium/back",
    name: "유리 뒤 간격",
    image: "flare-open",
    shots: [
      "flare-open",
      "flare-front",
      "flare-dark",
      "flare-macro-1",
      "flare-macro-6",
      "flare-macro-11",
      "flare-macro-16",
      "flare-side-6",
      "flare-side-16",
    ],
    steps: [
      "분해",
      "조립",
      "기준광",
      "앞 0.05 mm",
      "앞 1.60 mm",
      "뒤 0.05 mm",
      "뒤 1.60 mm",
      "앞 사선",
      "뒤 사선",
    ],
  },
  emitter: {
    url: "/planar/electrons",
    name: "저전압 발광 분포",
    image: "emitter-4",
    shots: [
      "emitter-4",
      "emitter-1",
      "emitter-3",
      "emitter-6",
      "emitter-20",
      "emitter-30",
      "emitter-room",
      "emitter-close",
    ],
    steps: ["네 줄", "한 줄", "세 줄", "여섯 줄", "20 V", "30 V", "책상 위", "근접"],
  },
  bench: {
    url: "/gallium/optics",
    name: "편광 시험대",
    image: "bench-1",
    shots: ["bench-1", "bench-side", "bench-macro", "bench-room"],
    steps: ["구성", "정면", "귀환 경로", "책상 위"],
  },
  fixture: {
    url: "/planar/fixture",
    name: "무전원 고정구",
    image: "fixture-5",
    shots: [
      "fixture-5",
      "fixture-6",
      "fixture-macro",
      "fixture-0",
      "fixture-1",
      "fixture-2",
      "fixture-3",
      "fixture-4",
    ],
    steps: ["조립", "분해", "왼쪽 받침", "판 위치", "발 고정", "분리 후", "받침", "망 위치"],
  },
  p10: {
    url: "/planar",
    name: "평면 닉시관",
    image: "p10-8",
    shots: ["p10-8", "p10-side", "p10-open", "p10-macro", "p10-room", "p10-close"],
    steps: ["정면", "측면", "절단 전", "확대", "책상 위", "전극 근접"],
  },
  gallium: {
    url: "/gallium",
    name: "액체 금속",
    image: "gallium-1",
    shots: ["gallium-1", "gallium-side", "gallium-open", "gallium-macro", "gallium-room", "gallium-close"],
    steps: ["정면", "측면", "분해", "확대", "책상 위", "반사광"],
  },
  single: {
    url: "/prism/lens",
    name: "물방울 렌즈",
    image: "single-side",
    shots: ["single-side", "single-front", "single-macro-6", "single-plain-6"],
    steps: ["구성", "정면", "줄무늬", "흰 종이"],
  },
  prism: {
    url: "/prism",
    name: "프리즘 조명",
    image: "prism-78",
    shots: ["prism-78", "prism-side", "prism-off", "prism-macro", "prism-room", "prism-close"],
    steps: ["정면", "측면", "빈 틈", "확대", "책상 위", "두 갈래"],
  },
};
const initial: Setting = {
  fusion: -1,
  digit: 8,
  x: 0,
  expanded: 0,
  clear: false,
  focus: false,
  isolate: false,
  far: true,
  torr: 20,
  side: "top",
};
export function Subjects({ active }: { active: string }) {
  return (
    <div className={s.subjects} aria-label="관찰 대상">
      {Object.entries(subjects).map(([id, v]) => (
        <Link key={id} href={"/viewer?model=" + id} aria-current={id === active ? "page" : undefined}>
          {v.name}
        </Link>
      ))}
      <Link href="/viewer?model=nixie" aria-current={active === "nixie" ? "page" : undefined}>
        적층 닉시관
      </Link>
      <Link href="/viewer?model=baro" aria-current={active === "baro" ? "page" : undefined}>
        구리 비교군
      </Link>
    </div>
  );
}
export default function Assembly({ kind, digit = 8 }: { kind: Kind; digit?: number }) {
  const pressure = kind === "pressure",
    reader = kind === "reader",
    opposed = kind === "mirror",
    bubble = kind === "bubble",
    flare = kind === "flare",
    patch = kind === "patch",
    emission = kind === "emitter",
    panel = kind === "p10",
    metal = kind === "gallium",
    fit = kind === "fixture",
    bench = kind === "bench";
  const def = subjects[kind];
  const start = {
    ...initial,
    digit,
    ...(patch ? { x: 2, focus: true } : {}),
    ...(opposed ? { clear: true, expanded: 80 } : {}),
    ...(reader ? { clear: true, expanded: 52, x: 5 } : {}),
  };
  const [setting, set] = useState(start),
    [shot, pick] = useState(0),
    [status, mode] = useState<"wait" | "load" | "ready" | "failed" | "photo">("wait");
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const current = useRef(setting);
  const url = base + "/optics/" + kind + ".glb";
  const update = (o: Partial<Setting>) => set((v) => ({ ...v, ...o }));
  useEffect(() => {
    current.current = setting;
    api.current?.change(setting);
  }, [setting]);
  const interactive = status !== "photo" && status !== "failed";
  useEffect(() => {
    if (!interactive || !host.current) return;
    const div = host.current;
    const controller = new AbortController();
    const fail = () => {
      if (!controller.signal.aborted) mode("failed");
    };
    let started = false;
    async function start() {
      if (started) return;
      started = true;
      mode("load");
      const load = async (file: string) => {
        const response = await fetch(file, { signal: controller.signal });
        if (!response.ok) throw Error("model");
        return response.arrayBuffer();
      };
      const [bundle, model, field, light] = await Promise.all([
        import("./engine"),
        load(url),
        kind === "emitter" || kind === "flare" || kind === "gallium" || kind === "patch"
          ? load(base + "/optics/" + kind + ".bin")
          : undefined,
        ["reader", "gallium", "flare", "patch", "pressure"].includes(kind)
          ? load(base + "/optics/artist_workshop_2k.hdr").catch(() => undefined)
          : undefined,
      ]);
      const engine = await bundle.assembly(div, kind, model, controller.signal, fail, field, light);
      if (!engine) return;
      if (controller.signal.aborted) {
        engine.dispose();
        return;
      }
      api.current = engine;
      engine.change(current.current);
      mode("ready");
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          start().catch(fail);
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(div);
    return () => {
      observer.disconnect();
      controller.abort();
      api.current?.dispose();
      api.current = null;
    };
  }, [url, kind, interactive]);
  const image = panel && shot === 0 ? "p10-" + setting.digit : def.shots[shot];
  return (
    <div className={s.viewer}>
      <div className={s.tools}>
        <div className="picks">
          <button
            aria-pressed={interactive}
            onClick={() => {
              if (!interactive) mode("wait");
            }}
          >
            자유 회전
          </button>
          <button aria-pressed={!interactive} onClick={() => mode("photo")}>
            광선 추적
          </button>
        </div>
        <a className="btn" download href={url}>
          <Icon name="download" size={15} />
          GLB
        </a>
      </div>
      <div className={s.canvas}>
        <div ref={host} className={s.host} />
        {status !== "ready" && (
          <img src={base + "/optics/" + image + ".webp"} alt={def.name + " " + def.steps[shot]} />
        )}
        {status === "load" && <span role="status">모형을 불러오는 중</span>}
        {status === "ready" && (
          <div className={s.zoom}>
            <button aria-label="크게 보기" onClick={() => api.current?.zoom(0.78)}>
              ＋
            </button>
            <button aria-label="작게 보기" onClick={() => api.current?.zoom(1.27)}>
              −
            </button>
            <button
              aria-label="관찰 초기화"
              onClick={() => {
                set(start);
                api.current?.look(0);
              }}
            >
              <Icon name="reset" size={17} />
            </button>
          </div>
        )}
      </div>
      {status === "failed" && (
        <p role="status" className="hint">
          이 환경에서 3D 모형을 불러오지 못해 광선 추적 장면을 열었습니다. 자유 회전으로 다시 시도할 수
          있습니다.
        </p>
      )}
      <div className={s.deck}>
        {interactive ? (
          <>
            <div className="picks">
              {reader &&
                [5, 2, 1, 0.4].map((v) => (
                  <button
                    key={v}
                    aria-pressed={v === setting.x}
                    onClick={() => update({ x: v, expanded: 0, clear: false, isolate: false, focus: false })}
                  >
                    틈 {v} mm
                  </button>
                ))}
              {(opposed || reader) && (
                <button onClick={() => update({ expanded: 0, clear: false, isolate: false, focus: false })}>
                  조립 상태
                </button>
              )}
              {["전체", "정면", "측면"].map((v, i) => (
                <button key={i} onClick={() => api.current?.look(i)}>
                  {v}
                </button>
              ))}
              <button aria-pressed={setting.clear} onClick={() => update({ clear: !setting.clear })}>
                {pressure
                  ? "누름대 숨기기"
                  : reader
                    ? "틀과 덮개 숨기기"
                    : opposed
                      ? "차폐판 숨기기"
                      : bubble
                        ? "병 숨기기"
                        : patch
                          ? "눈금 숨기기"
                          : flare
                            ? "윗유리 숨기기"
                            : kind === "single"
                              ? "프리즘 숨기기"
                              : kind === "prism"
                                ? "앞 프리즘 숨기기"
                                : "덮개 숨기기"}
              </button>
              <button aria-pressed={setting.isolate} onClick={() => update({ isolate: !setting.isolate })}>
                {pressure
                  ? "막과 방울만"
                  : reader
                    ? "세 전극만"
                    : opposed
                      ? "신호 전극만"
                      : bubble
                        ? "기포만"
                        : flare || patch
                          ? "방울과 유리만"
                          : bench
                            ? "광로만"
                            : panel || fit || emission
                              ? "전극만"
                              : metal
                                ? "방울과 센서만"
                                : kind === "single"
                                  ? "방울만"
                                  : "유로만"}
              </button>
              <button aria-pressed={setting.focus} onClick={() => update({ focus: !setting.focus })}>
                {bubble ? "기포 따라가기" : bench ? "귀환 프리즘" : metal ? "방울 따라가기" : "근접 보기"}
              </button>
            </div>
            {metal && (
              <>
                <div className="picks">
                  <button aria-pressed={setting.fusion < 0} onClick={() => update({ fusion: -1 })}>
                    평형 방울
                  </button>
                  <button
                    aria-pressed={setting.fusion >= 0}
                    onClick={() => update({ fusion: 0, focus: true })}
                  >
                    두 방울 합류
                  </button>
                </div>
                {setting.fusion >= 0 && (
                  <>
                    <div className={s.panes}>
                      <label>
                        합류 단계{" "}
                        <output>
                          {setting.fusion + 1} / {fusion.frames.length}
                        </output>
                        <input
                          aria-label="3D 합류 단계"
                          type="range"
                          min={0}
                          max={fusion.frames.length - 1}
                          value={setting.fusion}
                          onChange={(e) => update({ fusion: +e.target.value })}
                        />
                      </label>
                    </div>
                    <p className="hint">
                      중앙의 연결 폭 {fusion.frames[setting.fusion].neck.toFixed(2)} mm · 높이{" "}
                      {fusion.frames[setting.fusion].height.toFixed(2)} mm. 합류의 계산 순서입니다. GLB는 평형
                      방울 한 개의 형상을 담고 있습니다.
                    </p>
                  </>
                )}
              </>
            )}
            {patch && (
              <>
                <div className="picks">
                  {([20, 40] as const).map((p) => (
                    <button
                      key={p}
                      aria-pressed={setting.torr === p}
                      onClick={() => update({ torr: p, expanded: 0, side: "top" })}
                    >
                      {p} Torr
                    </button>
                  ))}
                  <button
                    aria-pressed={setting.side === "off"}
                    onClick={() => update({ side: setting.side === "off" ? "top" : "off", expanded: 0 })}
                  >
                    발광 숨기기
                  </button>
                </div>
                <div className="picks" role="group" aria-label="자국을 벗어난 거리">
                  {patchLight
                    .filter((r) => r.p === setting.torr)
                    .map((r) => (
                      <button
                        key={r.id}
                        aria-pressed={setting.x === r.x}
                        onClick={() => update({ x: r.x, expanded: 0 })}
                      >
                        {r.x} mm
                      </button>
                    ))}
                </div>
              </>
            )}
            {flare && (
              <div className="picks">
                <button aria-pressed={!setting.far} onClick={() => update({ far: false })}>
                  0.05 mm
                </button>
                <button aria-pressed={setting.far} onClick={() => update({ far: true })}>
                  1.60 mm
                </button>
                {(["top", "under", "off"] as const).map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={setting.side === v}
                    onClick={() => update({ side: v, expanded: 0 })}
                  >
                    {["앞면에서 출발", "뒷면에서 출발", "발광 숨기기"][i]}
                  </button>
                ))}
              </div>
            )}
            <div className={s.panes}>
              <label>
                층 분리 <output>{setting.expanded}%</output>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={setting.expanded}
                  onChange={(e) => update({ expanded: +e.target.value })}
                />
              </label>
              {bubble && (
                <label>
                  기포 높이 <output>{setting.x + 40} mm</output>
                  <input
                    type="range"
                    min={20}
                    max={60}
                    value={setting.x + 40}
                    onChange={(e) => update({ x: +e.target.value - 40 })}
                  />
                </label>
              )}
              {metal && (
                <label>
                  방울 위치 <output>{setting.x} mm</output>
                  <input
                    type="range"
                    min={-22}
                    max={22}
                    step={0.5}
                    value={setting.x}
                    onChange={(e) => update({ x: +e.target.value })}
                  />
                </label>
              )}
            </div>
          </>
        ) : (
          <div className="picks">
            {def.steps.map((v, i) => (
              <button key={i} onClick={() => pick(i)} aria-pressed={shot === i}>
                {v}
              </button>
            ))}
          </div>
        )}
        {((panel && (interactive || shot === 0)) || (emission && interactive)) && (
          <div className={s.numbers}>
            {Array.from({ length: 10 }, (_, digit) => (
              <button aria-pressed={setting.digit === digit} key={digit} onClick={() => update({ digit })}>
                {digit}
              </button>
            ))}
          </div>
        )}
        {pressure && (
          <p className="hint">
            {interactive || shot < 3
              ? "0.50 g 방울을 올린 8 mm 막입니다. 층을 벌리면 유리와 막 사이의 공기 통로 네 곳이 보입니다."
              : "유리판만 남겼습니다. 판 아래 눈금의 간격은 0.10 mm입니다. 굴절 때문에 구멍 입구와 출구가 어긋나 보입니다."}
          </p>
        )}
        {reader && (
          <p className="hint">
            {interactive
              ? `방울 중심은 2 mm 지점입니다. 조립 시 세 구리판은 유리 윗면에서 ${Number((1 + setting.x).toFixed(1))} mm 아래에 있습니다. 틈을 바꾸면 아랫틀의 높이만 바뀝니다.`
              : "층별 구조는 판을 앞쪽으로 옮겨 놓았습니다. 확대 장면에서는 방울 아래 세 판이 보이도록 주위 틀과 덮개를 숨겼습니다."}
          </p>
        )}
        {opposed && (
          <p className="hint">
            {interactive
              ? "위아래에서 같은 패턴을 읽습니다. 조립 상태를 누르면 유리 위 측정 틈이 1 mm로 닫힙니다."
              : "양쪽 패턴은 차폐판을 빼고 위판을 뒤로 옮긴 모습입니다. 배선은 아래쪽 한 장을 확대한 모습입니다."}
          </p>
        )}
        {bubble && (
          <p className="hint">
            {interactive
              ? "기포를 따라가며 높이를 바꿔 보세요. 양옆의 종이를 펼치면 밝기가 다른 띠가 보입니다."
              : "금속 기준은 같은 위치에 놓은 가상의 금속구입니다. 농도 조절과 두 줄은 가림판의 양옆이 밝을 때의 비교입니다."}
          </p>
        )}
        {patch && (
          <p className="hint">
            {interactive && setting.expanded
              ? "부품을 분리하면 계산한 전기장이 성립하지 않아 발광을 숨깁니다."
              : "유리의 네 모서리 표시 안에 −100 pC가 남고, 방울은 +100 pC를 띤 경우입니다. 유리 아래 짧은 눈금은 0.5 mm 간격입니다. 3D 파일은 0 mm의 형상을 담습니다. 빛은 출발 전자 한 개당 네온이 들뜬 위치를 나타냅니다."}
          </p>
        )}
        {flare && (
          <p className="hint">
            {interactive && setting.expanded
              ? "부품을 분리하면 전기장이 달라져 빛을 숨깁니다."
              : "유리에 −100 pC, 금속에 +100 pC가 남았다고 놓고 전자 한 개당 네온이 들뜬 위치를 표시합니다. 앞과 뒤에서 각각 별개로 출발합니다. GLB는 간격 1.60 mm인 조립 형상입니다."}
          </p>
        )}
        {emission && (
          <p className="hint">
            {interactive
              ? setting.expanded
                ? "층을 분리하면 전기장이 달라져 발광 분포를 숨깁니다."
                : "네 줄 · 24 V · 네온 12 Torr. 전자 궤적에서 구한 3차원 발광 밀도를 표시합니다. GLB에는 전극 형상을 담았습니다."
              : "숫자 8의 발광 밀도를 사용했습니다. 20 V와 30 V는 네 줄, 다른 장면은 24 V입니다."}
          </p>
        )}
        <p className="hint">
          {interactive
            ? "끌면 회전하고 두 손가락이나 휠로 확대합니다. 층 분리는 조립 관계를 보여 주며, 투명 재료와 액체의 반사는 내부가 보이도록 단순화했습니다."
            : "같은 형상을 광선 추적으로 계산했습니다. 각 장면에 쓴 카메라와 재료 설정은 소스에 있습니다."}
        </p>
      </div>
    </div>
  );
}
