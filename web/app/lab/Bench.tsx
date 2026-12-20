"use client";
import { useEffect, useRef, useState } from "react";
import { budget, mean } from "./model";
import { Picks, Range } from "./Instruments";
import { Grid, Icon } from "./ui";
const won = (n: number) => n.toLocaleString("ko-KR") + "원";
export function Budget() {
  const [limit, l] = useState(50000),
    [board, b] = useState(true),
    [cable, c] = useState(true),
    [mat, m] = useState(8000),
    [ship, s] = useState(2700),
    [extra, r] = useState(15);
  const cost = budget(board, cable, mat, ship, extra);
  return (
    <div className="instrument">
      <div className="pair">
        <div>
          <div className="big">{won(cost)}</div>
          <p>
            {cost <= limit ? "예산 통과 · 잔액 " : "예산 초과 · 부족액 "}
            {won(Math.abs(limit - cost))}
          </p>
        </div>
        <Range name="지출 상한" unit="원" min={0} max={250000} step={5000} value={limit} update={l} />
      </div>
      <label>
        <input type="checkbox" checked={board} onChange={() => b(!board)} />
        micro:bit V2 구입 <output>27,500원</output>
      </label>
      <label>
        <input type="checkbox" checked={cable} onChange={() => c(!cable)} />
        Micro-B 데이터 케이블 구입 <output>2,750원</output>
      </label>
      <hr style={{ borderColor: "#333", margin: "20px 0" }} />
      <Range
        name="절연 케이스·인쇄·종이 등"
        unit="원"
        value={mat}
        update={m}
        min={0}
        max={40000}
        step={500}
      />
      <Range name="보드·케이블 배송비" unit="원" value={ship} update={s} min={0} max={10000} step={100} />
      <Range name="예비비" unit="%" value={extra} update={r} min={0} max={50} step={5} />
      <p className="hint">
        보유한 부품은 체크를 해제하세요. 두 품목을 모두 빼면 해당 배송비도 빠집니다. 종이·인쇄·케이스 비용에는
        별도 배송비를 포함하세요. 총액은 예비비를 더해 원 단위로 올립니다.
      </p>
      <Grid
        heads={["후보", "비용 판정", "가정 판정"]}
        rows={[
          ["브라우저 표시 시험", "기기 보유 시 0원", "통과 · 시야각과 모양"],
          [
            "R3 필름",
            mat === 0
              ? "실제 인쇄비 확인"
              : budget(false, false, mat, 0, extra) <= limit
                ? "재료비·예비비 통과"
                : "예산 초과",
            "조건부 · 인쇄 가능한 필름 필요",
          ],
          ["USB 동작 시편", cost <= limit ? "예산 통과" : "예산 초과", "조건부 · 절연과 전원 확인"],
          ["상온 봉착 초기안", "관 부품 217,500원", "제외 · 누설·점화 미검증"],
          ["R1·R2·R4·R4C 및 구리 셀", "제작 견적 미정", "전문 시설 필요"],
          ["외부 대전 셀", "표시등 단가만 확인", "성분·차폐·정전기 검토 전 보류"],
        ]}
      />
    </div>
  );
}
function saveCSV(filename: string, lines: (string | number)[][]) {
  const csv = lines
    .map((l) => l.map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.download = filename;
  link.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
type Row = { at: string; trial: string; sample: string; hits: number; blank: number; label: string };
const trials = ["숫자 판독", "센서 반응", "기계 섬광"];
const storage = "neo-nixie.observations.v1";
export function Log() {
  const [i, set] = useState(0),
    [hits, h] = useState(""),
    [blank, b] = useState(""),
    [code, c] = useState(""),
    [rows, show] = useState<Row[]>([]),
    [notice, message] = useState("");
  const valid = (x: string) => /^(?:[0-9]|1[0-9]|20)$/.test(x);
  const ready = valid(hits) && valid(blank) && /^[a-zA-Z0-9가-힣][a-zA-Z0-9가-힣_-]{0,31}$/.test(code);
  const label = Number(hits) >= [18, 18, 16][i] && Number(blank) <= 1 ? "1차 통과" : "재검토";
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storage) || "[]");
      if (Array.isArray(data)) show(data);
    } catch {
      message("로컬 기록을 열지 못했습니다. CSV로 보관하세요.");
    }
  }, []);
  function persist(next: Row[]) {
    show(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      message("이 브라우저에 저장했습니다.");
    } catch {
      message("브라우저 저장소를 쓸 수 없습니다. CSV를 내려받으세요.");
    }
  }
  return (
    <div className="instrument">
      <Picks
        items={trials}
        index={i}
        set={(n) => {
          set(n);
          h("");
          b("");
          message("");
        }}
      />
      <p className="hint">
        {
          [
            "무작위 숫자 20개를 읽히고 빈 화면 20개에서 잘못 읽은 수도 셉니다.",
            "좌우 반전 20회와 정지 구간 20회를 비교합니다.",
            "작동 시편과 빈 대조군을 각각 20회 관찰합니다. 이 결과만으로 가스 방전을 입증할 수 없습니다.",
          ][i]
        }{" "}
        기준은 성공 {i === 2 ? 16 : 18}회 이상, 대조군 오인 1회 이하입니다.
      </p>
      <form
        className="entry"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!ready) return;
          persist([
            {
              at: new Date().toISOString(),
              sample: code,
              trial: trials[i],
              hits: +hits,
              blank: +blank,
              label,
            },
            ...rows,
          ]);
          h("");
          b("");
        }}
      >
        <label>
          시편 ID
          <input value={code} placeholder="예: R3-A" maxLength={32} onChange={(ev) => c(ev.target.value)} />
        </label>
        <label>
          성공 / 20
          <input value={hits} type="number" min="0" max="20" onChange={(ev) => h(ev.target.value)} />
        </label>
        <label>
          오인 / 20
          <input value={blank} type="number" min="0" max="20" onChange={(ev) => b(ev.target.value)} />
        </label>
        <button className="btn primary" disabled={!ready}>
          저장
        </button>
      </form>
      <p aria-live="polite">
        {ready ? label : notice || "시편 ID는 글자나 숫자로 시작하고 공백 없이 입력하세요."}
      </p>
      {rows.length > 0 && (
        <>
          <Grid
            heads={["시편", "시험", "성공 / 오인", "판정", "삭제"]}
            rows={rows.map((r, j) => [
              r.sample,
              r.trial,
              r.hits + " / " + r.blank,
              r.label,
              <button
                key={r.at}
                aria-label={r.sample + " 기록 삭제"}
                onClick={() => {
                  if (confirm("이 기록 한 건을 삭제할까요?")) persist(rows.filter((_, k) => j !== k));
                }}
              >
                <Icon name="close" />
              </button>,
            ])}
          />
          <button
            className="btn"
            onClick={() =>
              saveCSV("neo-observations.csv", [
                ["UTC", "시편", "시험", "성공_20", "오인_20", "판정"],
                ...rows.map((x) => [x.at, x.sample, x.trial, x.hits, x.blank, x.label]),
              ])
            }
          >
            <Icon name="download" />
            기록 CSV · {rows.length}건
          </button>
        </>
      )}
    </div>
  );
}
type Frame = { time: number; center: number; reference: number; clipped: number };
function sample(video: HTMLVideoElement, ctx: CanvasRenderingContext2D, time: number): Frame {
  ctx.drawImage(video, 0, 0, 160, 90);
  function region(x: number) {
    const data = ctx.getImageData(x, 27, 32, 36).data;
    let sum = 0,
      saturated = 0;
    for (let j = 0; j < data.length; j += 4) {
      sum += 0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2];
      if (Math.max(data[j], data[j + 1], data[j + 2]) >= 254) saturated++;
    }
    return [sum / 1152, saturated / 1152];
  }
  const [center, clipped] = region(64),
    [reference] = region(8);
  return { time, center, reference, clipped };
}
export function Photometer() {
  const [src, set] = useState(""),
    [frames, update] = useState<Frame[]>([]),
    [running, run] = useState(false),
    [status, tell] = useState("");
  const [mode, pick] = useState(0);
  const seconds = mode === 0 ? 3 : 30;
  const video = useRef<HTMLVideoElement>(null);
  const session = useRef(0);
  useEffect(
    () => () => {
      session.current++;
      if (src) URL.revokeObjectURL(src);
    },
    [src],
  );
  async function measure() {
    const v = video.current;
    if (!v) return;
    const id = ++session.current;
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 90;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    update([]);
    run(true);
    tell("처음부터 재생하며 표본을 모으는 중입니다.");
    v.currentTime = 0;
    v.muted = true;
    const measurements: Frame[] = [];
    const capture = (_: number, m: VideoFrameCallbackMetadata) => {
      if (id !== session.current) return;
      measurements.push(sample(v, ctx, m.mediaTime));
      v.requestVideoFrameCallback(capture);
    };
    if (!v.requestVideoFrameCallback) {
      run(false);
      tell("이 브라우저는 영상 프레임 읽기를 지원하지 않습니다.");
      return;
    }
    v.requestVideoFrameCallback(capture);
    v.onended = () => {
      if (session.current !== id) return;
      session.current++;
      run(false);
      update(measurements);
      tell(measurements.length + "개 화면 표본을 읽었습니다.");
    };
    try {
      await v.play();
    } catch {
      if (id === session.current) {
        session.current++;
        run(false);
        tell("재생할 수 없는 영상입니다.");
      }
    }
  }
  const values = frames.map((x) => x.center - x.reference);
  const base = values.filter((_, i) => frames[i].time < seconds),
    mu = base.length ? mean(base) : 0,
    sd = base.length ? Math.sqrt(mean(base.map((x) => (x - mu) ** 2))) : 0;
  const threshold = mu + Math.max(2, 5 * sd);
  const valid = base.length >= 15 && frames.length > base.length;
  const events = frames.filter(
    (f, i) =>
      f.time >= seconds &&
      values[i] > threshold &&
      (frames[i - 1]?.time < seconds || values[i - 1] <= threshold),
  );
  const high = values.reduce((max, v) => Math.max(max, v), threshold);
  const low = values.reduce((min, v) => Math.min(min, v), 0);
  const y = (v: number) => (148 - (140 * (v - low)) / Math.max(1, high - low)).toFixed(2);
  // Preserve short peaks even for longer recordings.
  const step = Math.max(1, Math.ceil(values.length / 800));
  const points: string[] = [];
  for (let j = 0; j < values.length; j += step) {
    let peak = j,
      valley = j;
    for (let k = j + 1; k < Math.min(j + step, values.length); k++) {
      if (values[k] > values[peak]) peak = k;
      if (values[k] < values[valley]) valley = k;
    }
    for (const k of new Set([Math.min(peak, valley), Math.max(peak, valley)])) {
      const x = (600 * frames[k].time) / Math.max(0.001, frames[frames.length - 1].time);
      points.push(x.toFixed(2) + "," + y(values[k]));
    }
  }
  return (
    <div className="instrument">
      <h3>영상으로 섬광 찾기</h3>
      <Picks items={["예비 관찰 · 3초 기준", "셀 시험 · 30초 기준"]} index={mode} set={pick} />
      <p className="hint">
        카메라를 고정하고 노출과 화이트밸런스를 잠그세요. 중앙에 시편, 왼쪽에 같은 배경만 담습니다. 처음{" "}
        {seconds}초 이상을 정지 상태로 촬영한 짧은 영상을 고르세요. 이 도구는 파일을 서버로 보내지 않습니다.
      </p>
      <input
        aria-label="분석할 동영상"
        type="file"
        accept="video/*"
        disabled={running}
        style={{ width: "100%" }}
        onChange={(ev) => {
          const f = ev.target.files?.[0];
          if (f) {
            set(URL.createObjectURL(f));
            update([]);
            tell("");
          }
        }}
      />
      {src && (
        <>
          <div style={{ position: "relative", margin: "16px auto", width: "100%" }}>
            <video
              style={{ width: "100%", display: "block" }}
              ref={video}
              src={src}
              muted
              playsInline
              preload="auto"
              onError={() => {
                run(false);
                tell("영상 파일을 읽을 수 없습니다.");
              }}
            />
            {[5, 40].map((left, i) => (
              <div
                key={left}
                style={{
                  position: "absolute",
                  left: left + "%",
                  width: "20%",
                  height: "40%",
                  top: "30%",
                  border: "1px solid " + (i ? "#ff793e" : "#90acff"),
                }}
              />
            ))}
          </div>
          <p className="hint">주황색은 시편, 파란색은 배경입니다. 재생 중 탭을 유지하세요.</p>
          {running ? (
            <button
              className="btn"
              onClick={() => {
                session.current++;
                video.current?.pause();
                run(false);
                tell("분석을 중지했습니다.");
              }}
            >
              중지
            </button>
          ) : (
            <button className="btn primary" onClick={measure}>
              처음부터 분석
            </button>
          )}
        </>
      )}
      <p aria-live="polite">{status}</p>
      {!!frames.length && !valid && (
        <p className="call">
          처음 {seconds}초에 15개 이상, 이후에 1개 이상 표본이 필요합니다. 촬영 길이를 확인하세요.
        </p>
      )}
      {valid && (
        <>
          <span className="big">후보 {events.length}건</span>
          <svg viewBox="0 0 600 156" role="img" aria-label="배경을 뺀 밝기의 시간 변화">
            <path d={`M0 ${y(threshold)}h600`} stroke="#8f9cc8" strokeDasharray="4 3" />
            <polyline points={points.join(" ")} fill="none" stroke="#ff8241" strokeWidth="2" />
          </svg>
          <p>
            문턱 {threshold.toFixed(2)} ·{" "}
            {events
              .slice(0, 10)
              .map((x) => x.time.toFixed(2) + "초")
              .join(", ") || "초과 구간 없음"}
          </p>
          {frames.some((x) => x.clipped > 0) && (
            <p className="call">시편의 일부 채널이 포화 범위에 닿았습니다. 노출을 낮춰 다시 비교하세요.</p>
          )}
          <button
            className="btn"
            onClick={() =>
              saveCSV("light-samples.csv", [
                [
                  "time_s",
                  "sample",
                  "reference",
                  "difference",
                  "saturated_fraction",
                  "threshold",
                  "baseline_s",
                ],
                ...frames.map((f, i) => [
                  f.time,
                  f.center,
                  f.reference,
                  values[i],
                  f.clipped,
                  threshold,
                  seconds,
                ]),
              ])
            }
          >
            <Icon name="download" />
            표본 CSV
          </button>
        </>
      )}
      <p className="hint">
        두 영역의 8비트 영상 밝기 차가 처음 {seconds}초 평균보다 5표준편차 또는 2단계 중 큰 값만큼 높아지는
        구간을 셉니다. 화면에 표시된 프레임만 읽어 짧은 펄스를 놓칠 수 있습니다. 반전 시점은 CSV와 별도
        대조하세요. 이 값은 조도나 광속이 아닙니다.
      </p>
    </div>
  );
}
