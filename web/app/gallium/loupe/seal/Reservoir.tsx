"use client";
import { useState } from "react";
import { Metrics, Choice, Range } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { F } from "../../memory/model";
import {
  book,
  guide,
  kinds,
  plate,
  sat,
  cases,
  perCase,
  gas,
  coil,
  limits,
  choose,
  defaults,
  sweep,
  type Budget,
} from "./model";
import s from "../loupe.module.css";
const warm = "#ffae74",
  cool = "#80e7cf",
  fog = "#a9bfd0",
  metal = "#93abc1";
const labels = Object.keys(kinds) as (keyof typeof kinds)[];
const unit = (a: number[], end = "") => Object.fromEntries(a.map((v) => [v, v + end]));
const tiny = (x: number) => (x === 0 ? "0" : x >= 0.001 ? F(x, 4) : x.toExponential(2));
const thermal = { "0": "25°C 일정", "5": "하루에 25 ± 5°C" };
const oxygen = (x: number) => F((100 * x) / sat, 2) + "%";
function Cross({ kind, T }: { kind: string; T: number }) {
  const pair = kind === "pair",
    steel = kind === "steel",
    loop = kind === "loop";
  const { row, profile, radius: r } = plate(kind, T);
  const mx = Math.max(-row.low, row.high);
  const k = mx <= 0.025 ? 1650 : mx <= 0.11 ? 540 : mx <= 0.2 ? 300 : 162;
  const d = profile
    .map(([z, w], i) => (i ? "L" : "M") + (330 + (k * w) / 1000).toFixed(3) + "," + (174 + (z * 122) / r).toFixed(3))
    .join(" ");
  const ink = steel ? fog : cool;
  return (
    <>
      <svg
        className={s.plot}
        viewBox="0 0 510 369"
        role="img"
        aria-label="왼쪽 관찰창에서 뒤쪽 기체실까지 이어지는 단면에서 온도에 따라 막이 앞뒤로 휩니다"
      >
        <defs>
          <linearGradient id="ga-shine" x2=".26" y2="1">
            <stop stopColor="#718eaa" />
            <stop offset=".35" stopColor="#e6f9fd" />
            <stop offset=".5" stopColor="#f2b082" />
            <stop offset=".67" stopColor="#426375" />
            <stop offset="1" stopColor="#1e364e" />
          </linearGradient>
          <linearGradient id="reserve-oil" x2="0" y2="1">
            <stop stopColor="#264b5c" />
            <stop offset="1" stopColor="#102a3c" />
          </linearGradient>
        </defs>
        <rect
          x="23"
          y="119"
          width="178"
          height="118"
          rx="6"
          stroke="#5f8ca5"
          strokeWidth="8"
          fill="url(#reserve-oil)"
        />
        <text x="37" y="147">
          앞방 · 오일
        </text>
        <ellipse cx="97" cy="193" rx="23.8" ry="23" fill="url(#ga-shine)" />
        <rect x="203" y="43" width="49" height="261" fill="#394853" />
        <rect x="252" y="43" width="226" height="261" fill="#173849" stroke="#43515a" strokeWidth="2" />
        <rect x="330" y="52" width="140" height="244" fill="#49352c" />
        <path d={d + "L470 296L470 52Z"} fill="#523c30" />
        <path d={d + "L252 296L252 52Z"} fill="url(#reserve-oil)" />
        <path d="M330 52V296" stroke={fog} strokeDasharray="4 5" fill="none" />
        <path d={d} stroke={ink} strokeWidth="3" fill="none" />
        <path
          d={loop ? "M173 172H216V87H229V242H239V172H276" : "M173 172H273"}
          stroke="#347592"
          strokeLinejoin="round"
          strokeWidth="9"
          fill="none"
        />
        <path
          d={loop ? "M173 172H216V87H229V242H239V172H276" : "M173 172H273"}
          stroke={cool}
          strokeDasharray="4 5"
          strokeWidth="1.8"
          fill="none"
        />
        <path d="M97 225V262" stroke={fog} fill="none" />
        <text x="97" y="284" textAnchor="middle">
          금속
        </text>
        <text x="404" y="23" textAnchor="middle">
          막 뒤 기체 3 mL
        </text>
        <text x="427" y="156" textAnchor="middle" data-color="hot">
          {F(row.gas, 1)}
        </text>
        <text x="427" y="177" textAnchor="middle">
          kPa
        </text>
        <text x="283" y="23" textAnchor="end" data-color="cold">
          {steel ? "304 강판" : "FEP"} · 25 µm
        </text>
        <path d="M291 18H311L330 52" stroke={ink} fill="none" />
        <text x="221" y="330" textAnchor="middle">
          오일 통로
        </text>
        <text x="409" y="330" textAnchor="middle" data-color={row.total > 0 ? "hot" : "cold"}>
          {row.total > 0 ? "팽창 →" : row.total < 0 ? "← 수축" : "정수압만"}
        </text>
        <text x="24" y="350" data-color="cold">
          {pair ? "두 장 중 한 장" : "한 장"} · 반지름 {r} mm
        </text>
      </svg>
      <p className={s.note}>
        점선은 막이 평평할 때입니다. 세로 {F(2 * r, 0)} mm에 대해 막이 움직이는 가로 변위를 {F((k * r) / 122, 1)}배
        확대했습니다. 실제 높이와 포트 위치는 아래 뒷면도에서 확인합니다.{" "}
        {loop ? "두 층의 원호 통로를 여기서는 꺾어 표시합니다." : ""}
      </p>
    </>
  );
}
export function Plate() {
  const [kind, pick] = useState("steel"),
    [T, heat] = useState(18);
  const { row, profile } = plate(kind, T);
  const steel = kind === "steel";
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>온도에 따라 사라지고 생기는 공간</b>
        <span>기준 25°C</span>
      </div>
      <div className={s.split}>
        <div>
          <Cross kind={kind} T={T} />
        </div>
        <div>
          <Choice name="막의 재질과 반지름" value={kind} options={kinds} onChange={pick} />
          <Range name="오일 온도" value={T} min={18} max={30} onChange={heat} unit="°C" />
          <div className="picks">
            {[18, 25, 30].map((t) => (
              <button key={t} aria-pressed={T === t} onClick={() => heat(t)}>
                {t}°C
              </button>
            ))}
          </div>
          <Metrics
            items={[
              ["전체 오일", F(row.oil / 1000, 3), "mL"],
              ["밀어낸 부피", F(row.total), "µL"],
              ["막 가운데 이동", F(profile[(profile.length - 1) / 2][1], 1), "µm"],
              ["남은 틈 최소", F(row.wall, 3), "mm"],
            ]}
          />
        </div>
      </div>
      <Metrics
        items={[
          ["오일과 기체의 차압", F(row.pressure, 3), "kPa"],
          ["오일 절대압", F(row.absolute), "kPa"],
          ["가장 큰 등가응력", F(row.vm), "MPa"],
        ]}
      />
      <p aria-live="polite" className={s.note}>
        {steel
          ? "강판은 용접부와 얇은 박의 항복·피로 자료를 확보해야 합니다."
          : row.vm >= 12
            ? "FEP의 대표 항복점 12 MPa를 넘었습니다. 이 뒤는 탄성 계산만으로 복원 여부를 예측할 수 없습니다."
            : "FEP의 대표 항복점 12 MPa보다 낮습니다. 장기 변형과 테두리 실링 수명을 따로 시험해야 합니다."}{" "}
        현재 온도에서 열팽창 차이를 포함한 초기 인장응력은 {F(row.initial)} MPa입니다.
      </p>
      <details>
        <summary>{T}°C에서 네 후보를 나란히 보기</summary>
        <Grid
          heads={["막", "작아진 쪽 µm", "커진 쪽 µm", "최대 MPa"]}
          rows={labels.map((k) => {
            const { row: p } = plate(k, T);
            return [kinds[k], F(p.low * 1000, 1), F(p.high * 1000, 1), F(p.vm)];
          })}
        />
        <p className={s.small}>
          두 장일 때는 오일이 같은 양씩 나뉩니다. 한쪽에만 압력이 걸리는 고장 상태는 별도의 시험 조건입니다.
        </p>
      </details>
    </div>
  );
}

export function Oxygen() {
  const [kind, pick] = useState("loop"),
    [temp, heat] = useState("5"),
    [key, select] = useState("air"),
    [i, step] = useState(3),
    [sink, suck] = useState("0");
  const { days } = book,
    res = gas(kind, key, +temp);
  const test = sink === "1",
    now = res.idle[i];
  const lines = labels.map((id) => {
    const d = gas(id, key, +temp);
    const values = test ? d.sink : d.idle.map((v) => v.o);
    return { id, values };
  });
  const active = lines.find((x) => x.id === kind)!.values;
  const top = Math.max(...lines.flatMap((x) => x.values), guide * 1.3);
  const Y = (n: number) => +(221 - (Math.log1p((n / guide) * 250) * 181) / Math.log1p((top / guide) * 250)).toFixed(3);
  const X = (t: number) => 76 + t * 66;
  const exact = active[i];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>산소가 들어온 길을 바꾸면</b>
        <span>
          {days[i]}일 · {test ? "흡수" : "잔류"}
        </span>
      </div>
      <div className={s.two}>
        <Choice name="산소가 들어오는 조건" value={key} options={cases} onChange={select} />
        <Choice name="오일의 하루" value={temp} options={thermal} onChange={heat} />
        <Choice name="뒤쪽 막" value={kind} options={kinds} onChange={pick} />
        <Choice
          name="앞방에서의 반응"
          value={sink}
          options={{ 0: "전혀 소비하지 않음", 1: "닿는 즉시 전부 소비" }}
          onChange={suck}
        />
      </div>
      <p className={s.note}>
        {perCase[key]}{" "}
        {["outside", "bond"].includes(key) ? "틈의 기체 전달계수는 하루·기압당 표준 상태 1 µL로 잡았습니다." : ""}
      </p>
      <svg viewBox="0 0 526 275" className={s.plot} role="img" aria-label="0일부터 365일까지 일곱 시점의 산소량 추이">
        <text x="16" y="23">
          {test ? "앞방에 공급돼 소비된 양" : "앞방에 남은 양"} · µmol
        </text>
        <path d={`M${X(i)} 34V225`} stroke="#786354" strokeDasharray="3 3" />
        {[0, 0.01, 0.1, 1, 10, 100, 1000]
          .filter((v) => v <= top)
          .map((v) => (
            <g key={v}>
              <path d={`M68 ${Y(v)}H499`} stroke="#2f3b45" />
              <text x="59" y={Y(v) + 5} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
        {!test && <path d={`M68 ${Y(guide)}H499`} stroke={warm} strokeDasharray="4 5" />}
        {days.map((d, i) => (
          <text key={d} x={X(i)} y="252" textAnchor="middle">
            {d}일
          </text>
        ))}
        {[...lines]
          .sort((a, b) => Number(a.id === kind) - Number(b.id === kind))
          .map(({ id, values }) => (
            <g key={id} opacity={kind === id ? 1 : 0.63}>
              <polyline
                points={values.map((v, j) => X(j) + "," + Y(v)).join(" ")}
                strokeWidth={kind === id ? 3 : 1.6}
                fill="none"
                stroke={kind === id ? cool : metal}
              />
              {values.map((v, j) => (
                <circle
                  key={j}
                  cx={X(j)}
                  cy={Y(v)}
                  r={kind === id ? (i === j ? 6 : 3) : 2}
                  fill={kind === id ? cool : metal}
                />
              ))}
            </g>
          ))}
      </svg>
      <p className={s.small}>
        초록 선은 선택한 구조, 회색은 나머지 세 구조입니다. 기록한 날짜를 같은 간격에 놓고 작은 양이 보이도록 세로축에
        ln(1 + 양/0.00130)을 썼습니다.{" "}
        {test ? "흡수량은 첫날부터 계속 쌓입니다." : "주황 점선은 비교 기준 0.325 µmol입니다."}
      </p>
      <Range name="기록 시점" value={i} min={0} max={days.length - 1} onChange={step} format={(v) => days[v] + "일"} />
      <Metrics
        items={
          test
            ? [
                ["누적 소비량", tiny(exact), "µmol"],
                ["시작부터 소비", tiny(active[0]), "µmol"],
                ["시작 이후", tiny(exact - active[0]), "µmol"],
              ]
            : [
                ["앞방 산소량", tiny(now.o), "µmol"],
                ["공기 포화량 대비", oxygen(now.o)],
                ["후면 오일과 통로", tiny(now.b), "µmol"],
              ]
        }
      />
      <p aria-live="polite" className={s.note}>
        {test ? (
          "저장량이 0이어도 시간이 지나는 동안 들어오는 산소는 계속 소비됩니다. 실제 금속 표면의 반응 속도는 반영하지 않은 공급량 비교입니다."
        ) : (
          <>
            현재 뒷방 기체는 <b>{F(now.v, 3)} kPa</b>이고, 앞방 오일에 녹은 산소와 질소를 같은 비율로 유지할 기체의 합산
            분압은 <b>{F(now.g, 3)} kPa</b>입니다.{" "}
            {now.g > now.v + 0.001
              ? "중앙 액압보다 커 기포가 자랄 여지가 있습니다."
              : "이 시점의 값만으로 하루 내내 기포가 없다고 판단할 수는 없습니다."}
          </>
        )}
      </p>
      <details>
        <summary>네 후보의 {days[i]}일 값과 1년 값</summary>
        <Grid
          heads={["후면 구조", "선택한 날 · µmol", "365일 · µmol"]}
          rows={lines.map((d) => [kinds[d.id], tiny(d.values[i]), tiny(d.values[6])])}
        />
      </details>
    </div>
  );
}

function CoilPlan({ count, r }: { count: number; r: number }) {
  const arc = (a: number, d: number) => [
    +(56 + d * Math.cos((a * Math.PI) / 180)).toFixed(5),
    +(58 + d * Math.sin((a * Math.PI) / 180)).toFixed(5),
  ];
  return (
    <svg
      className={s.plot}
      viewBox="0 0 500 225"
      role="img"
      aria-label="가운데를 피해 구멍을 낸 뒤판과 최대 세 층에 걸쳐 330도씩 이어지는 통로"
    >
      <g transform="translate(8 23)">
        <rect x="0" y="23" width="112" height="70" fill="#1c3442" rx="4" stroke="#788a97" strokeWidth="3" />
        <rect x="9.3" y="34" width="93.4" height="48" stroke={cool} fill="none" />
        <ellipse cx="56" cy="58" rx="9.34" ry="10.65" fill={fog} />
        <path d="M56 34V82M9 58H103" stroke={metal} strokeDasharray="3 4" />
        <circle cx="84" cy="58" r={r * 4.67} fill={warm} stroke={warm} strokeWidth="1.6" />
        <text x="56" y="140" textAnchor="middle">
          뒤판
        </text>
        <text x="56" y="172" textAnchor="middle" data-color="hot">
          x = 6 mm
        </text>
      </g>
      {[0, 1, 2].map((i) => {
        const a = arc(-30 * i, 40),
          b = arc(-30 * i + 330, 40);
        const on = i < count;
        return (
          <g transform={`translate(${131 + i * 121} 23)`} key={i} opacity={on ? 1 : 0.25}>
            <circle cx="56" cy="58" r="55" stroke={fog} fill="#1e2b36" />
            <circle cx="56" cy="58" r="40" stroke="#607582" fill="none" strokeDasharray="4 6" />
            <path
              d={`M${a.join(" ")} A40 40 0 1 1 ${b.join(" ")}`}
              strokeWidth={Math.max(2, 13.333 * r)}
              strokeLinecap="round"
              stroke={cool}
              fill="none"
            />
            <circle cx={a[0]} cy={a[1]} r={4} fill={warm} />
            <circle cx={b[0]} cy={b[1]} r={4} stroke={cool} fill="#111921" />
            <text x="56" y="63" textAnchor="middle">
              330°
            </text>
            <text x="56" y="140" textAnchor="middle">
              {i + 1}층
            </text>
            <text x="56" y="172" textAnchor="middle">
              {on ? (i + 1 === count ? "막 쪽으로" : "다음 층으로") : "사용 안 함"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Coils() {
  const [r, set] = useState(0.6),
    [turns, fold] = useState("2"),
    [amp, change] = useState("5"),
    [slope, rate] = useState(1);
  const p = coil(+turns, r, +amp);
  const stroke = +amp ? 23.16132493 : 0;
  const radii = Array.from(new Set(book.coils.map((k) => k.R)));
  const all = radii.map((v) => coil(+turns, v, +amp));
  const max = Math.max(...all.map((k) => k.at30));
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>원판을 포개어 통로 늘리기</b>
        <span>FEP 8 mm · 외부 공기</span>
      </div>
      <div className={s.two}>
        <Choice
          name="통로 층수"
          options={{ 0: "직선 구멍", 1: "원판 한 층", 2: "두 층", 3: "세 층" }}
          value={turns}
          onChange={fold}
        />
        <Choice name="하루 온도차" options={thermal} value={amp} onChange={change} />
      </div>
      <CoilPlan count={+turns} r={r} />
      <p className={s.small}>
        왼쪽은 관찰창을 정면에서 본 뒤판입니다. 주황색 입구에서 시작해 빈 원으로 나옵니다. 각 층의 끝점 바로 뒤가 다음
        층의 입구입니다. 원판은 크게 확대했습니다.
      </p>
      <Range
        name="원형 구멍의 반지름"
        min={0}
        max={radii.length - 1}
        value={radii.indexOf(r)}
        onChange={(i) => set(radii[i])}
        format={(i) => F(radii[i])}
        unit="mm"
      />
      <Metrics
        items={[
          ["통로 길이", F(p.L), "mm"],
          ["통로 안 오일", F(p.oil), "µL"],
          ["한 번 밀린 비율", F((100 * stroke) / p.oil, 0), "%"],
        ]}
      />
      <p className={s.note}>
        {+amp
          ? "20°C에서 30°C까지 앞방에서 약 23.2 µL가 밀려납니다. " +
            (stroke > p.oil
              ? "한 번에 통로 부피를 넘기 때문에 오일이 반대편까지 건너갈 수 있습니다."
              : "평균 이동 거리는 통로 길이보다 짧습니다. 통로에 남은 구간에서는 확산과 유속 차이에 의한 섞임이 중요해집니다.")
          : "이 계산에서는 온도 변화로 밀어내는 오일이 없습니다. 산소가 퍼지는 길과 넓이가 관건입니다."}
      </p>
      <svg viewBox="0 0 512 240" className={s.plot} role="img" aria-label="통로 반지름별 30일째 앞방 산소량 비교">
        <text x="20" y="24">
          30일째 앞방 산소량 · µmol
        </text>
        {all.map((a, i) => {
          const w = i * 68 + 52,
            high = (a.at30 / max) * 120;
          return (
            <g key={a.R}>
              <rect x={w - 18} y={183 - high} width="36" height={high} fill={a.R === r ? cool : "#455e72"} rx="2" />
              <text x={w} y={174 - high} data-color={a.R === r ? "cold" : "none"} textAnchor="middle">
                {F(a.at30, 3)}
              </text>
              <text x={w} y="202" textAnchor="middle">
                {F(a.R)}
              </text>
            </g>
          );
        })}
        <text x="255" y="229" textAnchor="middle">
          통로 반지름 · mm
        </text>
      </svg>
      <Range
        name="압력 시험용 온도 변화율"
        min={0.05}
        max={2}
        value={slope}
        step={0.05}
        onChange={rate}
        unit="°C/분"
        format={(v) => F(v)}
      />
      <Metrics
        items={[
          ["30일 뒤", F(p.at30, 3), "µmol"],
          ["365일 뒤", F(p.at365, 3), "µmol"],
          ["추가 차압", F(((p.tube + p.ends) * slope) / 1000, 3), "kPa"],
        ]}
      />
      <p className={s.note}>
        위 압력은 온도가 일정한 속도로 변할 때 하루 주기와 별도로 계산합니다. 관 안에서 {F(p.tube * slope, 1)} Pa,
        입구와 출구에서 {F(p.ends * slope, 1)} Pa이 더 필요합니다. 분당 온도 변화를 바꾸면 압력만 변합니다.
      </p>
    </div>
  );
}

export function Quality() {
  const [u, set] = useState<Budget>(defaults);
  const [percent, start] = useState(0),
    [head, seal] = useState("air");
  const edit = (v: Partial<Budget>) => set({ ...u, ...v });
  const { chosen, permitted, pass, options } = choose(u);
  const cap = limits(head, percent / 100);
  const ranks = [1, 2, 3].slice(0, u.depth).map((t) => permitted.find((q) => q.t === t));
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>공차와 누설을 고려한 통로 선택</b>
        <span>공기 포화량의 5% 이내</span>
      </div>
      <Choice
        name="시작 산소와 앞방 틈"
        value={String(u.fill)}
        options={{
          0: "공기에 노출 · 처음 0% · 틈 없음",
          1: "공기에 노출 · 처음 1% · 틈 0.2",
          2: "산소 10 ppm으로 밀봉 · 처음 1% · 틈 0.2",
        }}
        onChange={(v) => edit({ fill: +v })}
      />
      <div className={s.two}>
        <Choice
          name="허용 가능한 판 두께"
          value={String(u.depth)}
          options={{ 1: "2.5 mm · 1층까지", 2: "5 mm · 2층까지", 3: "7.5 mm · 3층까지" }}
          onChange={(v) => edit({ depth: +v })}
        />
        <Choice
          name="검토 기간"
          value={u.year ? "1" : "0"}
          options={{ 0: "30일", 1: "365일" }}
          onChange={(v) => edit({ year: v === "1" })}
        />
        <Choice
          name="반지름 가공 오차"
          options={{ 0: "정확히 가공", 1: "공칭과 ±0.025 mm" }}
          value={u.tolerance ? "1" : "0"}
          onChange={(v) => edit({ tolerance: v === "1" })}
        />
        <Choice
          name="하루 온도 진폭 상한"
          value={String(u.ambient)}
          options={unit(sweep.swing, "°C")}
          onChange={(v) => edit({ ambient: +v })}
        />
        <Choice
          name="확산계수 · 10⁻⁹ m²/s"
          value={String(u.d)}
          options={{ 0: "네 가지 모두", ...unit(sweep.D) }}
          onChange={(v) => edit({ d: +v })}
        />
        <Choice
          name="분당 변화율 시험"
          value={String(u.speed)}
          options={unit([0.05, 0.25, 0.5, 1, 1.5, 2], " °C/분")}
          onChange={(v) => edit({ speed: +v })}
        />
      </div>
      <Range
        name="통로 차압 한도"
        value={u.pressure}
        min={100}
        max={5000}
        step={50}
        onChange={(v) => edit({ pressure: v })}
        unit="Pa"
      />
      <div className="picks">
        <button onClick={() => set(defaults)}>두 층으로 복원</button>
        <button onClick={() => set({ ...defaults, depth: 3 })}>세 층 허용</button>
        <button onClick={() => set({ ...defaults, depth: 3, fill: 1 })}>잔류와 누설 추가</button>
        <button onClick={() => set({ ...defaults, depth: 3, fill: 2 })}>뒷방 밀봉</button>
      </div>
      <Metrics
        items={[
          ["비교한 형상", options.length, "개"],
          ["압력 이내", permitted.length, "개"],
          ["두 조건 충족", pass, "개"],
        ]}
      />
      {chosen ? (
        <p className={s.note} aria-live="polite">
          <b className={chosen.ok ? s.good : s.key}>
            {chosen.ok ? "두 조건을 통과한 후보" : "압력 이내에서 가장 가깝지만 산소 초과"} · {chosen.t}층, 반지름{" "}
            {F(chosen.r, 3)} mm
          </b>
          . 이 형상에 대해 계산한 {chosen.size}조건 중 앞방 산소량은 {F(chosen.low, 4)}~{F(chosen.high, 4)} µmol입니다.
          가장 큰 값은 반지름 {F(chosen.R, 3)} mm, 온도 ±{chosen.amp}°C, 확산계수 {chosen.D} × 10⁻⁹ m²/s에서 나왔습니다.
          최대 추가 차압은 {F(chosen.cost, 0)} Pa입니다.
        </p>
      ) : (
        <p role="status" className={s.note}>
          계산한 모든 통로가 차압 한도를 넘습니다. 압력 조건과 통로 길이를 다시 살펴보세요.
        </p>
      )}
      <Grid
        heads={["층수", "선택 반지름 mm", "최대 산소 µmol", "최대 Pa"]}
        rows={ranks.map((v, i) => [i + 1, v ? F(v.r, 3) : "—", v ? F(v.high, 4) : "—", v ? F(v.cost, 0) : "—"])}
      />
      <p className={s.small}>
        층별로 차압 한도 내에서 산소가 가장 적게 들어오는 형상입니다. ‘틈 0.2’는 표준 상태에서 하루·기압당 0.2 µL가
        통과하는 앞방 접합부를 뜻합니다. 이동량과 차압은 따로 최댓값을 구합니다.
      </p>
      <details>
        <summary>고정한 두 층 시료에서 접합부가 버틸 한도</summary>
        <p className={s.note}>
          위 선택과 독립적으로 2층, 반지름 0.60 mm, 하루 ±5°C, 확산계수 2 × 10⁻⁹ m²/s를 고정합니다. 30일에 0.32537 µmol
          이내로 남으려면 접합부가 얼마나 치밀해야 할까요?
        </p>
        <Choice
          name="누설 한도를 볼 뒷방"
          value={head}
          options={{ air: "외부 공기", sealed: "산소 10 ppm으로 밀봉" }}
          onChange={seal}
        />
        <Range name="공기 포화량 대비 시작량" min={0} max={5} value={percent} onChange={start} unit="%" />
        <Metrics
          items={[
            ["틈이 없을 때", F(cap.atZero, 5), "µmol"],
            ["시작량 상한", F(100 * cap.wetLimit, 3), "%"],
            ["허용 전달계수", cap.feasible ? F(cap.maxLeak, 4) : "불가"],
          ]}
        />
        <p className={s.note}>
          {cap.feasible
            ? "전달계수 단위는 µL(STP)/(일·atm)입니다. 표준 상태는 0°C, 1기압을 사용합니다."
            : "틈을 완전히 닫아도 기준을 넘습니다. 처음 오일에 있던 산소부터 줄여야 합니다."}
        </p>
      </details>
    </div>
  );
}
