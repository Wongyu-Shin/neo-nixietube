import { Lead, Part, Go, Plate, Plan, Plans, Notes, Step, Out, End } from "../../../ui"
import { repo, won } from "../../../paths"
import { initialize, total } from "../../../build/bill"
import { Depth, Loss, Readout } from "./bench"
import "../contact.css"
import "./pail.css"
export const metadata = {
  title: "유리 한 장의 순전하 · 멀티미터용 전하 상자",
  description:
    "상자 두 겹과 전지식 회로로 유리에서 오래 남는 전하를 읽는 설계입니다. 인쇄 도안과 회로 모의실험, 측정 기록 계산기를 제공합니다.",
}
const code = repo + "/blob/main/workshop/"
const source =
  "https://www.microchip.com/content/dam/mchp/documents/MSLD/ProductDocuments/DataSheets/MCP6001-1R-1U-2-4-1-MHz-Low-Power-Op-Amp-DS20001733L.pdf"
const cap = "https://product.tdk.com/en/search/capacitor/ceramic/lead-mlcc/info?part_no=FA18C0G2A102JNU06"

export default function Pail() {
  return (
    <div className="ctPage">
      <Lead
        tag="02　/　맨유리　·　한 채널로 시작하기"
        title={
          <>
            상자 안에
            <br />
            유리 한 장
          </>
        }
        aside={
          <Plate
            name="pail-hero"
            priority
            alt="구리색 감지 상자와 검은 외피의 차폐 상자 사이에 틈이 있고, 마른 유리판이 위에서 내려온다"
          />
        }
        trail={[
          ["depth", "상자 크기"],
          ["delay", "옮기는 시간"],
          ["wire", "회로와 비용"],
          ["record", "전압 기록"],
          ["decision", "결과 해석"],
        ]}
      >
        <p>
          합금과 떨어진 뒤 유리에 전하가 몇 초나 남을까요?{" "}
          <strong>마른 시료를 금속 상자에 넣었다가 꺼내면</strong> 벽에 닿지 않아도 전압이 달라집니다. 그
          차이를 전지식 멀티미터로 읽는 설계입니다.
        </p>
        <p>
          여기서 확인한 것은 계산과 회로 모의실험까지입니다. 집에서는 종이 모형과 전지로 계측을 먼저
          확인합니다. 액체금속이나 깊은 진공이 필요하지 않습니다.
        </p>
        <div className="actions">
          <Go href="#record">100 pC 예제로 읽기</Go>
          <Go href="/fountain/contact/" quiet>
            재료 실험으로
          </Go>
        </div>
      </Lead>
      <Part
        id="depth"
        tag="01　/　패러데이 통"
        title="닿지 않고도 전하를 재는 이유"
        intro="전하를 띤 물체가 들어오면 도체의 안쪽 벽에 반대 부호의 전하가 모입니다. 회로가 그만큼 전하를 보내거나 받아서 벽의 전압을 일정하게 유지합니다. 물체를 꺼내면 변화가 거꾸로 일어납니다."
      >
        <Depth />
        <div className="pair space plParts">
          <Plate
            name="pail-open"
            alt="왼쪽부터 바깥 차폐 상자, 흰 절연 받침을 단 안쪽 감지 상자, 유리 슬라이드"
          />
          <div>
            <h3>두 상자는 서로 닿지 않습니다</h3>
            <p>
              감지용 안쪽은 40 × 20 × 70 mm, 차폐용 바깥쪽은 56 × 36 × 80 mm입니다. 위는 열고 나머지 다섯
              면은 각각 틈 없이 연결합니다. 색은 역할을 구분합니다.
            </p>
            <p>
              가로 26 mm, 세로 76 mm, 두께 1 mm인 유리의 아래 끝에서 10 mm 위를 검사 위치로 잡았습니다. 안쪽
              입구를 기준으로 그 자리를 40 mm 넣으면 손잡이 쪽은 바깥 입구 위로 21 mm 남습니다.
            </p>
            <p>
              그림의 받침과 전선은 배치 예입니다. 이음새는 같은 상자 안에서만 전기가 통해야 합니다. 접착제에
              전기가 통하는지 확인하고 절단면을 덮습니다. 감지 상자와 선은 고정합니다.
            </p>
          </div>
        </div>
        <Plans>
          <Plan file="pail-inner.pdf">안쪽 상자와 종이 모형</Plan>
          <Plan file="pail-outer.pdf">바깥 상자</Plan>
          <Plan file="pail-loss.csv">깊이별 손실과 격자 검산</Plan>
        </Plans>
        <Notes title="40 mm에서 약 0.73%라는 계산의 전제">
          <p>
            <Out href="https://cdn.pasco.com/product_document/Faraday-Ice-Pail-ES-9042A-Manual.pdf">
              패러데이 통 실험
            </Out>
            의 원리를 슬라이드에 맞춰 계산했습니다. 유리가 중앙에 있고 그 위 지름 5 mm 안에만 한 부호의
            전하가 있다고 둡니다. 반대쪽 전하, 손잡이, 표면 누설, 틈과 선은 계산에 넣지 않았습니다.
          </p>
          <p>
            전하가 통에 얼마나 잘 잡히는지 보려고 감지 상자만 가상으로 1 V, 다른 도체는 0 V로 둡니다. 각
            위치 전위의 숫자가 그 위치의 전하에 대한 감도입니다. 입구 전위를 가장 불리하게 전부 0 V로 두고,
            유리와 공기의 유전율 경계에서 전기 변위가 연속되도록 계산합니다. 원을 둘러싼 정사각형에서 감도가
            가장 낮은 점을 씁니다.
          </p>
          <p>
            유리의 상대유전율을 7로 가정한 경우 최대 격자 간격을 0.65 mm에서 0.45 mm로 줄이면 40 mm의 입구
            손실은 0.73493%에서 0.73480%로 변합니다. 빈 통의 중심값은 직사각형의 급수 해와 비교합니다.{" "}
            <Out href={code + "icepail.py"}>계산과 검산 코드</Out>
          </p>
          <p>
            상자 바깥에서 기준 신호가 충분히 작아야 합니다. 시료가 멀어질수록 값이 더 바뀌는지, 40 mm와 50
            mm에서 값이 비슷한지 각각 봅니다. 다른 표면에도 전하가 있으면 상자 안의 합만 읽힙니다.
            슬라이드의 실측값을 계산한 0.735%로 일괄 보정하지 않습니다.
          </p>
        </Notes>
      </Part>
      <Part
        id="delay"
        tag="02　/　가장 먼저 따질 한계"
        title="옮기는 2초 동안 얼마가 남을까"
        intro="전하 100 pC는 지름 5 mm 안에 고르게 분포할 때 약 5.1 µC/m²입니다. 사라지는 속도가 빠르면 이 정도의 전하도 상자에 도착할 때는 거의 보이지 않습니다."
      >
        <Loss />
        <p className="space">
          같은 조건의 서로 다른 시료를 짧은 지연과 긴 지연에 나누고, 분리 완료부터 상자 안에 넣기까지의
          시간과 전압을 읽기까지의 시간을 모두 기록합니다. 비교표에는 분리 완료부터 2.5초 칸의 전압을 읽을
          때까지 실제로 걸린 시간을 적습니다. 같은 시료로 반복하면 첫 측정 동작이 다음 시험에 영향을 줍니다.
          옮기는 동안 이미 사라진 전하는{" "}
          <a className="source" href="../#meter">
            분리 순간을 보는 두 채널
          </a>
          로 다시 확인합니다.
        </p>
      </Part>
      <Wiring />
      <Reader />
    </div>
  )
}

function Chip() {
  return (
    <svg
      className="plChip"
      viewBox="0 0 425 229"
      role="img"
      aria-label="MCP6002 PDIP 8핀을 위에서 본 배선. 좌측 위 1번부터 아래 4번, 우측 아래 5번부터 위 8번 순서입니다."
    >
      <rect x="136" y="15" width="153" height="198" rx="11" fill="#262b2d" stroke="#5c6366" />
      <path d="M198 15a14 14 0 0 0 28 0" fill="#161819" stroke="#61696c" />
      <circle cx="153" cy="30" r="3" fill="#ff9457" />
      <text x="212" y="111" textAnchor="middle" fontSize="15" fontWeight="bold" fill="#fff">
        MCP6002
      </text>
      <text x="212" y="133" textAnchor="middle" fontSize="13" fill="#ccc">
        위에서 본 모습
      </text>
      {["출력 · V", "입력 · R4", "기준 B", "전지 음극 N"].map((v, i) => {
        const y = 48 + i * 45
        return (
          <g key={i} transform={"translate(0," + y + ")"} fontSize={15} fill="#f3e9dd">
            <text x="108" y="5" textAnchor="end">
              {v}
            </text>
            <text x="316" y="5">
              {["전원 P", "기준 B · COM", "7번과 연결", "분압 중간"][i]}
            </text>
            {[i + 1, 8 - i].map((n, j) => (
              <g key={n}>
                <rect
                  x={j ? 289 : 118}
                  y="-7"
                  width="18"
                  height="14"
                  rx="2"
                  fill={n === 7 || n === 6 || n === 3 ? "#8fceca" : "#eda167"}
                />
                <text x={j ? 270 : 154} y="5" fontWeight="bold" textAnchor="middle">
                  {n}
                </text>
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}

function Wiring() {
  return (
    <Part
      id="wire"
      tag="03　/　마른 회로"
      title="배터리 세 개로 두 방향을 교정합니다"
      intro="멀티미터를 금속박에 바로 대면 전하가 빨리 빠집니다. 중간에 전하 증폭기를 둡니다. 이 회로의 축전기 Cf는 받은 전하를 잠깐 저장하고, 멀티미터는 그에 비례하는 출력 전압을 읽습니다."
    >
      <div className="ctCircuit">
        <Chip />
        <div>
          <h3>검은 리드선의 자리는 7번입니다</h3>
          <p>
            <Out href={source}>MCP6002-I/P</Out> 안에 증폭기가 두 개 있습니다. 오른쪽이 전원 중간 전압 B를
            만듭니다. 왼쪽은 상자의 전하를 읽습니다. B는 이 회로 안에서만 쓰는 기준입니다.
          </p>
          <p>
            전지를 빼고 배선합니다. 전지식 멀티미터의 COM은 B, 빨간 선은 직류 전압 V 단자입니다. 전류 단자를
            쓰지 않습니다. B를 전지 음극이나 접지에 잇지 말고 충전기와 USB를 뺍니다.
          </p>
        </div>
      </div>
      <div className="ctTable space">
        <table>
          <thead>
            <tr>
              <th>부품</th>
              <th>어디에 연결하나</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>전원과 C0</th>
              <td>
                AA 알카라인 세 개의 양극 바로 옆에 220 Ω ¼ W 저항 R0을 직렬로 둡니다. 그 뒤가 P(8번), 음극이
                N(4번)입니다. 100 nF를 8번과 4번 가까이 답니다.
              </td>
            </tr>
            <tr>
              <th>R1 · R2</th>
              <td>
                P와 5번 사이에 10 kΩ, 5번과 N 사이에도 10 kΩ입니다. 6번과 7번을 잇고 3번을 7번에 잇습니다.
                전원을 넣으면 B와 N 사이가 P와 N 사이 전압의 절반에 가까운지 먼저 봅니다.
              </td>
            </tr>
            <tr>
              <th>R3 · R4</th>
              <td>
                바깥 상자는 R3(1 kΩ)을 거쳐 B에, 안쪽 상자는 R4(1 MΩ)를 거쳐 2번에 잇습니다. 두 상자를
                합치거나 시료에 선을 연결하면 안 됩니다.
              </td>
            </tr>
            <tr>
              <th>Cf · 영점</th>
              <td>
                출력 1번과 입력 2번 사이에 1 nF를 답니다. 그 옆에 같은 두 핀을 잠깐 이어 주는 접점을 병렬로
                둡니다. 전원을 넣을 때 닫고, 읽는 동안 엽니다.
              </td>
            </tr>
            <tr>
              <th>Ccal · R5 · R6</th>
              <td>
                안쪽 상자에서 별도 1 nF 축전기 Ccal을 거친 점을 U라고 부릅니다. U에서 1 kΩ을 거쳐 B로, 또
                U에서 22 kΩ을 거쳐 선택선으로 갑니다. 선택선 끝은 평소 연결하지 않습니다.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>금속박을 고정하고 손을 뗍니다</h3>
          <p>
            전원을 넣기 전에는 상자 한 개의 각 면이 서로 이어지고 두 상자 사이는 절연되는지 봅니다. 절연이
            나빠지기 쉬운 곳은 2번 핀과 금속박, 두 축전기 주변입니다. 표면을 깨끗하고 건조하게 유지하고 선을
            짧게 고정합니다.
          </p>
          <p>
            전지를 연결한 뒤 영점 접점을 닫았을 때 1번과 B가 거의 같은지 확인합니다. 아무것도 넣지 않고
            접점을 열었을 때 값이 한쪽으로 흐르는지 살핍니다. 크게 변하면 기판과 배선부터 점검합니다.
          </p>
        </div>
        <div className="stack">
          <h3>국내에서 가격을 확인한 부분</h3>
          <p>
            증폭기, 축전기 세 개, 저항 다섯 묶음, 전지 홀더, 시험용 보드와 두 장의 도안에 기본 배송료 한
            번을 더해 {won(total(initialize("pail"), {}).known)}입니다. 저항은 열 개씩 구입하는 조건입니다.
          </p>
          <p>
            전지·금속박·절연 받침·접점·배선·전압계와 기준 용량 실측 비용은 별도입니다. 세 번째 배선표는
            화면에서 읽을 수 있습니다. 처음에는 종이로 치수만 확인합니다.
          </p>
          <Go href="/build/?item=pail#price">부품과 국내 판매처</Go>
          <p>
            시험실 시료 후보는{" "}
            <Out href="https://www.marienfeld-superior.com/microscope-slides-thickness-approx-1-mm.html">
              Marienfeld 1000412
            </Out>
            입니다. 제조사가 소다석회 유리, 두께 1 ± 0.05 mm, 무지 연마형으로 명시합니다.{" "}
            <Out href="https://4science.net/shop/goods/1588">국내 판매처</Out>에는 50장 8,800원과 배송료
            4,400원이 표시됩니다. 실제 견적과 추가 표면 처리 여부는 로트별로 확인합니다.
          </p>
          <Go quiet href="/build/?item=pailGlass#price">
            시료 한 묶음 추가하기
          </Go>
        </div>
      </div>
      <Plans>
        <Plan file="pail-wire.pdf">핀별 배선표와 기록지</Plan>
        <Plan file="contact-pairs.pdf">시험실용 · 새 유리 세 쌍 비교표</Plan>
        <Plan file="pail.cir">ngspice 회로</Plan>
        <Plan file="pail-spice.csv">16가지 조건의 응답</Plan>
      </Plans>
    </Part>
  )
}
function Reader() {
  return (
    <>
      <Part
        id="record"
        tag="04　/　기록과 모의실험"
        title="넣기 전, 안에 있을 때 두 번, 꺼낸 뒤"
        intro="양의 전하가 들어오면 이 회로의 출력 전압은 내려갑니다. 첫 값과 마지막 값의 평균에서 안쪽 값을 빼면 부호가 바로 서고, 시간에 따라 일정한 속도로 흐르는 영점도 상쇄됩니다."
      >
        <Readout />
        <div className="space">
          <Notes title="실물에서 여섯 줄을 기록하는 순서">
            <Step n="1" title="선택선을 움직여 기준 전하를 만듭니다">
              <p>
                영점 접점을 닫습니다. COM을 B에 둔 채 U의 전압부터 잽니다. 선택선을 열었을 때를 기준으로 P에
                연결했을 때의 전압 변화와 N에 연결했을 때의 변화를 각각 적습니다. 두 곳을 동시에 잇지
                않습니다. 변화를 잰 뒤 선택선을 떼고 출력 1번을 읽도록 전압계를 옮깁니다.
              </p>
              <p>
                기준 전하(pC)는 Ccal의 실측 용량(nF)과 전압 변화(mV)를 곱합니다. 모의실험에서는 1 nF와
                +95.36 mV로 약 +95.36 pC가 됩니다. Ccal의 오차는 그대로 판독에 영향을 줍니다. 예제 조건에서
                0.95 nF를 1 nF로 넣어 차이를 보세요.
              </p>
            </Step>
            <Step n="2" title="교정을 양쪽으로 한 번씩 기록합니다">
              <p>
                시료 없이 영점 접점을 닫고 시작합니다. 0.1초에 열고 0.9초에 선택선을 P에 이었다가 2.9초에
                뗍니다. 0.5, 1.5, 2.5, 4.5초의 출력 전압을 mV로 적습니다. 다시 영점을 잡고 N에 대해서도
                반복합니다. 한 줄을 읽는 동안 영점을 다시 잡지 않습니다.
              </p>
              <p>
                표시 범위를 고정하고 전압계의 실제 갱신 시점과 지연을 확인합니다. 숫자가 빠르게 바뀐다면
                표시창과 시계를 함께 촬영합니다. 각 시점의 값이 구분되지 않는 계측기는 이 계산에 쓰지
                않습니다.
              </p>
            </Step>
            <Step n="3" title="선택선을 열어 두고 같은 동작을 반복합니다">
              <p>
                이제 선택선을 건드리지 않습니다. 대신 0.9초에 시료를 넣고 2.9초에 꺼냅니다. 대조 전·후는
                접촉 직전에서 멈춘 동작의 앞뒤입니다. 시료 전·후는 실제 접촉을 포함한 동작의 앞뒤입니다.
                집에서는 두 종이 조각 모두 접촉 없이 다뤄 동작만으로 값이 달라지는지 봅니다.
              </p>
              <p>
                감지 상자에 손이나 시료가 닿거나, 금속 잔사가 보이거나, 손잡이를 바꿨다면 이 비교에서
                제외합니다. 재료 시험에서는 보호 설비를 갖춘 시험실에서 회수 용기 안에 합금을 남겨 두고 마른
                유리만 옮깁니다. 두 상자에는 액체금속을 넣지 않습니다.
              </p>
            </Step>
          </Notes>
          <Notes title="차이 계산과 판독 보류 기준">
            <p>
              한 줄에서 S = (0.5초 값 + 4.5초 값)/2 − 2.5초 값입니다. 교정 두 줄의 S를 각 기준 전하로 나눈
              감도의 평균을 K(mV/pC)로 씁니다.
            </p>
            <div className="ctFormula">
              순전하 차이(pC) = [(시료 후 S − 시료 전 S) − (대조 후 S − 대조 전 S)] / K
            </div>
            <p>
              1.5초와 2.5초 사이 변화에서 시작과 끝 전압 차의 1/4을 빼 머무는 동안의 변화량을 봅니다. 이
              값이 네 눈금과 |S|의 3%보다 모두 크거나, 시작과 끝이 10 mV 넘게 다르면 보류합니다.
            </p>
            <p>
              전압 한계에는 전압계와 회로 중 더 좁은 범위를 적습니다. 출력이 한 눈금 안으로 한계에 접근하면
              계산하지 않습니다. 교정의 방향별 감도가 1 mV/pC에서 12% 넘게 벗어나거나, 두 감도의 차이가
              평균의 5%를 넘으면 보류합니다. 대조·시료 중 한 줄이 두 교정 중 큰 신호의 1.2배를 넘는 경우도
              보류합니다.
            </p>
            <p>
              한 번 읽을 때 한 눈금씩 흔들린다고 두면 S 한 개의 오차 한도는 두 눈금, 네 S를 합치면 여덟
              눈금입니다. 이 값과 대조 변화 두 배 중 큰 쪽을 넘지 못하면 보류합니다. 모두 이 설계를 위한
              선별 규칙입니다. 계측기의 정확도나 통계적 검출 한계를 보증하지 않습니다.
            </p>
          </Notes>
          <Notes title="교정이 맞아도 100 pC가 93 pC로 보이는 경우">
            <p>
              <Out href={cap}>1 nF 후보의 제조사 표</Out>에는 절연저항 최솟값이 10,000 MΩ으로 표시됩니다.
              실제 사용 전압에서의 누설은 직접 확인해야 합니다. 두 축전기에 각각 10 GΩ을 병렬로 붙인
              조건에서는 교정 양쪽이 거의 1 mV/pC여도 시료를 읽으면 약 93 pC로 줄어듭니다. 교정 중에는 U의
              전압이 유지되어 Ccal 쪽으로 전류가 계속 흐르지만 시료를 넣은 뒤에는 이 전류가 없습니다.
            </p>
            <p>
              기준 회로는 누설 저항 각각 1 TΩ, 입력 오차 1 pA, 배선 용량 80 pF, 전압계 입력 10 MΩ, 전지 합계
              4.5 V로 가정합니다. 전하가 0.2초에 걸쳐 들어왔다가 반대로 돌아갑니다. 1 TΩ은 구매 규격이
              아닙니다.
            </p>
            <p>
              <Out href={code + "pailcircuit.py"}>ngspice 계산</Out>은 직류 이득 10만, 단위 이득 대역폭 약 1
              MHz의 단순화한 증폭기를 사용합니다. 제조사 칩의 동작·잡음, 접점 튐, 절연체의 기억 효과, 손과
              전선의 움직임까지 검증하지 않았습니다. 전기 교정은 입구와 시료의 실제 결합을 검증하지도
              않습니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part id="decision" tag="05　/　해석" title="상자 측정으로 답할 수 있는 질문">
        <div className="pair">
          <div>
            <h3>같은 부호가 반복되면</h3>
            <p>
              유리와 고정부를 통틀어 대조보다 큰 순전하 변화가 있었다는 단서입니다. 상자를 비운 채 배선을
              건드린 기록과 손잡이만 움직인 기록을 남깁니다. 알려진 전하를 띤 고체나 별도의 전하계로 감도를
              확인하고, 새 유리와 같은 시간 조건에서 다시 비교합니다.
            </p>
          </div>
          <div>
            <h3>아무것도 보이지 않으면</h3>
            <p>
              처음에 생긴 전하가 작았는지, 옮기는 동안 사라졌는지, 유리의 양전하와 음전하가 상쇄됐는지
              구별되지 않습니다. 지연 시간을 바꾸고 분리 순간의 전압과 표면 위치별 전위를 따로 봅니다.
            </p>
          </div>
        </div>
        <div className="note space">
          <b>마지막 판단은 다시 유리에서 합니다.</b> 깨끗하게 드러난 면적을 찍고, 유리와 합금의 전하가
          반대로 남는지 확인합니다. 그 상태에서 예상한 위치에 실제 빛이 발생하는지를 따로 검증해야 합니다.
          상자에서 전하를 읽는 것만으로 조명의 밝기를 정할 수는 없습니다.
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/contact/#release", "재료와 산화막", "어디에 자국이 남았나"],
          ["/fountain/contact/#meter", "분리 순간", "두 전극으로 다시 읽기"],
          ["/fountain/contact/#light", "조명 가능성", "방전과 빛의 양을 구별하기"],
        ]}
      />
    </>
  )
}
