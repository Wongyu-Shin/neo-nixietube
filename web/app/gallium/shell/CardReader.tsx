"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { base, Grid } from "../../lab/ui";
import { Range, Metrics, saveText } from "../../study/Controls";
import { Plot, Switch, f, warm, cool, purple } from "../tilt/Chart";
import { exportRows, readCard, report, reference } from "./paper";
import card from "./card.json";
import s from "./shell.module.css";
const options = {
  print: "인쇄 원본",
  tilt: "비스듬히",
  dusk: "초점 흐림",
  bow: "휜 종이",
  small: "작은 사진",
};
type Kind = keyof typeof options;
const hint: Record<Kind, string> = {
  print: "첫 줄 A를 자로 삼아 나머지를 자동으로 읽습니다.",
  tilt: "한쪽에서 빛이 오고 카메라가 세 축으로 기울어졌습니다. 보정 뒤 위아래 선을 보세요.",
  dusk: "흐림과 밝기 잡음을 더했습니다. 작은 오차를 조금 늘려 보세요.",
  bow: "종이 중심을 13 mm 띄웠습니다. 가장자리의 네 점만 맞춰도 가운데 선이 틀어집니다.",
  small: "표적이 사진에서 너무 작습니다. 오차를 임의로 줄여도 판정하지 않습니다.",
};
async function photo(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas"),
    ratio = Math.min(
      1,
      2300 / Math.max(image.width, image.height),
      Math.sqrt(4500000 / (image.width * image.height)),
    );
  canvas.width = Math.floor(image.width * ratio);
  canvas.height = Math.floor(image.height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error();
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}
export default function CardReader() {
  const [choice, pick] = useState<Kind>("tilt"),
    [file, upload] = useState<File | null>(null),
    [bits, store] = useState<ImageData>(),
    [msg, error] = useState(""),
    [trial, setTrial] = useState(0);
  const [cut, set] = useState(47),
    [err, assume] = useState(0.12),
    [which, focus] = useState<"1" | "2" | "3" | "4">("1"),
    [overlay, draw] = useState(true);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let fresh = true;
    store(undefined);
    error("");
    if (file && (file.size > 32 * 1024 ** 2 || !file.size)) {
      error("32 MB 이하의 사진을 선택하세요.");
      return;
    }
    const url = file ? URL.createObjectURL(file) : base + "/optics/shell-card-" + choice + ".webp";
    photo(url)
      .then((pic) => {
        if (fresh) store(pic);
      })
      .catch(() => {
        if (fresh) error("사진을 열 수 없습니다. JPG나 PNG로 다시 선택하세요.");
      });
    return () => {
      fresh = false;
      if (file) URL.revokeObjectURL(url);
    };
  }, [file, choice, trial]);
  const obs = useMemo(() => {
    if (!bits) return {};
    try {
      return { data: readCard(bits, cut) };
    } catch (e) {
      return { err: e instanceof Error ? e.message : "사진을 다시 확인하세요." };
    }
  }, [bits, cut]);
  const rows = obs.data ? report(obs.data, err) : null;
  const current = rows?.[+which];
  useEffect(() => {
    const el = ref.current;
    if (!el || !bits) return;
    el.width = bits.width;
    el.height = bits.height;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    ctx.putImageData(bits, 0, 0);
    if (obs.data && overlay) {
      const scale = Math.max(1, Math.max(el.width, el.height) / 620);
      ctx.lineWidth = 1.2 * scale;
      for (const p of [...obs.data.pins, obs.data.anchor]) {
        ctx.strokeStyle = "#ff661c";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6 * scale, 0, 2 * Math.PI);
        ctx.stroke();
      }
      for (const [i, r] of obs.data.rows.entries())
        for (const a of r.scan) {
          ctx.strokeStyle = i === +which ? "#fa6424" : "#009379";
          ctx.beginPath();
          ctx.moveTo(a.from.x, a.from.y);
          ctx.lineTo(a.to.x, a.to.y);
          ctx.stroke();
          ctx.fillStyle = ctx.strokeStyle;
          for (const p of [a.from, a.to])
            ctx.fillRect(p.x - 1.9 * scale, p.y - 1.0 * scale, 3.8 * scale, 2 * scale);
        }
    }
  }, [bits, obs, which, overlay]);
  function select(k: Kind) {
    upload(null);
    pick(k);
    setTrial((i) => i + 1);
  }
  return (
    <div className={s.card} data-shell="paper">
      <div className={s.top}>
        <span>{file ? "내 사진" : options[choice]}</span>
        <span>종이 윤곽 · 5줄 × 11곳</span>
      </div>
      <div className={s.panel}>
        <div className={s.row} role="group" aria-label="판독 예시">
          {(Object.keys(options) as Kind[]).map((k) => (
            <button key={k} aria-pressed={!file && choice === k} onClick={() => select(k)}>
              {options[k]}
            </button>
          ))}
        </div>
        <p className={s.tip}>{file ? "파일은 이 브라우저 안에서만 처리합니다." : hint[choice]}</p>
        <label style={{ display: "block", marginTop: 10 }}>
          인쇄한 표적 사진 열기
          <input
            aria-label="인쇄한 표적 사진"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload(file);
              e.currentTarget.value = "";
            }}
          />
        </label>
        <div className={s.grid} style={{ alignItems: "center" }}>
          <div style={{ position: "relative" }}>
            <canvas
              aria-label="표적 사진과 흰 띠를 잰 지점"
              ref={ref}
              style={{
                width: "100%",
                maxHeight: 565,
                display: bits ? "block" : "none",
                objectFit: "contain",
                borderRadius: 8,
              }}
            />
            {!bits && !msg && <p>사진을 불러오는 중</p>}
          </div>
          <div>
            <Range name="파란 점의 최소 색 차이" min={12} max={100} value={cut} onChange={set} />
            <Range
              name="길이 오차 가정"
              min={0.02}
              max={1}
              value={err}
              onChange={assume}
              unit="mm"
              step={0.01}
              format={(x) => f(x)}
            />
            <label className={s.inline}>
              <input type="checkbox" checked={overlay} onChange={(e) => draw(e.target.checked)} /> 사진에
              측정선 표시
            </label>
            {(msg || obs.err) && <p role="alert">{msg || obs.err}</p>}
            {obs.data && rows && (
              <>
                <Metrics
                  items={[
                    ["가장 낮은 해상도", f(obs.data.ppm), "px/mm"],
                    ["A줄의 최대 차이", f(obs.data.calibration, 3), "mm"],
                  ]}
                />
                <Grid
                  heads={["줄", "중앙 mm", "맨 끝 mm", "남은 해석"]}
                  rows={rows.map((t) => [t.row.label, f(t.row.values[0]), f(t.row.values[5]), t.label])}
                />
              </>
            )}
          </div>
        </div>
        {rows && current && (
          <>
            <Switch
              name="자세히 볼 줄"
              value={which}
              change={focus}
              options={{ "1": "B", "2": "C", "3": "D", "4": "E" }}
            />
            <Plot
              title="가운데에서 양끝으로 갈 때 기준 구보다 더 열린 높이"
              x={card.sites}
              domain={["가운데", "좌우 66.6 mm"]}
              digits={2}
              unit="종이 mm"
              markers
              lines={[
                [
                  current.row.label + "줄",
                  warm,
                  current.row.values.map(
                    (v, i) => v - current.row.values[0] - (reference[0][i] - reference[0][0]),
                  ),
                ],
                [
                  "작은 변형",
                  purple,
                  reference[4].map((v, i) => v - reference[4][0] - (reference[0][i] - reference[0][0])),
                ],
                [
                  "큰 변형",
                  cool,
                  reference[1].map((v, i) => v - reference[1][0] - (reference[0][i] - reference[0][0])),
                ],
              ]}
            />
            <p className={s.emph} role="status">
              {current.row.label}줄　{current.label}　{current.why}
              <br />
              보정 후 길이 한 곳에 허용한 차이 ±{f(current.limit, 3)} mm
            </p>
            <Grid
              heads={["가정한 모양", "위아래 이동", "가장 큰 차이", "판정"]}
              rows={current.fit.map((r) => [
                r.name,
                f(r.shift, 3) + " mm",
                f(r.error, 3) + " mm",
                r.error <= current.limit ? "가능" : "제외",
              ])}
            />
            <p className={s.tip}>
              사진의 좌우 차이 절반은 최대 {f(current.row.half, 3)} mm, 밝기 기준을 달리했을 때의 반폭은{" "}
              {f(current.row.variation, 3)} mm입니다. A줄과 픽셀 크기에서 나온 한계보다 더 작게 오차를 잡지
              않습니다. 가정한 범위에서 한 종류만 남을 때 이름을 표시합니다.
            </p>
            <button className={s.command} onClick={() => saveText("shell-card.csv", exportRows(rows))}>
              다섯 줄의 길이 CSV 저장
            </button>
          </>
        )}
      </div>
    </div>
  );
}
