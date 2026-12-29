"use client"

import { useState } from "react"
import volume from "../../data/fiberVolume.json"
import paths from "../../data/fiberPaths.json"
import { Range, Choices, Figures } from "../../ui"
import { number as n } from "../../paths"
import { d, series, title, taus, labelTau, supply, electric, Run, sight } from "./values"

function volts(v: number) {
  return n(v, v < 10 ? 2 : 1) + " V"
}
export function Charge() {
  const [key, change] = useState<Run>("main")
  const [q, setQ] = useState(30)
  const [s, setTime] = useState<number>(0)
  const p = electric(key, s, q)
  const chosen = volume
    .filter((m) => m.key === key && !m.reference && m.tau === s && m.far === 5)
    .sort((a, b) => b.n - a.n)[0]
  const trail = key === "main" || key === "deep820" ? d.tracks[key][taus.findIndex((a) => s === a)] : null
  const reference = electric(key, 0, q)
  const angle = chosen?.profile
  return (
    <div className="stack">
      <Choices
        label="전하를 남기는 물결"
        value={key}
        onChange={change}
        items={series}
        format={(k) => title[k]}
      />
      <div className="fTwin">
        <div className="stack">
          <div>
            <h3>경계가 물러나며 남기는 전하</h3>
            <p>
              {supply(key)} 한도와 {n(d.cases[key].hz, 2)} Hz. 갓 드러난 유리 1 m²에 남을 양으로 환산합니다.
              1 µC/m²는 1 mm²에 1 pC가 남는 양입니다.
            </p>
          </div>
          <Range
            label="처음 남는 전하의 크기"
            min={0}
            max={60}
            step={1}
            value={q}
            onChange={setQ}
            display={q + " µC/m²"}
          />
          <div>
            <h4>전하가 처음의 약 37%로 줄어드는 시간</h4>
          </div>
          <Choices
            label="표면에 남아 있는 시간"
            value={s}
            items={taus}
            onChange={setTime}
            format={labelTau}
          />
          <p>
            금속이 다시 덮은 부분은 0으로 돌립니다. 한 주기는 {n(1000 / d.cases[key].hz)} ms입니다.{" "}
            {s === 0
              ? "그때까지는 전하가 그대로 남는다고 가정했습니다."
              : "새로 노출된 곳일수록 더 많이 남습니다. 노출 후 30 ms가 지난 자리에는 " +
                n(100 * Math.exp(-0.03 / s), 2) +
                "%가 남습니다."}
          </p>
        </div>
        <div className="fPanel">
          <div className="fLabel">금속과 봉 표면의 최대 전위차</div>
          <div className="fNumber" data-result="volt">
            {volts(p.v)}
          </div>
          {trail ? (
            <svg role="img" viewBox="0 0 356 166" aria-label="한 주기 동안 유리 표면에서 가장 큰 전위차">
              {[0, 0.5, 1].map((t) => (
                <g key={t}>
                  <text x={39} textAnchor="end" y={139 - 115 * t}>
                    {n(reference.v * t, 0)}
                  </text>
                  <path stroke="#4d565f" d={"M43 " + (135 - 115 * t) + "H339"} />
                </g>
              ))}
              <path
                stroke="#8eded6"
                strokeWidth="2"
                fill="none"
                d={
                  "M" +
                  trail
                    .map((v, i) => [
                      43 + (296 * i) / (trail.length - 1),
                      135 - (115 * v * q) / (reference.v || 1),
                    ])
                    .join("L")
                }
              />
              {q !== 0 && (
                <circle
                  cx={43 + (296 * p.at) / (trail.length - 1)}
                  cy={135 - (115 * p.v) / reference.v}
                  r="4.8"
                  fill="#ffbf7b"
                />
              )}
              <text x="43" y="155">
                0
              </text>
              <text x="339" y="155" textAnchor="end">
                {n(1000 / d.cases[key].hz)} ms
              </text>
            </svg>
          ) : (
            <div className="fMini">
              {taus.map((t) => {
                const v = electric(key, t, q).v
                return (
                  <div key={t}>
                    <span>{labelTau(t)}</span>
                    <span style={{ width: (100 * v) / (reference.v || 1) + "%" }} />
                    <b>{volts(v)}</b>
                  </div>
                )
              })}
            </div>
          )}
          <div className="fLegend">
            <div>
              <span>그 시각의 전하</span>
              <b>{n(p.q, 2)} pC</b>
            </div>
            <div>
              <span>그 시각의 에너지</span>
              <b>{n(p.stored, 3)} nJ</b>
            </div>
            <div>
              <span>한 주기 중 최대 에너지</span>
              <b>{n(p.energy, 3)} nJ</b>
            </div>
          </div>
        </div>
      </div>
      {chosen ? (
        <div className="fTwin">
          <div className="fBox">
            <h3>기울어진 액면을 반영하면</h3>
            <p>
              축대칭 계산에서 전압이 가장 큰 시각을 골랐습니다. 봉 둘레를 {chosen.sectors * 2}조각으로 나눠,
              각 위치에서 봉을 따라 본 최고 전압을 표시합니다. 반대쪽 절반은 대칭입니다.
            </p>
            <div className="fRadial">
              <svg
                viewBox="0 0 170 170"
                aria-label="방향별로 본 봉 표면의 전압 크기, 0도는 코일 쪽입니다."
                role="img"
              >
                <circle cx="85" cy="85" r="51" stroke="#d6d6cd" strokeWidth="15" fill="none" />
                {angle.slice(0, -1).map((v, i) => (
                  <g key={i}>
                    {[-1, 1].map((t) => {
                      const a = (t * i * Math.PI) / chosen.sectors,
                        b = (t * (i + 1) * Math.PI) / chosen.sectors
                      const ratio =
                        (v + angle[i + 1] - 2 * chosen.cold) / (2 * (chosen.hot - chosen.cold) || 1)
                      return (
                        <path
                          key={t}
                          stroke={"hsl(" + (172 - 149 * ratio) + " 63% 40%)"}
                          strokeWidth="14"
                          d={
                            "M" +
                            (85 + 51 * Math.cos(a)) +
                            " " +
                            (85 - 51 * Math.sin(a)) +
                            " A51 51 0 0 " +
                            (t === 1 ? 0 : 1) +
                            " " +
                            (85 + 51 * Math.cos(b)) +
                            " " +
                            (85 - 51 * Math.sin(b))
                          }
                          fill="none"
                          opacity={q ? 1 : 0}
                        />
                      )
                    })}
                  </g>
                ))}
                <text x="85" y="88" textAnchor="middle">
                  유리봉
                </text>
                <text x="150" y="88">
                  0°
                </text>
                <text x="3" y="88">
                  180°
                </text>
              </svg>
              <div>
                <p>
                  <strong>
                    {volts(q * chosen.cold)} ~ {volts(q * chosen.hot)}
                  </strong>
                </p>
                <p className="fSmall">
                  낮은 쪽 청록, 높은 쪽 주황. 이 범위 안에서만 색을 나눴습니다. 0°가 코일 쪽입니다.
                </p>
              </div>
            </div>
          </div>
          <div className="stack">
            <h3>두 계산의 차이를 읽는 법</h3>
            <p>
              위 계산은 금속 표면을 축대칭으로 놓습니다. 아래에서는 유리봉 주위에 실제 계산한 물결과 둘레별
              전하를 넣어, {n(chosen.n, 0)}개 꼭짓점에서 전위를 다시 풀었습니다. 깊이와 바깥 경계를 같은
              값으로 맞춘 축대칭 대조값은 {volts(chosen.v0 * q)}입니다.
            </p>
            <p>
              두 결과가 가까워도 전하가 실제로 남는지는 별개입니다. 유전율을 3에서 10으로 바꾸면 열린 컵의
              기준 조건에서 {volts(30 * d.field.find((m) => m.eps === 3)!.peak)}에서{" "}
              {volts(30 * d.field.find((m) => m.eps === 10)!.peak)}로 내려갑니다. 전하 밀도와 유리의 성질을
              먼저 재야 합니다.
            </p>
          </div>
        </div>
      ) : (
        <p className="fSmall">입체 계산과 비교하려면 누설 없음, 100 ms, 10 ms 중 하나를 선택하세요.</p>
      )}
    </div>
  )
}

export function Trace() {
  const [key, choose] = useState<Run>("main")
  const [tau, setTau] = useState(0)
  const [gamma, select] = useState(0.01)
  const [press, setP] = useState(25)
  const curves = paths.lines.find((p) => p.key === key && p.tau === tau)!
  const { lip, sweep, focus, best } = curves
  const at = sweep.findIndex((v) => v.p === press)
  const value = sweep[at]
  const pass = Math.log1p(1 / gamma)
  const scale =
    135 / Math.max(0.5, Math.ceil(Math.max(...curves.paths.flatMap((q) => q.map((r) => r[0]))) * 2) / 4)
  const coord = ([r, h]: number[]) => [46 + (r - 0.15) * scale, 180 - h * scale]
  const x = (k: number) => 38 + (304 * Math.log(k)) / Math.log(760)
  const y = (h: number) => 178 - (h * 149) / 7.5
  // Keep the entire surface through the last line endpoint. Close vertically,
  // so a finite plotting window is not mistaken for a slope of the liquid.
  const lipPath = [[0.15, 0], ...lip].map(coord).filter(([x]) => x <= 369)
  const end = lipPath[lipPath.length - 1]
  return (
    <div className="stack">
      <Choices
        label="공기 중 경로를 볼 조건"
        value={key}
        onChange={choose}
        items={series}
        format={(k) => title[k]}
      />
      <div className="fTwin">
        <div className="fPanel">
          <div className="fLabel">봉 옆 기체의 전기력선</div>
          <svg
            role="img"
            viewBox="0 0 371 224"
            aria-label="왼쪽은 봉, 아래는 금속, 둘 사이는 공기. 곡선은 전기장의 방향을 따릅니다."
          >
            <rect x="6" y="8" width="40" height="172" fill="#555651" />
            <path d={"M" + lipPath.join("L") + "V195H6V180Z"} fill="#827f78" />
            {curves.paths.map((v, i) => (
              <path
                key={i}
                d={"M" + v.map(coord).join("L")}
                stroke="#8bccc9"
                strokeWidth="1.2"
                fill="none"
              />
            ))}
            <path d={"M" + focus.map(coord).join("L")} stroke="#ffb966" strokeWidth="2.8" fill="none" />
            <path d={"M46 204h" + scale * 0.2} stroke="white" strokeWidth="2" />
            <text x={53 + scale * 0.2} y="209">
              0.2 mm
            </text>
            <text x="26" y="42" textAnchor="middle">
              봉
            </text>
            <text x={end[0] - 7} y="188" textAnchor="end">
              금속
            </text>
            <text x="338" y="24" textAnchor="end">
              공기
            </text>
          </svg>
          <p>
            황색은 이 조건에서 증폭이 가장 크게 계산된 {best.p} Torr의 경로입니다. 봉의 경계에서{" "}
            {n(best.height, 3)} mm 위를 출발해 {n(best.dist, 3)} mm를 지나는 동안 {n(best.drop)} V가
            걸립니다. 압력만 바꿔도 전기력선의 모양은 그대로입니다.
          </p>
        </div>
        <div className="stack">
          <div>
            <h3>전하가 남는 시간</h3>
            <p>처음 남는 양은 30 µC/m²로 고정합니다.</p>
          </div>
          <Choices
            label="공기 계산의 누설 시간"
            items={[0, 0.1, 0.01]}
            value={tau}
            onChange={setTau}
            format={labelTau}
          />
          <div>
            <h4>되돌아온 이온 하나당 다음 전자 수 γ</h4>
          </div>
          <Choices
            label="공기 계산의 이차 전자 수"
            items={[0.001, 0.01, 0.03, 0.1]}
            value={gamma}
            onChange={select}
          />
          <div className="actions">
            <button type="button" className="btn quiet" onClick={() => setP(best.p)}>
              증폭이 가장 큰 {best.p} Torr
            </button>
            <button type="button" className="btn quiet" onClick={() => setP(760)}>
              대기압
            </button>
          </div>
        </div>
      </div>
      <div className="fTwin">
        <div className="stack">
          <svg
            className="fDrawing"
            role="img"
            viewBox="0 0 370 223"
            aria-label="압력에 따른 공기의 이온화 계수 적분, 점선은 세대 유지에 필요한 값"
          >
            {[0, 2, 4, 6].map((j) => (
              <g key={j}>
                <text textAnchor="end" x="27" y={y(j) + 4}>
                  {j}
                </text>
                <path d={"M38 " + y(j) + "H342"} stroke="#c6c7c0" />
              </g>
            ))}
            {[1, 4, 10, 25, 60, 160, 760].map((v) => (
              <text x={x(v)} key={v} textAnchor="middle" y="198">
                {v}
              </text>
            ))}
            <text x="342" y="218" textAnchor="end">
              Torr
            </text>
            <path d={"M38 " + y(pass) + "H342"} stroke="#57534f" strokeDasharray="4 4" />
            <path
              d={"M" + sweep.map((a) => [x(a.p), y(a.alpha)]).join("L")}
              stroke="#ac481b"
              strokeWidth="2"
              fill="none"
            />
            <path
              d={"M" + sweep.map((a) => [x(a.p), y(a.valid)]).join("L")}
              stroke="#137967"
              strokeWidth="2"
              fill="none"
            />
            <path d={"M" + x(press) + " 25V178"} stroke="currentColor" opacity=".6" />
            <circle cx={x(press)} cy={y(value.alpha)} r="4.5" fill="#ac481b" />
            <circle cx={x(press)} cy={y(value.valid)} r="3.3" fill="#137967" />
          </svg>
          <Range
            label="공기 압력"
            min={0}
            max={sweep.length - 1}
            value={at}
            onChange={(i) => setP(sweep[i].p)}
            display={press + " Torr"}
          />
        </div>
        <div className="stack">
          <Figures
            items={[
              ["최대 적분 · 갈색", n(value.alpha, 3)],
              ["범위 안의 기여 · 녹색", n(value.valid, 3)],
              ["필요한 적분 · 점선", n(pass, 3)],
              ["이상적인 이온 수", n(Math.expm1(value.alpha), 1)],
            ]}
          />
          <p data-result="trace">
            {value.alpha < pass
              ? "가장 유리한 경로도 이 기준에는 못 미칩니다."
              : value.valid < pass
                ? "식의 적용 범위 밖을 포함해야 이 경로가 기준을 넘습니다."
                : "이 경로는 식의 적용 범위 안에 있는 구간만으로도 기준을 넘습니다."}
          </p>
          <p>
            가로축은 압력의 비율에 맞춰 그렸습니다. 압력마다 64개 경로 중 전체 적분이 가장 큰 경로를 다시
            고릅니다. 녹색은 그 경로에서 식을 적용할 수 있는 부분만 합친 값입니다.
          </p>
        </div>
      </div>
    </div>
  )
}

export function Light() {
  const [key, select] = useState<Run>("deep820")
  const [tau, choose] = useState(0)
  const [eff, setE] = useState(1)
  const [dist, setD] = useState(1),
    [pupil, setP] = useState(7)
  const at = electric(key, tau, 30)
  const v = sight(at.energy, eff * 0.01, dist, pupil)
  return (
    <div className="stack">
      <Choices
        label="빛 예산에 쓸 물결"
        items={series}
        value={key}
        onChange={select}
        format={(k) => title[k]}
      />
      <Choices
        label="빛 예산에 쓸 누설 시간"
        items={taus}
        value={tau}
        onChange={choose}
        format={labelTau}
      />
      <div className="fTwin">
        <div className="stack">
          <Range
            label="저장 에너지에서 빛으로"
            value={eff}
            onChange={setE}
            display={n(eff, 2) + "%"}
            min={0}
            max={10}
            step={0.05}
          />
          <Range
            label="눈까지 거리"
            value={dist}
            onChange={setD}
            display={n(dist, 2) + " m"}
            min={0.25}
            max={3}
            step={0.05}
          />
          <Range
            label="동공 지름"
            value={pupil}
            onChange={setP}
            display={n(pupil, 1) + " mm"}
            min={2}
            max={8}
            step={0.5}
          />
          <p>
            30 µC/m²에서 한 주기의 최대 저장량 {n(at.energy, 3)} nJ를 한 번만 전부 꺼내는 가정입니다. 매
            주기 반복하면 전기 에너지로는 평균 {n(at.power, 3)} nW입니다.
          </p>
        </div>
        <div className="fPanel">
          <div className="fLabel">한 번에 동공 면적에 들어오는 510 nm 광자</div>
          <div data-result="photons" className="fNumber">
            {n(v.count, 1)} <small>개</small>
          </div>
          <div className="fLegend">
            <div>
              <span>54개에 필요한 효율</span>
              <b>{n(v.low * 100, 3)}%</b>
            </div>
            <div>
              <span>148개에 필요한 효율</span>
              <b>{n(v.high * 100, 3)}%</b>
            </div>
          </div>
          <p>
            발광점은 모든 방향으로 똑같이 빛을 보냅니다. 병과 합금에서 가리거나 잃는 빛은 0으로
            가정했습니다. 거리를 두 배로 늘리면 도달량은 약 ¼로 줄어듭니다.
          </p>
        </div>
      </div>
    </div>
  )
}
