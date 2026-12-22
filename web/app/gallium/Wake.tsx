"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../study/Controls";
import s from "../study/study.module.css";
import profiles from "./profiles.json";
import grid from "./wake3d.json";
import tracks from "./tracks.json";
import { cellFootprint, residue, chargeBudget } from "./model";

const pressures = [5, 10, 20, 40, 80, 160, 320, 760];
const options = { clear: "깨끗한 바닥", half: "금속막 50%", heavy: "금속막 75%", film: "절연층 0.1 mm" };
const shapes = profiles.shapes[1];
const X = (x: number) => 444 + 56 * x;
const Z = (z: number) => 252 - 56 * z;
function linePath(line: number[][]) {
  return "M" + line.map(([x, z]) => X(x).toFixed(2) + "," + Z(z).toFixed(2)).join("L");
}
export function Wake() {
  const [key, choose] = useState<keyof typeof options>("clear"),
    [p, set] = useState(3),
    [gamma, change] = useState(0.03);
  const [charge, setCharge] = useState(10),
    [power, setR] = useState(2.5),
    [c, setC] = useState(1),
    [time, setTime] = useState(100),
    [pct, setPct] = useState(100);
  const m = grid[key];
  const row = m.rows.find((r) => r.torr === pressures[p] && r.gamma === gamma);
  const left = -shapes.width / 2 - 4;
  const exposed = 4 * (1 - m.covered);
  const { tau, remaining } = residue(10 ** power, c, time);
  const available = (charge * remaining * pct) / 100;
  const target = row?.threshold;
  const required = chargeBudget(target ?? 0, pct / 100, remaining);
  return (
    <div className={s.plot}>
      <h3>방울과 자국 사이의 전자 경로</h3>
      <div className="picks">
        {Object.entries(options).map(([k, label]) => (
          <button key={k} aria-pressed={key === k} onClick={() => choose(k as keyof typeof options)}>
            {label}
          </button>
        ))}
      </div>
      <div className={s.plate}>
        <svg
          viewBox="0 0 648 336"
          role="img"
          aria-label="방울이 지나간 절연면의 음전하와 방울을 잇는 전기장 경로의 중앙 단면"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <path key={i} d={"M0 " + Z(i) + "H648"} stroke="#212c37" strokeDasharray="4 5" />
          ))}
          <rect y={252} width={648} height={56} fill="#182a35" />
          {m.film > 0 && <rect y="252" width="648" height="5.6" fill="#82a9b0" />}
          <path
            d={cellFootprint(shapes.points, 444, 252, 56)}
            fill="#435866"
            stroke="#bcd3df"
            strokeWidth="1.6"
          />
          {m.lines.map((line, i) => (
            <path d={linePath(line)} key={i} stroke="#72cced" opacity=".55" fill="none" strokeWidth="1.25" />
          ))}
          {row && <path d={linePath(m.lines[row.ray])} stroke="#ff9851" strokeWidth="3.3" fill="none" />}
          <path d={"M" + X(left) + " 252h" + 56 * exposed} stroke="#81d9fd" strokeWidth="6" />
          {m.covered > 0 && (
            <path
              d={"M" + X(left + exposed) + " 250h" + 56 * 4 * m.covered}
              stroke="#ccd3de"
              strokeWidth="7"
            />
          )}
          {Array.from({ length: 8 }, (_, i) => (
            <text key={i} x={X(left + 0.25 + 0.5 * i)} y="278" fontSize="20" textAnchor="middle">
              {0.5 * i < exposed ? "−" : "·"}
            </text>
          ))}
          <text x="446" y="151" textAnchor="middle" fontSize="21">
            합금 +Q
          </text>
          <text x="446" y="181" textAnchor="middle" fontSize="17">
            이동 →
          </text>
          <text x="35" y="43" fontSize="19">
            Ne · {pressures[p]} Torr
          </text>
          <text x="593" y="285" textAnchor="end" fontSize="18">
            유리 바닥
          </text>
          <text x="186" y="301" textAnchor="middle" fontSize="16">
            자국 4 mm
          </text>
          <path d="M534 319H590" stroke="#ddd" strokeWidth="2" />
          <text x="518" y="326" textAnchor="end" fontSize="15">
            1 mm
          </text>
        </svg>
      </div>
      <div className={s.legend}>
        <span>
          <i style={{ background: "#86d5f3" }} />
          남은 전하와 경로
        </span>
        <span>
          <i style={{ background: "#ff9551" }} />
          계산상 먼저 조건에 도달
        </span>
        <span>
          <i style={{ background: "#ccd3de" }} />
          연결된 금속막
        </span>
      </div>
      <div className={s.panes}>
        <Range
          name="네온 압력"
          min={0}
          max={7}
          value={p}
          onChange={set}
          format={(v) => pressures[v] + " Torr"}
        />
        <Choice
          name="가정한 2차 방출 계수 γ"
          value={String(gamma)}
          options={{ "0.01": "0.01", "0.03": "0.03", "0.1": "0.10" }}
          onChange={(v) => change(+v)}
        />
      </div>
      {row ? (
        <>
          <Metrics
            items={[
              ["필요 잔류 밀도", row.threshold.toFixed(2), "µC/m²"],
              ["노출 면적", m.area.toFixed(1), "mm²"],
              ["그 위의 총전하", (m.area * row.threshold).toFixed(1), "pC"],
              ["계산한 전위차", row.volts.toFixed(0), "V"],
            ]}
          />
          <p className={s.quiet}>
            3차원 전기장의 중앙 단면에서 {m.n}개 경로가 방울에 닿았습니다. 선택한 경로의 계산 길이는{" "}
            {row.length.toFixed(2)} mm, 적분값은 {row.integral.toFixed(2)}, 전기장을 기체 입자 밀도로 나눈
            값은 {row.tdMin.toFixed(0)}~{row.tdMax.toFixed(0)} Td입니다. 끝에서 해석하지 못한 전위차 비중은{" "}
            {(row.missing * 100).toFixed(1)}%입니다.
          </p>
        </>
      ) : (
        <p className={s.warn}>기체 계수의 유효 범위에서 통과한 경로를 찾지 못했습니다.</p>
      )}
      <h3>전하를 얼마나 오래 붙잡아야 할까</h3>
      <div className={s.panes}>
        <Range
          name="처음 접촉한 곳의 밀도"
          min={0}
          max={100}
          step={0.5}
          value={charge}
          onChange={setCharge}
          unit="µC/m²"
        />
        <Range
          name="노출부 중 실제 접촉률"
          min={5}
          max={100}
          step={5}
          value={pct}
          onChange={setPct}
          unit="%"
        />
        <Range
          name="누설 저항"
          min={0}
          max={5}
          step={0.05}
          value={power}
          onChange={setR}
          format={(v) => (10 ** v).toLocaleString("ko-KR", { maximumFractionDigits: 1 }) + " GΩ"}
        />
        <Range name="등가 전기용량" min={0.1} max={10} step={0.1} value={c} onChange={setC} unit="pF" />
        <Range
          name="분리 후 지난 시간"
          min={0}
          max={1000}
          step={5}
          value={time}
          onChange={setTime}
          unit="ms"
        />
      </div>
      <Metrics
        items={[
          ["남은 평균 밀도", available.toFixed(2), "µC/m²"],
          ["잔존 비율", (remaining * 100).toFixed(1), "%"],
          ["시정수", tau.toLocaleString("ko-KR", { maximumFractionDigits: 1 }), "ms"],
        ]}
      />
      {row && (
        <p className={s.status}>
          {available >= row.threshold
            ? "선택한 모형에서 이온화 기준에 도달합니다."
            : "선택한 모형에서 이온화 기준에 못 미칩니다."}{" "}
          같은 조건에서 필요한 초기 국소 밀도는{" "}
          {required !== null && required <= 1e5
            ? required.toFixed(2) + " µC/m²입니다."
            : "표시 범위를 벗어납니다."}{" "}
          실제 대전과 눈에 보이는 발광은 별도의 측정 대상입니다.
        </p>
      )}
      <p className={s.quiet}>
        맨 위의 면적은 금속막이 덮지 않은 부분입니다. 접촉률 슬라이더는 그 안에서 미세 홈 때문에 실제로 닿는
        비율만 바꿉니다. 처음 전하가 공간적으로 고르게 남고 한 번에 만들어져 같은 속도로 빠진다는 근사입니다.
        위의 방전값을 입력한 재료의 실측값으로 해석하지 마세요.
      </p>
    </div>
  );
}
const cases = {
  clear: "깨끗한 표면",
  dark: "절반에 전하만 없음",
  island: "절반에 떨어진 금속 조각",
  bridge: "같은 조각을 방울에 연결",
  half: "금속막 50%",
  heavy: "금속막 75%",
  film: "같은 방울과 0.1 mm 절연층",
  af: "AF의 방울 모양만 적용",
  afFilm: "AF 모양과 얇은 절연층",
  gradient: "가까운 자국에 전하 집중",
  reverse: "먼 자국에 전하 집중",
  short: "짧은 자국 2 mm",
  long: "긴 자국 6 mm",
  light: "작은 방울 0.25 g",
  heavyDrop: "큰 방울 1 g",
  lowPerm: "바닥 상대유전율 3.8",
  highPerm: "바닥 상대유전율 7.5",
  fine: "세밀한 격자 0.125 mm",
  far: "넓은 경계",
  coarse: "거친 격자 0.25 mm",
};
export function SurfaceTest() {
  const [key, choose] = useState<keyof typeof cases>("island");
  const [p, set] = useState("40");
  const d = tracks[key];
  const r = d.rows.find((a) => a.torr === +p);
  const ref = tracks.clear.rows.find((a) => a.torr === +p)!;
  return (
    <div className={s.plot}>
      <h3>중앙에서 벗어난 경로도 같은가</h3>
      <div className={s.panes}>
        <Choice
          name="비교 조건"
          value={key}
          options={cases}
          onChange={(v) => choose(v as keyof typeof cases)}
        />
        <Choice
          name="네온 압력"
          value={p}
          options={{ "20": "20 Torr", "40": "40 Torr", "80": "80 Torr" }}
          onChange={set}
        />
      </div>
      {r ? (
        <>
          <Metrics
            items={[
              ["필요 평균 밀도", r.threshold.toFixed(2), "µC/m²"],
              ["총전하", r.pC.toFixed(1), "pC"],
              ["저장 에너지", r.stored_nJ.toFixed(2), "nJ"],
            ]}
          />
          <p>
            같은 압력의 깨끗한 바닥과 비교하면 필요한 밀도는 {(r.threshold / ref.threshold).toFixed(2)}
            배입니다. 전하 분포에서 가장 높은 밀도는 평균의 {d.factor.toFixed(2)}배입니다.
          </p>
          <p className={s.quiet}>
            시작점 {d.seeds}개 중 방울에 닿은 경로 {d.hits}개, 독립된 금속 조각에 닿은 경로 {d.islandHits}개,
            이온화 조건과 수치 기준을 만족한 경로 {r.accepted}개입니다. γ = 0.03입니다. 에너지는 이때 전기장
            전체에 저장된 값입니다. 그중 빛이 되는 비율은 이 계산에서 정하지 않습니다.
          </p>
        </>
      ) : (
        <p>검토 범위에서 유효한 경로가 없습니다.</p>
      )}
    </div>
  );
}
