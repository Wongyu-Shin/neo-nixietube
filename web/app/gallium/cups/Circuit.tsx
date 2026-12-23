"use client";
import { useMemo, useState } from "react";
import { Choice, Range, Metrics } from "../../study/Controls";
import { cool, warm, purple, f, Plot, Switch } from "../tilt/Chart";
import { Grid } from "../../lab/ui";
import data from "./codes.json";
import trace from "./trace.json";
import noise from "./noise.json";
import { clocks, dot, digitise, tone } from "./comb";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "./cups.module.css";

type Example = keyof typeof data.examples;
export function Comb() {
  const [sample, set] = useState<Example>("M0"),
    [hz, tune] = useState(60),
    [phase, angle] = useState(0),
    [amp, drive] = useState(1),
    [extra, over] = useState(0.5);
  const { t, v, target } = data.examples[sample];
  const weights = useMemo(() => clocks(t, 0.4), [t]);
  const phi = (phase * Math.PI) / 180;
  const lin = t.map(
    (x, i) =>
      v[i] +
      0.001 *
        (amp * Math.cos(2 * Math.PI * hz * x + phi) +
          extra * Math.cos(4 * Math.PI * hz * x + 2 * phi + Math.PI / 3)),
  );
  const y = lin.map(digitise),
    baseline = weights.map((z) => dot(z, v.map(digitise))),
    got = weights.map((z) => dot(z, y));
  const wave = useMemo(() => {
    const freq = Array.from({ length: 161 }, (_, i) => 58 + (4 * i) / 160);
    const response = weights.map((w) => freq.map((v) => Math.log10(Math.max(1e-6, tone(t, w, v)))));
    return { freq, response };
  }, [t, weights]);
  const names = ["정지 구간 평균과 기울기", "13개씩 세 묶음"];
  const fields = data.fields.filter((a) => a.channel + a.jitter_us === sample && a.duration_s === 0.4);
  const trial = data.trials.filter((a) => a.channel + a.jitter_us === sample && a.duration_s === 0.4);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>정지한 시편을 괴롭히는 교류 성분</b>
        <span>밖으로 · 0.40초 · 한 채널</span>
      </div>
      <Choice
        name="시편과 시계 오차"
        value={sample}
        options={{
          M0: "M · 금속, 일정한 간격",
          M45: "M · 금속, ±45 µs 이내",
          G0: "G · 유리, 일정한 간격",
          G45: "G · 유리, ±45 µs 이내",
        }}
        onChange={(v) => set(v as Example)}
      />
      <Range
        name="전원 주파수"
        min={58}
        max={62}
        step={0.025}
        value={hz}
        unit="Hz"
        onChange={tune}
        format={(x) => f(x, 3)}
      />
      <Range name="기본파 피크 전압" min={0} max={2} step={0.05} value={amp} unit="mV" onChange={drive} />
      <Range
        name="두 배 주파수의 피크 전압"
        min={0}
        max={2}
        step={0.05}
        value={extra}
        unit="mV"
        onChange={over}
      />
      <Range name="시작 위상" min={0} max={360} step={1} value={phase} unit="°" onChange={angle} />
      <div className={c.actions}>
        <button
          onClick={() => {
            drive(0);
            over(0);
          }}
        >
          간섭 끄기
        </button>
        <button
          onClick={() => {
            drive(1);
            over(0.5);
            tune(60.2);
            angle(160);
          }}
        >
          60.2 Hz와 고조파
        </button>
        <button
          onClick={() => {
            tune(60);
            angle(0);
            drive(1);
            over(0.5);
          }}
        >
          기본 간섭
        </button>
      </div>
      <Metrics
        items={[
          ["실제 입력", f(target, 2), "fC"],
          ["기본 판독", f(got[0], 2), "fC"],
          ["13개씩 판독", f(got[1], 2), "fC"],
        ]}
      />
      <Plot
        title="시각별 출력 전압"
        lines={[
          ["간섭 포함", warm, y.map((z) => 1000 * z)],
          ["원래 신호", cool, v.map((z) => 1000 * z)],
        ]}
        unit="mV"
        x={t}
        domain={["−190 ms", "458 ms"]}
      />
      <Grid
        heads={["방법", "간섭 전 대비 fC", "입력 대비 오차 fC"]}
        rows={names.map((n, j) => [n, f(got[j] - baseline[j], 4), f(got[j] - target, 4)])}
      />
      <p className={u.soft}>
        두 번째 파의 위상은 시작 위상의 두 배에 60°를 더합니다. 각 시각에서 교류 전압을 합친 뒤 16비트로
        반올림합니다. 이 그래프에는 추가 무작위 잡음이 없습니다. 입력은 시편과 홀더, 막대를 모두 포함한 한
        이동의 정전기 신호입니다.
      </p>
      <Plot
        title="반올림 전의 기본파 한 성분이 미치는 최대 영향"
        lines={names.map((n, i) => [n, i ? cool : warm, wave.response[i]])}
        unit="log₁₀"
        x={wave.freq}
        index={Math.round((hz - 58) * 40)}
        domain={["58 Hz", "62 Hz"]}
        band={[59.8, 60.2]}
        range={[-6, 2]}
      />
      <p className={u.soft}>
        세로축은 1 mV당 fC의 상용로그입니다. −3이면 최대 0.001 fC입니다. 그림의 하한은 −6입니다. 녹색 띠는
        59.8~60.2 Hz입니다. 아래 값은 이 대역과 2배 대역 각각의 최대 영향을 올려 잡은 수치입니다. 슬라이더로
        선택한 위상과 무관합니다.
      </p>
      <Grid
        heads={["반올림 전 fC/mV", "기본파", "두 배 주파수", "반올림 한도 fC"]}
        rows={fields.map((a, i) => [names[i], f(a.range60, 6), f(a.range120, 6), f(a.round_fC, 3)])}
      />
      <p>
        아래 표는 선택한 시계로 4,096회씩 따로 계산했습니다. 피크 전압은 1 mV와 0.5 mV로 고정하고 위상 두 개와
        주파수를 무작위로 바꾸었습니다. 각 행의 값은 절대 오차를 작은 순서로 세웠을 때 95% 위치의 값입니다.
      </p>
      <Grid
        heads={["절대 오차 · fC", "기본", "13개씩"]}
        rows={["quiet", "tone", "both"].map((k, i) => [
          ["임의 잡음만", "교류만", "교류와 임의 잡음"][i],
          ...trial.filter((r) => r.condition === k).map((r) => f(r.p95_fC)),
        ])}
      />
    </div>
  );
}

const options = {
  usual: "표준 · 0.4초, 100 pF, 10 TΩ",
  small: "축전기를 22 pF로 줄임",
  lowR: "병렬 저항을 1 GΩ으로 줄임",
  leakage: "누설 경로가 100 GΩ",
  fast: "빠른 이동 · 0.24초",
  slow: "느린 이동 · 0.80초",
  quiet: "입력 전류 잡음 1 fA/√Hz",
  loud: "입력 전류 잡음 12 fA/√Hz",
};
export function Noise() {
  const [name, choose] = useState<keyof typeof options>("usual");
  const z = noise.cases[name];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>두 채널의 49곳에서 생기는 불확실성</b>
        <span>1회 이동 · 잡음 모형</span>
      </div>
      <Choice
        name="계측기와 이동 조건"
        value={name}
        options={options}
        onChange={(n) => choose(n as keyof typeof options)}
      />
      <Metrics
        items={[
          ["누설 시정수", f(z.tau, z.tau < 1 ? 2 : 0), "초"],
          ["한 표본의 산포", f(z.sample_uV), "µV"],
          ["출력 최대", f(z.peak_mV), "mV"],
        ]}
      />
      <Plot
        title="이동 거리에 따른 전하의 표준편차"
        x={trace.axis}
        lines={[
          ["G · 유리", cool, z.channels[0].rms],
          ["M · 금속", warm, z.channels[1].rms],
        ]}
        unit="fC"
        domain={["4 mm", "49 mm"]}
      />
      <Grid
        heads={["오차 성분의 표준편차 · fC", "G · 유리", "M · 금속"]}
        rows={[
          ["끝의 전류 잡음", ...z.channels.map((a) => f(a.current, 3))],
          ["끝의 전압과 변환기", ...z.channels.map((a) => f(a.readout, 3))],
          ["끝에서의 합성값", ...z.channels.map((a) => f(a.end, 3))],
          ["마지막 두 값의 상관계수", ...z.channels.map((a) => f(a.corr, 3))],
        ]}
      />
      <p className={u.read}>
        두 채널 98개 중 절댓값이 가장 큰 오차를 뽑습니다. 16,384회 중 가운데가 <b>{f(z.quantiles[0])} fC</b>,
        95% 지점이 <b>{f(z.quantiles[1])} fC</b>입니다. 같은 정규분포를 가정하고 상관성을 몰라도 쓸 수 있는
        95% 한도는 <b>{f(z.union)} fC</b>입니다.
      </p>
      <p>
        시작 위상 16개의 계산에서 나타난 최대 차이 {f(z.deterministic)} fC를 더하면{" "}
        {f(z.deterministic + z.union, 3)} fC입니다. 정수로 올리면 한 이동에{" "}
        {Math.ceil(z.deterministic + z.union)} fC입니다. 입력 전하와 경로가 바뀌면 이 계산도 바뀝니다.
      </p>
    </div>
  );
}
const cases = {
  usual: "표준",
  delay: "기록 시각 0.5 ms 지연",
  late: "기록 시각 1.5 ms 지연",
  slow: "0.404초를 0.400초로 해석",
  fast: "0.396초를 0.400초로 해석",
  drift: "이동 때부터 50 fA 추가",
  bias: "처음부터 2,000 fA",
  large: "105 pF를 100 pF로 해석",
  leakage: "10 GΩ을 10 TΩ으로 해석",
  cable: "선의 용량 220 pF",
  badCal: "1.05 GΩ을 1 GΩ으로 해석",
  lowR: "실제 1 GΩ으로 보정",
  smallC: "실제 22 pF로 보정",
  high: "시편 전하 ±30,000 fC",
};
export function Stress() {
  const [channel, select] = useState<"G" | "M">("G");
  const a = trace.analog.filter((x) => x.channel === channel);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>위치를 잘못 짚을 때와 전하를 놓칠 때</b>
        <span>16가지 표본 시작 시각</span>
      </div>
      <Switch
        name="표본 전압의 채널"
        options={{ G: "G · 유리판", M: "M · 액체" }}
        value={channel}
        change={select}
      />
      <Plot
        title="주어진 신호와 전압에서 복원한 값"
        x={trace.axis}
        domain={["4 mm", "49 mm"]}
        unit="fC"
        lines={[
          ["주어진 신호", cool, a.map((z) => z.exact_fC)],
          ["복원", warm, a.map((z) => z.estimated_fC)],
        ]}
      />
      <Plot
        title="같은 위치에서 생긴 차이"
        x={trace.axis}
        domain={["4 mm", "49 mm"]}
        unit="fC"
        digits={2}
        lines={[["복원 − 기준", purple, a.map((z) => z.estimated_fC - z.exact_fC)]]}
      />
      <p>
        위 두 그래프는 기본 시작 시각의 예입니다. 아래 표는 두 채널과 시작 시각을 모두 훑습니다. 한 행에서 한
        가지 조건을 바꿉니다. 끝은 정지 평균을 내기 전, 49 mm에 도달한 순간입니다.
      </p>
      <Grid
        heads={["변경한 조건", "전 구간 최대 fC", "끝에서 최대 fC"]}
        rows={Object.entries(noise.stress).map(([k, z]) => [
          cases[k as keyof typeof cases],
          ...("peak" in z ? [f(z.peak, 3), f(z.endpoint, 3)] : ["포화", "판독 중단"]),
        ])}
      />
    </div>
  );
}
