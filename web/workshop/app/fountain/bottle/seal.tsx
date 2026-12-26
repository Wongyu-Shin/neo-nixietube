"use client"
import { useState } from "react"
import { ingress, storage } from "./permeation"
import { Choices, Range, Notes, Out, Figures } from "../../ui"
import { number as n } from "../../paths"

const paper =
  "https://pure.rug.nl/ws/files/67045318/Sturm_et_al_2004_Journal_of_Geophysical_Research_3A_Atmospheres_281984_2012_29.pdf"
const trial = storage(98, 0.08)
const early = storage(30, 0.6, 1400, 2000, 1000)
const late = storage(365, 0.6, 1400, 2000, 1000)
const nm = (x: number) => n(x, x >= 100 ? 1 : x >= 0.01 ? 2 : 4) + " nm"
const times = [1, 7, 30, 98, 180, 365] as const
const volumes = [0.08, 0.6, 2, 10] as const

export function Guard() {
  const [period, select] = useState<number>(30),
    [v, set] = useState<number>(0.6)
  const [start, init] = useState(0),
    [bypass, add] = useState(0)
  const result = ingress(period, v, start, bypass / 100)
  const x = (d: number) => 42 + (348 * d) / 365
  const y = (ratio: number) => 184 - 151 * ratio
  const curve = Array.from({ length: 121 }, (_, i) => {
    const d = ((i + 0.01) * 365) / 120.01
    return x(d) + "," + y(1 / ingress(d, v, start, bypass / 100).factor)
  }).join(" ")
  return (
    <>
      <div className="pair">
        <div className="stack">
          <h3>고무를 지나는 산소</h3>
          <p>
            고무 고리로 틈을 모두 막아도 산소 분자가 고무에 녹아 반대편으로 퍼져 나옵니다. 이 현상을
            투과라고 합니다. 두 고리 사이에 산소가 적은 작은 공간을 두면 바깥 고리를 지난 산소가 그곳에 먼저
            모입니다.
          </p>
          <p>
            산소 농도가 오를수록 안쪽 고리로도 더 많이 건너갑니다. 처음부터 사이에 공기가 남아 있거나, 마개
            다른 부분을 통해 바로 들어오면 효과가 작습니다.
          </p>
          <Choices
            label="두 고리 사이 공간"
            items={volumes}
            value={v}
            onChange={set}
            format={(a) => a + " mL"}
          />
          <Choices
            label="중간 공간의 초기 산소"
            items={[0, 1]}
            value={start}
            onChange={init}
            format={(a) => (a ? "공기와 같음" : "산소 없음")}
          />
          <Range
            label="고리를 거치지 않는 경로"
            min={0}
            max={100}
            value={bypass}
            display={bypass + "%"}
            onChange={add}
          />
          <p className="small">
            100%를 선택하면 기준 고리 하나를 통과하는 만큼 산소가 다른 경로로도 들어온다고 가정합니다. 이
            경로는 두 방식에 똑같이 더합니다.
          </p>
          <Choices
            label="산소가 들어온 기간"
            items={times}
            value={period}
            onChange={select}
            format={(a) => a + "일"}
          />
        </div>
        <div className="stack">
          <div className="bottleReview">
            <h3>고리 한 개와 비교한 누적 산소량</h3>
            <svg
              viewBox="0 0 410 224"
              className="neckGraph"
              role="img"
              aria-label={
                "한 개 대비 두 개에서 " +
                period +
                "일간 들어오는 산소는 " +
                n(100 / result.factor) +
                "%입니다."
              }
            >
              {[0, 0.25, 0.5, 0.75, 1].map((r) => (
                <g key={r}>
                  <line
                    x1={42}
                    y1={y(r)}
                    x2={390}
                    y2={y(r)}
                    stroke={r === 1 ? "#80624b" : "#c5c9c1"}
                    strokeDasharray={r === 1 ? "6 4" : ""}
                  />
                  <text x={36} y={y(r) + 4} textAnchor="end">
                    {r * 100}%
                  </text>
                </g>
              ))}
              {[0, 90, 180, 270, 365].map((d) => (
                <text key={d} x={x(d)} y={207} textAnchor={d === 365 ? "end" : "middle"}>
                  {d}일
                </text>
              ))}
              <polyline points={curve} stroke="#116c6e" strokeWidth="3" fill="none" />
              <line
                x1={x(period)}
                y1={y(1 / result.factor)}
                x2={x(period)}
                y2={184}
                stroke="#ad3a09"
                strokeDasharray="3 3"
              />
              <circle
                cx={x(period)}
                cy={y(1 / result.factor)}
                r={5}
                fill="#ad3a09"
                stroke="#fff"
                strokeWidth="1.3"
              />
            </svg>
            <Figures
              items={[
                [period + "일 누적 비율", n(100 / result.factor, 2) + "%"],
                ["고리 하나와 우회 경로", nm(result.single)],
                ["고리 둘과 우회 경로", nm(result.pair)],
                ["그중 우회 경로만", nm(result.parallel)],
              ]}
            />
            <p className="small">
              같은 산소량을 산화갈륨으로 바꿔 지름 23 mm의 평면에 고르게 펼쳤을 때의 두께입니다. 실제
              표면에서 자란 막이나 금속의 수명을 뜻하지 않습니다.
            </p>
          </div>
          <p>
            가령 {period}일 동안 들어온 산소를 1 nm 상당량까지 허용하는 비교라면,{" "}
            {result.remaining === null
              ? "두 고리만으로 이미 초과합니다."
              : "다른 경로의 유입은 기준 고리 하나의 " +
                n(result.remaining * 100, 2) +
                "% 이하여야 합니다."}{" "}
            1 nm는 경로를 비교하기 위한 가정입니다. 금속이 멎는 두께는 실험으로 정해야 합니다.
          </p>
        </div>
      </div>
      <div className="space">
        <Notes title="실험 논문과 대조하면 얼마나 맞을까요?" open>
          <p>
            <Out href={paper + "#page=8"}>Sturm 등의 기체 보관 실험</Out>은 350 mL 플라스크에 밸브 두 개를
            썼습니다. 처음에는 시료에 건조 공기가 있고 바깥이 저압이어서 산소와 질소가 밖으로 나갔습니다.
            밸브당 중간 공간은 0.08 mL였습니다. 98일 후 산소와 질소 비율의 감소를 처음 값의 백만분율로
            비교했습니다.
          </p>
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>밸브 한 개당 고리</th>
                  <th>여기서 재계산</th>
                  <th>논문 실측 약</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>하나</th>
                  <td>{n(-trial.one, 0)}</td>
                  <td>470</td>
                </tr>
                <tr>
                  <th>둘</th>
                  <td>{n(-trial.two, 0)}</td>
                  <td>280</td>
                </tr>
                <tr>
                  <th>비율 변화 감소 배수</th>
                  <td>{n(trial.ratio!, 2)}배</td>
                  <td>{n(470 / 280, 2)}배</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            계산은 두 고리의 효과를 크게 잡았습니다. 특히 두 고리 계산값은 원 논문의 예측 181과 일치하지만
            실측 280을 설명하지 못합니다. <Out href={paper + "#page=9"}>0.6 mL 계산 예</Out>에서 한 달과
            1년의 효과도 각각 {n(early.ratio!)}배와 {n(late.ratio!, 2)}배로 달라집니다. 이 값은 기체의 조성
            변화에 관한 결과입니다. 위 그래프는 산소가 반대로 유입되어 모두 반응한다고 놓아 계산 대상이
            다릅니다.
          </p>
        </Notes>
        <Notes title="기체가 빠져나가는 실험과 금속이 산소를 소모하는 계산의 차이">
          <p>
            <Out href={paper + "#page=3"}>식 10과 밸브 치수</Out>에서 고리 하나의 유효 면적 A는 20 mm², 투과
            길이 L은 1.7 mm입니다. <Out href={paper + "#page=4"}>실험을 설명한 계수</Out> K는 산소 1.1, 질소
            0.3에 각각 10⁻¹⁵ m²/(s·hPa)를 곱한 값입니다. 같은 온도와 기준 압력 1,000 hPa에서 부피로 환산해 C
            = 1,000 hPa × K × A/L로 둡니다. 압력 차를 Pa로 곱하면 단위 시간당 기체량을 Pa·m³/s로 얻습니다.
          </p>
          <p>
            플라스크 실험에서는 안쪽 부피 V와 밸브 하나의 중간 부피 B, 각 기체의 안쪽 분압 p와 중간 분압 q,
            바깥 분압 u를 둡니다. 고리 두 개인 밸브 두 개를 통해 V dp/dt = 2C(q − p), B dq/dt = C(u − 2q +
            p)입니다. p와 q는 같은 값에서 출발합니다. 한 개면 V dp/dt = 2C(u − p)입니다. 두 기체 각각의
            해에서 산소를 질소로 나눈 비율을 비교합니다. 1,000 hPa 시료와 4 hPa 미만의 외부 압력 차를 1,000
            hPa로 근사했습니다.
          </p>
          <p>
            조명 쪽 계산은 밸브 한 개, 외부 대기 101,325 Pa의 산소 20.95%, 안쪽 산소 분압 0을 계속 유지하는
            극한입니다. q는 시간 B/(2C)마다 바깥 산소 분압의 절반에 가까워집니다. Cq를 시간에 따라 적분하고,
            25 °C에서 기체 상수와 절대온도의 곱으로 나눠 몰수를 구합니다. 산소 3몰이 Ga₂O₃ 2몰이 된다고
            가정해 몰질량 187.44 g/mol과{" "}
            <Out href="https://www.sigmaaldrich.com/AW/en/product/aldrich/215066">밀도 5.88 g/mL</Out>를
            적용합니다.
          </p>
          <p>
            처음부터 고무를 통한 흐름이 각 순간의 분압 차에 비례한다고 놓았습니다.{" "}
            <Out href="https://doi.org/10.1116/1.4984292">고무 내부의 초기 기체와 수분을 구분한 실험</Out>
            처럼 초기 방출과 확산 지연이 영향을 줄 수 있습니다. 이 계산에는 수분, 이미 생긴 막, 접착제나
            마개의 자체 방출, 온도 변화가 빠져 있습니다. 실제 마개와 밸브의 재료별 단면과 유입량을 측정해야
            합니다.
          </p>
        </Notes>
      </div>
    </>
  )
}
