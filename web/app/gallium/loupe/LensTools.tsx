"use client";
import { useEffect, useState, useRef } from "react";
import { base, Figure } from "../../lab/ui";
import { Range, Metrics, Choice } from "../../study/Controls";
import { F, options } from "../memory/model";
import view from "../loupe-view.json";
import masks from "../loupe-mask.json";
import { transit } from "../../study/transitTime";
import s from "./loupe.module.css";

const copper = "#ffad77",
  mint = "#80e7cf";
const names = ["경로", "렌즈 가장자리", "오일 창", "선명도", "두 눈 높이차", "색 번짐", "가로세로 비"];
const days = ["창이 뒤에 있을 때", "검은 내장재", "밝은 내장재", "렌즈 빼기", "왼눈 위치", "오른눈 위치"];
const cases = ["day", "dark", "eye", "bare", "left", "right"];
const legend = [
  "창을 등진 관찰자 뒤로 실내의 밝은 풍경이 비칩니다. 유리에서 되돌아오는 빛이 윤곽과 겹칩니다.",
  "관찰자 뒤를 어둡게 하고 용기 위아래와 옆의 받침을 검게 두었습니다. 방울도 어둡게 보입니다.",
  "같은 자리에서 받침만 밝게 바꿨습니다. 윗면과 아랫면이 금속 안에 넓게 비칩니다.",
  "관찰 거리와 표적의 자리는 그대로 두고, 확대경과 앞 고정 링만 걷었습니다.",
  "중앙에서 왼쪽으로 32 mm 옮긴 눈입니다. 화면 중앙이 방울 근처가 되게 카메라를 돌렸습니다.",
  "오른쪽으로 32 mm 옮겼습니다. 방울 가장자리와 뒤쪽 유리 모서리가 왼눈과 다르게 보입니다.",
];

export function Lamp() {
  const [pick, change] = useState(2);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>한 방울, 여섯 가지 시야</b>
        <span>1.430 s · 350 mm</span>
      </div>
      <div className={s.movie}>
        <Figure name={"loupe-" + cases[pick] + "-1430"} alt={days[pick] + "의 관찰 장면"} />
        <span>{days[pick]}</span>
      </div>
      <div className="picks">
        {days.map((t, i) => (
          <button key={t} aria-pressed={pick === i} onClick={() => change(i)}>
            {t}
          </button>
        ))}
      </div>
      <p className={s.note} aria-live="polite">
        {legend[pick]}
      </p>
      <div className={s.compact}>
        {[3, 2].map((i) => (
          <figure key={i}>
            <Figure name={"loupe-" + cases[i] + "-1430"} alt={days[i]} />
            <figcaption>{i === 3 ? "렌즈 없이" : "같은 거리에서 확대"}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

export function Stroke() {
  const player = useRef<HTMLVideoElement>(null);
  const [i, set] = useState(0),
    [run, play] = useState(false),
    [broken, fail] = useState(false),
    [ready, loaded] = useState(false);
  const at = Math.min(148, i),
    ms = at * 40;
  const d = transit(ms, false);
  const raw = base + "/optics/loupe-stroke.mp4";
  useEffect(() => {
    const video = player.current;
    if (!video) return;
    const c = new AbortController();
    let blob = "";
    fetch(raw, { signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error("video");
        const file = await r.blob();
        if (c.signal.aborted) return;
        blob = URL.createObjectURL(file);
        video.src = blob;
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => {
      c.abort();
      video.removeAttribute("src");
      if (blob) URL.revokeObjectURL(blob);
    };
  }, [raw]);
  function go(frame: number) {
    const el = player.current;
    if (!el) return;
    el.pause();
    play(false);
    set(frame);
    if (el.readyState >= 1) el.currentTime = (frame + 0.22) / 25;
  }
  useEffect(() => {
    if (!run) return;
    const video = player.current;
    if (video && "requestVideoFrameCallback" in video) {
      let tick = 0;
      const seen: VideoFrameRequestCallback = (_, meta) => {
        set(Math.min(148, Math.round(meta.mediaTime * 25)));
        tick = video.requestVideoFrameCallback(seen);
      };
      tick = video.requestVideoFrameCallback(seen);
      return () => video.cancelVideoFrameCallback(tick);
    }
    let frame = 0;
    const step = () => {
      const el = player.current;
      if (el) set(Math.min(148, Math.floor(el.currentTime * 25)));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [run]);
  const edge = at < 12 ? 0 : at < 28 ? 900 : at < 93 ? 1430 : 5800;
  return (
    <div className={s.lab}>
      <div className={s.movie}>
        <video
          ref={player}
          style={broken ? { display: "none" } : undefined}
          onLoadedData={() => loaded(true)}
          muted
          playsInline
          preload="auto"
          poster={base + "/optics/loupe-eye-0.webp"}
          aria-label="확대경 너머로 은빛 방울이 내려오는 5.96초 영상"
          onError={() => {
            if (player.current?.getAttribute("src")) {
              fail(true);
              play(false);
            }
          }}
          onLoadedMetadata={() => {
            if (!run && player.current) player.current.currentTime = (at + 0.22) / 25;
          }}
          onEnded={() => {
            play(false);
            set(148);
          }}
        />
        {broken && <Figure name={"loupe-eye-" + edge} alt={F(edge / 1000, 2) + "초의 방울"} />}
        <span>{F((broken ? edge : ms) / 1000, 2)} s</span>
      </div>
      <div className="picks">
        {!broken && (
          <button
            disabled={!ready}
            aria-pressed={run}
            onClick={() => {
              const el = player.current;
              if (!el) return;
              if (run) {
                go(at);
              } else {
                if (at === 148) el.currentTime = 0;
                el.play()
                  .then(() => play(true))
                  .catch(() => play(false));
              }
            }}
          >
            {!ready ? "영상 불러오는 중" : run ? "일시 정지" : "한 번 흘려 보기"}
          </button>
        )}
        {[0, 22, 36, 145].map((q, k) => (
          <button key={q} aria-pressed={q === at} onClick={() => go(q)}>
            {["위쪽", "0.88초", "1.44초", "바닥 근처"][k]}
          </button>
        ))}
      </div>
      <Range name="흐른 시간" min={0} max={148} value={at} onChange={go} format={(n) => F(n * 0.04)} unit="초" />
      <Metrics
        items={[
          ["위에서 질량중심까지", F(d.centre), "mm"],
          ["아래쪽 오일 틈", F(1000 * d.lower, 0), "µm"],
          ["중심 이동 속도", F(d.velocity), "mm/s"],
        ]}
      />
      <p className={s.note}>
        {broken
          ? "영상을 열 수 없어 가까운 정지 장면을 표시합니다. 수치는 선택 시각의 값입니다."
          : "한 칸은 0.04초입니다. 1.43초에 가장 가까운 영상 프레임은 1.44초입니다."}{" "}
        기름이 금속 표면을 따라 미끄러지지 않는 조건입니다. 마지막 프레임에도 아래 유리와 금속 사이에 오일이 남습니다.
      </p>
    </div>
  );
}

export function RayBench() {
  const [gap, set] = useState(44),
    [D, dist] = useState(350);
  const v = view.targets.find((x) => x.d === D && x.gap === gap)!;
  const X = (t: number) => 147 + 4.8 * t,
    Y = (p: number) => 164 - 4.8 * p;
  const z = v.rays[5][0];
  const section = Array.from({ length: 91 }, (_, i) => -25 + (i * 50) / 90);
  function curve(x: number) {
    return 101.925 - Math.sqrt(101.925 ** 2 - x * x);
  }
  const shape = [
    ...section.map((x) => [X(curve(x)), Y(x)]),
    ...section
      .slice()
      .reverse()
      .map((x) => [X(8.3 - curve(x)), Y(x)]),
  ]
    .map((a) => a.join(","))
    .join(" ");
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>오른눈까지 가는 두 광선</b>
        <span>위에서 본 단면 · mm</span>
      </div>
      <svg
        viewBox="0 0 620 318"
        className={s.plot}
        role="img"
        aria-label="표적 양 끝을 출발한 빛이 두 창과 볼록렌즈를 지나 화면 왼쪽 눈에 닿습니다"
      >
        <defs>
          <clipPath id="loupe-ray">
            <rect x="0" y="18" width="603" height="270" />
          </clipPath>
        </defs>
        <line x1="6" y1="164" x2="603" y2="164" stroke="#6a7682" strokeDasharray="6 5" />
        <polygon points={shape} stroke="#abcddd" fill="#214257" />
        <rect x={X(z - 2.9)} y={Y(17.8)} width={7.2} height={170.88} fill="#374351" stroke="#7995bd" />
        <rect x={X(z)} y={Y(12)} width={86.4} height={115.2} fill="#465664" stroke="#b5c5d5" />
        <rect x={X(z + 2)} y={Y(10)} width={67.2} height={96} fill="#102a38" />
        <line x1={X(z + 9)} y1={Y(-2)} x2={X(z + 9)} y2={Y(2)} stroke="white" strokeWidth="4" />
        <g clipPath="url(#loupe-ray)">
          {[0, 2].map((off, k) => (
            <polyline
              key={off}
              points={v.rays.map((r) => [X(r[off]), Y(r[off + 1])].join(",")).join(" ")}
              fill="none"
              stroke={k ? mint : copper}
              strokeWidth="1.9"
            />
          ))}
        </g>
        <text x="12" y="42" data-color="hot">
          ← 눈 방향
        </text>
        <text x="166" y="29" textAnchor="middle">
          볼록렌즈
        </text>
        <text x={X(z + 9)} y="64" textAnchor="middle">
          보호창과 오일
        </text>
        <text x={X(z + 9)} y="261" textAnchor="middle" data-color="cold">
          4 mm
        </text>
        <path d={`M${X(8.3)},253v10 H${X(z)}v-10`} stroke="#b0bbca" fill="none" />
        <text x={(X(z) + X(8.3)) / 2} y="290" textAnchor="middle">
          {F(gap + 1.5 * (1 - 1 / 1.515))} mm
        </text>
      </svg>
      <p className={s.small}>
        초록·주황 선은 4 mm 표적의 양 끝입니다. 각 선이 굽는 자리는 렌즈의 곡면과 공기·유리·오일의 경계입니다. 왼쪽으로
        멀리 이어지는 구간은 잘라 냈습니다.
      </p>
      <div className={s.two}>
        <Range name="렌즈 뒤의 등가 간격" min={28} max={60} value={gap} onChange={set} unit="mm" />
        <Range name="눈에서 렌즈까지" min={350} max={550} step={100} value={D} onChange={dist} unit="mm" />
      </div>
      <Metrics
        items={[
          ["가로 시각 비", F(v.mag), "배"],
          ["앞면에서 본 폭", F(v.h), "mm"],
          ["앞면에서 본 높이", F(v.v), "mm"],
          ["가상 이미지 깊이", F(v.virtual), "mm"],
          ["점의 퍼짐", F(v.blur), "각분"],
          ["청색과 적색 분리", F(v.chromatic), "각분"],
        ]}
      />
      <p className={s.note}>
        눈 간격 64 mm, 동공 지름 4 mm입니다. 양눈 중앙을 광축에 맞췄습니다.{" "}
        {gap > 45 ? (
          <span className={s.key}>
            이 간격은 고개를 움직이는 전체 검사에서 한 조건 이상이 실패합니다. 표적 일부가 잘려도 수학적으로 연장한
            광선의 크기는 표시합니다.
          </span>
        ) : (
          "오일 속 방울을 대신하는 평면 표적에 대한 값입니다."
        )}
      </p>
    </div>
  );
}

export function Samples() {
  const [f, Focal] = useState(100),
    [k, curve] = useState("2"),
    [h, raise] = useState("1"),
    [j, choose] = useState(16);
  const index = f - 90 + Number(k),
    data = view.sweep[Number(h)][index];
  const size = h === "0" ? 81 : 135,
    edge = view.edge[Number(h) * 25 + index];
  const a = data[j];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>이 렌즈는 어느 간격까지 쓸 수 있을까</b>
        <span>{size}개 시점씩 검사</span>
      </div>
      <Range name="초점거리 가정" value={f} onChange={Focal} min={90} max={110} step={5} unit="mm" />
      <div className={s.two}>
        <Choice
          name="눈 쪽 면이 맡는 굴절력"
          value={k}
          options={options(["0% · 앞이 평면", "25%", "50% · 대칭", "75%", "100% · 뒤가 평면"])}
          onChange={curve}
        />
        <Choice name="방울 통로 위치" value={h} options={options(["렌즈와 같은 높이", "2 mm 위"])} onChange={raise} />
      </div>
      <div className={s.field}>
        {data.map(([n], i) => (
          <button
            key={i}
            title={n + "/" + size}
            aria-pressed={i === j}
            aria-label={`간격 ${28 + i} mm, ${n}개 통과`}
            onClick={() => choose(i)}
            style={{
              background: n === size ? "#186655" : n ? "rgba(160,106,55," + (0.25 + (n / size) * 0.6) + ")" : "#382c2c",
            }}
          >
            {i + 28}
          </button>
        ))}
      </div>
      <div className={s.small}>
        각 버튼의 숫자는 등가 간격입니다. <span className={s.good}>청록은 전체 통과</span>,{" "}
        <span className={s.key}>갈색은 일부 통과</span>, 어두운 회색은 모두 탈락입니다.
      </div>
      <Metrics
        items={[
          ["선택한 간격", j + 28, "mm"],
          ["전체 통과 최대", edge ? edge : "없음", edge ? "mm" : ""],
          ["통과 시점", a[0] + " / " + size],
        ]}
      />
      <div className={s.list}>
        {names.map((t, i) => (
          <span key={t} data-fail={a[i + 1] > 0}>
            {t} {a[i + 1]}
          </span>
        ))}
      </div>
      <p className={s.note}>
        항목별 탈락 횟수는 중복될 수 있습니다.{" "}
        {+k === 2
          ? "두 면의 곡률이 같은 볼록렌즈입니다."
          : "렌즈 모양에 맞는 전용 고정 링을 따로 쓴 조건입니다. 눈 쪽 면과 뒷면의 굴절력 비율을 바꿔 보세요."}
      </p>
    </div>
  );
}

export function HeadBox() {
  const [d, set] = useState(1),
    [x, sx] = useState(12),
    [y, sy] = useState(12);
  const width = view.x.length,
    grid = view.box[d],
    code = grid[y * width + x];
  function point(cx: number, cy: number, b: DOMRect) {
    const clamp = (t: number) => Math.min(24, Math.max(0, Math.floor(25 * t)));
    sx(clamp((cx - b.left) / b.width));
    sy(clamp((cy - b.top) / b.height));
  }
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>머리를 옮겨 보세요</b>
        <span>IPD 64 mm</span>
      </div>
      <div className={s.split}>
        <div>
          <svg
            className={s.plot}
            viewBox="0 0 350 350"
            style={{ cursor: "crosshair" }}
            role="img"
            aria-label={"위아래와 좌우의 시점 지도, " + grid.filter((v) => !v).length + "개 위치가 모든 조건 통과"}
            onPointerDown={(e) => point(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())}
            onPointerMove={(e) => {
              if (e.buttons === 1 && e.pointerType === "mouse")
                point(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect());
            }}
          >
            {grid.map((v, i) => (
              <rect
                key={i}
                x={(i % width) * 14 + 0.45}
                y={Math.floor(i / width) * 14 + 0.45}
                width="13.1"
                height="13.1"
                rx="1"
                fill={v === 0 ? "#258976" : v & 1 ? "#222a32" : "#835139"}
              />
            ))}
            <path d="M175 0 v350 M0 175 h350" stroke="#d9e5ec" strokeOpacity=".52" strokeDasharray="4 4" />
            <circle cx={14 * x + 7} cy={14 * y + 7} r="7.5" stroke="#fff" fill="#12161d" strokeWidth="2.2" />
            <circle cx={14 * x + 7} cy={14 * y + 7} r="2" fill="#fff" />
          </svg>
          <div className={s.small}>가로 한 칸 4 mm, 세로 한 칸 3 mm입니다. 십자는 렌즈 중심입니다.</div>
        </div>
        <div>
          <Range
            name="시점 지도 거리"
            min={0}
            max={2}
            value={d}
            onChange={set}
            format={(v) => String(v * 100 + 350)}
            unit="mm"
          />
          <Range
            name="머리 좌우"
            min={0}
            max={24}
            value={x}
            onChange={sx}
            format={(i) => String(view.x[i])}
            unit="mm"
          />
          <Range
            name="머리 위아래"
            min={0}
            max={24}
            value={24 - y}
            onChange={(v) => sy(24 - v)}
            format={(i) => String(view.y[24 - i])}
            unit="mm"
          />
          <p aria-live="polite" className={code ? s.key : s.good}>
            {code === 0
              ? "일곱 조건 모두 통과"
              : code & 1
                ? "한쪽이라도 광선이 잘리거나 경로가 불안정합니다."
                : "경로는 열려 있지만 여유 또는 화질 기준에서 벗어납니다."}
          </p>
          <div className={s.list}>
            {names.map((label, k) =>
              code & (1 << k) ? (
                <span data-fail="true" key={label}>
                  {label}
                </span>
              ) : null,
            )}
          </div>
          <div className="picks">
            <button
              onClick={() => {
                sx(12);
                sy(12);
              }}
            >
              눈을 중앙에
            </button>
          </div>
        </div>
      </div>
      <p className={s.note}>
        고정 링과 조명 가림판, 창의 평평한 부분까지 넣었습니다.{" "}
        <span className={s.good}>청록 {grid.filter((v) => !v).length}칸</span>은 모두 통과합니다.{" "}
        <span className={s.key}>갈색</span>은 여유 또는 화질 문제, 회색은 경로 문제입니다. 각 칸은 별개로 계산했습니다.
      </p>
    </div>
  );
}

export function Offset() {
  const [idx, set] = useState(16);
  const list = view.height;
  const [lift, all, clear] = list[idx];
  const X = (n: number) => 65 + n * 161,
    Y = (n: number) => 210 - (n - 0.89) * 1850;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>가장 잘리는 순간을 줄이려면</b>
        <span>54가지 조합의 최솟값</span>
      </div>
      <svg className={s.plot} viewBox="0 0 612 262" role="img" aria-label="높이별 최소 직접 경로 면적 비율">
        {[0.9, 0.92, 0.94, 0.96].map((v) => (
          <g key={v}>
            <text x="12" y={Y(v) + 5}>
              {F(v * 100, 0)}%
            </text>
            <path d={`M65 ${Y(v)}H564`} stroke="#354555" />
          </g>
        ))}
        {[0, 1, 2, 3].map((n) => (
          <text key={n} x={X(n)} y="240" textAnchor="middle">
            {n} mm
          </text>
        ))}
        {[1, 2].map((k, i) => (
          <g key={k}>
            <polyline
              fill="none"
              points={list.map((a) => X(a[0]) + "," + Y(a[k])).join(" ")}
              stroke={i ? mint : copper}
              strokeWidth="3"
            />
            <circle r="5" cx={X(lift)} cy={Y(list[idx][k])} fill={i ? mint : copper} />
          </g>
        ))}
        <path d={`M${X(lift)} 27V210`} stroke="#f5f6f9" strokeDasharray="3 4" />
      </svg>
      <Range
        name="용기 중심을 올린 높이"
        value={idx}
        onChange={set}
        min={0}
        max={list.length - 1}
        format={(j) => F(list[j][0], 3)}
        unit="mm"
      />
      <Metrics
        items={[
          ["직각 모서리", F(all * 100), "%"],
          ["평평한 부분만", F(clear * 100), "%"],
        ]}
      />
      <p className={s.note}>
        <span className={s.key}>주황</span>은 끝까지 투명한 평면을 가정한 값입니다. <span className={s.good}>청록</span>
        은 창의 마지막 0.085 mm를 제외한 값입니다. 표면의 밝기와는 별개입니다.
      </p>
    </div>
  );
}

export function Boundary() {
  const [shot, pick] = useState(2),
    [eye, select] = useState(0),
    [smooth, change] = useState(true),
    [zoom, set] = useState(true);
  const sample = masks[shot + eye * 3];
  const xx = sample.actual.map((a) => a[0]),
    yy = sample.actual.map((a) => a[1]);
  const x = (Math.max(...xx) + Math.min(...xx)) / 2;
  const y = shot === 0 ? Math.min(...yy) : Math.max(...yy);
  const field = zoom ? [x - 62, y - 32, 124, 64] : [x - 202, (Math.min(...yy) + Math.max(...yy)) / 2 - 163, 404, 326];
  const hot = smooth ? mint : copper;
  return (
    <div className={s.lab}>
      <div className="picks">
        {["출발", "중앙 부근", "바닥 근처"].map((v, i) => (
          <button key={v} aria-pressed={shot === i} onClick={() => pick(i)}>
            {v}
          </button>
        ))}
      </div>
      <div className={s.two}>
        <Choice
          name="카메라 위치"
          value={String(eye)}
          options={options(["광축 위", "오른쪽 32 mm"])}
          onChange={(v) => select(+v)}
        />
        <Choice
          name="창 안쪽 모서리"
          value={smooth ? "1" : "0"}
          options={options(["직각으로 단순화", "반지름 0.085 mm"])}
          onChange={(v) => change(+v === 1)}
        />
      </div>
      <div className="picks">
        <button aria-pressed={zoom} onClick={() => set(!zoom)}>
          {zoom ? "윤곽 전체 보기" : "벽 쪽 확대"}
        </button>
      </div>
      <svg
        className={s.chart}
        viewBox={field.join(" ")}
        role="img"
        aria-label="흰색의 광선 추적 윤곽과 별도 광선 계산의 색 선을 포개 비교합니다"
      >
        <polygon
          points={sample.actual.map((v) => v.join(",")).join(" ")}
          fill="#39495b"
          stroke="white"
          strokeWidth="1.45"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          fill="none"
          points={(smooth ? sample.round : sample.sharp).map((v) => v.join(",")).join(" ")}
          stroke={hot}
          vectorEffect="non-scaling-stroke"
          strokeWidth="2.4"
          strokeDasharray="6 4"
        />
        {zoom && (
          <>
            <path d={`M${x - 51} ${y + (shot === 0 ? -17 : 17)}h10`} stroke="#f4efdf" strokeWidth=".6" />
            <text fontSize="3.5" x={x - 38} y={y + (shot === 0 ? -16 : 18)} fill="#fff">
              10 px
            </text>
          </>
        )}
      </svg>
      <Metrics
        items={[
          ["윤곽 겹침률", F(100 * (smooth ? sample.overlap : sample.flat), 3), "%"],
          ["최대 경계 거리", F(smooth ? sample.maximum : sample.flatMax, 0), "px"],
          ["경계 거리 RMS", F(smooth ? sample.rms : sample.flatRms, 2), "px"],
        ]}
      />
      <p className={s.note}>
        흰 실선은 Blender의 직접 굴절 경로, 점선은 별도 계산입니다. 위아래 끝을 화소 열마다 이었습니다. 두 윤곽이 거의
        같으면 점선 사이로 흰 선이 보입니다.{" "}
        <a href={base + "/optics/loupe-" + sample.label + "-" + sample.ms + ".webp"}>원본 마스크 열기</a>
      </p>
    </div>
  );
}
