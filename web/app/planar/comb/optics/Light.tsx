"use client";

import { useState } from "react";
import { Choice, Range, Metrics } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { Dial, Switch } from "../Charts";
import { fmt, pct } from "../model";
import { baseline, brands, lamps, lines, order, exposure, depthChoices, type Optics } from "./model";
import s from "../../../study/study.module.css";
import b from "../comb.module.css";

export function Spectrum() {
  const [d, set] = useState(6);
  const sample = lines(d);
  const rank = [...sample].sort((a, b) => b.share - a.share);
  const [j, pick] = useState(0);
  const row = rank[j];
  return (
    <div className={s.plot}>
      <h3>네온빛을 파장별로 나누면</h3>
      <Dial d={d} set={set} />
      <svg viewBox="0 0 556 208" role="img" aria-label={`숫자 ${d}에서 ${row.nm} nm의 몫은 ${pct(row.share)}`}>
        {Array.from({ length: 5 }, (_, k) => (
          <g key={k}>
            <line x1="47" y1={165 - 35 * k} x2="542" y2={165 - 35 * k} stroke="#343e47" />
            <text x="38" y={171 - 35 * k} textAnchor="end" fontSize="14">
              {k * 10}%
            </text>
          </g>
        ))}
        {[540, 580, 620, 660, 700, 740, 780].map((w) => (
          <text key={w} fontSize="14" x={54 + (w - 540) * 1.95} y="189" textAnchor="middle">
            {w}
          </text>
        ))}
        {sample
          .filter((x) => x.nm < 790)
          .map((x) => (
            <line
              key={x.nm}
              x1={54 + (x.nm - 540) * 1.95}
              x2={54 + (x.nm - 540) * 1.95}
              y1={165}
              y2={165 - 350 * x.share}
              strokeWidth={x === row ? 5 : 3}
              stroke={x === row ? "#ffac64" : "#828e9e"}
            />
          ))}
        <text x="535" y="189" fontSize="14" textAnchor="end">
          nm
        </text>
        <text x="530" y="42" textAnchor="end" fontSize="19" data-emphasis="">
          {fmt(row.nm, 2)} nm · {pct(row.share, 2)}
        </text>
      </svg>
      <Switch name="주요 스펙트럼선" options={rank.slice(0, 5).map((x) => fmt(x.nm, 1))} value={j} onChange={pick} />
      <p className={s.quiet}>
        위치는 빛의 파장, 높이는 해당 파장이 사람이 밝은 환경에서 느끼는 휘도에 기여한 비율입니다. 아래에서 큰 순서로
        다섯 파장 중 하나를 강조할 수 있습니다.
      </p>
    </div>
  );
}
function Sketch({ v }: { v: Optics }) {
  const a = exposure(v);
  const rim = 375 - v.depth * 5;
  const tilt = (v.elevation * Math.PI) / 180;
  const dy = v.digit < 5 ? -43 : 43;
  const hit = 158 + dy;
  const end = hit - (375 - rim) * Math.tan(tilt);
  const blocked = end < 48;
  const fromY = Math.max(12, hit - 300 * Math.tan(tilt));
  const fromX = tilt === 0 ? 75 : 375 - (hit - fromY) / Math.tan(tilt);
  const edge = blocked ? 375 - (hit - 48) / Math.tan(tilt) : 375;
  const center = blocked ? 48 : hit;
  const y = hit + 3;
  return (
    <div className={b.chalk}>
      <svg viewBox="0 0 540 312" role="img" aria-label="위쪽 광선이 차광판의 가장자리를 통과하는지 옆에서 본 단면">
        <rect x="375" y="48" width="9" height="220" rx="2" fill="#697583" />
        {v.depth > 0 && <path d={`M${rim} 48 H375 M${rim} 268 H375`} stroke="#a0acbc" strokeWidth="6" />}
        <path d="M52 158H382" stroke="#556372" strokeDasharray="4 5" />
        <circle cx="60" cy={y} r="7" fill="#87d8ed" />
        <text x="33" y={y + 29} fontSize="16">
          관찰자
        </text>
        {v.direct > 0 && (
          <g>
            <line x1={fromX} y1={fromY} x2={edge} y2={center} stroke="#fff1bb" strokeWidth="2.3" />
            <circle cx={fromX} cy={fromY} r="6.5" fill="#fff1bb" />
            {blocked && <path d={`M${edge} 48 L375 ${hit}`} stroke="#9e997a" strokeDasharray="3 7" />}
          </g>
        )}
        <path d={`M375 ${y}H74`} stroke="#ec844b" strokeWidth="2.3" />
        <path d={`M84 ${y - 5}L74 ${y}L84 ${y + 5}`} fill="none" stroke="#ec844b" strokeWidth="2.3" />
        <rect x="365" y={hit - 31} width="9" height="62" rx="2" fill="#ff9856" />
        <text x="399" y={hit + 6} fontSize="18" data-emphasis="">
          숫자 {v.digit}
        </text>
        <text x="18" y="295" fontSize="16">
          깊이 {v.depth} mm
        </text>
        <text x="518" y="295" textAnchor="end" fontSize="16">
          전체 획이 보이는 범위 ±{fmt(a.accept, 1)}°
        </text>
        <text x="18" y="34" fontSize="16">
          {v.direct > 0 ? "직접광 " + v.elevation + "°" : "넓게 퍼진 빛"}
        </text>
      </svg>
    </div>
  );
}

export function Contrast() {
  const [v, set] = useState(baseline);
  const patch = (value: Partial<Optics>) => set((old) => ({ ...old, ...value }));
  const a = exposure(v);
  const all = order(v);
  const clear = exposure({ ...v, code: "open" });
  const paperOnly = exposure({ ...v, code: "open", depth: 24 });
  const gain = (a.ratio - 1) / (clear.ratio - 1);
  return (
    <div className={s.plot}>
      <h3>실내 조명 아래에서 남는 대비</h3>
      <Dial d={v.digit} set={(digit) => patch({ digit })} />
      <div className={s.panes}>
        <Choice name="실내 광원" value={v.source} options={lamps} onChange={(source) => patch({ source })} />
        <Choice name="창 앞 필터" value={v.code} options={brands} onChange={(code) => patch({ code })} />
      </div>
      <Range name="숫자판을 향한 조도" value={v.lux} min={1} max={500} unit="lx" onChange={(lux) => patch({ lux })} />
      <Switch
        name="종이 차광판 깊이"
        options={["없음", "14 mm", "24 mm", "36 mm"]}
        value={depthChoices.indexOf(v.depth)}
        onChange={(i) => patch({ depth: depthChoices[i] })}
      />
      <div className={b.split}>
        <div>
          <Sketch v={v} />
          <p className={b.mute}>
            위아래 단면도입니다. 빛이 숫자판에 수직으로 향하면 0°입니다. 점선으로 이어진 광선은 가장자리에 막힙니다.
            계산에서는 획의 각 부분을 따로 확인합니다.
          </p>
        </div>
        <div>
          <Range
            name="한 방향에서 오는 조도의 비중"
            value={v.direct}
            min={0}
            max={100}
            step={5}
            unit="%"
            onChange={(direct) => patch({ direct })}
          />
          <Range
            name="광원이 수직선과 이루는 각도"
            value={v.elevation}
            min={0}
            max={85}
            step={5}
            unit="°"
            onChange={(elevation) => patch({ elevation })}
          />
          <p className={b.mute}>
            획까지 도달하는 확산광 {pct(a.sky)} · 방향광 {pct(a.lamp)}. 방향광 비중이 0%이면 각도를 바꿔도 휘도는
            같습니다.
          </p>
        </div>
      </div>
      <Metrics
        items={[
          ["점등 / 소등", fmt(a.ratio, 2) + " ∶ 1"],
          ["순수 발광", fmt(a.emitted, 3), "cd/m²"],
          ["반사된 빛", fmt(a.reflected, 3), "cd/m²"],
          ["3 ∶ 1이 되는 조도", fmt(a.limit, 1), "lx"],
        ]}
      />
      <p aria-live="polite">
        선택한 필터를 쓰면 네온빛은 {pct(a.once)}, 금속판에서 반사되어 왕복한 실내광은 {pct(a.twice)} 남습니다. 같은
        깊이에서 필터를 뺀 경우와 비교한 발광 대 반사광 비율은 <b>{fmt(gain)}배</b>입니다.
      </p>
      <details>
        <summary>반사율과 투과율을 실측값에 맞추기</summary>
        <div className={s.panes}>
          <Range
            name="전면 유리의 유효 반사율"
            value={v.front}
            min={0.5}
            max={15}
            step={0.5}
            unit="%"
            onChange={(front) => patch({ front })}
          />
          <Range
            name="필터를 붙이며 늘어난 반사율"
            value={v.extra}
            min={0}
            max={10}
            step={0.5}
            unit="%p"
            onChange={(extra) => patch({ extra })}
          />
          <Range
            name="금속판의 유효 반사율"
            value={v.internal}
            min={1}
            max={80}
            unit="%"
            onChange={(internal) => patch({ internal })}
          />
          <Range
            name="유리와 전도막 합산 투과율"
            value={v.tr}
            min={40}
            max={95}
            unit="%"
            onChange={(tr) => patch({ tr })}
          />
          <Range
            name="가려진 확산광 중 되돌아온 몫"
            value={v.wall}
            min={0}
            max={40}
            unit="%"
            onChange={(wall) => patch({ wall })}
          />
        </div>
        <p className={b.mute}>
          전면의 유효 반사율은 선택한 환경과 자세에서 관찰자에게 돌아오는 빛을 대표하는 입력입니다. 눈에 직접 보이는
          등기구나 창문의 상은 따로 피하세요. 전면 반사와 휘도 변환에 쓰는 금속 반사를 따로 지정할 수 있습니다.
        </p>
      </details>
      <h3>지금 조건에서의 비교</h3>
      <div className={b.valley}>
        {all.map((r) => (
          <button
            key={r.code}
            type="button"
            className={b.choice}
            aria-label={brands[r.code] + " 선택"}
            aria-pressed={v.code === r.code}
            onClick={() => patch({ code: r.code })}
          >
            <span>{r.code === "open" ? "없음" : r.code}</span>
            <i style={{ width: pct((r.ratio - 1) / (all[0].ratio - 1), 4) }} />
            <span>{fmt(r.ratio)}</span>
          </button>
        ))}
      </div>
      <p className={b.mute}>
        막대 길이는 발광을 반사광으로 나눈 값입니다. 오른쪽은 소등 휘도에 발광을 더해 소등 휘도로 나눈 값입니다. 24 mm
        차광판만 쓰면 {fmt(paperOnly.ratio)} ∶ 1입니다.
      </p>
      <button type="button" className={b.apply} onClick={() => set(baseline)}>
        처음 조건으로
      </button>
    </div>
  );
}
export function Filters() {
  return (
    <Grid
      heads={["필터", "네온 6", "주광 왕복", "따뜻한 LED 왕복"]}
      rows={Object.keys(brands).map((code) => {
        const a = exposure({ ...baseline, code }),
          l = exposure({ ...baseline, code, source: "B1" });
        return [brands[code], pct(a.once), pct(a.twice), pct(l.twice)];
      })}
    />
  );
}
