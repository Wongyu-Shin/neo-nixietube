"use client";
import { useState } from "react";
import { Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Switch, f, Plot } from "../tilt/Chart";
import { Film } from "./Film";
import frame from "./frame.json";
import s from "../loupe/loupe.module.css";
import ui from "./rail.module.css";
const names = ["파랑", "주황", "청록"];
const colors = ["#6eafff", "#ff9e57", "#57ddb6"];
const shifts = frame.keys.filter((r) => r.kind === "mp4");
export function Frame() {
  const [roi, area] = useState("a"),
    [th, cut] = useState("8"),
    [j, tick] = useState(0),
    [scale, choose] = useState("adjust");
  const k = ["a", "b", "c"].indexOf(roi),
    box = frame.areas[k];
  const run = frame.series.find((d) => d.window === k && d.threshold === +th)!;
  const base = frame.keys.find((d) => d.window === k && d.threshold === +th && d.kind === "png");
  const raw = scale === "raw";
  const values = run.data.map((r) => (raw ? r.slice(0, 3).map((x) => x / (r[0] + r[1] + r[2])) : r.slice(3)));
  const metrics = raw ? [run.rawLeft, run.rawRight] : [run.left, run.right];
  return (
    <>
      <div className={s.lab}>
        <Switch name="영상 측정 창" value={roi} change={area} options={{ a: "기본 창", b: "넓은 창", c: "좁은 창" }} />
        <Switch
          name="색 차이를 뺄 문턱"
          value={th}
          change={cut}
          options={{ "3": "3 단계", "8": "8 단계", "14": "14 단계", "20": "20 단계" }}
        />
        <p className={s.note}>
          가로 {box[0]}~{box[2] - 1}, 세로 {box[1]}~{box[3] - 1} 픽셀을 읽습니다. 원점은 영상의 왼쪽 위입니다.
        </p>
      </div>
      <Film tick={tick} box={box} />
      <div className={s.lab}>
        <div className={s.head}>
          <b>{f(0.5 * j - 30, 1)} mm에서 읽은 색</b>
          <span>장면 {j + 1}</span>
        </div>
        <Switch
          name="밝기 차이 교정"
          value={scale}
          change={choose}
          options={{ raw: "픽셀 점수 그대로", adjust: "세 구역 기준으로 교정" }}
        />
        <div aria-hidden className={ui.scale}>
          {values[j].map((v, i) => (
            <span key={i} style={{ width: v * 100 + "%", background: colors[i] }} />
          ))}
        </div>
        <Plot
          unit="점수의 %"
          title="위치에 따른 세 가지 색"
          range={[0, 100]}
          domain={["−30 mm", "+30 mm"]}
          index={j}
          lines={names.map((n, i) => [n, colors[i], values.map((v) => 100 * v[i])])}
        />
        <Metrics
          items={[
            ["파랑과 주황 교차", f(metrics[0]), "mm"],
            ["주황과 청록 교차", f(metrics[1]), "mm"],
            ["설계선과 최대 차이", f(Math.max(Math.abs(metrics[0] + 15), Math.abs(metrics[1] - 15))), "mm"],
          ]}
        />
        <p className={s.note}>
          설계선은 −15와 +15 mm입니다. 각 설계선에서 10 mm 이내에 앞 색보다 다음 색의 점수가 커지는 두 장을 찾고, 그
          사이를 직선으로 이어 두 점수가 같아지는 위치를 추정했습니다. 교정 전에는 원점수, 교정 후에는 구역별 비율을
          씁니다. 그래프는 항상 합을 100%로 맞춥니다. 프레임 간격은 0.5 mm로 소수 둘째 자리까지 읽을 수 있는 정밀도는
          아닙니다.
        </p>
        <details>
          <summary>영상 압축과 측정 창을 바꾼 결과</summary>
          <Grid
            heads={["같은 조건", "첫 교차 mm", "둘째 교차 mm"]}
            rows={[
              ["MP4 · 그대로", f(run.rawLeft), f(run.rawRight)],
              ["MP4 · 교정", f(run.left), f(run.right)],
              ...(base
                ? [
                    ["압축 전 · 그대로", f(base.rawLeft), f(base.rawRight)],
                    ["압축 전 · 교정", f(base.left), f(base.right)],
                  ]
                : []),
            ]}
          />
          <Grid
            heads={["기준 위치", "파란 점수", "빨간 점수", "녹색 점수"]}
            rows={run.ref.map((r, i) => [["−27 부근", "0 부근", "+27 부근"][i], ...r.map((v) => f(v, 1))])}
          />
          <p className={s.note}>
            세 줄을 행렬 M으로 둡니다. 현재 화면의 점수 s를 행벡터로 놓고 wM=s를 풀어 기준색을 섞는 비율 w를 추정합니다.
            음수는 0으로 잘라 합을 1로 맞춥니다. 행렬의 2-노름 조건수는 {f(run.condition)}입니다. 이 값이 크면 작은
            오차에도 결과가 크게 달라질 수 있습니다.
          </p>
          <p className={s.note}>
            측정 창 세 가지와 문턱 네 가지를 바꾼 MP4 전체에서 교정 후 첫 교차는{" "}
            {f(Math.min(...shifts.map((r) => r.left)))}~{f(Math.max(...shifts.map((r) => r.left)))} mm, 둘째는{" "}
            {f(Math.min(...shifts.map((r) => r.right)))}~{f(Math.max(...shifts.map((r) => r.right)))} mm입니다.
          </p>
        </details>
      </div>
    </>
  );
}
