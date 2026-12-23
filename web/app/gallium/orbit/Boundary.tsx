"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import flow from "../orbit-flow.json";
import walls from "../orbit-wall.json";
import v from "./drum.module.css";
const fmt = (x: number, d = 2) => x.toFixed(d);
export function Spin() {
  const [i, set] = useState(4),
    [temp, T] = useState("25");
  const steps = [...new Set(flow.spin.map((x) => x.ms))];
  const data = flow.spin.filter((x) => x.ms === steps[i]);
  const rs = [...new Set(data.map((x) => x.r))],
    zs = [...new Set(data.map((x) => x.z))];
  const at = (r: number, z: number) => data.find((v) => v.z === z && v.r === r)!.fraction;
  const a = flow.thermal.filter((x) => x.temp === Number(temp));
  return (
    <div className={v.lab}>
      <h3>옆면에서 본 액체의 회전</h3>
      <Range
        name="벽이 갑자기 돌기 시작한 뒤"
        min={0}
        max={steps.length - 1}
        step={1}
        value={i}
        format={(k) => String(steps[k])}
        unit="ms"
        onChange={set}
      />
      <div className={v.chart}>
        <svg
          viewBox="0 0 412 318"
          className={v.diagram}
          role="img"
          aria-label="중심에서 옆벽으로 갈수록, 앞뒤 창에 다가갈수록 빨라지는 회전. 각 칸은 벽 각속도에 대한 퍼센트입니다."
        >
          <text x="215" y="20" className={v.name} textAnchor="middle">
            뒷막
          </text>
          {rs.map((r, j) => (
            <text key={r} x={61 + 39 * j} y="292" textAnchor="middle">
              {r}
            </text>
          ))}
          {[...zs.slice().reverse(), ...zs.slice(1)].map((z, k) => (
            <g key={k}>
              <text x="33" y={48 + k * 25} textAnchor="end">
                {k < 4 ? "−" : k === 4 ? "" : "+"}
                {z}
              </text>
              {rs.map((r, j) => {
                const h = at(r, z);
                return (
                  <g key={r}>
                    <rect
                      x={42 + 39 * j}
                      y={31 + k * 25}
                      width="38"
                      height="24"
                      rx="2"
                      fill={
                        "rgb(" + [20 + 52 * h, 38 + 166 * h, 52 + 136 * h].map(Math.round).join(",") + ")"
                      }
                    />
                    <text
                      className={v.tiny}
                      style={{ fill: h > 0.53 ? "#031d23" : "#e9f8ff" }}
                      x={61 + j * 39}
                      y={47 + k * 25}
                      textAnchor="middle"
                    >
                      {Math.round(100 * h)}
                    </text>
                  </g>
                );
              })}
            </g>
          ))}
          <text x="215" y="311" textAnchor="middle" className={v.tiny}>
            회전축에서의 거리 · mm
          </text>
          <text x="215" y="272" textAnchor="middle" className={v.tiny}>
            앞창
          </text>
        </svg>
      </div>
      <Metrics
        items={[
          ["정중앙", fmt(100 * at(0, 0), 1), "%"],
          ["14 mm 옆", fmt(100 * at(14, 0), 1), "%"],
          ["앞창 1 mm 안쪽", fmt(100 * at(0, 12), 1), "%"],
        ]}
      />
      <p className={v.caption}>
        표의 세로축은 가운데에서 창까지의 위치입니다. 가로축은 회전축에서 옆벽으로 향합니다. 값은 벽과 비교한
        각속도입니다. 한가운데는 반지름이 0으로 갈 때의 극한입니다. 20°C 순수 글리세롤에 순간적으로 회전을 건
        경우이며 실제 모터는 더 천천히 가속합니다.
      </p>
      <Choice
        name="온도별 궤도 유지"
        value={temp}
        options={Object.fromEntries([...new Set(flow.thermal.map((x) => x.temp))].map((k) => [k, k + "°C"]))}
        onChange={T}
      />
      <Grid
        heads={["축 기울기", "벽 저항 제외", "평면 6개 근사 · 중심 속도 보정"]}
        rows={[0, 0.5, 1, 1.5].map((n) => [
          n + "°",
          ...a
            .filter((q) => q.theta === n)
            .map((q) =>
              q.ok ? fmt(q.turns!, 2) + "회" : q.limit <= 60 ? fmt(q.limit) + "초 중단" : "궤도 이탈",
            ),
        ])}
      />
      <p className={v.caption}>
        표는 지름 2 mm 합금의 후반 30초 회전 수입니다. 모터 응답 시간 80 ms에 액체의 회전 전달을 더했습니다.
        15°C 행은 액체로 남았다고 가정한 계산입니다. 응고 가능성이 있어 실사용 온도에서는 제외합니다.
      </p>
    </div>
  );
}
const types = ["벽 없음", "앞뒤 두 평면", "평면 여섯 개", "원통 곡면"];
export function Width() {
  const [k, set] = useState(3),
    [r, pick] = useState(8);
  const data = walls.comparison.filter((w) => w.wall === k);
  const radii = walls.profiles[0].profile.map((p) => p.r);
  const labels = ["합금 2 mm", "기포 4 mm", "속도를 맞춘 기포", "자유 표면 기포"];
  return (
    <div className={v.lab}>
      <div className="picks">
        {types.map((s, i) => (
          <button key={s} aria-pressed={i === k} onClick={() => set(i)}>
            {s}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["합금 침강 속도", fmt(data[0].value), "mm/s"],
          ["고정 표면 기포", fmt(data[0].d), "mm"],
          ["자유 표면 기포", fmt(data[1].d), "mm"],
        ]}
      />
      <p className={v.caption}>
        20°C에서 합금과 같은 크기의 속도로 떠오르는 기포 지름입니다. 앞의 세 가지는 평면 보정을 가정합니다.
        곡면에서는 표면의 미끄러짐 조건도 따로 풉니다.
      </p>
      <h3>원통 안에서 위치가 바뀌면</h3>
      <Range
        name="회전축과 거리"
        min={0}
        max={radii.length - 1}
        value={r}
        format={(i) => String(radii[i])}
        unit="mm"
        onChange={pick}
      />
      <div className={v.chart}>
        <svg
          className={v.diagram}
          viewBox="0 0 440 190"
          role="img"
          aria-label="회전축부터 선택한 반지름까지의 위치별 수직 속도. 아래로 향하는 힘과 반지름 방향이 같은 경우입니다."
        >
          {walls.profiles.map((row, i) => {
            const h = row.u * row.profile[r].radial;
            return (
              <g key={i}>
                <text x="13" y={28 + 43 * i} className={v.tiny}>
                  {labels[i]}
                </text>
                <rect
                  x="131"
                  y={15 + 43 * i}
                  width={h * 35}
                  height={14}
                  fill={i === 0 ? "#ffab68" : i === 1 ? "#899ead" : "#6cdbd2"}
                  rx={3}
                />
                <text x="426" y={28 + 43 * i} textAnchor="end">
                  {fmt(h)}
                </text>
              </g>
            );
          })}
          <text x="430" y="182" textAnchor="end" className={v.tiny}>
            mm/s
          </text>
        </svg>
      </div>
      <Grid
        heads={["표면", "지름 mm", "반경 방향", "접선 방향"]}
        rows={walls.profiles.map((o, i) => [
          labels[i],
          fmt(o.d),
          fmt(o.u * o.profile[r].radial, 3),
          fmt(o.u * o.profile[r].tangent, 3),
        ])}
      />
      <p className={v.caption}>
        회전축 바로 아래에서는 중력이 반경 방향입니다. 오른쪽에서는 접선 방향입니다. 같은 방울도 벽에 다가갈
        때와 벽을 따라갈 때 속도가 다릅니다. 값은 주변 액체에 대한 상대 속도의 크기입니다.
      </p>
      <h3>같은 제어기에 넣으면</h3>
      <Grid
        heads={["조건", "보정 전 오차", "중심 보정 후", "후반 회전 수"]}
        rows={walls.profiles.map((o, i) => {
          const [raw, fit] = flow.scores.filter(
            (row) => row.label === o.name + "-raw" || row.label === o.name + "-measured",
          );
          return [labels[i], fmt(raw.rms!, 3), fmt(fit.rms!, 3), fmt(fit.turns!, 3)];
        })}
      />
      <p className={v.caption}>
        오차는 목표 반지름 6 mm에서 벗어난 거리의 제곱평균제곱근으로 단위는 mm입니다. 보정 전에는 모든 표면에
        벽에서 멀리 떨어진 고정 표면 구의 속도를 입력합니다.
      </p>
    </div>
  );
}
