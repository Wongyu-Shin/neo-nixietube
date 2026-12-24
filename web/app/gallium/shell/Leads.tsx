"use client";
import { useMemo, useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { f, warm, cool, purple, pale } from "../tilt/Chart";
import { budget, leadRange } from "./budget";
import s from "./shell.module.css";
const resistors = [0.01, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 100];
const ceil = (x: number, n = 2) => f(Math.ceil(x * 10 ** n) * 10 ** -n, n);
const floor = (x: number, n = 2) => f(Math.floor(x * 10 ** n) * 10 ** -n, n);
const span = (lo: number, hi: number) => floor(lo) + " ~ " + ceil(hi);
const labels = ["2 mm 예시", "10 mm 예시", "느리게 측정", "접점 300 fF"];
export default function Leads() {
  const [len, length] = useState(10),
    [dia, diameter] = useState(0.1),
    [d, pitch] = useState(2.13);
  const [other, more] = useState(0),
    [p, cap] = useState(100),
    [k, set] = useState(173),
    [hz, h] = useState(10),
    [ir, R] = useState(5),
    [minimum, act] = useState(0);
  const pair = useMemo(() => leadRange(len, d, dia), [len, d, dia]);
  const lo = p + other + pair.low,
    hi = p + other + pair.high;
  const test = (x: number) => budget(minimum, k, lo, hi, x, resistors[ir]),
    g = test(hz);
  function preset(i: number) {
    length(i === 0 ? 2 : 10);
    pitch(2.13);
    diameter(0.1);
    cap(i === 3 ? 300 : 100);
    set(173);
    act(0);
    h(i === 2 ? 2 : 10);
    R(5);
    more(0);
  }
  const start = 78,
    width = Math.max(45, (455 * len) / 30),
    mid = 111,
    separation = 32 + d * 10;
  const end = start + width;
  const t = Math.min(19, Math.max(4, 76 * dia));
  const maximum = Math.max(250, hi, g.valid ? g.upper : 0);
  const x = (z: number) => 44 + 566 * Math.min(1, Math.max(z, 0) / maximum);
  return (
    <div className={s.card} data-shell="leads">
      <div className={s.top}>
        <span>평판 145 µm · 처음 틈 49 µm</span>
        <span>가로 운동의 기본 성분</span>
      </div>
      <div className={s.panel}>
        <div className="picks">
          {labels.map((name, i) => (
            <button type="button" onClick={() => preset(i)} key={name}>
              {name}
            </button>
          ))}
        </div>
        <svg
          viewBox="0 0 660 238"
          role="img"
          aria-label={
            "지름 " + dia + " mm인 두 선이 " + d + " mm 간격으로 " + len + " mm 뻗고 접점에서 만납니다."
          }
        >
          <text x="35" y="22" fontSize="17" fill={cool}>
            원판 두 장
          </text>
          {[mid - separation / 2, mid + separation / 2].map((y, i) => (
            <g key={i}>
              <circle cx={start - 22} cy={y} r="19" fill="#7b5a3a" stroke="#e7b27a" strokeWidth="1.5" />
              <path
                d={"M" + (start - 22) + " " + y + "H" + end}
                stroke={warm}
                strokeWidth={t}
                strokeLinecap="round"
              />
              <path
                d={"M" + (start - 22) + " " + (y - t * 0.2) + "H" + end}
                stroke="#ffefdc"
                strokeWidth={1}
              />
              <circle cx={end} cy={y} r="7" fill={pale} />
            </g>
          ))}
          <path
            d={"M" + end + " " + (mid + separation / 2) + "l37 -" + separation * 0.9}
            stroke={pale}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <text x="620" y="22" fontSize="17" textAnchor="end" fill={pale}>
            접점 {p} fF
          </text>
          <text x={end + 46} y={mid + 9} fontSize="17" fill={cool}>
            열림
          </text>
          <text x="303" y="219" textAnchor="middle" fill={warm} fontSize="19">
            전선 한 가닥의 길이　{f(len, 1)} mm
          </text>
        </svg>
        <p className={s.tip}>
          그림은 연결 관계를 보여 줍니다. 끝의 점과 스위치는 전선 길이에서 뺍니다. 공기 중에서 직선으로 평행한
          전선 두 개만 고려한 범위입니다.
        </p>
        <div className={s.grid}>
          <Range name="전선 길이" min={0.5} max={30} step={0.5} value={len} onChange={length} unit="mm" />
          <Range
            name="전선 지름"
            min={0.05}
            max={0.2}
            step={0.01}
            value={dia}
            onChange={diameter}
            unit="mm"
          />
          <label>
            중심 간격
            <select aria-label="선 중심 간격" value={d} onChange={(e) => pitch(+e.target.value)}>
              {[0.75, 2.13, 8].map((u) => (
                <option key={u} value={u}>
                  {u} mm
                </option>
              ))}
            </select>
          </label>
          <Range name="접점 사이 용량" min={0} max={500} value={p} onChange={cap} unit="fF" />
          <Range name="주변에 더해지는 용량" min={0} max={500} value={other} onChange={more} unit="fF" />
          <Range
            name="전극 사이 누설 저항"
            min={0}
            max={resistors.length - 1}
            value={ir}
            onChange={R}
            format={(i) => resistors[i] + " TΩ"}
          />
          <Range name="움직이는 속도" min={0.5} max={10} step={0.5} value={hz} onChange={h} unit="Hz" />
          <Range name="가로 받침 강성" min={0} max={900} value={k} onChange={set} unit="µN/m" />
        </div>
        <label>
          유리에 남은 반대 전하
          <select aria-label="반대 전하 범위" value={minimum} onChange={(e) => act(+e.target.value)}>
            {[0, 0.4, 0.6, 1].map((v) => (
              <option key={v} value={v}>
                {v === 1 ? "100%" : f(v * 100, 0) + " ~ 100%"}
              </option>
            ))}
          </select>
        </label>
        <Metrics
          items={[
            ["긴 선 근사", f(pair.long), "fF"],
            ["끝이 있는 두 선", span(pair.low, pair.high), "fF"],
            ["합계 추정", span(lo, hi), "fF"],
            [
              "전부 통과할 저항 경계",
              g.required === null ? "없음" : f(g.required, 3),
              g.required === null ? "" : "TΩ",
            ],
          ]}
        />
        <svg
          viewBox="0 0 660 211"
          role="img"
          aria-label="바깥 용량의 예상 범위와 모든 조건에서 반전 가능한 공통 범위"
        >
          <text x="43" y="29" fill={cool} fontSize="18">
            모두 통과하는 범위
          </text>
          {g.valid ? (
            <rect
              x={x(g.lower)}
              y="44"
              width={Math.max(1, x(g.upper) - x(g.lower))}
              height="15"
              rx="4"
              fill={cool}
            />
          ) : (
            <text x="44" y="60" fill={warm} fontSize="17">
              없음
            </text>
          )}
          <text x="44" y="107" fill={pale} fontSize="18">
            전선 + 접점 + 주변
          </text>
          {[
            [0, p, warm],
            [p, p + other, purple],
            [p + other, lo, "#7899b6"],
            [lo, hi, pale],
          ].map(([a, b, color], i) => (
            <rect
              key={i}
              x={x(+a)}
              y="122"
              width={Math.max(i === 3 ? 2 : 0, x(+b) - x(+a))}
              height="16"
              fill={String(color)}
            />
          ))}
          <path
            d={"M" + x(lo) + " 42V155M" + x(hi) + " 42V155"}
            stroke={pale}
            strokeDasharray="5 5"
            strokeWidth="1.5"
          />
          <path d="M44 164H610" stroke="#7895a5" />
          {[0, 0.25, 0.5, 0.75, 1].map((n) => (
            <text key={n} y={190} x={x(n * maximum)} textAnchor="middle" fontSize="17" fill="#ccdae3">
              {f(n * maximum, 0)}
              {n === 1 ? " fF" : ""}
            </text>
          ))}
        </svg>
        <div className={s.legend}>
          <span style={{ color: warm }}>접점</span>
          <span style={{ color: purple }}>주변</span>
          <span style={{ color: "#a6c6ec" }}>전선 하한</span>
          <span style={{ color: pale }}>전선 여유 구간</span>
        </div>
        <p className={s.emph} data-issue={g.pass ? "no" : "yes"}>
          {g.pass
            ? "설정한 용량 범위 전체가 공통 범위 안에 듭니다."
            : g.overlap
              ? "두 범위가 일부 겹칩니다. 실제 설치 용량을 확인해야 합니다."
              : "모든 표본에서 방향을 바꾸기 어렵습니다."}{" "}
          {g.valid
            ? "공통 범위는 " +
              (g.lower < 0 ? "0 이상" : f(g.lower, 3) + " 초과") +
              ", " +
              f(g.upper, 3) +
              " fF 미만입니다."
            : "현재 속도·저항·받침에는 공통 구간이 없습니다."}
        </p>
        <Grid
          heads={["Hz", "범위 전체 통과", "일부라도 통과", "검사 수"]}
          rows={Array.from(new Set([0.5, 2, 5, 10, hz]))
            .sort((a, b) => a - b)
            .map((x) => {
              const t = test(x);
              return [x, t.guaranteed, t.possible, t.count];
            })}
        />
        <p className={s.tip}>
          {pair.saved
            ? "저장한 독립 계산과 화면 계산의 상한 중 작은 쪽을 씁니다."
            : "화면에서 전선 구간을 나눠 계산했습니다."}{" "}
          바깥 용량은 스위치와 주변의 입력값에 공기 중 전선의 두 경곗값을 각각 더한 예입니다. 실제 설치의 오차
          범위로 사용하려면 장치 전체에서 검증해야 합니다.
        </p>
        <details>
          <summary>어디까지 조정할 수 있나</summary>
          <p>
            전선 외의 값이 모두 정확하면{" "}
            {g.required === null
              ? "저항만 올려서는 합계 전체를 통과시킬 수 없습니다."
              : "누설 저항이 " +
                ceil(g.required, 4) +
                " TΩ보다 크면 용량 범위 전체에서 부호가 갈립니다."}{" "}
            {g.pass ? "용량을 더 붙일 수 있는 여유는 약 " + f(g.upper - hi) + " fF입니다." : ""}
          </p>
          <p>
            가로 강성이 0에 가까울 때는 작은 힘도 판정을 바꿀 수 있습니다. 용량과 저항을 따로 바꿔도 결론이
            남는지 확인합니다.
          </p>
        </details>
      </div>
    </div>
  );
}
