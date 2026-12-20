"use client";
import { useId, useState } from "react";
import e from "./evidence.json";
import field from "./field.json";
import sweep from "./sweep.json";
import { lightBudget, capacitive, Gas, mean, strike } from "./model";
import { Grid, Download, Figure } from "./ui";

export function Range({
  name,
  unit,
  value,
  update,
  min,
  max,
  step = 1,
}: {
  name: string;
  unit: string;
  value: number;
  update: (n: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>
        {name}
        <output>
          {value.toLocaleString("ko-KR")} {unit}
        </output>
      </label>
      <input
        type="range"
        id={id}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(ev) => update(Number(ev.target.value))}
      />
    </>
  );
}
export function Picks({ items, index, set }: { items: string[]; index: number; set: (i: number) => void }) {
  return (
    <div className="picks">
      {items.map((item, i) => (
        <button key={item} aria-pressed={i === index} onClick={() => set(i)}>
          {item}
        </button>
      ))}
    </div>
  );
}
export function Routing() {
  const [mode, set] = useState(3);
  const route = [e.original, e.optimized, e.free, e.split][mode],
    rev = mode === 3 ? "r2" : "r1";
  const order =
    mode === 3
      ? ["0", "1", "A1", "2", "3", "4", "5", "6", "7", "8", "A2", "9"]
      : ["A", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  const [angle, rotate] = useState(22);
  const rad = (angle * Math.PI) / 180;
  const project = (x: number, y: number, z: number) => [
    175 + (x * Math.sin(rad) + y * Math.cos(rad)) * 17,
    54 + (20 - z) * 14 + (x * Math.cos(rad) - y * Math.sin(rad)) * 3,
  ];
  return (
    <div className="instrument">
      <Picks items={["초기 CAD", "양극 고정", "R1 · 전면", "R2 · 분할"]} index={mode} set={set} />
      <div className="pair">
        <div>
          <div className="big">{route.clearance.toFixed(3)} mm</div>
          <span className="state">리드선 표면 최소 간격</span>
          <p>
            {
              [
                "음극 리드 6쌍이 겹칩니다. 붉은 선은 이 중 하나 이상에 속합니다.",
                "음극만 바꾸면 최선의 경우에도 약 30 μm만 남습니다. 작은 조립 오차로 접촉할 수 있습니다.",
                "양극을 8번으로 옮기고 9번을 비웁니다. 망은 앞에 한 장입니다.",
                "망 두 장을 각각 10번과 2번에 연결합니다. 선이 망 아래에서 갈라지도록 분기점을 3 mm 내렸습니다.",
              ][mode]
            }
          </p>
        </div>
        <svg viewBox="0 0 350 288" role="img" aria-label="리드 배선 투영도">
          {route.pins.map((pin, i) => {
            const [x, y] = project(0, (i - 5.5) * 1.5, mode === 3 ? 17 : 20);
            const [u, v] = project(
              3.75 * Math.cos((pin * Math.PI) / 6),
              3.75 * Math.sin((pin * Math.PI) / 6),
              7.5,
            );
            const c = route.collisions.some(([, a, b]) => a === i - 1 || b === i - 1)
              ? "#ff504a"
              : order[i].startsWith("A")
                ? "#ff883e"
                : "#a6b8cf";
            return (
              <g key={pin} fill={c}>
                <path d={`M${x} ${y - 16}V${y}L${u} ${v}`} fill="none" stroke={c} strokeWidth="3" />
                <circle cx={u} cy={v} r="4" />
                <text x={x} y={y - 25} textAnchor="middle" fontSize="12">
                  {order[i]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <Range name="배선도 회전" unit="°" min={-65} max={65} value={angle} update={rotate} />
      <div className="gridwrap">
        <table>
          <tbody>
            <tr>
              <td>전극</td>
              {order.map((x) => (
                <td key={x}>{x}</td>
              ))}
            </tr>
            <tr>
              <td>핀 번호</td>
              {route.pins.map((x) => (
                <td key={x}>{x}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="hint">
        위에서 본 핀 원의 +X가 0번, 반시계 방향으로 30°씩 증가합니다. 화면에서 겹쳐 보여도 깊이가 다를 수
        있습니다.
      </p>
      {mode >= 2 && (
        <>
          <figure>
            <Figure name={mode === 3 ? "split-8-49" : "insert-8-49"} alt={rev + " 전극 묶음"} />
            <figcaption>
              {rev.toUpperCase()} · STEP을 다시 읽어 만든 형상입니다. 유리관, 지지대, 밀봉부는 빠져 있습니다.
            </figcaption>
          </figure>
          <div className="actions">
            {["step", "stl", "csv"].map((ext) => (
              <Download key={ext} file={"electrodes-" + rev + "." + ext}>
                {rev.toUpperCase()} {ext.toUpperCase()}
              </Download>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function Stack() {
  const [i, set] = useState(6);
  const s = e.screens[i],
    f = field[i];
  const [limit, setLimit] = useState(1);
  const filtered = sweep.filter((x) => x.meanScreens <= limit);
  return (
    <div className="instrument">
      <Picks
        items={e.screens.map((s, k) => ["전면", "양끝", "가운데", "2·8", "2·7", "1·5·9", "2·9", "1·8"][k])}
        index={i}
        set={set}
      />
      <div className="pair">
        <div>
          <span className="state">가장 약한 결합 / 가장 강한 결합</span>
          <span className="big">{(Math.min(...f.flux) / Math.max(...f.flux)).toFixed(3)}</span>
        </div>
        <div>
          <span className="state">평균 앞쪽 망 개수</span>
          <span className="big">{mean(s.screenCount).toFixed(1)} 장</span>
        </div>
      </div>
      <svg viewBox="0 0 500 185" aria-label="각 숫자와 양극 사이의 정전 결합, 앞에서 뒤 순서" role="img">
        {f.flux.map((q, j) => (
          <g key={j}>
            <rect x={13 + j * 48} y={141 - q * 44} width={34} height={q * 44} rx="2" fill="#e97640" />
            <text x={30 + j * 48} y={132 - q * 44} textAnchor="middle" fontSize="12" fill="#d9d9d9">
              {q.toFixed(2)}
            </text>
            <text x={30 + j * 48} y="164" textAnchor="middle" fill="#eee" fontSize="14">
              {j}
            </text>
          </g>
        ))}
        {s.locations.map((x) => (
          <path key={x} d={`M${6 + x * 48} 20v125`} stroke="#adafff" strokeDasharray="4 3" strokeWidth="2" />
        ))}
      </svg>
      <p className="hint">
        앞 → 뒤 · 주황 막대는 단위 길이당 정전용량을 기체 유전율로 나눈 값입니다. 점선은 망의 위치입니다.
      </p>
      <Grid
        heads={["평면 근사", "계산값"]}
        rows={[
          ["가장 먼 숫자", Math.max(...s.distance) + " mm"],
          ["첫 층부터 끝 층까지", s.stack + " mm"],
          ["15 Torr에서 최악 조건", s.fixed.toFixed(1) + " V"],
          ["압력을 바꿔 본 최솟값", s.peak.toFixed(1) + " V @ " + s.pressure + " Torr"],
          ["격자 간격을 절반으로 줄였을 때 최대 차이", (f.sensitivity * 100).toFixed(2) + " %"],
        ]}
      />
      <details>
        <summary>망의 가림을 제한하고 66가지 배치 다시 고르기</summary>
        <p>
          평균 망 개수는 각 숫자 앞에 있는 망의 수를 평균한 값입니다. 실제 투과율은 망의 개구율, 정렬과
          시야각에 따라 달라집니다.
        </p>
        <Range
          name="평균 앞쪽 망 개수 상한"
          min={0}
          max={2}
          step={0.1}
          value={limit}
          update={setLimit}
          unit="장"
        />
        <p>조건을 만족한 {filtered.length}개 중 결합 비율 상위 후보입니다. 0은 맨 앞, 10은 맨 뒤입니다.</p>
        <Grid
          heads={["망 위치", "결합 비율", "평균 망"]}
          rows={filtered.slice(0, 5).map((x) => [x.locations.join(" · "), x.ratio.toFixed(3), x.meanScreens])}
        />
        <p className="hint">
          순위는 0.10 mm 격자 기준입니다. 위 막대는 0.05 mm 격자입니다. 작은 차이로 우열을 단정하기
          어렵습니다.
        </p>
      </details>
    </div>
  );
}
export function Paschen() {
  const gases = Object.keys(e.gases) as Gas[];
  const [i, set] = useState(0),
    [pd, setPD] = useState(1.55);
  const gas = gases[i],
    d = e.gases[gas],
    lo = d.raw[0][0],
    hi = 100;
  const x = (p: number) => Number((49 + (482 * Math.log(p / lo)) / Math.log(hi / lo)).toFixed(4));
  const y = (v: number) => Number((235 - v * 0.195).toFixed(4));
  const v = strike(gas, pd)!;
  const points = Array.from({ length: 180 }, (_, k) => lo * (hi / lo) ** (k / 179)).map((p) => [
    x(p),
    y(strike(gas, Math.min(p, hi))!),
  ]);
  return (
    <div className="instrument">
      <Picks
        items={["네온 Ne", "아르곤 Ar", "헬륨 He"]}
        index={i}
        set={(n) => {
          set(n);
          setPD(Number(e.gases[gases[n]].pd.toFixed(2)));
        }}
      />
      <div className="big">{v.toFixed(1)} V</div>
      <svg viewBox="0 0 560 280" role="img" aria-label="표 보간값과 외부 실험점">
        {[0, 250, 500, 750, 1000].map((t) => (
          <g key={t}>
            <path d={`M48 ${y(t)}h485`} stroke="#34363b" />
            <text x={38} y={y(t) + 4} fill="#bbb" textAnchor="end" fontSize="12">
              {t}
            </text>
          </g>
        ))}
        {[lo, 2, 5, 10, 25, 50, 100].map((t) => (
          <text key={t} x={x(t)} y={259} fontSize="12" textAnchor="middle" fill="#bbbbbb">
            {t}
          </text>
        ))}
        <polyline points={points.join(" ")} stroke="#ff803e" fill="none" strokeWidth="2" />
        {d.raw.map(([p, v]) => (
          <circle key={p} cx={x(p)} cy={y(v)} r="3.2" fill="#ff8748" />
        ))}
        {i === 1 &&
          e.external.map((r) => <circle key={r.pd} cx={x(r.pd)} cy={y(r.observed)} fill="#9ba6ff" r="4" />)}
        <path d={`M${x(pd)} 20V235`} stroke="#ddd" strokeDasharray="3 5" />
        <circle cx={x(pd)} cy={y(v)} r="6" fill="white" />
      </svg>
      <Range name="압력 × 간격" unit="Torr·cm" min={lo} max={hi} step={0.01} value={pd} update={setPD} />
      <p className="hint">
        세로축 V · 가로축 로그 척도 · 주황색은 저장소의 표와 보간선입니다. 아르곤의 보라색 점은 2026년 연구의
        별도 장치입니다.
      </p>
      <Grid
        heads={["계산 대상", "기존 해석식", "표 보간"]}
        rows={[
          ["최소 전압", d.oldVoltage.toFixed(1) + " V", d.minimum.toFixed(1) + " V"],
          ["최소점 p·d", d.oldPD.toFixed(3), d.pd.toFixed(3)],
          ["기존 최소점에서", d.oldVoltage.toFixed(1) + " V", d.reevaluated.toFixed(1) + " V"],
        ]}
      />
    </div>
  );
}
export function Charge() {
  const [area, a] = useState(300),
    [wall, w] = useState(1.5),
    [gap, g] = useState(8),
    [cp, c] = useState(10),
    [q, u] = useState(2),
    [threshold, t] = useState(200);
  const r = capacitive(area, wall, gap, cp, q, threshold);
  return (
    <div className="instrument">
      <div className="pair">
        <div>
          <span className="state">방전 직전 가스층 전압 가정</span>
          <div className="big">{r.gas.toFixed(1)} V</div>
        </div>
        <div>
          <span className="state">가정한 문턱까지 필요한 순전하</span>
          <div className="big">{r.needed.toFixed(2)} nC</div>
        </div>
      </div>
      <p className="call">
        {r.gas >= threshold
          ? "이상 회로에서 문턱을 넘습니다. 먼저 공기 중으로 새거나, 방전 후 전압이 무너질 수 있습니다."
          : "전하가 모자랍니다. 기생 용량을 줄일 때와 면적을 늘릴 때를 비교하세요."}
      </p>
      <Range name="유효 순전하" unit="nC" min={0.1} max={10} step={0.1} value={q} update={u} />
      <Range name="기생 정전용량" unit="pF" min={1} max={50} value={cp} update={c} />
      <Range name="가정한 점화 문턱" unit="V" min={80} max={500} step={10} value={threshold} update={t} />
      <details>
        <summary>관 단면과 등가회로 바꾸기</summary>
        <Range name="겹침 면적" unit="mm²" min={50} max={900} step={10} value={area} update={a} />
        <Range name="유리 한쪽 두께" unit="mm" min={0.5} max={3} step={0.1} value={wall} update={w} />
        <Range name="가스층 두께" unit="mm" min={1} max={25} value={gap} update={g} />
      </details>
      <Grid
        heads={["등가회로", "계산값"]}
        rows={[
          ["한쪽 유리벽 Cw", r.cw.toFixed(3) + " pF"],
          ["기체 Cg", r.cg.toFixed(3) + " pF"],
          ["두 벽과 기체 직렬 Cs", r.cs.toFixed(3) + " pF"],
          ["전체 저장 에너지 상한", r.energy.toFixed(3) + " μJ"],
          ["초당 2회 같은 전하를 공급할 때", (r.energy * 2).toFixed(3) + " μW"],
        ]}
      />
      <p className="hint">
        저장 에너지는 점화 직전의 이상값입니다. 광출력으로 환산할 효율은 모릅니다. 실제로 먼저 점화했다면 계산
        전압까지 도달하지 못합니다.
      </p>
    </div>
  );
}
export function Clockwork() {
  const [source, change] = useState(0),
    [diameter, d] = useState(2.8),
    [count, n] = useState(1),
    [mass, m] = useState(20),
    [inside, f] = useState(30),
    [outside, h] = useState(60),
    [seconds, s] = useState(0.5),
    [target, t] = useState(0.1);
  const r = lightBudget(diameter, count, source ? mass : 0, source ? outside : inside, seconds, target);
  return (
    <div className="instrument">
      <Picks items={["관 안의 구리", "관 밖의 추"]} index={source} set={change} />
      <div className="pair">
        <div>
          <span className="state">한 번 내려올 때 위치 에너지</span>
          <div className="big">{r.microjoules.toFixed(1)} μJ</div>
        </div>
        <div>
          <span className="state">목표에 필요한 최소 변환율</span>
          <div className="big">{r.required.toFixed(2)}%</div>
        </div>
      </div>
      <p className="call">
        {r.required > 100
          ? "중력만으로는 목표 광속을 낼 수 없습니다."
          : "에너지 보존 한계 안입니다. 마찰 손실과 빛의 파장을 고려하면 실제로 필요한 효율은 더 높습니다."}
      </p>
      {source ? (
        <>
          <Range name="외부 추 질량" unit="g" min={1} max={60} value={mass} update={m} />
          <Range name="추의 높이 차" unit="mm" min={10} max={150} step={5} value={outside} update={h} />
        </>
      ) : (
        <>
          <Range name="구리 구 지름" unit="mm" min={1} max={4} step={0.1} value={diameter} update={d} />
          <Range name="구의 개수" unit="개" min={1} max={12} value={count} update={n} />
          <Range name="구의 높이 차" unit="mm" min={1} max={35} value={inside} update={f} />
        </>
      )}
      <Range
        name="빛을 나누어 내는 시간"
        unit="초"
        min={0.1}
        max={10}
        step={0.1}
        value={seconds}
        update={s}
      />
      <Range name="목표 평균 광속" unit="lm" min={0.01} max={0.5} step={0.01} value={target} update={t} />
      <p>
        이동 질량 {r.grams.toFixed(3)} g · 이상적인 평균 광속 상한 {r.maxLumens.toFixed(4)} lm
      </p>
      <p className="hint">
        한 번의 하강에 대해 mgh를 시간으로 나눈 뒤 683 lm/W를 곱했습니다. 외부에서 계속 흔드는 힘과 이미
        축적된 전하는 제외했습니다. 여러 구가 동시에 같은 높이만큼 내려온다는 이상화입니다. 하중 허용치나 제작
        허가를 뜻하지 않습니다.
      </p>
    </div>
  );
}
