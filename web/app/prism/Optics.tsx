"use client";
import { useState } from "react";
import { Choice, Metrics, Range, Motion } from "../study/Controls";
import s from "../study/study.module.css";
import { trace, descent, quote, sumOrder, liquids, type XY, type Medium } from "./model";
import check from "./check.json";
import flow from "./flow.json";
import sensitivity from "./sensitivity.json";

const pct = (v: number) => (v * 100).toFixed(1) + "%";
const won = (v: number) => v.toLocaleString("ko-KR") + "원";

export function Film() {
  return (
    <Motion
      kind="prism"
      title="프리즘 사이 글리세린의 하강과 합류"
      rate={flow.fps}
      count={flow.frames.length}
    >
      {(index) => {
        const [, , , left, vol, display, regions] = flow.frames[index];
        const r = check[index];
        return (
          <>
            <Metrics
              items={[
                ["중심의 깊이", r.center025_mm.toFixed(2), "mm"],
                ["큰 영역", String(regions), "개"],
                ["왼쪽의 양", pct(left)],
              ]}
            />
            <p className={s.quiet}>
              격자를 더 잘게 나눈 계산은 {r.center020_mm.toFixed(2)} mm와 {r.regions020}개입니다. 두 윤곽의
              겹침은 {pct(r.overlap)}입니다. 원래 액체 부피 {vol.toFixed(1)} µL, 광선 추적용 모형{" "}
              {display.toFixed(2)} µL입니다.
            </p>
          </>
        );
      }}
    </Motion>
  );
}

export function Path() {
  const [yaw, look] = useState(0),
    [layer, switchLayer] = useState<Medium>("glycerol");
  const r = trace(yaw, layer);
  const screen = trace(yaw, "air");
  const at = ([x, y]: XY) => [330 + x * 6.25, 238 - y * 6.25].join(",");
  const path = (...xy: XY[]) => "M" + xy.map(at).join("L");
  const u = Math.SQRT1_2,
    m = 25 + u,
    k = 25 - u;
  const color = r.tir ? "#ff9a54" : "#abecff";
  const rear = r.second && r.back && r.rear;
  const message = r.tir
    ? "여기서는 전반사되어 왼쪽 검은 판이 보입니다."
    : !r.rear
      ? "굴절했지만 광선이 뒷면 유효 범위를 벗어납니다."
      : !screen.tir
        ? "마른 곳에서도 뒷빛이 셀 수 있습니다."
        : "마른 곳과 젖은 곳에서 서로 다른 방향이 보입니다.";
  return (
    <div className={s.plot}>
      <div className={s.toolbar} role="group" aria-label="프리즘 사이의 물질">
        {(Object.keys(liquids) as Medium[]).map((e) => (
          <button key={e} aria-pressed={layer === e} onClick={() => switchLayer(e)}>
            {{ air: "마른 곳", glycerol: "글리세린", water: "물" }[e]}
          </button>
        ))}
        <button onClick={() => look(0)}>정면으로</button>
      </div>
      <div className={s.plate}>
        <svg viewBox="0 0 660 500" role="img" aria-label={"위에서 본 광선의 경로. " + message}>
          <path
            d={path([-m, -m], [k, -m], [-m, k]) + "Z"}
            fill="#203340"
            stroke="#7ea6b5"
            strokeWidth={1.4}
          />
          <path d={path([m, m], [-k, m], [m, -k]) + "Z"} fill="#17232f" stroke="#7ea6b5" strokeWidth={1.4} />
          <path
            d={path([-m, k], [-k, m], [m, -k], [k, -m]) + "Z"}
            fill={layer === "air" ? "#070a0e" : "#479493"}
            opacity=".75"
          />
          <path d="M172 60h318" stroke="#e2edf4" strokeWidth={9} />
          <path d="M152 79v321" stroke="#40505b" strokeWidth={9} />
          <text x={330} y="33" fontSize="19" textAnchor="middle">
            뒷면의 무늬
          </text>
          <text x="84" y="218" fontSize="18" textAnchor="middle">
            검은 판
          </text>
          <text x="226" y="350" fontSize="18">
            A
          </text>
          <text x="426" y="132" fontSize="18">
            B
          </text>
          <path d={path(r.eye, r.entrance, r.first)} fill="none" stroke={color} strokeWidth={4} />
          <path
            d={path(r.first, r.side)}
            fill="none"
            stroke="#ff9a54"
            strokeWidth={r.tir ? 4 : 2}
            strokeDasharray={r.tir ? undefined : "4 6"}
            opacity={r.tir ? 1 : 0.45}
          />
          {r.second && r.back && r.rear && (
            <path d={path(r.first, r.second, r.back)} fill="none" stroke="#abecff" strokeWidth={4} />
          )}
          <circle cx={330 + r.eye[0] * 6.25} cy={238 - r.eye[1] * 6.25} r={7} fill="#f8fafc" />
          <text x={330 + r.eye[0] * 6.25} y={492} fontSize={18} textAnchor="middle">
            눈
          </text>
          <path d={path([-11, -11], [11, 11])} strokeDasharray="5 6" strokeWidth="1.4" stroke="#ddd" />
          <circle cx={330 - 6.25 * u} cy={238 + 6.25 * u} r="5" fill={color} />
          <text x="510" y="216" fontSize="17">
            입사각
          </text>
          <text x="510" y="245" fontSize="22" data-emphasis="1">
            {r.incidence.toFixed(1)}°
          </text>
        </svg>
      </div>
      <Range
        name="관찰자 위치 · 오른쪽 +"
        min={-30}
        max={30}
        value={yaw}
        step={0.5}
        unit="°"
        onChange={look}
      />
      <Metrics
        items={[
          ["경계의 임계각", r.critical.toFixed(2), "°"],
          ["뒷면 직진 경로", rear ? pct(r.direct) : "0%"],
          ["옆면 반사 경로", pct(r.sideLight)],
        ]}
      />
      <p className={s.status} aria-live="polite">
        {message}
      </p>
      <p className={s.quiet}>
        눈에서 역으로 따라가는 중심 광선입니다. 첫 번째 프리즘 내부 각도는 {r.beta.toFixed(2)}°입니다.{" "}
        {rear
          ? "2 mm 틈에서 광선은 빗면을 따라 " + r.span.toFixed(2) + " mm 옮겨 갑니다."
          : "뒷면으로 곧장 통하는 경로가 없습니다."}{" "}
        두 비율은 한 번에 도달하는 빛의 몫입니다. 나머지는 다른 반사 경로 등으로 갑니다.
      </p>
    </div>
  );
}

export function Falling() {
  const [gap, g] = useState(2),
    [mu, u] = useState(1.41),
    [film, w] = useState(45),
    [vol, v] = useState(320),
    [hys, h] = useState(0.3);
  const r = descent(gap, mu, vol, film, hys);
  const d = r.diameter;
  return (
    <div className={s.plot}>
      <h3>방울을 붙잡는 힘과 얇게 남는 막</h3>
      <div className={s.panes}>
        <Range name="틈" value={gap} min={1} max={3} step={0.1} unit="mm" onChange={g} />
        <Range name="점도" value={mu} min={0.3} max={3} step={0.01} unit="Pa·s" onChange={u} />
        <Range name="초기 부피" value={vol} min={180} max={450} step={10} unit="µL" onChange={v} />
        <Range name="한 면의 잔류 막" value={film} min={0} max={250} step={5} unit="µm" onChange={w} />
        <Range name="접촉각의 코사인 차" value={hys} min={0} max={2} step={0.05} onChange={h} />
      </div>
      <svg viewBox="0 0 600 198" role="img" aria-label="각 벽의 잔류 막과 흘러내리는 액체의 단면">
        {[170 - gap * 20, 170 + gap * 20].map((x, i) => (
          <g key={i}>
            <rect x={x + (i ? 0 : -10)} y="10" width="10" height="166" fill="#405262" />
            <rect x={x - (i ? film * 0.04 : 0)} y="25" width={film * 0.04} height="102" fill="#6ebed7" />
          </g>
        ))}
        <rect x={170 - gap * 20} y={157 - d * 3} width={gap * 40} height={d * 3} rx="9" fill="#99e4f2" />
        <text x={273} y={45} fontSize={17}>
          양쪽 벽의 막 · 두께 확대
        </text>
        <text x={273} y={111} fontSize={17}>
          계속 내려갈 양
        </text>
        <rect x={273} y={127} width={275} height={9} fill="#424955" />
        <rect x={273} y={127} width={(275 * r.left) / vol} height={9} fill="#8ccbdc" />
        <text x={273} y={167} fontSize={19}>
          {r.left.toFixed(1)} µL / {vol} µL
        </text>
        <text x={58} y="78" fontSize="19">
          25 mm
        </text>
        <path d="M37 18v126m-7-8 7 8 7-8" stroke="#ff9255" strokeWidth="2" fill="none" />
      </svg>
      <Metrics
        items={[
          ["속도 척도", r.speed.toFixed(2), "mm/s"],
          ["무게", r.gravity.toFixed(2), "mN"],
          ["붙잡는 힘 가정", r.hold.toFixed(2), "mN"],
        ]}
      />
      <p className={s.status}>
        예상 폭 {d.toFixed(2)} mm.{" "}
        {r.angle === null
          ? "수직으로 세워도 자중으로 움직이기 어렵습니다."
          : "단순 힘 평형에서는 수평에서 약 " + r.angle.toFixed(1) + "°까지 기울여야 움직입니다."}{" "}
        25 mm 후 남는 양은 {pct(r.left / vol)}입니다.
      </p>
      <p className={s.quiet}>
        이 계산은 두 벽 모두와 접촉하며 움직인다고 가정합니다. 막이 계속 같은 두께로 남는 경우의 부피 손실과,
        전진·후퇴각이 다른 접촉선의 힘은 각각 별개의 민감도 시험입니다. 위의 영상은 다시 계산되지 않습니다.
      </p>
    </div>
  );
}

export function Sensitivity() {
  const [id, pick] = useState("13");
  const r = sensitivity[+id];
  const names = [
    "초기 기준",
    "격자 0.25",
    "점도비 0.005",
    "중심 +1",
    "중심 +4",
    "기둥 없음",
    "간격 1.8",
    "간격 2.2",
    "격자 0.40",
    "280 µL",
    "360 µL",
    "기둥 반경 3",
    "기둥 반경 5",
    "영상 · 격자 0.25",
    "검산 · 격자 0.20",
    "중심 +1",
    "중심 +4",
    "기둥 반경 3",
    "기둥 반경 5",
    "기둥 없음",
    "간격 1.8",
    "간격 2.2",
    "280 µL",
    "360 µL",
    "직사각형 외곽",
    "마름모 기둥",
    "중심 +1 · 0.25",
    "기둥 반경 3 · 0.25",
    "기둥 반경 5 · 0.25",
    "기둥 반경 3 · 0.20",
    "기둥 반경 5 · 0.20",
    "중심 +4 · 0.20",
  ];
  return (
    <div className={s.plot}>
      <Choice
        name="유동 비교 조건"
        value={id}
        onChange={pick}
        options={Object.fromEntries(
          sensitivity.map((v, i) => [i, i + " · " + names[i] + (v.ratio > 0.001 ? " (큰 점도비)" : "")]),
        )}
      />
      <Metrics
        items={[
          ["분리 표본", r.splitSamples + " / 169"],
          ["최초 분리", r.first === null ? "없음" : r.first.toFixed(2) + " s"],
          ["7.5초의 왼쪽 양", pct(r.midLeft)],
        ]}
      />
      <div className={s.plate}>
        <svg viewBox="0 0 630 220" role="img" aria-label="세 경우에서 큰 영역이 둘 이상인 시간 표본의 수">
          {[sensitivity[13], sensitivity[14], r].map((v, i) => (
            <g key={i} transform={"translate(0," + (35 + i * 59) + ")"}>
              <text x="16" y="6" fontSize={18}>
                {["영상", "세밀 검산", "선택 · " + v.case][i]}
              </text>
              <rect x="120" y="-10" width="441" height="20" fill="#1e2b35" />
              <rect
                x="120"
                y="-10"
                width={(441 * v.splitSamples) / 169}
                height="20"
                fill={i === 2 ? "#ff965e" : "#83bfd7"}
              />
              <text x={609} y="6" textAnchor="end" fontSize={18}>
                {v.splitSamples}
              </text>
            </g>
          ))}
          <text x={120} y={204} fontSize={15}>
            0
          </text>
          <text x={561} y={204} fontSize={15} textAnchor="end">
            169개
          </text>
        </svg>
      </div>
      <p>
        격자 {r.dx} mm, 간격 {r.gap} mm, 기둥 반경 {r.post} mm, 시작점 {r.offset} mm, 부피 {r.volume} µL,
        공기와 액체의 점도비 {r.ratio}. 계산은 {r.steps.toLocaleString("ko-KR")}단계입니다.
      </p>
      <p className={s.quiet}>
        분리 표본은 두 번째로 큰 영역이 16 mm²를 넘은 순간을 모아 센 수입니다. 연속 구간을 뜻하지 않습니다.
        중심은 마지막에 위에서 {r.center.toFixed(2)} mm에 도달했습니다.
      </p>
    </div>
  );
}

export function Price() {
  const [prices, set] = useState<string[]>(quote.map((e) => String(e[1]))),
    [limit, cap] = useState("50000"),
    [stage, setStage] = useState<"full" | "dry">("full");
  const ok = [...prices, limit].every((t) => /^\d{1,9}$/.test(t));
  const result = ok ? sumOrder(prices.map(Number), stage, +limit) : null;
  return (
    <div className={s.budget}>
      <h3>국내 조달 금액을 바꿔 보기</h3>
      <div className={s.toolbar}>
        <button onClick={() => setStage("dry")} aria-pressed={stage === "dry"}>
          마른 조립만
        </button>
        <button onClick={() => setStage("full")} aria-pressed={stage === "full"}>
          액체와 시트 포함
        </button>
      </div>
      {quote.map(
        ([name], i) =>
          (stage === "full" || [0, 1, 6].includes(i)) && (
            <label key={name}>
              {name}
              <input
                type="number"
                min={0}
                max={999999999}
                value={prices[i]}
                onChange={(e) => set(prices.map((p, j) => (i === j ? e.target.value : p)))}
              />
            </label>
          ),
      )}
      <label>
        비교할 한도
        <input type="number" min={0} value={limit} onChange={(e) => cap(e.target.value)} />
      </label>
      {result && (
        <Metrics
          items={[
            ["구입과 배송", won(result.base)],
            ["15% 여유 포함", won(result.total)],
            ["남은 금액", won(result.left)],
          ]}
        />
      )}
      <p className={s.status} aria-live="polite">
        {!result
          ? "가격은 원 단위 정수로 입력하세요."
          : result.left >= 0
            ? "설정한 한도 안입니다. 추가 지그나 재단 견적이 생기면 비용에 더하세요."
            : "설정한 한도를 넘습니다. 광학 효과를 마른 상태에서 먼저 확인하세요."}
      </p>
    </div>
  );
}
