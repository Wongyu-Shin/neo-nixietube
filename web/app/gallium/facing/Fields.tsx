"use client";
import { useEffect, useRef, useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import {
  type Row,
  type Mode,
  type Trace,
  group,
  entry,
  redraw,
  interval,
  tint,
  fixed,
  perGeneration,
  charges,
  pressures,
  thickness,
  pane,
} from "./model";
import c from "./facing.module.css";

function Field({ row: t, id }: { row: Row; id: Mode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    const { potential: a, mask: w, h, x: x0 } = redraw(t, id);
    const cols = a[0].length,
      rows = a.length;
    const W = 1360,
      H = 240;
    const img = g.createImageData(W, H);
    const X = (x: number) => ((x + 10) * W) / 17;
    const Y = (y: number) => H * (1 - y / t.gap);
    for (let py = 0; py < H; py++) {
      const u = (1 - (py + 0.5) / H) * (rows - 1),
        iy = Math.floor(u),
        fy = u - iy;
      for (let px = 0; px < W; px++) {
        const v = Math.min(cols - 1.001, Math.max(0, (((px + 0.5) * 17) / W - 10 - x0) / h)),
          i = Math.floor(v),
          f = v - i;
        const value =
          (1 - fy) * ((1 - f) * a[iy][i] + f * a[iy][i + 1]) +
          fy * ((1 - f) * a[iy + 1][i] + f * a[iy + 1][i + 1]);
        const body = w[Math.round(u)][Math.round(v)];
        const color = body ? [150, 169, 177] : tint(value);
        img.data.set([...color, 255], (py * W + px) * 4);
      }
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = "rgba(247,249,249,.8)";
    for (let j = 2; j < rows - 1; j += 4)
      for (let i = 3; i < cols - 1; i += 4) {
        if (w[j][i]) continue;
        const dx = a[j][i + 1] - a[j][i - 1],
          dy = a[j - 1][i] - a[j + 1][i];
        const magnitude = Math.hypot(dx, dy) / (2 * h);
        if (magnitude < 3) continue;
        g.save();
        g.translate(X(x0 + h * i), Y(h * j));
        g.rotate(Math.atan2(dy, dx));
        g.globalAlpha = Math.min(1, 0.32 + magnitude / 100);
        g.beginPath();
        g.moveTo(-14, -2);
        g.lineTo(3, -2);
        g.lineTo(3, -8);
        g.lineTo(15, 0);
        g.lineTo(3, 8);
        g.lineTo(3, 2);
        g.lineTo(-14, 2);
        g.fill();
        g.restore();
      }
    const strip = (q: number, offset: number, y: number) => {
      g.fillStyle = q > 0 ? "#ffbc7a" : q < 0 ? "#92eaff" : "#4d6670";
      g.fillRect(X(-6.8 + offset), y, (4 * W) / 17, 6);
    };
    strip(t.lower, 0, H - 6);
    strip(t.upper, t.offset, 0);
  }, [t, id]);
  return (
    <div className={c.plot}>
      <div className={c.tag}>
        <span>윗면 {fixed(t.upper, 1)} pC</span>
        <span>방울 {fixed(t.droplet, 1)} pC</span>
      </div>
      <canvas
        width="1360"
        height="240"
        className={c.field}
        ref={canvas}
        role="img"
        aria-label={
          "전위 단면과 전자가 받는 힘의 방향. 위아래 영역의 평균 전위차 " + fixed(t.vertical) + " V"
        }
      />
      <div className={c.tag}>
        <span>아랫면 {fixed(t.lower, 1)} pC</span>
        <span>단면 17 × {t.gap} mm</span>
      </div>
      <p className={c.info}>
        <span className={c.neg}>−270 V</span>회색 방울 0 V<span className={c.pos}>+270 V</span> 화살표는
        전자가 받는 힘의 방향
      </p>
    </div>
  );
}

function gammaText(x: number) {
  return fixed(x / 10, 1);
}
function Yield({ value, set }: { value: number; set: (n: number) => void }) {
  return (
    <Range
      name="양이온 한 단위가 새 전자를 내보낼 확률 γ"
      value={value}
      min={1}
      max={100}
      step={1}
      onChange={set}
      format={gammaText}
      unit="%"
    />
  );
}
function Results({ t, g }: { t: Row; g: number }) {
  const m = t.rho * g;
  return (
    <>
      <Metrics
        items={[
          ["다음 세대 배율", fixed(m, 3), "배"],
          ["배율 1에 필요한 γ", fixed(100 / t.rho, 2), "%"],
          ["두 면 평균 전위차", fixed(t.vertical, 1), "V"],
          ["저장 에너지", fixed(t.energy / 1e3, 2), "nJ"],
        ]}
      />
      <p className={c.note} aria-live="polite">
        γ {fixed(g * 100, 1)}%에서{" "}
        {t.low !== null && t.high !== null && t.low * g <= 1 && t.high * g >= 1
          ? "표본 범위에 1이 들어와 증가·감소를 구분하기 어렵습니다."
          : m > 1
            ? "같은 전기장이 유지되면 세대를 거치며 평균 전자 수가 증가하는 쪽입니다."
            : "같은 전기장이 유지되면 평균 전자 수가 줄어드는 쪽입니다."}{" "}
        배율의 95% 재표집 구간은 {interval(t, g)}입니다.
      </p>
    </>
  );
}
const options = {
  amount: "분리한 전하 70 pC",
  gross70: "유리에 남긴 절댓값 합 70 pC",
  gross95: "유리에 남긴 절댓값 합 95 pC",
  energy45: "전기 에너지 4.88 nJ",
  energy60: "전기 에너지 8.68 nJ",
  energy75: "전기 에너지 13.56 nJ",
};
function tagRatio(r: number) {
  return r === -1
    ? "양쪽 같은 부호"
    : r === 0
      ? "아래만"
      : r === 1
        ? "양쪽 반대 부호"
        : r < 0
          ? "위 음전하 절반"
          : "위 양전하 절반";
}
export function Polarity() {
  const [tag, set] = useState("amount"),
    [ix, go] = useState(4),
    [g, setG] = useState(30);
  const rows = group(tag);
  const t = rows[ix];
  return (
    <div className={s.plot}>
      <h3>방울이 중성일 때도 전기장이 생길까</h3>
      <Choice name="같게 맞출 조건" options={options} value={tag} onChange={set} />
      <div className={s.toolbar}>
        {rows.map((d, i) => (
          <button key={d.ratio} aria-pressed={ix === i} onClick={() => go(i)}>
            {tagRatio(d.ratio)}
          </button>
        ))}
      </div>
      <Field id="base" row={t} />
      <Yield value={g} set={setG} />
      <Results t={t} g={g / 1000} />
      <p>
        분리한 전하는 {fixed(t.separated)} pC입니다. 이때 저장 에너지의 {fixed(t.frac * 100, 1)}%가 두 판
        사이에 있습니다. 위아래 유리 1 mm씩, 기체 간격 3 mm와 네온 압력 20 Torr를 유지했습니다.
      </p>
      <p className={s.quiet}>
        단면은 중앙에서 0.1 mm 벗어난 격자입니다. 색과 방향은 전위의 선형 결합과 중심 차분으로 구했습니다.
        실제 궤적은 3차원 공간에서 충돌하며 흩어집니다. 두 면 평균 전위차는 위쪽 네모의 평균에서 아래쪽 평균을
        뺀 값입니다.
      </p>
    </div>
  );
}

export function Families() {
  const [id, set] = useState<Trace>("1.0"),
    [g, setG] = useState(30),
    [k, go] = useState(3);
  const groupData = perGeneration(id, g / 1000);
  const a = groupData[k],
    b = Math.max(1e-20, ...a.a);
  const entries = group("amount");
  const t =
    id === "pane250" ? entry("window", "pane250", 45) : entries.find((t) => t.ratio.toFixed(1) === id)!;
  return (
    <div className={s.plot}>
      <h3>아래에서 한 개로 시작해 다음 세대를 따라가기</h3>
      <Choice
        name="두 면의 초기 전하 배치"
        options={{
          ...Object.fromEntries(entries.map((t) => [t.ratio.toFixed(1), tagRatio(t.ratio)])),
          pane250: "유리 0.25 mm · ±45 pC",
        }}
        value={id}
        onChange={(v) => set(v as Trace)}
      />
      <div className={s.panes}>
        <Range name="몇 번째 세대" min={0} max={6} value={k} onChange={go} />
        <Yield value={g} set={setG} />
      </div>
      <svg
        className={c.drawing}
        viewBox="0 0 600 248"
        role="img"
        aria-label="양면 전자 방출 위치의 기대 개수. 가로 5칸 세로 6칸, 아래와 위를 따로 표시."
      >
        {[0, 1].map((side) => (
          <g key={side} transform={`translate(${60 + side * 290} 45)`}>
            <text x="100" y="-16" textAnchor="middle">
              {side ? "위" : "아래"} 유리
            </text>
            {Array.from({ length: 30 }, (_, i) => {
              const u = i % 5,
                h = Math.floor(i / 5),
                j = h < 3 ? 2 - h : h - 3;
              const val = a.a[side * 15 + 5 * j + u] / 2;
              return (
                <rect
                  key={i}
                  x={u * 40}
                  y={h * 30}
                  width="38"
                  height="28"
                  rx="3"
                  fill={side ? "#ffae76" : "#89d4eb"}
                  fillOpacity={(0.07 + 0.93 * Math.sqrt((val * 2) / b)).toFixed(6)}
                >
                  <title>{fixed(val, 6) + "개"}</title>
                </rect>
              );
            })}
            <path d="M-7 89H207" stroke="#9babb7" strokeDasharray="1 5" />
          </g>
        ))}
      </svg>
      <Metrics
        items={[
          ["이 세대의 기댓값", a.sum.toPrecision(3), "개"],
          ["바로 다음 배율", fixed(a.rate, 3), "배"],
          ["여러 세대 뒤", fixed((t.rho * g) / 1000, 3), "배"],
        ]}
      />
      <p>
        같은 세대 안에서 밝을수록 전자가 더 많이 나올 것으로 계산한 위치입니다. 면별로 중심선 양쪽을 묶어 같은
        두 칸에 반씩 표시합니다. 화면의 밝기는 매 세대 새로 조정합니다.
      </p>
      {g === 30 ? (
        <p>
          한 개로 시작해 6세대에 적어도 하나가 남을 확률은 이 고정장 모형에서{" "}
          <b>{fixed(t.sixth_low * 100, 3)}%</b>입니다. 일부만 크게 증식할 수 있어 평균 전자 수와 살아남을
          확률은 다릅니다.
        </p>
      ) : (
        <p>살아남을 확률은 γ 3%에서만 별도로 계산했습니다.</p>
      )}
    </div>
  );
}

function swatch(val: number) {
  const t = (0.13 + 0.54 * Math.min(Math.abs(Math.log(val)) / 1.8, 1)).toFixed(4);
  return val >= 1 ? `rgba(231,126,59,${t})` : `rgba(54,147,193,${t})`;
}

export function Gas() {
  const [q, setQ] = useState(60),
    [p, setP] = useState(20),
    [g, setG] = useState(30);
  const t = entry("p", "base", q, 1, p);
  return (
    <div className={s.plot}>
      <h3>전하와 압력이 조금만 달라지면</h3>
      <Yield value={g} set={setG} />
      <p>
        왼쪽 숫자는 네온 압력(Torr), 위쪽은 한쪽 유리의 전하 크기(pC)입니다. 칸을 골라 표본 범위를 보세요.
      </p>
      <div className={c.heat}>
        <table aria-label="압력과 양면 전하 크기에 따른 세대 배율">
          <thead>
            <tr>
              <th>↓ →</th>
              {charges.map((q) => (
                <th key={q}>{q}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pressures.map((v) => (
              <tr key={v}>
                <th scope="row">{v}</th>
                {charges.map((u) => {
                  const a = entry("p", "base", u, 1, v),
                    m = (a.rho * g) / 1000;
                  return (
                    <td key={u}>
                      <button
                        aria-label={v + " Torr " + u + " pC 배율 " + fixed(m, 2)}
                        aria-pressed={u === q && v === p}
                        onClick={() => {
                          setQ(u);
                          setP(v);
                        }}
                        style={{ background: swatch(m) }}
                      >
                        {m < 0.01 ? "<.01" : fixed(m, 2)}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={c.info}>
        <span className={c.neg}>파랑 1 미만</span>
        <span className={c.pos}>주황 1 이상</span>선택 ±{q} pC · {p} Torr
      </p>
      <Results t={t} g={g / 1000} />
      <p>
        압력과 무관한 전하 배치를 가정합니다. 실제 기체가 바뀌면 전하가 생기는 양, 벽에 남는 시간과 방출
        확률도 달라질 수 있습니다.
      </p>
    </div>
  );
}

export function Pane() {
  const [i, set] = useState(1),
    [mode, switchTo] = useState("iso9");
  const [p, pressure] = useState(45);
  const panes = thickness.map((v) =>
    mode === "panes" ? entry("panes", pane(v), p) : group(mode, pane(v))[0],
  );
  const t = panes[i];
  return (
    <div className={s.plot}>
      <h3>유리의 두께와 전기장</h3>
      <Choice
        name="유리 두께를 바꿀 때 맞출 조건"
        value={mode}
        options={{
          iso9: "양면 반대 부호 · 에너지 9 nJ",
          panes: "양면 반대 부호 · 같은 전하",
          oneglass: "아래만 −70 pC",
        }}
        onChange={switchTo}
      />
      {mode === "panes" && (
        <Range
          name="한쪽 면의 전하 크기"
          value={p}
          min={40}
          max={60}
          step={5}
          onChange={pressure}
          unit="pC"
        />
      )}
      <Range
        name="위아래 판 각각의 두께"
        value={i}
        min={0}
        max={7}
        format={(j) => fixed(thickness[j] / 1000)}
        unit="mm"
        onChange={set}
      />
      <svg
        viewBox="0 0 612 248"
        className={c.drawing}
        role="img"
        aria-label="두께별 배율과 배율 1 경계. 높이는 로그 눈금."
      >
        {[-1, 0, 1].map((n) => (
          <g key={n}>
            <text x="45" y={119 - n * 61} textAnchor="end">
              {10 ** n}
            </text>
            <path
              d={`M55 ${113 - n * 61}H608`}
              stroke={n === 0 ? "#d5b99d" : "#456070"}
              strokeDasharray={n === 0 ? "5 2" : "0"}
            />
          </g>
        ))}
        {panes.map((d, j) => {
          const v = 0.03 * d.rho,
            h = Number((61 * Math.log10(v)).toFixed(5)),
            x = 86 + j * 69;
          return (
            <g key={j}>
              <rect
                x={x - 19}
                width={38}
                height={Math.max(1, Math.abs(h))}
                y={113 - Math.max(h, 0)}
                rx={2}
                fill={v > 1 ? "#ffa966" : "#74c1e6"}
                opacity={i === j ? 1 : 0.48}
              />
              <text x={x} y={h >= 0 ? 104 - h : 136 - h} textAnchor="middle">
                {fixed(v, 2)}
              </text>
              <text x={x} textAnchor="middle" y={216}>
                {fixed(thickness[j] / 1000)}
              </text>
            </g>
          );
        })}
        <text x="310" y="244" textAnchor="middle">
          유리 두께 mm
        </text>
      </svg>
      <Results t={t} g={0.03} />
      <p>
        아래쪽 {fixed(t.lower)} pC, 위쪽 {fixed(t.upper)} pC입니다. 양쪽 유리 사이에 저장된 전기 에너지는
        전체의 {fixed(100 * t.frac, 1)}%입니다. 유리의 상대유전율은 4.6, 네온은 20 Torr, γ는 3%로
        설정했습니다. 막대 높이는 배율의 상용로그입니다.
      </p>
      {["pane150", "pane250", "pane1000", "pane2000"].includes(t.case) && (
        <>
          <Field row={t} id={t.case === "pane1000" ? "base" : (t.case as Mode)} />
          <p className={s.quiet}>두께 0.15, 0.25, 1, 2 mm에서 같은 전위 색 범위로 비교할 수 있습니다.</p>
        </>
      )}
    </div>
  );
}
