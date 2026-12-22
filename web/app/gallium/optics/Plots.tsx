"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import data from "../porro.json";
import layout from "../beam.json";

const dry = "#f5a36f",
  wet = "#7dd7e6";
const pc = (n: number) => (n * 100).toFixed(1) + "%";
const fmt = (n: number) => n.toFixed(3);
const x = (nm: number) => 55 + (565 * Math.log1p(nm / 10)) / Math.log(101);
const y = (v: number, max: number) => 250 - (v * 207) / max;
const ticks = [0, 10, 25, 50, 100, 250, 500, 1000];
function Curve({ lines, i, max }: { lines: [string, number[]][]; i: number; max: number }) {
  const g = data.gaps[i];
  return (
    <>
      <div className={s.plate}>
        <svg
          viewBox="0 0 655 321"
          role="img"
          aria-label={lines.map(([name, v]) => name + "의 밝기 " + fmt(v[i])).join(", ")}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((q) => (
            <g key={q} fontSize={15}>
              <path d={"M55 " + y(q * max, max) + "H620"} stroke="#38414b" strokeDasharray="3 4" />
              <text x={46} textAnchor="end" y={y(q * max, max) + 5}>
                {(max * q).toFixed(2)}
              </text>
            </g>
          ))}
          {ticks.map((n) => (
            <g key={n} fontSize={16}>
              <text textAnchor="middle" x={x(n)} y={275}>
                {n}
              </text>
              <path d={"M" + x(n) + " 250v5"} stroke="#627080" />
            </g>
          ))}
          <text x="328" y="307" fontSize={16} textAnchor="middle">
            틈 / nm　·　가까운 구간을 확대
          </text>
          <path d={"M" + x(g) + " 30V250"} stroke="#dbe5ef" strokeDasharray="5 6" />
          {lines.map(([name, v], n) => (
            <g key={name} stroke={n ? wet : dry}>
              <polyline
                points={v.map((a, j) => x(data.gaps[j]) + "," + y(a, max)).join(" ")}
                fill="none"
                strokeWidth={3.6}
              />
              <circle r="5" strokeWidth={3} fill="#19222d" cx={x(g)} cy={y(v[i], max)} />
            </g>
          ))}
          <text x={x(g)} y={23} fontSize={16} textAnchor="middle">
            {g} nm
          </text>
        </svg>
      </div>
      <div className={s.legend}>
        {lines.map(([n], j) => (
          <span key={n}>
            <i style={{ background: j ? wet : dry }} />
            {n}
          </span>
        ))}
      </div>
    </>
  );
}
function Distance({ i, change }: { i: number; change: (i: number) => void }) {
  return (
    <>
      <div className={s.toolbar}>
        {[0, 5, 25, 125, 500].map((v) => (
          <button key={v} aria-pressed={data.gaps[i] === v} onClick={() => change(data.gaps.indexOf(v))}>
            {v} nm
          </button>
        ))}
      </div>
      <Range
        name="금속 산화막과 바닥 사이"
        value={i}
        min={0}
        max={data.gaps.length - 1}
        onChange={change}
        format={(v) => data.gaps[v] + " nm"}
      />
    </>
  );
}
export function Gap() {
  const [i, to] = useState(data.gaps.indexOf(125));
  const [t, choose] = useState("45");
  const [n, fill] = useState("1");
  const ray = data.raw.find((v) => v.w === Number(n) && v.angle === Number(t))!;
  const min = ray.p.indexOf(Math.min(...ray.p));
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="유리 속 입사각"
          value={t}
          onChange={choose}
          options={Object.fromEntries(data.raw.map((v) => [String(v.angle), v.angle + "°"]))}
        />
        <Choice
          name="틈 안의 매질"
          value={n}
          onChange={fill}
          options={{ 1: "공기", "1.333": "물에 가까운 굴절률" }}
        />
      </div>
      <Distance i={i} change={to} />
      <Curve
        i={i}
        lines={[
          ["p 편광", ray.p],
          ["s 편광", ray.s],
        ]}
        max={1}
      />
      <Metrics
        items={[
          ["p 반사율", pc(ray.p[i])],
          ["s 반사율", pc(ray.s[i])],
          ["p가 가장 어두운 표본", data.gaps[min], "nm"],
          ["그때의 p 반사율", pc(ray.p[min])],
        ]}
      />
      <p className={s.quiet}>
        반사율 1은 유리 안에서 시편으로 보내는 빛이 전부 되돌아오는 경우입니다. 프리즘을 출입할 때의 손실과
        마지막 편광 필터를 빼고 경계만 봅니다. 아래 신호 비와 단위가 다릅니다.
      </p>
    </div>
  );
}
export function Filter() {
  const [i, to] = useState(5);
  const [design, change] = useState("0");
  const [stress, lens] = useState("0");
  const k = Number(design);
  const v = data.cases.filter((r) => r.setting === k && r.stress === (k === 0 ? Number(stress) : 0));
  const a = v[0].curve,
    b = v[1].curve,
    r = data.fixed[k];
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="시편 각도와 경로"
          value={design}
          onChange={change}
          options={{
            "0": "72° · 정면으로 귀환",
            "1": "75° · 귀환 입사 −3°",
            "2": "76° · 귀환 프리즘 없음",
            "3": "76° · 정면으로 귀환",
          }}
        />
        {k === 0 ? (
          <Choice
            name="추가 위상 오차"
            value={stress}
            onChange={lens}
            options={Object.fromEntries([0, 15, 30, 45].map((n) => [String(n), n + "°"]))}
          />
        ) : (
          <span />
        )}
      </div>
      <Distance i={i} change={to} />
      <Curve
        i={i}
        lines={[
          ["건조한 틈", a],
          ["물이 찬 틈", b],
        ]}
        max={Math.max(2, Math.ceil(Math.max(...a, ...b)))}
      />
      <Metrics
        items={[
          ["건조한 틈", fmt(a[i]), "배"],
          ["물이 찬 틈", fmt(b[i]), "배"],
          ["분석 필터 각도", r.alpha, "°"],
          ["기준 광량¹", pc(r.blank)],
        ]}
      />
      <p className={s.quiet}>
        반사면에 금속이 없고 위는 공기일 때의 밝기를 1로 둡니다. 특정 편광을 고르기 때문에 같은 필터를 지난 빈
        유리보다 밝을 수 있습니다. ¹ 추가 오차가 없을 때 빈 유리에서 첫 편광판 직후의 빛 중 돌아오는
        비율입니다. 위상 오차는 프리즘의 응력 등으로 생길 수 있는 가상의 추가 지연입니다.
      </p>
    </div>
  );
}

const sections = ["입사광", "시편 아래", "오른쪽 입사", "첫 반사", "두 번째 반사", "카메라"];
function points(p: number[][]) {
  return p.map(([a, b]) => [284 + a * 1.92, 94 - b * 1.92].join(",")).join(" ");
}
const steps = [0, 2, 3, 5, 6, 8];
const desc = [
  "편광판에서 빛의 진동 방향을 45°로 맞춥니다. 시편에 닿는 빛에는 수평·수직 두 성분이 함께 들어갑니다.",
  "두 성분이 시편 바닥에서 서로 다른 세기와 위상으로 되돌아옵니다. 접촉면과 금속의 틈에 따라 달라지는 정보가 여기에 실립니다.",
  "직각 프리즘의 가장 넓은 면으로 들어갑니다. 빗면의 중심에서 14.5 mm 위가 목표입니다.",
  "첫 번째 직각변 안쪽에서 빛이 아래로 꺾입니다. 전반사를 하는 동안 두 편광의 위상이 다르게 바뀝니다.",
  "아래쪽 직각변에서 또 한 번 꺾여 들어오던 빛과 반대 방향으로 갑니다. 두 번의 반사가 위상차를 조절합니다.",
  "귀환광은 원래 광선보다 29 mm 아래로 지나갑니다. 분석용 편광판을 거쳐 밝기 차이로 바뀝니다.",
];
export function Route() {
  const [i, set] = useState(1);
  const xy = layout.axis[steps[i]];
  return (
    <div className={s.plot}>
      <div className={s.plate}>
        <svg
          viewBox="0 0 650 274"
          role="img"
          aria-label="발광 다이오드에서 시편을 거쳐 두 번 내부 반사를 하고 돌아오는 빛의 진행 방향"
        >
          <g fill="#172f40" stroke="#8194a6" strokeWidth={1.5}>
            <polygon points={points(layout.glass)} />
            <polygon points={points(layout.fold)} />
          </g>
          <path d="M232 94v-19h103v19" stroke="#6b7782" fill="#24282b" />
          <path d="M278 94C269 79 299 78 290 94Z" fill="#e1e3e5" />
          {layout.bounds.map((b, n) => (
            <polyline key={n} points={points(b)} fill="none" stroke="#623523" strokeWidth={1} />
          ))}
          <polyline points={points(layout.axis)} stroke={dry} fill="none" strokeWidth={2.4} />
          {Object.entries(layout.mounts).map(([key, [p, d, h, r]]) => (
            <g
              key={key}
              transform={
                "translate(" +
                (284 + (p as number[])[0] * 1.92) +
                " " +
                (94 - (p as number[])[1] * 1.92) +
                ") rotate(" +
                (-Math.atan2((d as number[])[1], (d as number[])[0]) * 180) / Math.PI +
                ")"
              }
            >
              <rect
                x={-Number(h) * 1.92}
                y={-Number(r) * 1.92}
                width={Number(h) * 1.92}
                height={Number(r) * 3.84}
                rx="2"
                fill="#373e48"
                stroke="#b4c3d5"
              />
            </g>
          ))}
          <g stroke={dry} fill="none" strokeWidth={2}>
            <path d="M110 112l6 4-6 4M422 114l6 4-6 4M496 169l-6 4 6 4" />
          </g>
          <g fontSize="16" textAnchor="middle">
            <text x="49" y="77">
              광원
            </text>
            <text x="148" y="77">
              45°
            </text>
            <text x="284" y="56">
              밀폐 시편
            </text>
            <text x="560" y="32">
              귀환 프리즘
            </text>
            <text x="402" y="222">
              카메라
            </text>
            <text x="491" y="222">
              56°
            </text>
            <text x="330" y="255">
              옆에서 본 중심 광로　·　mm
            </text>
          </g>
          <circle
            r="8"
            fill="none"
            stroke="#fdefd4"
            strokeWidth={3}
            cx={284 + xy[0] * 1.92}
            cy={94 - xy[1] * 1.92}
          />
        </svg>
      </div>
      <div className={s.toolbar}>
        {sections.map((n, j) => (
          <button key={n} aria-pressed={i === j} onClick={() => set(j)}>
            {n}
          </button>
        ))}
      </div>
      <p>{desc[i]}</p>
      <p className={s.quiet}>
        위의 방울 바로 아래를 원점으로 둔 위치　x = {xy[0].toFixed(2)} mm　z = {xy[1].toFixed(2)} mm
      </p>
    </div>
  );
}
