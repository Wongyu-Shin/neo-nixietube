"use client";
import { useState, useId } from "react";
import { Range, Metrics, Choice } from "../../study/Controls";
import s from "../../study/study.module.css";
import data from "../layer.json";
import { sheet, pickup, display, fieldReach } from "./model";

const options = ["0.1", "0.25", "0.5", "1", "2", "5", "10", "20", "50", "100", "200", "500", "1000", "2000"];
const coverNames = {
  "0": "노출면 대조 · 0 µm",
  "12.5": "FEP · 12.5 µm",
  "25": "FEP · 25 µm",
  "50": "FEP · 50 µm",
  "100": "FEP · 100 µm",
  "1000": "유리 · 1,000 µm",
};
const distances = [50, 75, 100, 150, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 4500, 5000, 10000];

function Slice({
  period,
  gap,
  cover,
  charge,
}: {
  period: number;
  gap: number;
  cover: number;
  charge: number;
}) {
  const id = useId().replaceAll(":", "");
  const model = sheet(period, cover, gap, charge, cover === 1000 ? data.epsG : data.epsF);
  const top = 110,
    lower = cover === 0 ? top : top + Math.round(15 + 19 * Math.log10(cover));
  const metal = top - 19 - Math.round(16 * Math.log10(gap * 10));
  const core = lower + 29;
  const avg = [model.topPotential, model.midplane, model.bottomPotential];
  const ref = sheet(period, 0, 100000, 100).surface;
  const plots = [model.surface, ...avg];
  const y = [top, lower, core, lower + 58];
  const lines = [metal, ...y, 330];
  const values = [0, ...plots, 0];
  return (
    <div className={s.plate}>
      <svg
        viewBox="0 0 650 335"
        role="img"
        aria-label="좌우 두 주기의 전위 단면. 은색 도체가 떨어질수록 표면의 전위 진폭이 커집니다."
      >
        <defs>
          <linearGradient id={id + "strip"}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <stop
                key={i}
                offset={i / 8}
                stopColor={i % 4 === 0 ? "#ff8a49" : i % 2 ? "#202a38" : "#62ceec"}
              />
            ))}
          </linearGradient>
          <linearGradient id={id + "fall"} x2="0" y2="1">
            {lines.map((h, i) => (
              <stop
                key={i}
                offset={h / 330}
                stopColor="white"
                stopOpacity={Math.min(1, Math.abs(values[i] / ref))}
              />
            ))}
          </linearGradient>
          <mask id={id + "mask"}>
            <rect width={450} height={330} fill={"url(#" + id + "fall)"} />
          </mask>
          <linearGradient id={id + "metal"} x2=".1" y2="1">
            <stop stopColor="#636e7d" />
            <stop offset=".36" stopColor="#cbd2d9" />
            <stop offset="1" stopColor="#535862" />
          </linearGradient>
        </defs>
        <g transform="translate(14 0)">
          <rect width={432} height={metal} fill={"url(#" + id + "metal)"} />
          <rect width={432} y={top} height={lower - top} fill="#20272c" />
          <rect width={432} y={lower} height={58} fill="#25272b" />
          <rect width={432} y={lower + 58} height={272 - lower} fill="#19242d" />
          <rect width={432} height={330} fill={"url(#" + id + "strip)"} mask={"url(#" + id + "mask)"} />
          {[top, lower, lower + 58].map((a, i) => (
            <path key={i} d={"M0 " + a + "h432"} stroke="#d0d5de" opacity=".7" />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <circle
              key={i}
              cx={27 + i * 54}
              cy={core}
              r={22}
              stroke="#e8ddac"
              fill="#fbedac"
              fillOpacity=".1"
            />
          ))}
          <path d={"M0 " + core + "h432"} stroke="#f0ead8" strokeDasharray="4 5" opacity=".55" />
          {!!charge &&
            [0, 1, 2, 3, 4].map((i) => (
              <g key={i} transform={"translate(" + (10 + i * 103) + ",110)"}>
                <circle r="10" fill={i % 2 ? "#8adef4" : "#ffab75"} />
                <path d={i % 2 ? "M-5 0h10" : "M-5 0h10M0 -5v10"} stroke="#0b0d10" strokeWidth={2.2} />
              </g>
            ))}
          <path d="M108 305v12 M108 311H324 M324 305v12" stroke="#9ba6b4" />
          <text x="216" y="297" textAnchor="middle" fontSize="18">
            한 주기 {period.toLocaleString("en-US")} µm
          </text>
        </g>
        <g fontSize={17}>
          <text x="464" y={23}>
            금속 · 등전위
          </text>
          <text x="464" y={65}>
            틈 {gap} µm
          </text>
          <text x="464" y={104} data-emphasis="true">
            ± 전하가 남은 면
          </text>
          {cover > 0 && (
            <text x="464" y={(top + lower) / 2 + 7}>
              {cover === 1000 ? "유리" : "FEP"} {cover} µm
            </text>
          )}
          <text x="464" y={core + 6}>
            형광층 25 µm
          </text>
          <text x="464" y={core + 58}>
            투명 지지체
          </text>
          <text x="464" y="313">
            ↑ 아래쪽 관찰
          </text>
        </g>
      </svg>
    </div>
  );
}

export default function Fields() {
  const [p, selectPeriod] = useState(4),
    [c, selectCover] = useState("12.5"),
    [q, setQ] = useState(100),
    [g, setGap] = useState(11);
  const [width, changeWidth] = useState(4500),
    [z, changeHeight] = useState(10);
  const gap = Number(options[g]),
    cover = Number(c),
    period = distances[p],
    eps = cover === 1000 ? data.epsG : data.epsF;
  const start = sheet(period, cover, 0.1, q, eps),
    m = sheet(period, cover, gap, q, eps);
  const aperture = pickup(period, 1000, width);
  const ceiling = sheet(period, cover, 50000, q, eps);
  const when = options.map((h) => sheet(period, cover, Number(h), q, eps).grain);
  const positions = options.map((h) => 74 + (526 * (1 + Math.log10(Number(h)))) / Math.log10(2e4));
  const span = ceiling.grain || 1;
  const curve = when.map((v, i) => positions[i].toFixed(2) + "," + (198 - (160 * v) / span).toFixed(2));
  const plotHeight = (v: number) => 198 - (160 * v) / span;
  return (
    <div className={s.plot}>
      <div className={s.toolbar}>
        <button
          type="button"
          onClick={() => {
            selectPeriod(4);
            selectCover("12.5");
            setQ(100);
            setGap(11);
            changeWidth(4500);
            changeHeight(10);
          }}
        >
          기준 조건
        </button>
        <button
          type="button"
          onClick={() => {
            setGap(0);
          }}
        >
          금속이 가장 가까울 때
        </button>
        <button
          type="button"
          onClick={() => {
            selectPeriod(4);
            changeWidth(4400);
          }}
        >
          22주기가 정확히 들어갈 때
        </button>
      </div>
      <div className={s.panes}>
        <Range
          name="전하 무늬 한 주기"
          value={p}
          min={0}
          max={distances.length - 1}
          unit="µm"
          format={(i) => String(distances[i])}
          onChange={selectPeriod}
        />
        <Range name="전하 밀도 진폭" value={q} min={0} max={200} step={5} unit="µC/m²" onChange={setQ} />
        <Range
          name="금속과 표면의 틈"
          value={g}
          min={0}
          max={options.length - 1}
          unit="µm"
          format={(i) => options[i]}
          onChange={setGap}
        />
        <Choice name="형광층 덮개" value={c} options={coverNames} onChange={selectCover} />
      </div>
      <Slice period={period} gap={gap} cover={cover} charge={q} />
      <p className={s.quiet}>
        주황은 양전위, 푸른색은 음전위입니다. 층의 경계와 중간 점에서 계산한 전위의 크기를 색 농도로 이어
        그렸습니다. 가로는 항상 두 주기, 세로 두께와 입자 크기는 알아보기 쉽게 조정했습니다. 색은 발광량과
        무관합니다.
      </p>
      <Metrics
        items={[
          ["입자 안 수직장 진폭", display(m.grain), "MV/m"],
          ["처음부터의 변화", display(m.grain - start.grain), "MV/m"],
          ["표면 전위 진폭", display(m.surface, 1), "V"],
          ["저장 에너지 증가", display((m.energy - start.energy) / 1000), "mJ/m²"],
        ]}
      />
      <p>
        서로 반대인 두 무늬를 합하면 전하는 0이지만, 전기장이 차지하는 에너지는 양쪽에서 더해집니다. 틈이
        벌어지면 금속이 표면 전하를 가리는 효과가 약해집니다. 변화량은 같은 전하가 0.1 µm부터 남아 있었다고
        놓고 뺀 값입니다.
      </p>
      <svg viewBox="0 0 640 258" role="img" aria-label="틈이 커질수록 포화값에 접근하는 입자 내부 전기장">
        {[0, 0.5, 1].map((r) => (
          <g key={r}>
            <path stroke="#38414b" d={"M74 " + (198 - 160 * r) + "H600"} />
            <text textAnchor="end" x={62} y={204 - 160 * r} fontSize={17}>
              {r * 100}%
            </text>
          </g>
        ))}
        <polyline points={curve.join(" ")} fill="none" stroke="#a6e3f3" strokeWidth={3} />
        {positions.map((x, i) => (
          <g key={i}>
            <circle
              cx={x}
              cy={plotHeight(when[i])}
              r={g === i ? 7 : 3}
              fill={g === i ? "#ff935b" : "#cae3ed"}
            />
            {[0, 3, 6, 9, 12].includes(i) && (
              <text x={x} y="220" fontSize={17} textAnchor="middle">
                {options[i]}
              </text>
            )}
          </g>
        ))}
        <text x="330" y="250" fontSize={17} textAnchor="middle">
          금속이 떨어진 거리 / µm · 로그 눈금
        </text>
      </svg>
      <p className={s.quiet}>
        {span === 1 && !q
          ? "전하가 0이면 어느 위치에서나 전기장은 0입니다."
          : "이 덮개에서 금속이 아주 멀리 떨어질 때의 값 " +
            display(ceiling.grain) +
            " MV/m를 100%로 잡았습니다."}{" "}
        한 주기가 입자 지름의 네 배 이하라면 평균화 오차가 특히 커질 수 있습니다.
      </p>
      <h3>같은 무늬를 다른 위치에서 본다면</h3>
      <p>
        금속이 지나간 뒤를 따로 봅니다. 왼쪽 계산은 1 mm 유리 뒤의 넓은 접지면에서 정해진 폭만 읽습니다.
        오른쪽은 표면 위 공기 중의 작은 한 점입니다. 두 경우 모두 형광층은 뺐습니다.
      </p>
      <div className={s.panes}>
        <Range
          name="뒤쪽 측정 폭"
          value={width}
          min={100}
          max={8000}
          step={50}
          unit="µm"
          onChange={changeWidth}
        />
        <Range name="앞쪽 측정 높이" value={z} min={0} max={500} step={5} unit="µm" onChange={changeHeight} />
      </div>
      <Metrics
        items={[
          ["유리 뒤 국소 전하비", display(aperture.plane)],
          ["폭까지 평균한 전하비", display(Math.abs(aperture.average))],
          ["앞쪽 전위 유지율", display(fieldReach(period, z) * 100, 2), "%"],
        ]}
      />
      <p className={s.quiet}>
        {width / period === Math.round(width / period)
          ? "측정 폭에 정수 개의 파동이 들어가 이상적인 평균은 0입니다."
          : "유리 뒤 두 값은 표면 밀도 진폭에 대한 유도 밀도 진폭의 절댓값 비입니다."}{" "}
        비율은 진폭이 0이어도 비교를 위해 단위 신호 기준으로 표시합니다. e−14는 10의 −14제곱 배를 뜻합니다.
      </p>
    </div>
  );
}
