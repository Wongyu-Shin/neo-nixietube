"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../loupe/loupe.module.css";
import { Strip, Switch, Plot, warm, cool, f } from "./Chart";
import { decode, trained, gains, mean, rms, minus, labels, type Arms } from "./decode";
import modal from "./modal.json";
import inv from "./inverse.json";
const waveOptions = {
  truth: "합이 0인 아홉 점",
  six: "주기 0.60 mm",
  mix: "세 주기를 섞은 무늬",
  fold: "주기 0.30 mm · 한계 밖",
};
const optics = { wave: "파동", ray: "광선" };
const options = {
  ...waveOptions,
  flat: "모두 +6 µC/m²",
  fine: "주기 0.45 mm",
  mean: "아홉 점에 +5 더하기",
  free: "고립 금속 · 평균 +5",
  free0: "고립 금속 · 평균 0",
  ions: "액정 이온 2배",
  delay: "전극 켜기 2 ms 늦음",
  velocity: "금속 분리 4 mm/s",
  pilot: "전극 두 극이 뒤바뀜",
  front: "유리 160 µm",
  cell: "액정 10.2 µm",
  lens: "양쪽 입사각 +0.4°",
  blur: "광학 번짐 12 µm",
  flex: "휨 분극 +10 pC/m",
  shift: "전하 위치 70 µm 이동",
  blank: "무전하",
  faint: "전하 0.1배",
  bright: "전하 3배",
  line: "교정과 같은 격자의 아홉 점",
};
type Profile = keyof typeof options;
type Model = keyof typeof optics;
const advice: Partial<Record<Profile, string>> = {
  truth: "아홉 점의 합이 0입니다. 넓은 전극 하나로 합만 재면 이 무늬를 놓칩니다.",
  six: "A의 빛은 반 주기만큼 이동합니다. 전하의 부호가 바뀌어 들어갈 때와 나올 때의 효과가 거의 상쇄됩니다.",
  mix: "폭이 다른 무늬를 섞었습니다. 한 각도에서 잘 안 보이는 성분을 다른 쪽에서 찾습니다.",
  fold: "0.20 mm마다 한 번 읽으면 0.30 mm 무늬가 0.60 mm처럼 보입니다. 두 각도에서 얻은 답도 크게 빗나갑니다.",
  free: "고립된 상대 금속이 반대 총전하를 모두 갖게 했습니다. 평균 +5인 입력을 평균 0인 경우와 구별할 수 없습니다.",
  free0: "평균 +5인 고립 금속 사례와 두 줄의 밝기를 대조하세요. 평균을 알려면 별도 총전하 측정이 필요합니다.",
  ions: "이온이 빠르게 전기장을 가리면 밝기 변화가 약해져 작은 전하로 오해합니다. 두 사진을 잘 설명해도 전하 오차가 큽니다.",
  delay: "분리 시점과 전극의 시계를 맞춰야 합니다. 2 ms 차이로도 작은 전하로 읽힙니다.",
  pilot:
    "두 빗살 전극의 극을 뒤집으면 거의 모든 부호가 바뀝니다. 알려진 양전하에 해당하는 교정판으로 방향을 확인합니다.",
  flat: "B만으로는 사진을 잘 설명해도 평균을 복구하기 어렵습니다.",
};
export function Recover({ intro = false }: { intro?: boolean }) {
  const [key, select] = useState<Profile>("truth"),
    [sensor, setSensor] = useState<Model>("wave"),
    [cal, setCal] = useState<Model>("wave"),
    [arms, arm] = useState<Arms>("AB"),
    [ridge, tune] = useState(25),
    [band, limit] = useState(4);
  const extended = !intro && sensor === "ray" && cal === "ray";
  const group = extended ? inv.data : modal[cal],
    record = extended ? inv.data[key] : modal[sensor][key as keyof typeof waveOptions];
  const kernel = trained(group.plus.value, group.minus.value, 0.3);
  const { q, both } = decode(record.value, kernel, arms, ridge / 1000, band);
  const err = rms(minus(q, record.q));
  const g = gains(kernel);
  const update = (camera: Model, c: Model) => {
    if ((camera === "wave" || c === "wave") && !(key in waveOptions)) select("truth");
    setSensor(camera);
    setCal(c);
  };
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>{intro ? "어디에 전하가 남았을까" : "두 사진에서 아홉 숫자 복원"}</b>
        <span>1.80 mm · 가상 실험</span>
      </div>
      {!intro && (
        <Switch
          name="계산 방식"
          options={{
            ww: "파동으로 찍고 교정",
            wr: "파동 사진에 광선 교정",
            rr: "광선으로 교정과 오차 시험",
            rw: "광선 사진에 파동 교정",
          }}
          value={sensor.slice(0, 1) + cal.slice(0, 1)}
          change={(k) => update(k[0] === "w" ? "wave" : "ray", k[1] === "w" ? "wave" : "ray")}
        />
      )}
      <Choice
        name="검증할 입력"
        value={key}
        options={extended ? options : waveOptions}
        onChange={(v) => select(v as Profile)}
      />
      <Switch
        name="사용할 반사광"
        value={arms}
        change={arm}
        options={{ A: "A만 · 44°", B: "B만 · 52.65°", AB: "두 각도 함께" }}
      />
      <Strip q={q} truth={record.q} note={"막대가 추정한 전하입니다."} />
      <Metrics
        items={[
          ["전하 오차", f(err, 3), "µC/m²"],
          ["추정 평균", f(mean(q), 3), "µC/m²"],
          ["두 사진의 잔차", f(both, 3), "%p"],
        ]}
      />
      <p className={s.note} aria-live="polite">
        {advice[key] ??
          "교정할 때와 다른 조건으로 가상 사진을 만들었습니다. 각도와 무늬 선택에 따라 놓치는 성분을 살펴보세요."}{" "}
        {sensor !== cal && "사진과 교정의 광학 모형도 서로 다릅니다."}
      </p>
      {!intro && (
        <>
          <div className={s.two}>
            <Range
              name="남길 최고 공간 주파수"
              min={0}
              max={4}
              value={band}
              onChange={limit}
              format={(m) => (m === 0 ? "평균만" : labels(m) + " 이상")}
            />
            <Range
              name="작은 응답을 억제하는 λ"
              value={ridge}
              min={0}
              max={150}
              step={5}
              onChange={tune}
              format={(v) => f(v / 1000, 3)}
            />
          </div>
          <Plot
            title="아홉 위치의 밝기 차이"
            lines={[
              ["A", warm, record.value[0]],
              ["B", cool, record.value[1]],
            ]}
            markers
            unit="%p"
          />
          <Grid
            heads={["전하 주기", "A 이득", "B 이득", "현재 조합"]}
            rows={g.map(({ mode, a, b }) => [
              labels(mode),
              f(a, 3),
              f(b, 3),
              mode > band ? "제외" : f(arms === "AB" ? Math.hypot(a, b) : arms === "A" ? a : b, 3),
            ])}
          />
          <p className={s.note}>
            이득은 전하 밀도 1 µC/m²당 밝기 변화의 크기(%p)입니다. 버튼을 바꿔도 잔차는 항상 두 경로의 18개 값을 모두
            비교합니다.
          </p>
        </>
      )}
    </div>
  );
}
