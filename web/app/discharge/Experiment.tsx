"use client";

import { useState } from "react";
import { Range, Picks } from "../lab/Instruments";
import { Grid } from "../lab/ui";
import { survival, latency, path, limits, lines, geometries, optimize, inferSurface, gases } from "./model";

const amber = "#ff8752",
  cyan = "#95cbff";
function fmt(n: number) {
  if (n === 0) return "0";
  return n >= 1000 || n < 0.001 ? n.toExponential(2) : Number(n.toPrecision(3)).toString();
}

function Traces({
  series,
  labels,
  from,
  to,
  marker,
}: {
  series: number[][];
  labels: string[];
  from: string;
  to: string;
  marker?: number;
}) {
  return (
    <svg
      viewBox="0 0 510 213"
      role="img"
      aria-label={labels.join(" / ") + " · " + from + " → " + to}
      style={{ width: "100%", display: "block", margin: "20px 0" }}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={"M" + (16 + i * 119.5) + " 33v140"} stroke="#323842" strokeDasharray="3 5" />
      ))}
      {[33, 103, 173].map((y) => (
        <path key={y} d={"M16 " + y + "h478"} stroke="#323842" />
      ))}
      {series.map((s, index) => (
        <g key={index}>
          <text x={index ? 263 : 16} y="20" fill={index ? cyan : amber} fontSize="16">
            {labels[index]}
          </text>
          <polyline
            points={s
              .map(
                (value, i) =>
                  (16 + (i * 478) / (s.length - 1)).toFixed(2) + "," + (173 - value * 140).toFixed(2),
              )
              .join(" ")}
            stroke={index ? cyan : amber}
            fill="none"
            strokeWidth="2.7"
            strokeLinejoin="round"
            strokeDasharray={index ? "7 4" : undefined}
          />
        </g>
      ))}
      {marker !== undefined && (
        <line
          x1={(16 + marker * 478).toFixed(2)}
          x2={(16 + marker * 478).toFixed(2)}
          y1="33"
          y2="173"
          stroke="#f4f4f4"
        />
      )}
      <text x="16" y="201" fontSize="16" fill="#c6cbd1">
        {from}
      </text>
      <text x="494" y="201" fontSize="16" fill="#c6cbd1" textAnchor="end">
        {to}
      </text>
    </svg>
  );
}

export function Avalanche() {
  const [v, setV] = useState(120),
    [p, setP] = useState(9.5),
    [gap, setGap] = useState(1.5),
    [gamma, setGamma] = useState(0.1),
    [ions, setIons] = useState(0);
  const a = path(v, p, gap, gamma, ions * 1e15);
  const [loss, changeLoss] = useState(0.2);
  const adjusted = a.status === "ok" ? survival(a.integral, gamma, loss) : null;
  const zero = path(v, p, gap, gamma, 0);
  const lim = limits(v, gamma);
  const presets = [
    [120, 9.5, 1.5, 0.1, 0],
    [120, 9.5, 1.5, 0.1, 8],
    [24, 1.9, 1.5, 0.1, 0],
  ];
  return (
    <div className="instrument">
      <h3>전자 한 개에서 출발하기</h3>
      <Picks
        items={["120 V 기준", "양이온이 남은 경우", "24 V 도전"]}
        index={presets.findIndex((row) => row.every((x, i) => x === [v, p, gap, gamma, ions][i]))}
        set={(i) => {
          const [u, q, d, g, r] = presets[i];
          setV(u);
          setP(q);
          setGap(d);
          setGamma(g);
          setIons(r);
        }}
      />
      {a.status === "ok" ? (
        <>
          <div className="pair">
            <div>
              <span className="state">양극에 도착한 전자 M</span>
              <div className="big">{fmt(a.gain)} 개</div>
            </div>
            <div>
              <span className="state">다음 세대 시작 전자 G</span>
              <div className="big">{fmt(a.feedback)} 개</div>
            </div>
          </div>
          <Traces
            series={[a.samples.map((s) => s.electrons / a.gain), a.samples.map((s) => s.td / a.start)]}
            labels={["전자 수 / 도착 수", "환산 전기장 / 최댓값"]}
            from="음극 · 0 mm"
            to={"양극 · " + gap + " mm"}
            marker={ions > 0 ? 0.25 : undefined}
          />
          <p className="hint">
            두 곡선의 세로축은 각각 0~1입니다. 주황 실선은 이동 중인 전자 수를, 파란 점선은 기체 밀도로 나눈
            전기장을 표시합니다. 전기장은 음극 {fmt(a.start)} Td에서 양극 {fmt(a.end)} Td로 변합니다.
            {ions > 0 ? " 흰 선은 양전하층의 끝입니다." : ""}
          </p>
          <p className="call">
            이 조건의 증폭 지수 K는 {fmt(a.integral)}입니다. 다음 세대가 한 개를 채우려면 γ가{" "}
            {fmt(a.required)} 이상이어야 합니다.{" "}
            {a.feedback >= 1 ? "계산상 전자 보충 조건을 만족합니다." : "매 세대 전자 수가 줄어듭니다."}
            {ions > 0 && zero.status === "ok"
              ? " 잔류 전하를 없애면 G는 " + fmt(zero.feedback) + "입니다."
              : ""}
          </p>
        </>
      ) : (
        <p className="call">
          {a.status === "reversal"
            ? "양극 쪽에서 전기장의 방향이 뒤집힙니다. 한 방향 이동을 가정한 적분을 중단했습니다."
            : "경로 일부가 네온 식의 10~9,000 Td 범위를 벗어납니다. 범위 밖의 수치는 계산하지 않습니다."}{" "}
          잔류 전하나 간격을 줄여 보세요.
        </p>
      )}
      <div className="pair">
        <div>
          <Range name="관 양단" value={v} min={24} max={220} unit="V" update={setV} />
          <Range name="기체 압력" value={p} min={1} max={20} step={0.1} unit="Torr" update={setP} />
        </div>
        <div>
          <Range name="전극 간격" value={gap} min={0.5} max={15} step={0.1} unit="mm" update={setGap} />
          <Range
            name="유효 방출 γ"
            value={gamma}
            min={0.01}
            max={0.5}
            step={0.01}
            unit=""
            update={setGamma}
          />
        </div>
      </div>
      <Range
        name="남은 순양전하 수밀도"
        value={ions}
        min={0}
        max={20}
        step={0.5}
        unit="× 10¹⁵ /m³"
        update={setIons}
      />
      <p className="hint">
        압력과 간격을 자유롭게 고를 수 있다면 {v} V에서 유리한 압력×거리는 약 {lim.pd.toFixed(2)}{" "}
        Torr·cm입니다. 현재 γ에서 전압당 필요한 이온화 효율은 순수 네온 최고치의 {lim.factor.toFixed(2)}
        배입니다. 이 값이 1을 넘으면 구조를 바꾸는 것만으로는 이 모형의 문턱을 넘기 어렵습니다.
      </p>
      {adjusted && (
        <details>
          <summary>전자 일부가 도중에 사라질 때</summary>
          <p>
            기체 불순물이 전자를 붙잡거나 전자가 옆으로 빠지면 도착 수가 줄어듭니다. 거리당 이온화 계수를 α,
            손실 계수를 λα로 둡니다. λ가 0.2라면 이온화 10건당 평균 2건의 손실을 가정합니다.
          </p>
          <Range
            name="손실 계수 / 이온화 계수 λ"
            min={0}
            max={1.5}
            step={0.05}
            value={loss}
            update={changeLoss}
            unit=""
          />
          <p>
            도착 전자는 {fmt(adjusted.electrons)}개, 생성된 양이온은 {fmt(adjusted.ions)}개입니다. 다음 세대에
            평균 <b>{fmt(adjusted.feedback)}개</b>가 출발합니다.{" "}
            {adjusted.feedback >= 1
              ? "손실을 넣어도 한 세대를 채웁니다."
              : "이 조건에서는 다음 세대에 필요한 전자가 모자랍니다."}
          </p>
          <p className="hint">
            전자 수 n은 dn/dx = (1−λ)αn을 따릅니다. K = ∫αdx이므로 끝의 전자는 exp[(1−λ)K]개입니다. 이미 생긴
            양이온은 전자 손실 뒤에도 남습니다. 생성량 ∫αn dx는 (도착 수−1)/(1−λ)이고 λ=1이면 K입니다. 이 양에
            γ를 곱합니다. 벽까지의 거리와 기체 순도를 차례로 바꿔 도착 전하량의 변화가 한 비율로 설명되는지
            시험합니다. 손실까지 포함해 역산한 유효 γ를 여기에 다시 쓰면 손실을 두 번 셉니다.
          </p>
        </details>
      )}
    </div>
  );
}

export function Coupling() {
  const [v, setV] = useState(120),
    [r, setR] = useState(100),
    [c, setC] = useState(10),
    [m, setM] = useState(4),
    [t, setT] = useState(2);
  const a = lines(v, r, c, m),
    end = Math.max(5 * a.odd, t),
    at = a.at(t);
  const trace = Array.from({ length: 201 }, (_, i) => a.at((end * i) / 200));
  return (
    <div className="instrument">
      <h3>두 배선의 순간 전압</h3>
      <div className="pair">
        <div>
          <span className="state">선택한 선 · {t} µs 후</span>
          <div className="big">{at.selected.toFixed(2)} V</div>
        </div>
        <div>
          <span className="state">이웃 선 · 같은 시각</span>
          <div className="big">{at.other.toFixed(2)} V</div>
        </div>
      </div>
      <Traces
        series={[trace.map((s) => s.selected / v), trace.map((s) => s.other / v)]}
        labels={["선택한 선", "이웃 선"]}
        from={"0 µs  ·  세로축 0~" + v + " V"}
        to={fmt(end) + " µs"}
        marker={t / end}
      />
      <div className="pair">
        <div>
          <Range name="전압 변화량" value={v} min={5} max={200} unit="V" update={setV} />
          <Range name="각 선의 저항" value={r} min={10} max={500} step={10} unit="kΩ" update={setR} />
        </div>
        <div>
          <Range name="각 선과 기준점" value={c} min={3} max={40} unit="pF" update={setC} />
          <Range name="두 선 사이" value={m} min={0} max={20} step={0.5} unit="pF" update={setM} />
        </div>
      </div>
      <Range name="관측 시점 · 흰 선" value={t} min={0} max={15} step={0.1} unit="µs" update={setT} />
      <p className="call">
        {m === 0
          ? "선 사이에 전기적 결합이 없으므로 이 모형에서는 이웃 선에 전압이 생기지 않습니다."
          : "이웃 선에 생기는 최대 변화는 " + fmt(a.peakTime) + " µs에서 " + fmt(a.peak) + " V입니다."}{" "}
        두 선의 저항만 함께 바꾸면 최대 변화가 생기는 시각이 달라집니다. 최댓값을 줄이려면 두 선 사이 용량부터
        낮춰 보세요.
      </p>
      <p className="hint">
        두 선이 같은 전압에서 출발해 한쪽 구동 신호만 위로 뛰는 예입니다. 아래로 뛰면 부호가 바뀝니다. 선택한
        선이 음극이면 음극 전위가 내려가는 만큼 양극과의 전압차가 커집니다.
      </p>
    </div>
  );
}

export function Compare() {
  const [volts, setV] = useState(120),
    [mode, setMode] = useState(2);
  const g = geometries[mode];
  return (
    <div className="instrument">
      <h3>주어진 전압에서 가장 불리한 층 찾기</h3>
      <Picks items={geometries.map((k) => k.name)} index={mode} set={setMode} />
      <svg
        viewBox="0 0 520 202"
        role="img"
        aria-label={g.name + "의 열 층별 계산 간격은 " + g.gaps.join(", ") + " 밀리미터"}
        style={{ width: "100%", display: "block" }}
      >
        {[0, 5, 10, 15].map((mm) => (
          <g key={mm}>
            <text x="36" y={157 - 8 * mm} fill="#babfc9" textAnchor="end" fontSize="15">
              {mm}
            </text>
            <path d={"M44 " + (152 - 8 * mm) + "h466"} stroke="#333941" />
          </g>
        ))}
        <text x="16" y="16" fill="#babfc9" fontSize="15">
          mm
        </text>
        {g.gaps.map((d, i) => (
          <g key={i}>
            <rect
              x={57 + i * 46}
              y={152 - 8 * d}
              width="27"
              height={8 * d}
              fill={d === Math.max(...g.gaps) ? amber : cyan}
              rx="2"
            />
            <text x={70 + i * 46} y={144 - 8 * d} textAnchor="middle" fill="#e3e5eb" fontSize="14">
              {d}
            </text>
            <text x={70 + i * 46} y="180" textAnchor="middle" fill="#babfc9" fontSize="15">
              {i + 1}층
            </text>
          </g>
        ))}
      </svg>
      <p className="hint">
        앞에서 본 층 번호입니다. 주황색은 가장 긴 간격입니다. 짧은 간격도 충돌 기회가 부족하면 오히려 불리할
        수 있습니다.
      </p>
      <Range name="점화 목표" value={volts} update={setV} min={24} max={180} unit="V" />
      <Grid
        heads={["계산 경로", "탐색 압력", "필요 γ", "불리한 간격"]}
        rows={geometries.map((item, i) => {
          const result = optimize(item.gaps, volts);
          return [
            i === mode ? <strong key={item.name}>{item.name}</strong> : item.name,
            result ? result.pressure.toFixed(1) + " Torr" : "범위 밖",
            result ? fmt(result.gamma) : "—",
            result ? result.gap.toFixed(2) + " mm" : "—",
          ];
        })}
      />
      <p className="hint">
        각 구조에서 압력을 4~20 Torr까지 0.1씩 바꾸며 가장 큰 필요 γ를 최소화했습니다. 모든 층에 간격 오차
        ±0.15 mm와 압력 오차 ±10%를 중앙값까지 포함해 아홉 가지로 적용했습니다. 압력이 4 또는 20이면 탐색 구간
        바깥에 더 나은 해가 있을 수 있습니다. 한 경로라도 식의 범위를 벗어난 압력은 제외합니다.
      </p>
    </div>
  );
}

const example = "162,9.5,1.50\n167,9.7,1.48\n165,9.6,1.52";
const gasIds = ["Ne", "Ar", "He"] as const;
export function Surface() {
  const [raw, edit] = useState(example),
    [choice, choose] = useState(0),
    [goal, changeGoal] = useState(120);
  const [volts, setV] = useState(2),
    [gap, setD] = useState(0.05),
    [pressurePct, setP] = useState(3),
    [alphaPct, setA] = useState(10);
  const gas = gasIds[choice];
  const fit = gases[gas];
  const result = inferSurface(raw, gas, { volts, gap, pressurePct, alphaPct }, goal);
  return (
    <div className="instrument">
      <h3>평판 점화 기록에서 γ 역산하기</h3>
      <p>
        같은 표면과 기체로 만든 평판의 기록을 한 줄에 하나씩 붙여 넣으세요. 처음 들어 있는 세 행은 계산용 가상
        예시입니다. 입력값은 이 브라우저에서만 계산하며 새로 고치면 사라집니다.
      </p>
      <Picks items={["네온 · Ne", "아르곤 · Ar", "헬륨 · He"]} index={choice} set={choose} />
      <label htmlFor="surface-data">점화 전압(V), 압력(Torr), 간극(mm)</label>
      <textarea
        id="surface-data"
        rows={4}
        value={raw}
        spellCheck={false}
        onChange={(event) => edit(event.target.value)}
        style={{
          display: "block",
          width: "100%",
          margin: "8px 0",
          fontFamily: "var(--mono)",
          fontSize: 16,
          color: "#eee",
        }}
      />
      <p className="hint">
        머리글 없이 쉼표 또는 탭으로 구분합니다. 최대 120행입니다. 혼합기체에는 적용할 수 없습니다. {gas} 식의
        적용 범위는 {fit.min}~{fit.max.toLocaleString("ko-KR")} Td입니다.
      </p>
      <div className="picks">
        <button onClick={() => edit("")}>입력 지우기</button>
        <button
          onClick={() => {
            edit(example);
            choose(0);
            setV(2);
            setP(3);
            setD(0.05);
            setA(10);
            changeGoal(120);
          }}
        >
          가상 예시 복원
        </button>
      </div>
      <div className="pair">
        <div>
          <Range name="전압 오차 ±" value={volts} update={setV} unit="V" min={0} max={10} step={0.5} />
          <Range name="압력 오차 ±" value={pressurePct} update={setP} unit="%" min={0} max={15} />
        </div>
        <div>
          <Range name="간극 오차 ±" value={gap} update={setD} unit="mm" min={0} max={0.25} step={0.01} />
          <Range name="α 공통 오차 ±" value={alphaPct} update={setA} unit="%" min={0} max={40} />
        </div>
      </div>
      <Range
        name="비교 목표 · 9.7 Torr, 1.5 mm"
        value={goal}
        update={changeGoal}
        unit="V"
        min={24}
        max={200}
      />
      {"error" in result ? (
        <p className="call" role="status">
          {result.error}
        </p>
      ) : (
        <>
          <div className="pair">
            <div>
              <span className="state">역산한 γ 평균</span>
              <div className="big">{fmt(result.mean)}</div>
            </div>
            <div>
              <span className="state">목표 간극의 필요 γ</span>
              <div className="big">{fmt(result.required)}</div>
            </div>
          </div>
          <p className="hint">
            {result.measurements.length}행의 명목값을 사용했습니다.{" "}
            {result.deviation === null
              ? "한 행만으로는 표본 표준편차를 계산할 수 없습니다."
              : "γ의 표본 표준편차는 " + fmt(result.deviation) + "입니다."}{" "}
            압력이나 간격이 달라지면 이 산포에는 조건 차이도 들어갑니다.
          </p>
          <p className="call" role="status">
            모든 행과 오차 조합에서 ‘역산 γ ÷ 필요 γ’는 {fmt(result.ratioMin)}~{fmt(result.ratioMax)}입니다.{" "}
            {result.ratioMax < 1
              ? "모든 조합이 1 미만입니다. 전자 증폭이나 표면 방출을 높일 후보를 찾으세요."
              : result.ratioMin >= 1
                ? "계산한 조합은 모두 1 이상입니다. 다음 단계는 같은 재료의 독립 시편 검증입니다."
                : "1을 기준으로 판정이 갈립니다. 측정 오차를 줄이고 조건별 γ가 변하는지 확인하세요."}
          </p>
          <div style={{ maxHeight: 365, overflow: "auto" }}>
            <Grid
              heads={["행", "E/N (Td)", "역산 γ", "오차 적용 γ", "요구치 대비"]}
              rows={result.measurements.map((row) => [
                row.line,
                fmt(row.td),
                fmt(row.gamma),
                fmt(row.lo) + "~" + fmt(row.hi),
                fmt(row.ratioMin) + "~" + fmt(row.ratioMax),
              ])}
            />
          </div>
          <p className="hint">
            목표 경로의 환산 전기장은 {fmt(result.targetTd)} Td입니다. 이 비교에는 평판에서 역산한 γ가 목표
            전기장과 시동 전극에서도 유지된다는 가정이 들어갑니다. 위 수치만으로 재료를 채택하지 마세요.
          </p>
        </>
      )}
      <details>
        <summary>오차 조합과 α를 따로 측정해야 하는 이유</summary>
        <p>
          20 °C의 균일장 평판에{" "}
          <a href="https://mail.ipb.ac.rs/~sasha/papers/16-Petrovic_Dujko_09_jpd_Review.pdf#page=22">
            문헌 표 2의 기체별 α
          </a>
          를 대입합니다. 각 행의 전압·압력·간격과 α 배율에 각각 하한, 중심, 상한을 넣어 81가지 조합을
          살핍니다. 표시 범위는 선택한 점들의 최솟값과 최댓값입니다. 확률적 신뢰구간이나 연속 범위 전체의
          보증값으로 쓰지 않습니다.
        </p>
        <p>
          하나의 점화점에서 α를 크게 가정하면 같은 결과를 설명하는 γ는 작아집니다. 전압·압력·간극 오차를 모두
          0으로 두고 α 오차만 키워 보세요. 같은 문헌식을 쓰는 두 경로에는 같은 배율을 적용하므로 절대 γ가
          흔들려도 요구치 대비 비율은 덜 변할 수 있습니다. 전기장마다 식의 오차가 다르다면 이 가정도 깨집니다.
        </p>
        <p>
          비교 기준은 아래 시동 간극의 명목 치수입니다. 설계 자체의 제작 공차는 아래 표에서 따로 다룹니다.
          측정값에 적합한 γ와 실제 재료의 방출률을 구분하려면 첫 전자 무리의 증폭을 독립적으로 측정해야
          합니다.
        </p>
      </details>
    </div>
  );
}

export function Delay() {
  const [rate, setRate] = useState(15),
    [form, setForm] = useState(4),
    [limit, setLimit] = useState(100);
  const answer = latency(rate, form, limit);
  return (
    <div className="instrument">
      <h3>점화 명령에 시간 제한이 있다면</h3>
      <p>
        방전으로 자랄 수 있는 시작 사건이 초당 일정한 비율로 무작위로 생긴다고 가정합니다. 그 뒤 전류와 빛이
        검출 기준까지 자라는 형성 시간이 필요합니다.
      </p>
      <Traces
        series={[Array.from({ length: 101 }, (_, i) => latency(rate, form, i * 5).chance)]}
        labels={["이 시각까지 켜질 확률 · 0~100%"]}
        from="명령 · 0 ms"
        to="500 ms"
        marker={limit / 500}
      />
      <div className="pair">
        <div>
          <span className="state">기한 내 점화 확률</span>
          <div className="big">{(100 * answer.chance).toFixed(1)}%</div>
        </div>
        <div>
          <span className="state">95%가 켜질 때까지</span>
          <div className="big">{answer.p95.toFixed(1)} ms</div>
        </div>
      </div>
      <Range name="유효 시작 사건의 평균 빈도" unit="회/s" min={1} max={100} value={rate} update={setRate} />
      <Range name="방전 형성 시간" unit="ms" min={0} max={50} value={form} update={setForm} />
      <Range name="명령 후 판정 기한" unit="ms" min={5} max={500} step={5} value={limit} update={setLimit} />
      <p className="hint">
        흰 선이 판정 기한입니다. 기한 안에 점화될 확률이 95%를 넘는 데 필요한 시작 빈도는{" "}
        {limit > form
          ? ((1000 * Math.log(20)) / (limit - form)).toFixed(1) + " 회/s 이상입니다."
          : "형성 시간부터 줄여야 계산할 수 있습니다."}{" "}
        위의 전자 증폭 계산은 이 빈도를 결정하지 않습니다. 입력은 시간의 영향을 비교하기 위한 가정입니다.
      </p>
    </div>
  );
}
