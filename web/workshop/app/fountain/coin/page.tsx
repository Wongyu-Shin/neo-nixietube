import { Lead, Part, Plate, Plan, Plans, Go, Out, Step, End, Notes } from "../../ui"
import { number as n, won } from "../../paths"
import { initialize, total } from "../../build/bill"
import data from "../../data/coin.json"
import trials from "../../data/coinTrials.json"
import { Procedure, Spacer, Sensitivity } from "./table"
import { Reader } from "./reader"
import { Circuit } from "../probe/circuit"
import "../probe/probe.css"
import "./coin.css"

export const metadata = { title: "100원 두 장으로 확인하는 비접촉 유도" }
const scenarios = [
  ["two", "동전 두 장"],
  ["noise", "두 장과 큰 잡음"],
  ["empty", "다섯 번 모두 비움"],
  ["fixed", "S에서도 높이지 않음"],
  ["drift", "용량이 차례로 줄어듦"],
  ["capacity", "R에서만 용량이 작아짐"],
  ["both", "R에서 용량과 저항이 바뀜"],
] as const

export default function Coin() {
  const bill = total(initialize("coin"), {})
  return (
    <div className="coinLab">
      <Lead
        tag="02　/　금속 분수　·　첫 번째 전기 시험"
        title={
          <>
            100원 두 장을
            <br />
            가까이 대면
          </>
        }
        aside={
          <Plate
            priority
            name="coin-main"
            alt="위판 한가운데의 동전 두 장과 아래판에 고정한 코일"
            caption="동전이 보이도록 덮개를 벗겼습니다. 시험 중에는 덮개를 고정하고 보드와 단자는 판에서 멀리 둡니다."
          />
        }
        trail={[
          ["start", "다섯 위치"],
          ["spacer", "판과 코일"],
          ["circuit", "USB 배선"],
          ["signal", "신호 읽기"],
          ["mistake", "오판"],
          ["limits", "합금과 비교"],
        ]}
      >
        <p>
          바닥에 숨긴 코일이 위에 놓인 금속과 얼마나 강하게 연결될까요? 병과 갈륨을 사기 전에, 코일 하나와
          동전 두 장으로 그 연결부터 확인합니다.
        </p>
        <p>
          9.6 mm 위의 동전이 있으면 회로의 진동이 초당 약 469번 더 빨라지고, 30 mm 멀어지면 차이는 약
          4번으로 줄어드는 계산입니다. 동전은 가만히 둡니다.
        </p>
        <div className="actions">
          <Go href="#signal">기록 읽어 보기</Go>
          <Go quiet href="/build/?item=coin#price">
            확인한 비용 {won(bill.known)}
          </Go>
        </div>
      </Lead>
      <Part
        id="start"
        tag="01　/　원리"
        title="전류를 끈 뒤에도 전압이 흔들립니다"
        intro="코일은 자기장에, 축전기는 전기장에 에너지를 저장합니다. 서로 연결하고 잠깐 전류를 흘리면 둘 사이로 에너지가 오갑니다. 에너지의 일부는 매번 열로 바뀌어 진동이 작아집니다."
      >
        <Procedure />
        <div className="pair space">
          <div className="stack">
            <h3>가까운 동전이 주기를 바꾸는 이유</h3>
            <p>
              코일이 만드는 자기장이 변하면 동전 속에도 고리 모양의 전류가 흐릅니다. 이 전류를 와전류라고
              합니다. 와전류는 원래 자기장의 변화를 방해합니다. 함께 저장할 수 있는 자기 에너지가 줄어 같은
              축전기와 에너지를 주고받는 시간이 짧아집니다. 그래서 1초에 진동하는 횟수인 주파수가 오릅니다.
            </p>
            <p>
              <Out href="https://www.ti.com/lit/an/snoa957b/snoa957b.pdf">금속을 감지하는 산업용 센서</Out>
              도 표적의 지름과 두께, 코일까지의 거리를 따집니다. 여기서는 금속에 전선을 붙이거나 자석을 넣지
              않습니다.
            </p>
          </div>
          <div className="stack">
            <h3>이 시험에서 금속은 왜 움직이지 않나요?</h3>
            <p>
              저항을 거쳐 약 2.4 mA로 자극을 시작합니다. 이 미약한 신호가 돌아오는 시간은 잴 수 있습니다.
              높이가 바뀌었다고 해서 물체를 들 힘이나 액체가 유리벽을 적시는 거리를 알 수는 없습니다.
            </p>
            <p>
              마지막 계산에서는 동전과 액체금속이 아주 비슷한 주파수 변화를 만들 때, 위로 받는 힘은 얼마나
              다른지 비교합니다. 코일을 옮기는 시험에서는 섞이기 쉬운 전선의 영향을 줄이도록 여기서는 선을
              고정합니다.
            </p>
            <div>
              <Go href="#limits" quiet>
                금속이 받는 힘과 비교
              </Go>
            </div>
          </div>
        </div>
      </Part>

      <Part
        id="spacer"
        tag="02　/　조립"
        title="큰 코일 하나만 감습니다"
        intro="프린터가 없다면 배치판은 길이를 재서 그릴 수 있습니다. 종이 자를 쓴다면 A4 실제 크기로 인쇄하고, 50 mm 선을 먼저 재세요."
      >
        <div className="pair center">
          <Plate
            name="probe-turns"
            alt="한 가닥으로 두 층을 만드는 코일 세 쌍을 서로 띄워 보인 모습"
            caption="큰 코일 W1의 세 쌍입니다. 실제로는 사이를 벌리지 않고 한 쌍씩 쌓습니다."
          />
          <div>
            <Step n="1" title="큰 원 위에 빈 틀을 세웁니다">
              <p>
                아래판과 위판은 각각 134 × 78 mm입니다. 아래판 중심에 지름 42 mm인 밑판을 고정하고 가운데에
                바깥지름 10.2 mm인 절연관을 세웁니다. 밑판 위로 7.6 mm가 나옵니다. 틀은 판지로 만들거나 3D로
                출력합니다.
              </p>
            </Step>
            <Step n="2" title="각각 같은 방향으로 두 층을 만듭니다">
              <p>
                피복을 뺀 지름 1 mm의 에나멜선을 2.10 m씩 세 가닥 준비합니다. 가운데에서 양 끝 쪽으로 한
                층에 열두 바퀴, 위아래 합쳐 스물네 바퀴입니다. 도안의 W1만 따라 세 쌍을 쌓고 윗고리를
                끼웁니다. 두 끝이 모두 바깥으로 나옵니다.
              </p>
              <p>
                세 쌍을 같은 방향으로 놓고 아래층부터 시작과 끝을 a와 b로 표시합니다. 첫 b를 둘째 a에, 둘째
                b를 셋째 a에 잇습니다. 첫 a와 셋째 b를 각각 1a와 1b로 부릅니다. 선 여섯 개를 앞쪽에 함께
                고정합니다.
              </p>
              <Go href="/fountain/sole/" quiet>
                같은 선을 원통 아래에 넣어 보기
              </Go>
              <Go href="/fountain/probe/#wind" quiet>
                선의 경로와 절연 검사 보기
              </Go>
            </Step>
          </div>
        </div>
        <div className="space pair center">
          <Plate
            name="coin-mark"
            alt="원형 판지 턱 위로 띄워 본 지름 24 mm 원판 두 장"
            caption="두 장을 분리해 보인 모습입니다. 실제로는 포개서 턱 안에 넣습니다."
          />
          <div className="stack">
            <h3>동전은 절연판 위에 가둡니다</h3>
            <p>
              두께 1 mm인 판지 네 장에 지름 25.4 mm 구멍을 내고 겹쳐서 위판에 붙입니다. 구멍을 뚫는 곳은
              덧대는 판지뿐입니다. 위판은 막혀 있어야 합니다. 100원 두 장을 포갰을 때 옆으로 움직일 수 있는
              거리는 중심에서 최대 0.7 mm입니다.
            </p>
            <p>
              윗덮개를 절연 재료로 만들고 테이프로 붙입니다. 빈 상태에서도 덮개를 씁니다. 동전은 자르거나
              표면을 가공하지 않습니다. 어린이가 닿지 않도록 하고 측정이 끝나면 바로 회수하세요.
            </p>
            <p>
              두 판의 윗면 사이 높이는 17.2 mm와 47.2 mm로 맞춥니다. 높이 차이가 결과를 좌우합니다. 간격을
              9.6 mm에서 10.6 mm로 바꾸면 두 장의 주파수 변화량이 469 Hz에서 376 Hz로 줄어듭니다. 한 장을
              빼면 417 Hz입니다. 기둥이 1 mm 긴 영향이 동전 한 장의 영향보다 큽니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Plans>
            <Plan file="coin.pdf">1 · 두 판과 턱</Plan>
            <Plan file="probe-spiral.pdf">2 · 두 층 나선 중 W1</Plan>
            <Plan file="coin-circuit.pdf">3 · 회로와 기록지</Plan>
            <Plan file="probe-72.stl">선택 · 큰 틀만 출력</Plan>
          </Plans>
        </div>
        <div className="space">
          <Spacer />
        </div>
      </Part>

      <Part
        id="circuit"
        tag="03　/　측정"
        title="다섯 번 읽는 동안 전선을 고정하세요"
        intro="Uno R3와 호환되는 5 V, 16 MHz ATmega328P 보드를 씁니다. 다른 실험의 구동 보드와 전원을 모두 떼고, 보드에 올라가는 코드를 확인한 다음 USB만 씁니다."
      >
        <div className="pair">
          <div className="stack">
            <Circuit single />
            <p>
              5 V와 GND 사이에 저항 두 개를 직렬로 연결하고 그 가운데를 P로 정합니다. 빈 단자 X를 따로
              둡니다. P와 X를 잇는 세 갈래는 W1 한 개, 220 nF 필름 축전기 한 개, 저항 한 개입니다. 1a는 P,
              1b는 X에 연결합니다.
            </p>
            <p>
              D4에서 X로 갈 때 저항 하나를, A0에서 X로 갈 때 다른 저항 하나를 거칩니다. 직결하지 마세요.
              모든 저항은 680 Ω, ¼ W입니다. 동전은 기판과 떨어진 위판에만 놓습니다.
            </p>
            <Plans>
              <Plan file="RingRead.ino">Uno R3 기록용 코드</Plan>
              <Plan file="coin-circuit.pdf">동전 회로와 기록지</Plan>
            </Plans>
          </div>
          <div>
            <Step n="1" title="회로를 뺀 채 코드부터 올립니다">
              <p>
                Arduino IDE에서 RingRead.ino를 열고 같은 이름의 폴더로 옮깁니다. Arduino Uno와 연결된 포트를
                선택해 업로드합니다. 직렬 모니터는 115200, 줄 끝 없음, 시각 표시 끔으로 설정합니다. READY를
                확인하고 USB를 뺍니다.
              </p>
            </Step>
            <Step n="2" title="선을 잇기 전에 검사합니다">
              <p>
                저항은 각각 따로 재서 646~714 Ω인지 확인합니다. 축전기는 224 또는 0.22 µF입니다. 코일에서
                끝부분만 피복을 벗깁니다. 다른 곳에 흠집이 있으면 쓰지 않습니다. 1 mm 선을 보드 구멍에
                억지로 밀지 말고, 굵기에 맞는 절연 단자로 가는 연결선과 잇습니다.
              </p>
              <p>
                무전원으로 결선을 따라가며 다섯 저항이 제자리에 있는지 확인합니다. 남은 구리선과 금속 공구를
                치우고 선과 단자를 고정합니다.
              </p>
            </Step>
            <Step n="3" title="Q부터 U까지 한 번에 한 글자씩">
              <p>
                위의 다섯 위치를 따라갑니다. USB를 꽂고 READY가 나오면 대문자 한 글자를 보냅니다. COIN1부터
                END까지 저장하고 USB를 뺍니다. 이때만 동전과 위판을 옮깁니다. 코일과 단자에는 손을 대지
                않습니다.
              </p>
              <p>
                측정 중 다른 글자를 보내면 STOP으로 멈춥니다. BIAS는 시작 전 기준 전압, RANGE는 측정 중
                전압이 범위를 벗어났다는 뜻입니다. 오류가 나거나 냄새·발열·단락이 의심되면 분리하고 결선부터
                확인합니다.
              </p>
            </Step>
          </div>
        </div>
      </Part>

      <Part
        id="signal"
        tag="04　/　판독"
        title="처음과 끝의 빈 받침을 기준으로 삼습니다"
        intro="다섯 기록을 합쳐서 넣습니다. 각 줄의 두 숫자는 두 번씩 읽어 더한 값입니다. 이를 평균하고, 주기가 일정하면서 크기가 서서히 줄어드는 곡선을 맞춥니다."
      >
        <Reader />
        <div className="space">
          <Notes title="표의 주파수와 감쇠율을 어떻게 판정하나요?">
            <p>
              한 점을 읽기 전 14 µs 동안 전류를 당기고 14 µs 동안 쉬는 방식으로 네 번 자극합니다. 다음 점은
              지난번보다 1 µs 늦은 시점입니다. 같은 일을 192점에 대해 앞뒤로 두 번씩 반복합니다. 연결이
              움직이거나 표적이 흔들리면 하나의 파형이 되지 않습니다.
            </p>
            <p>
              감쇠율은 진동의 크기가 처음의 약 37%로 줄어드는 시간을 초 단위로 잰 뒤 역수를 취한 값입니다.
              예를 들어 20,000 /s이면 약 50 µs 만에 그만큼 줄어듭니다. 도체에 유도된 전류도 열을 내므로
              동전이 가까울 때 이 수치가 커지는지 봅니다.
            </p>
            <p>
              주파수는 Q와 U의 평균을 기준으로 합니다. R이 기준보다 0.5~2.5% 높아야 합니다. U와 Q의 차이,
              T와 기준의 차이는 각각 기준의 0.35% 이내여야 합니다. S와 T의 차이는 T의 0.35% 이내, 감쇠율은
              R에서 Q와 U의 평균보다 500 /s 이상 커야 합니다.
            </p>
            <p>
              두 번씩 묶어 얻은 주파수가 서로 0.6%보다 더 벌어지거나, 기준 전압과 기울기 및 파형 오차가 크면
              해당 묶음은 쓰지 않습니다. 이 숫자는 계산된 신호의 차이를 가려내기 위한 임시 기준입니다.
              실물의 반복 측정이 쌓이면 그 분포를 보고 바꿉니다.
            </p>
            <Go href="/fountain/probe/#data" quiet>
              감쇠 진동을 맞추는 식
            </Go>
          </Notes>
        </div>
      </Part>

      <Part
        id="mistake"
        tag="05　/　대조 시험"
        title="동전이 없어도 같은 결과가 나올 수 있습니다"
        intro="회로의 용량이 줄면 진동 주파수가 올라갑니다. 접촉 저항도 함께 올라가면 진동이 빨리 사라집니다. 둘이 동시에 바뀌는 일을 피하려고 처음부터 마지막까지 배선을 고정합니다."
      >
        <div className="pair">
          <div className="stack">
            <h3>각 {trials.count}세트의 합성 기록을 판독한 횟수</h3>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>입력한 상황</th>
                    <th>R만</th>
                    <th>높이 포함</th>
                    <th>감쇠까지</th>
                  </tr>
                </thead>
                <tbody>
                  {scenarios.map(([id, label]) => {
                    const v = trials.summary[id]
                    return (
                      <tr key={id}>
                        <th>{label}</th>
                        <td>{v.close}</td>
                        <td>{v.separated}</td>
                        <td>{v.signal}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p>
              처음 두 행에만 계획한 동전 신호가 있습니다. 나머지 행에서 마지막 열에 남은 횟수는 오판입니다.
              실제 오판 확률은 이 표에서 구할 수 없습니다. 각 행에 일부러 다른 원인을 한 가지씩 넣었기
              때문입니다.
            </p>
            <Notes title="어떤 실물 오차를 가정했나요?">
              <p>
                기준 시험의 간격은 8.6, 9.6, 10.6 mm 가운데 하나입니다. 전도도는 기준과 ±10%, 저항·축전기는
                ±5%, 시간 간격은 ±1%로 흔들었습니다. 배선은 0.10~0.40 Ω과 0.1~0.7 µH, 각 기록 사이에는 저항
                ±0.01 Ω과 용량 ±0.1%도 허용했습니다.
              </p>
              <p>
                전압 잡음은 변환기 한 칸의 0.65배, 시간 잡음은 0.025 µs를 표준편차로 씁니다. 큰 잡음 조건은
                1.6칸과 0.25 µs입니다. 용량이 차례로 줄어드는 행은 처음 용량의 1.3%씩, 아래 두 행은 R에서만
                2.5%를 뺐습니다. 마지막 행에는 R에서만 저항 0.20 Ω을 더합니다. 이것은 컴퓨터에서만 바꾼
                값입니다.
              </p>
            </Notes>
          </div>
          <div className="stack">
            <Plate
              name="coin-raised"
              alt="구리 코일은 아래판에 둔 채 위판을 30 mm 높여 고정한 상태"
              caption="S 위치에서 동전을 덮고 네 기둥을 같은 높이로 받칩니다. 바닥의 선은 그대로 둡니다."
            />
            <h3>금속이 없는 대조 기록을 남기세요</h3>
            <p>
              같은 크기로 자른 마른 판지 두 장을 넣고 Q부터 U까지 다시 기록합니다. 동전과 같은 결과가 나오면
              배치나 주변의 변화부터 찾아야 합니다. 비금속은 통과하지 않고 동전은 통과할 때만 다음 시험을
              고려합니다.
            </p>
            <p>
              같은 높이에서도 동전의 위치를 조금 바꾸면 달라질 수 있습니다. 첫 시도에서는 받침과 동전의
              중심을 맞추고, 두 실험의 시간 간격도 비슷하게 둡니다. 손과 휴대폰은 측정 중에 멀리 둡니다.
            </p>
            <div>
              <Go href="/fountain/probe/" quiet>
                두 코일로 위치 오차 찾기
              </Go>
            </div>
          </div>
        </div>
      </Part>

      <Part
        id="limits"
        tag="06　/　갈륨과 비교"
        title="주파수는 비슷해도 미는 힘은 절반입니다"
        intro="지름 23 mm의 용기에 담긴 16 g의 정지한 합금과 지름 24 mm의 동전을 계산합니다. 양쪽 모두 철심 없이 코일 바로 위에 중심을 맞춥니다."
      >
        <Sensitivity />
        <div className="pair space">
          <div className="stack">
            <h3>두 장과 다섯 장이 엇갈리는 이유</h3>
            <p>
              전류가 빨리 바뀔수록 금속 깊숙한 곳까지 변화가 전달되기 어렵습니다. 약 36 kHz에서 측정할 때와
              4.5 kHz에서 움직이려고 할 때 같은 동전이 전류를 나눠 갖는 방식이 달라집니다. 올려놓는 면이
              가까울수록 자기장이 강한 점도 작용합니다.
            </p>
            <p>
              간격 9.6 mm에서 두 장의 주파수 변화는 469 Hz로 합금의 466 Hz와 비슷합니다. 4.5 kHz에서 같은
              전류가 흘렀다면 힘은 각각 약 0.052와 0.101 mN/A²입니다. 이 조건에서는 동전 다섯 장이 약 0.099
              mN/A²로 가장 가깝습니다.
            </p>
            <p>
              합금의 무게는 중력으로 약 157 mN입니다. 1 A 기준으로 계산한 0.101 mN은 그 무게의 약
              0.064%입니다. 전체를 띄우는 것과 한쪽 경계가 오르내리는 것은 다른 문제입니다. 어느 쪽도 USB
              시험만으로 입증할 수 없습니다.
            </p>
            <Notes title="같은 금속도 주파수에 따라 반응이 달라지는 깊이">
              <p>
                벌크 도체에 평면파가 들어갈 때 전류 크기가 표면의 약 37%가 되는 길이를 표피 깊이라고
                부릅니다. 자기 투자율을 진공의 값 μ₀로 놓으면 1 / √(π f μ₀ σ)입니다. f는 초당 진동수, σ는
                전기 전도도입니다. 구리·니켈 3.1 MS/m에서는 4.5 kHz에 약 4.3 mm, 35 kHz에 약 1.5 mm입니다.
                실제로 분리된 작은 동전의 전류는 아래에서 설명하는 고리 계산을 씁니다.
              </p>
            </Notes>
          </div>
          <div className="stack">
            <h3>치수와 전도도를 바꾼 48가지 조합</h3>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>가장 가까운 장수</th>
                    <th>주파수 변화</th>
                    <th>위쪽 힘</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rankHz.map((v, j) => (
                    <tr key={j}>
                      <th>{j + 1}장</th>
                      <td>{v}회</td>
                      <td>{data.rankForce[j]}회</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              가장 가까운 장수는 조건에 따라 달라집니다. 힘이 다섯 장과 가장 비슷했던 조합은 48개 중 세
              개입니다. 두 장을 동전 시험에 쓰는 이유는 높이를 바꿨을 때의 신호 차이가 뚜렷하고 얇은 턱 안에
              담기기 때문입니다.
            </p>
            <Notes title="48가지가 나오는 과정">
              <p>
                권선과 시편 사이를 8.6, 9.6, 10.6 mm 세 가지로 정합니다. 각 거리에서 동전은 전도도 ±10%와
                가장자리 두께 1.5, 1.7 mm를 조합합니다. 이 네 조건은 실물 공차를 알기 전에 차이의 크기를
                확인하기 위한 가정입니다.
              </p>
              <p>
                합금도 네 조건입니다.{" "}
                <Out href="https://perso.ens-lyon.fr/thierry.alboussiere/PF2011.pdf#page=3">
                  갈륨계 합금 전도도 문헌 범위
                </Out>
                의 2.30과 3.46 MS/m에{" "}
                <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=2">
                  건조 질소에서 유리와 만나는 각도
                </Out>{" "}
                두 끝 121.5°와 146.8°를 조합했습니다. 각 조건마다 중력과 표면장력을 균형시켜 액면 곡선을
                구합니다. 유리에 달라붙은 산화막까지 같은 모양이라는 가정은 하지 않습니다.
              </p>
              <p>
                같은 거리에서 네 가지 합금 조건마다 네 가지 동전 조건을 대조합니다. 세 거리에서 3 × 4 × 4 =
                48가지입니다. 각 조합에서 동전 한 장부터 여섯 장까지 비교해 차이가 가장 작은 장수를
                셌습니다.
              </p>
            </Notes>
          </div>
        </div>
        <div className="space stack">
          <Notes title="동전의 테두리 두께를 그대로 쓰면 생기는 오차" open>
            <div className="pair">
              <div className="stack">
                <p>
                  <Out href="https://www.bok.or.kr/eng/main/contents.do?menuNo=400113">
                    한국은행의 100원 규격
                  </Out>
                  은 지름 24 mm, 5.42 g, 구리 75%와 니켈 25%입니다.{" "}
                  <Out href="https://en.numista.com/1037">Numista의 두께 1.6 mm</Out>를 쌓는 간격으로
                  씁니다. 무늬가 있는 동전 전체를 이 두께의 금속으로 채우면 실제보다 무거워집니다.
                </p>
                <p>
                  <Out href="https://kupfer.de/wp-content/uploads/2020/11/Final_i14_WEB_doppel.pdf#page=6">
                    CuNi25의 밀도 8.9 g/cm³
                  </Out>
                  로 질량을 나누고 다시 원의 넓이로 나누면 두께 {n(data.depth, 3)} mm가 됩니다. 이 얇은
                  원판을 1.6 mm마다 가운데에 둡니다.{" "}
                  <Out href="https://kupfer.de/wp-content/uploads/2020/11/Final_i14_WEB_doppel.pdf#page=9">
                    20 °C 전도도 3.1 MS/m
                  </Out>
                  도 재료표에서 가져왔습니다. 주조·압연과 무늬가 다른 실제 주화는 따로 재야 합니다.
                </p>
              </div>
              <div className="stack">
                <div className="gridtable">
                  <table>
                    <thead>
                      <tr>
                        <th>손실 성분의 정점</th>
                        <th>전체 두께</th>
                        <th>질량 보정</th>
                        <th>실측</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.source.map(({ full, reduced, observed }, j) => (
                        <tr key={j}>
                          <th>{["미국 5센트", "미국 1센트", "한국 100원"][j]}</th>
                          <td>{n(full, 2)}</td>
                          <td>{n(reduced, 2)}</td>
                          <td>{observed === null ? "미측정" : n(observed, 1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  단위는 kHz입니다. 동전 면에 수직으로 균일한 자기장을 걸고 주파수를 바꾼{" "}
                  <Out href="https://pure.manchester.ac.uk/ws/files/76658905/JohnDavidsonTensorsOfCoinsManuscript_20_11_17.pdf#page=12">
                    Davidson 연구진의 미국 동전 측정표 9
                  </Out>
                  와 비교했습니다. 미국 5센트는 전도도 3.19 MS/m, 1센트는 도금을 생략한 아연 16.7 MS/m와{" "}
                  <Out href="https://periodic-table.rsc.org/element/30/zinc">밀도 7.134 g/cm³</Out>로
                  근사했습니다.
                </p>
                <p>
                  여기서 찾은 정점은 동전의 자기 응답에서 손실을 나타내는 성분이 가장 커지는 주파수입니다.
                  위 회로가 자유롭게 진동하는 약 36 kHz와 구분하세요. 두 미국 동전에서 질량 보정은 실험과의
                  차이를 줄였습니다. 한국 주화의 측정란은 비워 두었습니다.
                </p>
              </div>
            </div>
          </Notes>
          <Notes title="코일 안의 전류와 힘을 계산한 방법">
            <p>
              구리선의 단면을 20칸, 동전 반지름을 54칸으로 나눕니다. 동전의 두께 방향도 비슷한 간격으로
              나눕니다. 한 칸을 한 바퀴의 고리로 보고 저항 R과 고리끼리 자기장을 주고받는 정도를 나타내는
              행렬 L을 구합니다. 각 고리의 전압은 R i + L di/dt입니다. 코일은 각 바퀴의 총전류를 같게 묶고,
              동전은 외부에서 가하는 전압을 0으로 둡니다.
            </p>
            <p>
              계산에 큰 영향을 주는 전류 분포 20개로 줄여 회로에 연결합니다. 코일 양단의 전압을 구하고
              자극이 끝난 뒤 진동하는 항에서 주파수와 감쇠율을 읽습니다. 연결선은 0.20 Ω, 0.25 µH입니다.
              동전과 합금에 생긴 열은 각 칸의 전류 실효값 제곱에 그 칸의 저항을 곱해 더합니다.
            </p>
            <p>
              힘은 표적의 각 고리 위치에서 코일이 만드는 반지름 방향 자기장과 고리 전류를 곱해 한 주기 동안
              평균한 값입니다. 결합 인덕턴스를 거리로 미분하는 방법으로도 확인합니다. 선의 단면을 37칸, 표적
              반지름을 72칸으로 늘렸을 때 두 장의 변화량은 약 469.3에서 470.3 Hz로 바뀝니다. 이 차이는 계산
              격자에서 오는 오차만 보여 줍니다.
            </p>
            <p>
              이 계산은 철심 없는 코일과 정지한 금속의 중심이 일치할 때 적용합니다. 받침 한쪽으로 코일을
              옮기거나 철심을 넣고 액면이 움직일 때는 주변 자기장과 금속 안의 전류를 다시 구해야 합니다.
            </p>
          </Notes>
          <Plans>
            <Plan file="coin.csv">77가지 간격과 장수</Plan>
            <Plan file="coin-sensitivity.csv">거리와 재료 변화</Plan>
            <Plan file="coin-mesh.csv">계산 간격을 줄인 비교</Plan>
          </Plans>
        </div>
      </Part>
      <End
        paths={[
          [
            "/build/?item=coin#price",
            "국내 비용과 준비물",
            "틀과 접속부, 도구와 측정기는 직접 가격을 넣습니다.",
          ],
          [
            "/fountain/poles/#lateral",
            "힘은 다른 방법으로",
            "구리 고리가 직접 움직인 거리로 방향을 확인합니다.",
          ],
          ["/fountain/bottle/", "병과 코일 사이의 틈", "종이 원통을 넣었다가 꺼낼 수 있는지 확인합니다."],
        ]}
      />
    </div>
  )
}
