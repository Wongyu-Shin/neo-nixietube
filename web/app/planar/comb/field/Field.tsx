"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { Scope, cyan, orange } from "../drive/Scope";
import { Project, Dial, Cuts, Switch, Scale } from "../Charts";
import { fmt, pct, run, radiance, type Beam } from "../model";
import { altered, paired, conditions, gap, passes } from "./model";
import b from "../comb.module.css";
import s from "../../../study/study.module.css";
import gas from "../../comb-gas.json";
import stress from "../../comb-gas-stress.json";
import balance from "../../comb-gas-balance.json";
const testDigits = [1, 4, 6];

function Compare({ r, name, series = "" }: { r: Beam; name: string; series?: "" | "stress" | "balance" }) {
  const maps = series === "stress" ? stress.maps : series === "balance" ? balance.maps : gas.maps;
  return (
    <div>
      <div className={b.mark}>{name}</div>
      <Project r={r} suffix={series ? "-" + series : ""} maps={maps} />
      <div className={b.parts}>
        <span>획 충족률</span>
        <b>{pct(r.coverage, 2)}</b>
        <span>모양 일치도</span>
        <b>{pct(r.match, 2)}</b>
        <span>칸 밖 누출</span>
        <b>{pct(r.spill, 3)}</b>
        <span>표시 중 방출</span>
        <b>{r.current} µA</b>
        <span>획 평균 휘도</span>
        <b>{fmt(radiance(r.cd), 3)} cd/m²</b>
      </div>
      <div className={b.mute}>{passes(r) ? "세 모양 기준 충족" : "모양 기준 이탈"}</div>
    </div>
  );
}

function Note() {
  return (
    <>
      <Scale />
      <p className={b.mute}>
        표에는 기준 창의 투과율 75%와 실제 표시 시간 비율 45%를 반영했습니다. 서로 다른 설계를 비교할 때에도 같은 광학
        조건을 적용했습니다.
      </p>
    </>
  );
}

export function Evolution() {
  const [digit, pick] = useState(0),
    [n, select] = useState(2);
  const d = [1, 4][digit],
    keys = ["open", "flat", "close", "clear"];
  return (
    <>
      <Switch name="연결 띠를 볼 숫자" options={["숫자 1", "숫자 4"]} value={digit} onChange={pick} />
      <Switch
        name="전극 간격과 칸막이"
        options={["두꺼운 공간", "칸막이 추가", "얇게 줄임", "칸막이 제거"]}
        value={n}
        onChange={select}
      />
      <div className={b.split}>
        <Compare name="처음 · 칸막이 없음" r={run("progression-open-" + d)} />
        <Compare
          name={(n < 2 ? "1.5 mm" : "0.8 mm") + " · " + (n === 1 || n === 2 ? "칸막이 있음" : "칸막이 없음")}
          r={run("progression-" + keys[n] + "-" + d)}
        />
      </div>
      <Note />
      <p>
        이 비교는 숫자 간격 9.2 mm, 세 가닥, 방출 170 µA입니다. 판에 24 V를 걸고 모든 금속의 일함수가 같다고
        단순화했습니다.{" "}
        {n < 2
          ? "앞뒤 전도면은 숫자판에서 각각 3.0 mm와 2.4 mm 떨어져 있습니다."
          : "판에서 앞쪽 전도면까지 1.3 mm, 뒷판까지 0.6 mm입니다."}{" "}
        칸막이가 있을 때 폭은 0.6 mm입니다.
      </p>
    </>
  );
}

export function Energy() {
  const [digits, setD] = useState(0),
    [v, setV] = useState(23.92),
    [loss, setL] = useState(3.2),
    [g, setG] = useState(3.8);
  const { potential, visible, ion } = gap(v, loss);
  const d = testDigits[digits];
  const x = (a: number) => 35 + 17 * a;
  return (
    <>
      <div className={s.plot}>
        <h3>금속이 다른 두 전극 사이의 에너지</h3>
        <Range
          name="부하가 걸린 판 전압"
          min={18}
          max={27}
          step={0.01}
          value={v}
          onChange={setV}
          unit="V"
          format={(v) => fmt(v, 2)}
        />
        <Range
          name="판과 열선의 일함수 차이"
          min={0}
          max={4.5}
          step={0.1}
          value={loss}
          onChange={setL}
          unit="eV"
          format={(v) => fmt(v, 1)}
        />
        <Range
          name="가림판과 쉬는 행 전압"
          min={0}
          max={5}
          step={0.1}
          value={g}
          onChange={setG}
          unit="V"
          format={(v) => fmt(v, 1)}
        />
        <svg
          viewBox="0 0 540 181"
          role="img"
          aria-label={"정지한 전자가 판까지 가서 얻을 수 있는 에너지 " + fmt(potential) + " 전자볼트"}
        >
          <rect x="35" y="74" width={17 * 27} height={22} fill="#26323f" />
          <rect x="35" y="74" width={17 * potential} height="22" fill={orange} rx={2} />
          <rect x={x(potential)} y="74" width={17 * loss} height={22} fill="#724733" />
          <g fontSize="17">
            <path
              d={`M${x(18.3816)} 59V106 M${x(21.56454)} 59V106`}
              stroke="#efefef"
              strokeDasharray="3 2"
              strokeWidth={2}
            />
            <text x={x(18.3816)} y="44" textAnchor="end">
              3p 여기 · 18.38
            </text>
            <text x={x(21.56454)} y="131" textAnchor="middle">
              이온화 · 21.56
            </text>
            <text x="35" y="131">
              0 eV
            </text>
            <text x="35" y="164" style={{ fill: orange }}>
              획득 {fmt(potential)} eV
            </text>
            <text x="491" y="164" textAnchor="end">
              표면 차이 {fmt(loss)} eV
            </text>
          </g>
        </svg>
        <Metrics
          items={[
            ["가시광 여기까지 여유", fmt(visible), "eV"],
            ["이온화까지 여유", fmt(ion), "eV"],
            ["가림판 쪽 유효 전위", fmt(g - loss), "V"],
            ["창 쪽 유효 전위", fmt(g - loss - 0.3), "V"],
          ]}
        />
        <p>
          {visible < 0
            ? "처음 거의 멈춰 있던 전자가 판까지 손실 없이 가도 직접 3p 여기에 필요한 에너지가 부족합니다."
            : ion < 0
              ? "직접 가시광을 낼 수 있는 상태까지 올릴 에너지가 있습니다. 바닥 상태 원자에서 전자를 떼어내려면 더 많은 에너지가 필요합니다."
              : "이온화도 에너지상 가능합니다. 실제 발생률은 어느 위치에서 얼마만큼의 속도로 충돌하는지에 달렸습니다."}{" "}
          {g - loss < 0
            ? "가림판 쪽은 열선보다 전위가 낮습니다. 전자를 밀어내는 구간이 생깁니다."
            : "전자가 창과 가림판으로도 빨려 들어갈 수 있어 너무 높이면 표시판 몫이 줄어듭니다."}
        </p>
        <button
          className={b.apply}
          type="button"
          onClick={() => {
            setV(23.92);
            setL(3.2);
            setG(3.8);
          }}
        >
          기준 설계로 복귀
        </button>
      </div>
      <h3>가림판을 0 V에 둔 경우와 직접 비교</h3>
      <p>
        위 눈금은 에너지 차만 계산합니다. 아래는 판 23.92 V, 일함수 차 3.2 eV, 창에 추가 0.3 eV를 고정하고 정전기장과
        전자 이동을 모두 다시 계산한 두 경우입니다.
      </p>
      <Switch
        name="접촉전위 영향을 볼 숫자"
        options={testDigits.map((d) => "숫자 " + d)}
        value={digits}
        onChange={setD}
      />
      <div className={b.split}>
        <Compare name="가림판과 쉬는 행 0 V" series="stress" r={altered(d, "nomix")} />
        <Compare name="두 곳 모두 3.8 V" series="stress" r={altered(d, "base")} />
      </div>
      <Note />
    </>
  );
}

export function Charge() {
  const [d, setD] = useState(1),
    [i, pick] = useState(12);
  const rows = gas.history.find((x) => x.d === d)!.records;
  const r = rows[i - 1];
  const final = run("cross-" + d);
  return (
    <>
      <Dial d={d} set={setD} />
      <Cuts d={d} />
      <p>
        숫자 {d}에서 기체 속 전자가 만든 가장 큰 전위 하강은 전체 공간에서 {fmt(-final.mn, 3)} V입니다. 위의 두 단면은
        같은 위치에서 본 첫 전위와 마지막 반복에 사용한 변화량입니다.
      </p>
      <Scope
        min={1}
        max={12}
        unit="회"
        decimals={1}
        high={1.6}
        title="창을 지난 획 휘도 · cd/m²"
        cursor={i}
        lines={[
          { name: "전기장을 반복해서 보정", color: orange, points: rows.map((v, j) => [j + 1, radiance(v.cd)]) },
          {
            name: "처음 전기장을 고정할 때",
            color: cyan,
            points: [
              [1, radiance(rows[0].cd)],
              [12, radiance(rows[0].cd)],
            ],
          },
        ]}
      />
      <Range name="전기장 반복 횟수" min={1} max={12} value={i} onChange={pick} unit="회" />
      <Metrics
        items={[
          ["획 평균 휘도", fmt(radiance(r.cd), 3), "cd/m²"],
          ["전자 체류 평균", fmt(r.ns, 2), "ns"],
          ["기체 속 음전하 크기", fmt(r.ne, 3), "pC"],
          ["판 수집률", pct(r.hits[0], 2)],
          ["전체 전위 차이의 실효값", fmt(r.field.rms * 1000, 2), "mV"],
          ["가장 큰 국소 차이", fmt(r.field.linf * 1000, 1), "mV"],
        ]}
      />
      <p>
        이 단계에서 전자 {r.n.toLocaleString("ko-KR")}개를 쏘았습니다. 그중 직접 가시광으로 세는 충돌은{" "}
        {r.trials.toLocaleString("ko-KR")}건, 이온화는 {r.birth}건입니다. 첫 계산에서 마지막 계산으로 가면 밝기는{" "}
        {pct(Math.abs(1 - final.cd / rows[0].cd), 1)} {final.cd < rows[0].cd ? "줄어듭니다." : "늘어납니다."}
      </p>
      <p className={b.mute}>
        실효값은 이번에 쓴 전위와 새 전하 분포로 다시 구한 전위의 차이를 격자점마다 제곱해 평균한 뒤 제곱근을 취한
        값입니다. 모든 점이 그만큼 가깝다는 뜻은 아닙니다. 그림은 마지막 단면에 고정되어 있습니다.
      </p>
    </>
  );
}

export function Uneven() {
  const [i, set] = useState(0),
    [k, pick] = useState(2);
  const d = [4, 1, 6, 2, 9][i];
  const delta = [0, 5, 10, 20, 50, -5, -10, -20, -50][k];
  const r = paired(d, delta),
    ref = paired(d, 0);
  return (
    <>
      <Switch name="두 열선을 비교할 숫자" options={[4, 1, 6, 2, 9].map((v) => "숫자 " + v)} value={i} onChange={set} />
      <Choice
        name="왼쪽은 낮추고 오른쪽은 높이는 에너지"
        value={String(k)}
        onChange={(x) => pick(+x)}
        options={Object.fromEntries(
          [0, 5, 10, 20, 50, -5, -10, -20, -50].map((v, j) => [
            j,
            v === 0
              ? "차이 없음"
              : (v > 0 ? "왼쪽이 유리 · " : "오른쪽이 유리 · ") + "각 " + fmt(Math.abs(v) * 0.001, 3) + " eV",
          ]),
        )}
      />
      <div className={b.tape}>
        <i style={{ width: pct(r.left), background: cyan }} />
        <i style={{ width: pct(1 - r.left), background: orange }} />
      </div>
      <div className={b.ticks}>
        <span>왼쪽 {pct(r.left, 1)}</span>
        <span>오른쪽 {pct(1 - r.left, 1)}</span>
      </div>
      <div className={b.split}>
        <Compare name="같은 방출 장벽" series="balance" r={ref} />
        <Compare name={"총 차이 " + fmt(Math.abs(delta * 0.002), 3) + " eV"} series="balance" r={r} />
      </div>
      <Note />
      <p>
        양쪽을 합해 1 mA가 나오도록 공통 온도를 보정했습니다. 최고 온도는 {fmt(r.K - 273.15, 1)} °C입니다. 이때도 두
        선의 출발 비율은 약 {fmt(Math.max(r.left, 1 - r.left) / Math.min(r.left, 1 - r.left), 2)}배 차이 납니다.
      </p>
      <Grid
        heads={["전체 차이", "양 방향에서 가장 낮은 일치도", "최저 획 충족률", "통과한 경우"]}
        rows={[0, 5, 10, 20, 50].map((v) => {
          const g = balance.index.filter((x) => Math.abs(x.meV) === v);
          const worst = g.reduce((a, z) => (a.coverage < z.coverage ? a : z));
          return [
            fmt(2 * v * 0.001, 3) + " eV",
            pct(Math.min(...g.map((z) => z.match)), 2),
            pct(worst.coverage, 3) + " · " + worst.d,
            g.filter(passes).length + " / " + g.length,
          ];
        })}
      />
    </>
  );
}

export function Limits() {
  const [i, set] = useState(1),
    [code, choose] = useState("cpd27");
  const d = testDigits[i];
  const r = altered(d, code);
  return (
    <>
      <Choice name="기준에서 바꿀 조건" options={conditions} value={code} onChange={choose} />
      <Switch name="설계 한계를 볼 숫자" options={testDigits.map((v) => "숫자 " + v)} value={i} onChange={set} />
      <div className={b.split}>
        <Compare name="같은 격자의 기준" series="stress" r={altered(d, "base")} />
        <Compare name={conditions[code]} series="stress" r={r} />
      </div>
      <Note />
      <Metrics
        items={[
          ["판 쪽 유효 전위", fmt(r.volt - r.loss), "V"],
          ["가림판 쪽 유효 전위", fmt(r.guard - r.loss), "V"],
          ["창 쪽 유효 전위", fmt(r.wall! - r.loss - r.glass), "V"],
          ["기체 속 전자", fmt(r.ne, 3), "pC"],
          ["기체 속 이온", fmt(r.ni, 5), "pC"],
          ["전위 반복 차이", fmt(r.rms * 1000, 1), "mV"],
        ]}
      />
      <details>
        <summary>세 숫자 중 하나라도 모양 기준을 벗어난 조건 보기</summary>
        <p>
          33개 조건 아래에서 1, 4, 6을 하나씩 봤습니다. {stress.index.filter(passes).length}/99개가 통과했습니다. 선정한
          조건을 세 번씩 계산한 표라 제조 성공률로 환산할 수 없습니다.
        </p>
        {stress.index
          .filter((x) => !passes(x))
          .map((x) => {
            const name = x.key.slice(7, -2);
            return (
              <div key={x.key} style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className={b.choice}
                  aria-pressed={name === code && x.d === d}
                  onClick={() => {
                    choose(name);
                    set(testDigits.indexOf(x.d));
                  }}
                >
                  {conditions[name]} · 숫자 {x.d} · 획 {pct(x.coverage, 3)}
                </button>
              </div>
            );
          })}
      </details>
    </>
  );
}

export function Lowest() {
  const [i, select] = useState(0);
  const list = gas.index
    .filter((v) => v.key.startsWith("lowest-"))
    .sort((a, d) => a.volt - d.volt || a.current - d.current);
  const k = list[i];
  const [level, set] = useState(0);
  const upper = run("levels-" + (24 + level) + "-6");
  return (
    <>
      <h3>손실을 빠뜨렸던 계산에서 배울 수 있는 것</h3>
      <Choice
        name="같은 재료를 가정한 전압과 전류"
        value={String(i)}
        onChange={(v) => select(+v)}
        options={Object.fromEntries(list.map((v, j) => [j, v.volt + " V · " + v.current + " µA"]))}
      />
      <div className={b.split}>
        <Compare name="접촉전위 손실을 0으로 가정" r={k} />
        <div className={b.box}>
          <div className={b.mark}>현재 손실 가정 3.2 eV를 더하면</div>
          <Metrics
            items={[
              ["필요한 판 전압", fmt(k.volt + 3.2, 1), "V"],
              ["반복 전위 차이", fmt(k.rms * 1e3, 1), "mV"],
            ]}
          />
          <p className={b.mute}>
            다른 전극의 기체 쪽 전위도 같은 만큼 유지했을 때의 대응입니다.{" "}
            {k.rms > 0.03
              ? "이 조건은 전위 차이가 커서 이 표의 밝기를 설계에 쓰기 어렵습니다."
              : "휘도만으로 실제로 점화가 되는지는 알 수 없습니다."}
          </p>
        </div>
      </div>
      <h3>접촉전위를 포함하고 비슷한 밝기를 내려면</h3>
      <Switch name="판 구동부 전압" options={["24 V", "25 V", "26 V", "27 V"]} value={level} onChange={set} />
      <div className={b.split}>
        <Compare name={"부하 후 " + fmt(upper.volt) + " V"} r={upper} />
        <div className={b.box}>
          <div className={b.mark}>같은 열선 간격 4 mm, G와 쉬는 행 3.6 V</div>
          <Metrics
            items={[
              ["요구 방출", upper.current, "µA"],
              ["판 전류", fmt(upper.ma * 1000, 1), "µA"],
              ["전자 전하 크기", fmt(upper.ne, 3), "pC"],
              ["이온 전하", fmt(upper.ni, 4), "pC"],
              ["전자 한 개당 이온화", pct(upper.ion, 5)],
            ]}
          />
        </div>
      </div>
      <Note />
    </>
  );
}
