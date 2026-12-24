"use client";
import { useEffect, useMemo, useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f, cool, warm } from "../tilt/Chart";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import { base, Grid } from "../../lab/ui";
import { readMarks, visibleRatio, markRing } from "./ink";
import info from "./paired.json";

const modes = { pathdisk: "이동할 때만 풀림", relaxdisk: "멈춰도 풀림", blankdisk: "빈 뒤판" };
type Mode = keyof typeof modes;
const imageURL = (name: Mode, dir: number) => base + "/optics/bowl-" + name + "-" + 30 * dir + ".webp";
const sign = [1, -1];
const diff = (v: number | null) => (v === null ? "보류" : f(v, 3));
const pct = (v: number | null) => (v === null ? "보류" : f(100 * v, 1) + "%");
async function light(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const node = document.createElement("canvas");
  node.width = img.naturalWidth;
  node.height = img.naturalHeight;
  const g = node.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, node.width, node.height);
}
function Overlay({ dir }: { dir: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1360 1000"
      style={{ width: "100%", height: "100%", position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {[0, 1, 2].flatMap((k) =>
        Array.from({ length: 6 }, (_, i) => {
          const points = markRing(k, dir, i)
            .map((p) => [680 + 1000 * p.x, 500 + 1000 * p.y].join(","))
            .join(" ");
          const spare = dir > 0 ? k === 2 : k === 1;
          return (
            <polygon
              key={k * 6 + i}
              points={points}
              fill="none"
              stroke={spare ? "#edeae0" : k === 0 ? "#78ffe5" : "#ff95c0"}
              strokeWidth="3"
              strokeDasharray={spare ? "6 6" : undefined}
            />
          );
        }),
      )}
    </svg>
  );
}
export function Light() {
  const [mode, select] = useState<Mode>("pathdisk"),
    [threshold, tune] = useState(25),
    [outline, show] = useState(false),
    [assets, set] = useState<ImageData[] | null>(null),
    [error, alert] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    let ok = true;
    Promise.all(sign.flatMap((d) => (Object.keys(modes) as Mode[]).map((v) => light(imageURL(v, d)))))
      .then((x) => {
        if (ok) set(x);
      })
      .catch(() => {
        if (ok) alert(true);
      });
    return () => {
      ok = false;
    };
  }, [attempt]);
  const ratios = useMemo(
    () =>
      assets
        ? sign.map((d, i) => {
            const row = assets.slice(i * 3, i * 3 + 3).map((img) => readMarks(img, d, threshold));
            const target = row[Object.keys(modes).indexOf(mode)];
            return visibleRatio(target, row[2], d);
          })
        : null,
    [assets, mode, threshold],
  );
  const [x, y] = ratios ? ratios.map((v) => v.delta) : [null, null];
  const result = x === null || y === null ? null : (x + y) / 2;
  return (
    <div className={s.lab} data-bowl="light">
      <Switch<Mode> name="색점 뒤의 움직임" options={modes} value={mode} change={select} />
      <div className={b.stage + " " + b.pair}>
        {sign.map((d, i) => (
          <div key={d}>
            <div className={b.badge}>
              <span>{d > 0 ? "+30° · 처음" : "−30° · 반대쪽"}</span>
              <strong>
                {ratios ? "차이 " + diff(ratios[i].delta) : error ? "불러오기 실패" : "판독 중"}
              </strong>
            </div>
            <div className={b.picture}>
              <img
                src={imageURL(mode, d)}
                alt={modes[mode] + " · " + d * 30 + "°에서 세 타원과 여섯 개의 상"}
              />
              {outline && <Overlay dir={d} />}
            </div>
          </div>
        ))}
      </div>
      <label className={b.check}>
        <input type="checkbox" checked={outline} onChange={(e) => show(e.target.checked)} />
        색을 읽는 타원 표시 · 반대편 기준은 흰 점선
      </label>
      <Range name="색으로 인정하는 밝기 차이" min={12} max={48} value={threshold} onChange={tune} />
      {error && (
        <p className={u.warn} role="alert">
          비교 장면을 전부 읽지 못했습니다.{" "}
          <button
            onClick={() => {
              alert(false);
              retry((j) => j + 1);
            }}
          >
            다시 읽기
          </button>
        </p>
      )}
      {ratios && (
        <>
          <Grid
            heads={["손잡이", "초록", "가까운 분홍", "먼쪽 분홍", "앞 두 값의 차이"]}
            rows={ratios.map((r, i) => [
              i ? "−30°" : "+30°",
              pct(r.green),
              pct(r.pink),
              pct(r.extra),
              diff(r.delta),
            ])}
          />
          <p className={u.read} aria-live="polite" data-score={result ?? ""}>
            {mode === "blankdisk" ? (
              "이 두 기준 사진에서 읽은 색의 양을 각각 100%로 둡니다."
            ) : result === null ? (
              "빈 뒤판에서 색을 충분히 읽지 못했습니다."
            ) : (
              <>
                두 방향 평균 <b>{diff(result)}</b> ·{" "}
                {Math.sign(x!) !== Math.sign(y!)
                  ? "두 판독이 다릅니다. 위치부터 확인하세요."
                  : result > 0
                    ? "초록이 많이 남습니다. 방울이 아래로 돌아온 경우입니다."
                    : "분홍이 많이 남습니다. 방울이 벽과 함께 기운 경우입니다."}
              </>
            )}
          </p>
          <p className={s.note}>
            여섯 상을 합친 뒤 각 색을 빈 뒤판과 비교합니다. ‘차이’는 정규화한 두 비율의 차이입니다. 먼쪽
            분홍은 두 장면에서 밝기가 유지되는지 확인할 때 씁니다. 같은 계열의 반사광까지 잡히면 100%를 조금
            넘을 수 있습니다.
          </p>
        </>
      )}
    </div>
  );
}
type Row = (typeof info.sweep)[number];
const margin = (r: Row, view: string) =>
  view === "both"
    ? Math.min(r.ar + r.br, r.ap + r.bp) / 2
    : view === "a"
      ? Math.min(r.ar, r.ap)
      : Math.min(r.br, r.bp);
function color(v: number) {
  const k = Math.max(0, Math.min(1, v / 0.8));
  return v <= 0
    ? "#dd793c"
    : "rgb(" + f(21 + 95 * k, 0) + " " + f(54 + 171 * k, 0) + " " + f(76 + 128 * k, 0) + ")";
}
export function Margin() {
  const [x, setX] = useState(12),
    [z, setZ] = useState(12),
    [mode, select] = useState("a");
  const entry = info.sweep[(x + 12) * 25 + z + 12];
  const count = info.sweep.filter((row) => margin(row, mode) <= 0).length;
  return (
    <div className={s.lab} data-bowl="shift">
      <Switch<string>
        name="어느 쪽으로 읽을까"
        options={{ a: "+30° 한쪽", b: "−30° 한쪽", both: "두 방향 평균" }}
        value={mode}
        change={select}
      />
      <div className={b.aim}>
        <svg
          viewBox="0 0 360 348"
          role="img"
          aria-label="프린트가 중심에서 어긋난 625가지 경우의 가장 작은 판정 여유"
        >
          {info.sweep.map((r, j) => (
            <rect
              key={j}
              x={52 + Math.floor(j / 25) * 11}
              y={18 + (24 - (j % 25)) * 11}
              width="11.2"
              height="11.2"
              fill={color(margin(r, mode))}
              style={{ cursor: "pointer" }}
              onClick={() => {
                setX(Math.floor(j / 25) - 12);
                setZ((j % 25) - 12);
              }}
            />
          ))}
          <g textAnchor="middle">
            {[0, 12, 24].map((i) => (
              <text key={i} x={57.5 + i * 11} y="312">
                {f((i - 12) * 0.02, 2)}
              </text>
            ))}
            <text data-small="" x="189" y="335">
              가로 이동 (mm)
            </text>
          </g>
          <g textAnchor="end">
            {[0, 12, 24].map((i) => (
              <text key={i} x="46" y={28 + i * 11}>
                {f((12 - i) * 0.02, 2)}
              </text>
            ))}
          </g>
          <path
            d="M52 155.5H327 M189.5 18V293"
            stroke="#ffffff72"
            strokeDasharray="2 4"
            pointerEvents="none"
          />
          <circle
            cx={57.5 + (x + 12) * 11}
            cy={23.5 + (12 - z) * 11}
            r="6"
            fill="#12212a"
            stroke="#fdf6d2"
            strokeWidth="2.4"
            pointerEvents="none"
          />
        </svg>
        <div>
          <p className={s.note}>
            세로도 mm입니다. 점을 고르거나 아래 값을 바꿔 보세요. 청록색이 밝을수록 두 상태가 잘 구분됩니다.
            주황색에서는 적어도 한 상태를 잘못 읽거나 구분할 수 없습니다.
          </p>
          <Range
            name="인쇄물 가로 이동"
            min={-12}
            max={12}
            value={x}
            unit="mm"
            format={(t) => f(0.02 * t, 2)}
            onChange={setX}
          />
          <Range
            name="인쇄물 세로 이동"
            min={-12}
            max={12}
            value={z}
            unit="mm"
            format={(t) => f(0.02 * t, 2)}
            onChange={setZ}
          />
          <div className="picks">
            <button
              type="button"
              onClick={() => {
                setX(0);
                setZ(0);
              }}
            >
              정중앙
            </button>
            <button
              type="button"
              onClick={() => {
                setX(12);
                setZ(12);
              }}
            >
              오른쪽 위 모서리
            </button>
          </div>
        </div>
      </div>
      <Metrics
        items={[
          [
            "현재 위치의 여유",
            <span style={{ color: margin(entry, mode) > 0 ? cool : warm }} key="status">
              {f(margin(entry, mode), 3)}
            </span>,
          ],
          ["오판 또는 동점", count, "/ 625"],
          ["가장 작은 여유", f(Math.min(...info.sweep.map((q) => margin(q, mode))), 3)],
        ]}
      />
      <Grid
        heads={["실제 상태로 둔 가정", "처음 +30°", "다음 −30°", "두 번 평균"]}
        rows={[
          ["거의 수직", f(entry.ar, 3), f(entry.br, 3), f((entry.ar + entry.br) * 0.5, 3)],
          ["기울기 유지", f(entry.ap, 3), f(entry.bp, 3), f((entry.ap + entry.bp) * 0.5, 3)],
        ]}
      />
      <p className={s.note}>
        표에서는 두 상태 모두 옳게 읽으면 양수입니다. 기울기 유지 행은 분홍에서 초록을 뺍니다. 각 열에서 두 행
        중 작은 값이 그 위치의 여유입니다. 지도의 625칸은 같은 확률로 일어나는 경우를 뜻하지 않습니다.
      </p>
    </div>
  );
}
