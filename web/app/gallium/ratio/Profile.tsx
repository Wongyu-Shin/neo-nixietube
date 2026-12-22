"use client";
import { useState } from "react";
import { base, Grid } from "../../lab/ui";
import { Choice, Metrics, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import ui from "./Ratio.module.css";
import { Trace, f } from "../charts";
import shapes from "../ratio-shapes.json";
import { sample, charge, type Kind } from "./model";

const which = ["현재 · 1.08 mm", "양쪽 접촉선 고정", "위쪽만 45 µm 이동", "양쪽 모두 45 µm 이동"];
const width = (j: number) => Math.max(...shapes[j].points.map((z) => z[0]));
export function Profile() {
  const [i, set] = useState(1);
  const [guide, toggle] = useState(true);
  const [swap, change] = useState(false);
  const selected = swap ? 0 : i;
  const line = shapes[selected];
  const ax = (r: number) => +((r - 4.5) * 1000).toFixed(4);
  const z = (r: number) => +(1000 * r).toFixed(4);
  const pos = 50 + (100 * (shapes[0].r - 4.17)) / ((1.83 * 1856) / 1060);
  return (
    <div className={s.plot}>
      <div className={ui.picture}>
        {which.map((label, j) => (
          <img
            key={j}
            src={base + "/optics/board-rim-" + j + ".webp"}
            alt={label + "의 방울 오른쪽 단면"}
            style={{ opacity: selected === j ? 1 : 0 }}
            aria-hidden={selected !== j}
            loading="lazy"
          />
        ))}
        {guide && <i className={ui.mark} style={{ left: pos.toFixed(4) + "%" }} />}
        <span>{f(1.08 - 0.001 * line.z, 2)} mm</span>
      </div>
      <div className={s.deck}>
        <Choice
          name="비교할 이전 모양"
          options={{ "1": which[1], "2": which[2], "3": which[3] }}
          value={String(i)}
          onChange={(v) => {
            set(+v);
            change(false);
          }}
        />
        <div className={ui.switch}>
          <button className="btn" aria-pressed={swap} onClick={() => change(!swap)}>
            {swap ? "이전으로 돌아가기" : "현재 모양과 비교"}
          </button>
          <label>
            <input type="checkbox" checked={guide} onChange={() => toggle(!guide)} />
            아래 접촉선 표시
          </label>
        </div>
        <p className="hint">
          점선은 현재 아래 접촉선의 수평 위치입니다. 표시한 간격은 유리 안쪽 면 사이의 거리입니다. 눈에 보이는
          가장 넓은 곳과 유리에 닿은 곳을 비교하세요.
        </p>
        <Metrics
          items={[
            ["아래 접촉 반지름 차이", line.x, "µm"],
            ["가장 넓은 반지름 차이", f((width(selected) - width(0)) * 1000, 1), "µm"],
            ["아래 접촉각", f(line.angle, 2), "°"],
            ["단순 비율의 이동 추정", f(line.estimate, 2), "µm"],
          ]}
        />
        <details>
          <summary>오른쪽 외곽선의 위치를 수치로 보기</summary>
          <Trace
            label="반지름 차이(µm) · 높이"
            x={shapes[0].points.map((_, k) => k)}
            series={[
              { name: "현재", values: shapes[0].points.map((w) => ax(w[0])) },
              { name: "이전", values: shapes[i].points.map((w) => ax(w[0])) },
            ]}
            unit="%"
            floor={150}
          />
          <p className="hint">
            각자 높이를 100으로 맞추고 반지름 4.50 mm에서 얼마나 나왔는지 봅니다. 기준 형상의 아래 접촉
            반지름은 {f(z(shapes[0].r), 2)} µm입니다.
          </p>
        </details>
      </div>
    </div>
  );
}
export function Currents() {
  const [code, pick] = useState<Kind>("free");
  const data = sample(code, 10);
  const zero = data[0];
  const [k, select] = useState(10);
  const dq = data.map((v) => v.q - zero.q),
    dr = data.map((v) => v.r - zero.r);
  return (
    <div className={s.plot}>
      <div className={s.deck}>
        <Choice
          name="방울이 물러난 방식"
          value={code}
          options={{
            free: "두 면에서 일정하게 후퇴",
            pin: "두 면 모두 고정된 채로 간격 증가",
            bow: "위쪽만 후퇴 · 기판 변형",
            stop: "아래쪽만 마지막 50 µs 정지",
          }}
          onChange={(v) => pick(v as Kind)}
        />
        <Trace
          label="용량 변화(fF) · 경과 시간"
          series={[
            { name: "고리 Q의 변화", values: dq },
            { name: "원판 R의 변화", values: dr },
          ]}
          unit="µs"
          x={data.map((u) => u.age)}
          marker={k}
          cursor={select}
        />
        <label className={s.range}>
          경과 시간 <output>{data[k].age} µs</output>
          <input
            aria-label="변화를 읽을 시간"
            type="range"
            min={0}
            max={30}
            value={k}
            onChange={(v) => select(Number(v.target.value))}
          />
        </label>
        <Metrics
          items={[
            ["실제 입력한 후퇴 거리", f(data[k].x, 1), "µm"],
            ["유리 사이 거리 변화", f(data[k].dz, 2), "µm"],
            ["고리 ΔQ", f(dq[k], 2), "fF"],
            ["원판 ΔR", f(dr[k], 2), "fF"],
          ]}
        />
      </div>
    </div>
  );
}

export function Effects() {
  const [key, set] = useState("all");
  const [mv, choose] = useState(200);
  const a = charge.filter((v) => v.key === key);
  const d = a[a.length - 1];
  const h = mv / 200;
  return (
    <div className={s.plot}>
      <div className={s.deck}>
        <Choice
          name="위 전극의 전압 조합"
          options={{
            all: "세 전극이 같은 전압",
            centre: "원판만 구동",
            neutral: "금속 전위 변화를 0으로 맞춤",
          }}
          value={key}
          onChange={set}
        />
        <Range
          name="위 전극의 최대 순간 전압"
          value={mv}
          unit="mV"
          min={0}
          max={300}
          step={10}
          onChange={choose}
        />
        <p className="hint">
          위 원판 {f(mv * d.R, 2)} mV · 위 고리 {f(mv * d.Q, 2)} mV · 위 차폐 {f(mv * d.G, 2)} mV
        </p>
        <Metrics
          items={[
            ["방울 전위 변화", f(h * d.liquid * 1000, 3), "mV"],
            ["아래 원판 유도 전하", f(h * d.qref, 5), "pC"],
            ["아래 고리 유도 전하", f(h * d.qring, 5), "pC"],
            ["1 fF에 해당하는 전하", f(mv * 0.001, 3), "fC"],
          ]}
        />
        <div className={ui.scan}>
          <Grid
            heads={["금속 표면", "아래 µC/m²", "위 µC/m²"]}
            rows={(
              [
                ["젖은 면 평균", d.avg0, d.avg1],
                ["끝 100 µm", d.edge0_100, d.edge1_100],
                ["끝 20 µm", d.edge0_20, d.edge1_20],
                ["끝 5 µm", d.edge0_5, d.edge1_5],
                ["끝 1 µm", d.edge0_1, d.edge1_1],
              ] as [string, number, number][]
            ).map(([k, x, y]) => [k, f(x * h, 5), f(y * h, 5)])}
          />
        </div>
        <p className="hint">
          압력이나 화학 반응으로 변형되지 않는 도체를 가정했습니다. 젖은 도체 끝의 평균값은 폭을 좁힐수록
          격자에 민감해집니다. 끝 한 점에서의 값은 외삽하지 않습니다.
        </p>
        <details>
          <summary>접촉선 주변 격자 바꾸기</summary>
          <Grid
            heads={["삼각형 수", "아래 1 µm", "아래 5 µm"]}
            rows={a.map((z) => [z.cells, f(z.edge0_1 * h, 5), f(z.edge0_5 * h, 5)])}
          />
        </details>
      </div>
    </div>
  );
}
