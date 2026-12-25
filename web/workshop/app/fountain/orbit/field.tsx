"use client"
import { useState } from "react"
import electric from "../../data/orbitField.json"
import gas from "../../data/orbitGas.json"
import { Choices, Figures, Range, Notes, Out, Plan, Plans } from "../../ui"
import { number as n, signed } from "../../paths"
import { limits, discharge, decayNames } from "./charge"

export function Field() {
  const [index, setIndex] = useState<number>(0)
  const [picked, choose] = useState(0)
  const [torr, pressure] = useState(4)
  const [species, switchGas] = useState("N2")
  const amounts = [0, ...gas.densities]
  const density = amounts[picked]
  const { maxV, charge, microjoule, lumens } = limits(index, density)
  const a = discharge(index, density, torr, species)
  const label = species === "N2" ? "질소" : "공기"
  return (
    <div className="stack">
      <div className="pair">
        <div className="stack">
          <h3>새로 드러난 벽에 쌓인 전하</h3>
          <p>
            금속이 유리에서 떨어질 때 단위면적에 남는 양을 전하 밀도라고 합니다. 처음 값은 0입니다. 58은
            이전 원통과 비교하는 가정입니다. 합금과 이 유리의 실측값은 없습니다.
          </p>
          <Range
            label="처음 남은 전하 밀도"
            min={0}
            max={amounts.length - 1}
            value={picked}
            onChange={choose}
            display={density + " µC/m²"}
          />
          <div className="row">
            <button className="btn" onClick={() => choose(amounts.indexOf(58))}>
              58 µC/m²를 가정
            </button>
            <button className="btn quiet" onClick={() => choose(0)}>
              전하 없음
            </button>
          </div>
          <h3>마른 뒤 얼마나 오래 남을까</h3>
          <Choices
            label="잔류 시간"
            items={[0, 1, 2, 3]}
            value={index}
            onChange={setIndex}
            format={(i) => decayNames[i]}
          />
          <p className="small">
            예를 들어 10 ms이면 금속이 물러난 뒤 10 ms에 약 37%, 20 ms에 약 14%가 남습니다. 금속이 다시
            닿으면 그 부분의 전하가 사라진다고 두었습니다.
          </p>
        </div>
        <div className="stack">
          <h3>센서를 떼어 낸 원통의 한 바퀴</h3>
          <Figures
            items={[
              ["남아 있는 전하의 최댓값", n(charge, 3) + " nC"],
              ["벽과 금속 사이 최대", n(maxV, 1) + " V"],
              ["저장 에너지 최대", n(microjoule, 5) + " µJ"],
              ["한 바퀴에 한 번 쓴다면", n(lumens * 1000, 3) + " mlm"],
            ]}
          />
          <p>
            벽의 양전하와 같은 양의 음전하가 합금에 남습니다. 금속은 접지하지 않았습니다. 전하가 두 배면
            전위차는 두 배, 전기장에 저장되는 에너지는 네 배가 됩니다.
          </p>
          <p className="small">
            mlm은 루멘의 1,000분의 1입니다. 계산한 에너지를 초당 6.2번 전부 빛으로 바꾸고 눈에 가장 유리한{" "}
            <Out href="https://www.bipm.org/en/si-base-units/candela">683 lm/W</Out>를 적용한 비교입니다.
            실제 방전 횟수, 색과 변환 효율은 광량계로 검증해야 합니다.
          </p>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>전자 수가 계속 늘어날 수 있을까</h3>
          <p>
            전자가 기체와 부딪혀 새 전자를 꺼내고, 남은 양이온이 표면으로 돌아가 다음 전자를 만듭니다. 이온
            100개당 전자 하나가 나온다고 가정하면 전자 한 개가 다음 세대를 만들려면 총 101개까지 늘어야
            합니다. 로그 눈금으로는 약 4.62입니다.
          </p>
          <Choices
            label="모형 기체"
            items={["N2", "air"]}
            value={species}
            onChange={switchGas}
            format={(v) => (v === "N2" ? "질소" : "공기")}
          />
          <Range
            label="비교할 기체 압력"
            value={gas.pressures.indexOf(torr)}
            min={0}
            max={gas.pressures.length - 1}
            onChange={(v) => pressure(gas.pressures[v])}
            display={torr + " Torr"}
          />
          <div className="row">
            {[4, 35, 760].map((p) => (
              <button key={p} className="btn quiet" type="button" onClick={() => pressure(p)}>
                {p === 760 ? "대기압" : p + " Torr"}
              </button>
            ))}
          </div>
          <p className="small">
            위 전하 조건을 적용합니다. 고압·저압 모두 수치 비교용입니다. 가정에서 압력을 조절하는 절차가
            아닙니다.
          </p>
        </div>
        <div className="stack">
          <h3>
            {label} · {torr} Torr · {density} µC/m²
          </h3>
          <Figures
            items={[
              ["적용 범위 안의 최고 합", n(a.part, 2)],
              ["그 경로에서 적용한 길이", n(a.coverage * 100) + "%"],
              ["경로 전체가 범위 안인 경우", n(a.full, 2)],
              ["범위 밖을 유리하게 채운 합", n(a.optimistic, 2)],
            ]}
          />
          <p className="note orVerdict" aria-live="polite">
            {!density
              ? "벽에 남은 전하가 없으면 이 경로로 기체를 빛낼 전기장도 없습니다."
              : a.full >= a.critical
                ? "이 식을 처음부터 끝까지 적용할 수 있는 경로 중 4.62를 넘는 후보가 있습니다. 실제 섬광은 빛과 전하가 함께 변하는지 측정해 판정합니다."
                : a.part >= a.critical
                  ? "일부 구간의 합만으로 4.62를 넘습니다. 경로 전체가 식의 범위 안에 있고 기준도 넘는 사례는 확인되지 않았습니다."
                  : a.optimistic < a.critical
                    ? "이 계산에서 누락 구간을 유리하게 채워도 조사한 경로는 4.62에 못 미칩니다."
                    : "범위 밖 구간을 어떻게 다루느냐에 따라 결과가 달라집니다. 이 식으로 판정할 수 없습니다."}
          </p>
          {density > 0 && (
            <p className="small">
              마지막 한 바퀴의 첫 시점에서 전기장 선 {n(a.first, 0)}개를 따라갔고 {n(a.last, 0)}개가 금속에
              닿았습니다. 합계 세 종류의 최댓값은 서로 다른 경로에서 나올 수 있습니다. 계산 범위에서 벗어나
              얻은 0은 빛이 없다는 측정값이 아닙니다.
            </p>
          )}
        </div>
      </div>
      <Notes title="전하가 남는 시간부터 기체 계산까지">
        <p>
          세로로 121점, 둘레로 푸리에 성분 63개인 표면을 사용합니다. 한 바퀴를 48번으로 나눠 각 높이가
          마지막으로 젖었다가 드러난 시각을 찾습니다. 마른 지 t초가 지난 면의 전하 밀도를 초기값 ×
          exp(−t/τ)로 둡니다. 이전 한 바퀴보다 더 오래된 전하는 남기지 않습니다.
        </p>
        <p>
          전기장은 둘레 96곳에서 같은 금속 표면을 따라 격자를 굽혀 풉니다. 한 시점에 약 37만 점입니다.
          안지름 26 mm, 높이 71 mm의 빈 공간과 두께 2 mm의 유리 안팎을 계산했습니다. 어깨와 바닥 모서리는
          단순화했고, 전원과 받침에서 생기는 전기장은 제외했습니다.{" "}
          <Out href="https://www.corning.com/media/worldwide/csm/documents/Soda_Borosilicate_7740.pdf#page=1">
            Corning 7740의 20 °C·1 MHz 자료
          </Out>
          를 참고해 유리의 상대 유전율을 4.6으로 놓고 4와 6도 비교했습니다. 실제 원통의 저주파 값은 확인해야
          합니다.
        </p>
        <p>
          α는 전자가 1 cm 이동하는 동안 전자 수가 얼마나 빨리 늘어나는지를 나타냅니다.{" "}
          <Out href="https://iopscience.iop.org/article/10.1088/1361-6595/ac4574/pdf#page=7">
            기체별 근사식
          </Out>{" "}
          α = Ap exp(−Bp/E)를 씁니다. p는 Torr, 전기장 E는 V/cm입니다. 질소에서 A와 B는 12와 342로 두고
          E/p가 100~600인 구간만 더합니다. 공기에서는 각각 15와 365, 100~800입니다.
        </p>
        <p>
          각도마다 마른 띠를 23등분하고, 기체 쪽으로 향하는 위치에서 시작해 최대 0.009 mm 간격으로 전기장
          선을 따라갑니다. 첫 수치는 유효 구간의 α × 길이를 더합니다. 경로 전체가 범위 안인 수치는 그 조건을
          만족하는 경로가 없을 때도 0입니다. 나머지 구간을 채울 때는 같은 식에서 α가 Ap를 넘지 않고, α/E가
          A/(Be)를 넘지 않는다는 두 조건 중 더 작은 쪽을 씁니다. 여기서 e는 약 2.718입니다.
        </p>
        <p>
          양전하가 쌓인 벽에서 금속까지 따라간 선을 전자는 거꾸로 지납니다. 벽 손실·기체 유입·남은 산소·처음
          출발할 전자·방전 중 변하는 전하와 액면까지 알아야 실제 광량을 예측할 수 있습니다. 전기력이 형상을
          바꾸는 정도는{" "}
          <a href="../atmosphere/#generation" className="source">
            이전 원통의 액면 비교
          </a>
          에서 볼 수 있습니다. 여기서는 전하가 생기기 전에 계산한 표면을 고정했습니다.
        </p>
        <Plans>
          <Plan file="orbit-gas.csv">압력별 전자 증폭</Plan>
          <Plan file="orbit-paths.csv">경로 간격과 시점 비교</Plan>
          <Plan file="orbit-glass.csv">유전율과 바깥 경계</Plan>
        </Plans>
      </Notes>
    </div>
  )
}
