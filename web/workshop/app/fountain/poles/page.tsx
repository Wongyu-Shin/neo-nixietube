import { Lead, Part, Plans, Plan, Figures, Plate, Go, Step, Notes, End, Out } from "../../ui"
import { number as n, won } from "../../paths"
import { total, initialize } from "../../build/bill"
import { Coast, Workbench, Contrast } from "./motion"
import { Measure } from "../test/measure"
import { Wires } from "../test/wiring"
import parts from "../../data/rodParts.json"
import check from "../../data/coast.json"
import "../vessel/rod.css"
export const metadata = { title: "바닥 코일 · 구리 고리 시험 도면과 판독" }
export default function Poles() {
  return (
    <>
      <Lead
        tag="02　/　받침 제작　·　대기압"
        title={
          <>
            전류가 끊긴 뒤<br />
            처음 멎는 순간
          </>
        }
        aside={
          <Plate
            name="rod-test"
            priority
            alt="작은 코일 네 개와 그 위로 실에 매달린 구리 고리, 뒤쪽의 독립된 지지대"
          />
        }
        trail={[
          ["make", "도면"],
          ["wind", "감기"],
          ["circuit", "5 V 회로"],
          ["predict", "회전 계산"],
          ["photo", "사진 판독"],
          ["compare", "시험 기록"],
        ]}
      >
        <p>
          바닥에서 만든 자기장이 틈을 건너 도체에 힘을 줄 수 있는지 확인합니다. 유리와 액체금속은 쓰지
          않습니다. 매단 구리 고리는 이 시험을 마치면 치웁니다.
        </p>
        <p>
          전류가 끊겨도 고리는 관성으로 더 돌아갑니다. 그동안 실이 비틀려 돌아오려는 힘이 커집니다. 방향이
          바뀌기 직전에 회전각을 가장 크게 읽을 수 있습니다.
        </p>
        <div className="actions">
          <Go href="#make">실제 크기 도면</Go>
          <Go href="#predict" quiet>
            시간에 따른 각도
          </Go>
        </div>
      </Lead>
      <Part
        id="make"
        tag="01　/　출력과 맞춤"
        title="높은 위치에서 시작합니다"
        intro="고리의 위치를 바꿀 때는 실 길이를 그대로 둡니다. 뒤의 지지대 아래에 높이판을 넣으면 고리와 실이 함께 올라갑니다."
      >
        <Workbench />
        <div className="space pair">
          <div className="stack">
            <h3>한 벌만 출력해서 확인할 것</h3>
            <p>
              실패의 둥근 턱을 바닥에 놓고 출력합니다. 구멍 지름은 10.2 mm, 선을 감는 면은 11.2 mm입니다.
              벽이 0.5 mm라서 출력 미리보기에서 벽이 끊기면 진행하지 않습니다. 심과 아래판의 맞춤을 확인한
              다음 네 벌을 만듭니다.
            </p>
            <p>
              <Out href="https://fair-rite.com/product/rods-4061378111/">페라이트 4061378111의 공차</Out>는
              지름 9.5 ± 0.3 mm, 길이 25.4 ± 0.8 mm입니다. 구멍과 지지대의 실제 안지름은 출력 후 달라질 수
              있습니다. 막대를 누르거나 갈지 말고 출력 치수를 조정합니다.
            </p>
            <p>
              심 끝과 실패 윗면 높이가 모두 같도록 맞춥니다. 짧은 심 밑에는 비금속 조각을 받칩니다. 긴 심
              하나만 튀어나오면 가장 긴 심에 맞춰 나머지도 올리고 실제 간격을 다시 잽니다. 흔들리는 심은
              얇은 절연 띠로 잡고 위에서 뺄 수 있게 합니다.
            </p>
            <p>
              발은 탁자에 따로 고정합니다. 높이판과 발의 두 구멍은 고정 위치를 맞추는 용도입니다. 받침이
              떨리거나, 높이판을 바꿔도 고리 중심이 돌아오지 않으면 전원을 연결하지 않습니다.
            </p>
          </div>
          <div className="stack">
            <Plate
              name="rod-pack"
              alt="앞 한 코일의 실패와 아래판을 들어 올려 검은 페라이트 심이 보이는 그림"
            />
            <Figures
              items={[
                ["원형 받침", "Ø60 mm"],
                ["막대 중심 반지름", n(parts.offset, 3) + " mm"],
                ["인접한 턱 사이", "0.40 mm"],
                ["수지 부피¹", n(parts.plastic, 1) + " cm³"],
              ]}
            />
            <small>
              ¹ 수지 심 네 개와 고리 감기 틀을 제외한 완전 충전 체적입니다. 지지대는 옆면을 바닥에 놓습니다.
              휘어지거나 걸리는 출력물은 쓰지 않습니다.
            </small>
          </div>
        </div>
        <div className="space">
          <Plans>
            <Plan file="rod.pdf">조립·정렬·표식 A4</Plan>
            <Plan file="rod-log.pdf">두 묶음 기록지 A4</Plan>
            <Plan file="rod-witness.step">높이판 세 장 포함 조립체</Plan>
          </Plans>
          <Notes title="출력 파일 10종과 필요한 수량" open>
            <p>
              STL 단위는 mm입니다. 임의 크기 맞춤을 끄고 지름과 구멍을 먼저 확인합니다. 지지대와 발은 결합한
              상태에서 고정합니다. 권선 자리를 나타내는 STEP의 고리 모양 솔리드는 구리선이 차지할
              공간입니다.
            </p>
            <Plans>
              <Plan file="rod-seat.stl">원형 받침 × 1</Plan>
              <Plan file="rod-dummy.stl">대조용 수지 심 × 4</Plan>
              <Plan file="rod-spool.stl">실패 × 4</Plan>
              <Plan file="rod-washer.stl">홈이 있는 아래판 × 4</Plan>
              <Plan file="rod-arm.stl">실을 매달 팔 × 1</Plan>
              <Plan file="rod-foot.stl">고정할 발 × 1</Plan>
              <Plan file="rod-plate0.stl">2 mm 높이판 × 1</Plan>
              <Plan file="rod-plate1.stl">3 mm 높이판 × 1</Plan>
              <Plan file="rod-plate2.stl">4 mm 높이판 × 1</Plan>
              <Plan file="spin-wind-loop.stl">고리 감기 틀 × 1</Plan>
            </Plans>
          </Notes>
          <Notes title="도면의 여유와 실제 여유를 대조합니다">
            <p>
              고리가 어느 방향으로 돌아도 포함되는 원통과 가장 가까운 고정 부품 사이의 거리를 계산했습니다.
              조립체에서는 맞닿는 면을 허용하되 서로 파고드는 부피가 없는지 확인했습니다. 실, 매듭, 접합부,
              붙인 표식과 연결선은 치수를 직접 재야 합니다.
            </p>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>높이</th>
                    <th>부품</th>
                    <th>검사한 쌍</th>
                    <th>닿는 쌍</th>
                    <th>회전 여유</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.check.map(([g, m, k, t, v]) => (
                    <tr key={g}>
                      <th>{g} mm</th>
                      <td>{m}</td>
                      <td>{k}</td>
                      <td>{t}</td>
                      <td>{n(v)} mm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Plans>
              <Plan file="rod-solid.csv">네 높이 간섭 검사</Plan>
              <Plan file="rod-gaps.csv">부품 사이 최단 거리</Plan>
            </Plans>
          </Notes>
        </div>
      </Part>
      <Part
        id="wind"
        tag="02　/　선 감기"
        title="받침에 네 개, 실에는 한 개"
        intro="위에서 내려다보며 네 실패에 같은 방향으로 감습니다. 처음 감은 선을 표시해 두면 선을 전부 풀지 않고도 한 쌍이 반대 방향으로 작동하게 연결할 수 있습니다."
      >
        <div className="pair">
          <div className="stack">
            <Plate
              name="rod-bare"
              alt="위에서 보면 같은 방향으로 감긴 네 실패. 각 실패 아래로 두 선이 나온다."
            />
            <Figures
              items={[
                ["고정 코일 하나", n(parts.perCoil, 2) + " m"],
                ["고리까지 필요한 선", n(parts.wire, 2) + " m"],
                ["고리 구리 질량", n(check.mass, 3) + " g"],
                ["고리 자체의 저항", n(check.resistance * 1000, 1) + " mΩ"],
              ]}
            />
            <small>
              선 길이는 원형 권선과 모서리가 둥근 직사각형 고리의 중심선 합입니다. 단자·연결선·층간
              이동·재작업분을 더 준비합니다.
            </small>
          </div>
          <div>
            <Step n="1" title="0.5 mm 구리선의 바깥지름부터">
              <p>
                0.5 mm는 구리 자체의 지름입니다. 피복을 포함한 선 16가닥이 나란히 놓일 폭이 9.6 mm 안에
                들어야 합니다. 아래에서 시작해 위로 16회, 감는 방향을 유지한 채 아래로 16회씩 두 번
                왕복합니다. 합계는 64회입니다.
              </p>
            </Step>
            <Step n="2" title="홈에서 두 선을 꺼냅니다">
              <p>
                실패의 아래판은 나중에 끼웁니다. 선 끝 두 개를 폭 2.3 mm 홈으로 빼고 풀리지 않게 절연
                고정합니다. 코일 외경이 16 mm를 넘거나 다른 코일에 닿으면 먼저 다시 감습니다. 피복을 벗긴
                단자끼리 닿지 않게 합니다.
              </p>
            </Step>
            <Step n="3" title="손톱만 한 고리를 만듭니다">
              <p>
                고리 감기 틀에 여섯 번 나란히 감아 전선 중심 기준 폭 14 × 높이 16 mm, 모서리 반지름 2 mm인
                고리를 만든 뒤 뺍니다. 윗변 가운데에 실을 묶어 매달아 둡니다. 양 끝을 이어 놓으면 닫힌 고리,
                떼어 놓으면 열린 고리입니다. 두 상태의 크기와 질량이 같도록 접점을 고정합니다.
              </p>
            </Step>
            <Step n="4" title="표식을 붙이고 흔들림을 확인합니다">
              <p>
                A4의 흑백 표식을 고리 윗변 중앙에서 앞쪽 5.2 mm에 붙입니다. 반대쪽에 같은 무게의 조각을
                둡니다. 실을 흔들지 않고 조금 비틀어 놓습니다. 좌우 진자가 되거나 접점이 흔들리면 다시
                맞춥니다. 고리에는 전원선을 연결하지 않습니다.
              </p>
            </Step>
          </div>
        </div>
      </Part>
      <Part
        id="circuit"
        tag="03　/　구동과 중단"
        title="고리 시험은 5 V에서만 합니다"
        intro="기판이 두 쌍의 전류 방향을 정합니다. 각 쌍에는 별도의 저항이 필요합니다. 합금용 3 A 계산 조건을 이 회로에 적용하지 않습니다."
      >
        <div className="pair">
          <div className="stack">
            <Wires />
            <Plans>
              <Plan file="RodLoop.ino">Uno R3 · 바닥 코일 두 단계</Plan>
            </Plans>
            <p>
              Arduino IDE에서 같은 이름의 RodLoop 폴더에 둡니다. 전용 코드는 단계 1과 2만 받습니다. 숫자 4를
              보내면 단계가 바뀌지 않습니다. 단계는 전압 펄스의 폭을 지정하며 전류가 일정하도록 제어하지
              않습니다.
            </p>
          </div>
          <div className="stack">
            <h3>전원을 분리하고 단자 이름으로 연결</h3>
            <p>
              Uno R3의 D9·D10은 AIN1·AIN2, D11·D3은 BIN1·BIN2, D7은 SLP, D4는 FLT입니다. D2와 GND 사이는
              누를 때만 연결되는 버튼입니다. 방향과 신호를 바꾸는 기판은{" "}
              <Out href="https://learn.adafruit.com/adafruit-drv8833-dc-stepper-motor-driver-breakout-board/pinouts">
                Adafruit #3297
              </Out>
              입니다.
            </p>
            <p>
              Uno는 USB로, 구동 기판의 VMotor는 절연된 5 V 전류 제한 전원으로 공급합니다. 두 장치의 0 V와
              GND는 공통으로 두고 5 V 두 개는 연결하지 않습니다. 전류 제한은 낮게 두고 공급 한도는 1 A를
              넘기지 않습니다. 기판의 전류 제한과 독립적인 전원 차단 수단을 유지합니다.
            </p>
            <p>
              AOUT1에서 4.7 Ω 5 W 저항을 거쳐 동쪽 시작으로 들어갑니다. 동쪽 끝과 서쪽 끝을 이어 서쪽 시작을
              AOUT2로 보냅니다. BOUT1과 BOUT2에도 별도 저항을 쓰고 동쪽, 서쪽 대신 북쪽, 남쪽으로
              연결합니다.
            </p>
            <p>
              한 쌍의 예상 직류 저항은 4.7 + 2 × 0.240 = 5.18 Ω입니다. 출력에서 분리해 측정하고 리드선
              저항과 부품 편차를 확인합니다. A와 B 사이, 코일과 지지대 사이에 도통이 없어야 합니다. 저항은
              불연성 받침 위로 띄웁니다.
            </p>
            <p className="note">
              네 출력은 모두 전압이 바뀝니다. 접지된 오실로스코프 집게를 출력에 대면 단락이 생길 수
              있습니다.{" "}
              <Out href="https://www.tek.com/en/datasheet/floating-measurements-selection-guide">
                절연된 전류 측정이나 정격에 맞는 차동 측정
              </Out>
              을 준비합니다. 준비가 안 되면 무전원 맞춤 시험에서 멈춥니다.
            </p>
          </div>
        </div>
        <div className="pair space">
          <div>
            <Step n="1" title="12 mm에서 1단계">
              <p>
                높이판을 모두 받칩니다. 직렬 모니터를 115200 baud로 엽니다. 버튼을 놓고 <code>1</code>을
                보냅니다. 버튼을 누른 채 <code>a</code>를 한 번 보내 A만 확인합니다. 버튼을 놓고 정지한 뒤{" "}
                <code>b</code>로 B를 확인합니다.
              </p>
            </Step>
            <Step n="2" title="버튼을 놓아 중단을 확인">
              <p>
                버튼을 놓거나 <code>x</code>를 전송하면 출력을 중지합니다. 오류 핀이 낮아지거나 약 0.25초가
                지나면 자동으로 멈춥니다. 다시 명령을 보내기 전에 버튼을 놓습니다. 소프트웨어가 멈출 때를
                대비해 물리적인 전원 차단을 따로 확인합니다.
              </p>
            </Step>
          </div>
          <div>
            <Step n="3" title="한 번에 한 조건만 변경">
              <p>
                전류·위상·발열·중단 동작을 확인한 후 <code>f</code>와 <code>r</code>을 따로 보냅니다. B가
                A보다 ¼주기 늦거나 빠릅니다. <code>s</code>는 두 신호가 같은 위상입니다. 고리가 원위치로
                돌아와 멎은 다음에만 다시 시험합니다.
              </p>
            </Step>
            <Step n="4" title="출력이 제한되면 해당 조건은 제외">
              <p>
                전류 제한이 동작하면 아래 계산과 입력 파형이 다릅니다. 공급 한도를 올려 결과를 맞추지
                않습니다. 고리가 걸리거나 기판 오류, 이상 발열, 냄새 또는 흔들림이 있으면 전원을 분리합니다.
                심과 높이도 전원을 분리하고 바꿉니다.
              </p>
            </Step>
          </div>
        </div>
      </Part>

      <Part
        id="predict"
        tag="04　/　회전 계산"
        title="0.20초에서 끝내면 신호가 작습니다"
        intro="고리를 조금 비틀어 놓고 같은 쪽에서 가장 멀리 간 순간을 두 번 찾습니다. 두 순간의 시간 차가 자유 진동 주기입니다. 두 번째 진폭을 첫 번째로 나눠 다음 주기의 진폭 비율을 정합니다."
      >
        <Coast />
        <div className="space">
          <Notes title="실에 매단 고리의 회전을 계산하는 방법">
            <p>
              회전축에서 먼 곳에 무게를 붙일수록 같은 힘에도 천천히 돌아갑니다. 이를 나타내는 관성 모멘트는
              구리만 있을 때 약 2.01 × 10⁻⁸ kg·m²입니다. 작은 표식은 질량에 축에서 떨어진 거리의 제곱을 곱해
              더합니다. 이 합을 구리만의 값으로 나눈 수가 고리의 관성 배율입니다.
            </p>
            <p>
              마찰이 작고 실이 꼬인 만큼 비례해 되돌리는 경우를 계산합니다. 한 바퀴를 2π 라디안으로 재고,
              주기가 T, 다음 진폭의 비가 u라면 ω = 2π/T, 감쇠율 λ = −ln(u)/T입니다. 초기 자세에서의 변화량
              θ에 다음 식을 적용합니다.
            </p>
            <p className="formula">θ″ + 2λθ′ + (ω² + λ²)θ = 회전력 / 관성 모멘트</p>
            <p>
              구동 중에는 고리의 방향마다 회전력이 다릅니다. 차단 후 오른쪽 항을 0으로 놓고 각속도가 처음
              0이 되는 순간을 구합니다. 실이 꺾이거나 고리 전체가 옆으로 흔들리면 이 식을 적용하지 않습니다.
              첫 정지가 0.25초보다 빠르면 입력 조건부터 다시 잽니다.
            </p>
          </Notes>
          <Notes title="교류 한 주기와 전류를 검산하는 방법">
            <p>
              두 코일 쌍과 고리까지 회로 세 개가 서로 전압을 유도합니다. 각도에 따른 세 회로의 인덕턴스를
              구한 뒤{" "}
              <Out href="https://www.ti.com/lit/ds/symlink/drv8833.pdf">DRV8833의 구동·제동 상태</Out>마다
              전압 = 저항 × 전류 + 인덕턴스 × 전류 변화율을 풉니다. 실제 보드와 배선의 저항, 전류 제한,
              스위칭 지연은 실측 대상입니다.
            </p>
            <p>
              스케치는 약 980.39 Hz의 전기 신호를 만듭니다. 32개의 펄스 폭을 오르는 구간과 내려가는 구간으로
              나눕니다. 구동 중의 코일 쌍 두 개와 고리의 발열 합을 전원에서 넘어오는 전력과 비교했습니다.
              245주기 동안 고리의 각도를 고정했을 때 처음 세 주기 전류가 정상 상태에 이르는 영향은 회전
              충격량의 0.09% 미만이었습니다.
            </p>
            <p>
              고리를 반 바퀴 돌리면 같은 모양이 됩니다. 반 바퀴를 16개로 나눠 각 위치에 고정한 상태에서 한
              주기 평균 회전력을 구합니다. 그 사이의 값은 주기 함수로 보간합니다. 기계적인 회전 속도는 전기
              신호보다 느리다고 놓습니다. 실, 고리의 저항, 도선 모양과 접점이 달라지면 같은 명령으로도
              회전각이 변합니다.
            </p>
            <p>
              심 표면의 둘레를 10칸에서 24칸으로 세분했을 때 3 mm, 2단계, 연결부 10 mΩ에서 계산한 초기
              회전력은 20.06에서 21.21 nN·m로 변했습니다. 표시한 20칸 값은 21.11 nN·m입니다. 고리 연결부의
              수십 mΩ을 일반 두 선식 도통계로 구별하기 어려우면 저항 선택지를 모두 비교합니다.
            </p>
          </Notes>
          <Plans>
            <Plan file="rod-loop.csv">96조건의 전류와 회전력</Plan>
            <Plan file="rod-coast.csv">판독기 대조용 384조건</Plan>
            <Plan file="rod-probe-check.csv">심 표면 분할에 따른 변화</Plan>
          </Plans>
        </div>
      </Part>
      <Part
        id="photo"
        tag="05　/　사진 판독"
        title="회전축과 같은 점을 두 장에서 찾습니다"
        intro="촬영 전에 시작부터 방향이 바뀌는 순간까지 고리의 검은 점이 가리지 않는지 확인합니다. 예제는 지지대와 표식의 3D 형상을 6.50° 돌려 렌더링한 기준 쌍입니다."
      >
        <Measure poles />
        <div className="pair space">
          <div className="stack">
            <h3>어느 장면을 골라야 할까요?</h3>
            <p>
              카메라 광축을 실에 맞춰 단단히 고정합니다. 첫 장은 구동 직전입니다. 종료 문자 T를 확인하고, 두
              번째 장은 전류 차단 뒤 고리가 처음 멎는 순간입니다. 전원 끔과 열린 고리에서는 닫은 고리와 같은
              시간이 지난 장면을 씁니다.
            </p>
            <p>
              Uno의 L 표시등은 약 0.20초에 꺼지고 전류는 약 0.05초 더 흐릅니다. 정상적으로 끝났을 때만 시작
              시점을 맞추는 표지로 씁니다. 60 fps 영상에서 첫 정지 시각을 잴 때는 시작 프레임 선택 오차도
              별도로 적습니다.
            </p>
          </div>
          <div className="stack">
            <h3>실이 옆으로 흔들리면 다시 찍습니다</h3>
            <p>
              첫 장의 축과 검은 점 사이 거리, 두 번째 장의 거리가 같아야 회전각을 비교할 수 있습니다. 반지름
              변화만으로는 모든 옆 흔들림을 잡을 수 없으므로 옆 영상과 눈금도 확인합니다.
            </p>
            <p>
              판독 오차가 회전각보다 크면 배율이나 촬영 해상도를 먼저 바꿉니다. 표식과 축이 모두 보이게 같은
              크기로 잘라야 합니다. 자동 매칭이 어긋났다면 확대해 같은 지점을 다시 선택합니다.
            </p>
          </div>
        </div>
      </Part>
      <Part
        id="compare"
        tag="06　/　기록과 판정"
        title="심을 바꿨을 때 남는 차이"
        intro="같은 고리, 간격, 시작 방향과 구동 단계를 유지합니다. 고리를 닫았을 때만 회전이 커지는지, 전류 명령을 바꾸면 방향이 뒤집히는지, 심을 바꾸면 그 차이가 달라지는지 봅니다."
      >
        <Contrast />
        <div className="space">
          <Notes title="두 묶음의 숫자를 읽는 기준" open>
            <p>
              한 줄에서 f의 닫음 각도에서 열림 각도를 빼고 r에도 같은 계산을 합니다. 두 결과의 차이를 2로
              나눕니다. 양방향에 똑같이 더해지는 각도 오차가 줄어듭니다. 첫째·넷째 줄과 둘째·셋째 줄의
              평균을 각각 구해 두 심을 비교합니다. 이렇게 하면 시간에 따라 직선적으로 바뀌는 편차도
              줄어듭니다.
            </p>
            <p>
              점 선택에 따른 한 각도의 최대 오차와 전원을 끈 상태에서의 최대 각도 절댓값을 더해 e로 둡니다.
              열림 상태의 각도가 e를 넘으면 시험을 다시 봅니다. 닫음에서 열림을 뺀 값은 2e를 넘고, f와 r의
              부호가 반대여야 합니다. 두 심의 차이는 4e를 넘겨야 합니다.
            </p>
            <p>
              두 묶음에서 같은 결론이 반복되는지 보는 제작 전 확인 기준입니다. 전원을 끄고 관찰한 시간 밖의
              움직임, 공기 흐름, 실의 꼬임과 기판의 열 변화까지 제거하지는 못합니다. 계산과 반대로 돌면 배선
              극성과 카메라 좌우부터 확인합니다.
            </p>
          </Notes>
        </div>
        <div className="space pair">
          <div className="stack">
            <h3>한 번에 모두 주문하지 않아도 됩니다</h3>
            <Figures
              items={[
                ["수지 심 시험 소계", won(total(initialize("bench"), {}).known)],
                ["페라이트 포함 소계", won(total(initialize("rod"), {}).known)],
              ]}
            />
            <p>
              기본 재료에{" "}
              <Out href="https://www.digikey.kr/en/products/detail/fair-rite-products-corp/4061378111/8599600">
                페라이트 3,424원씩 네 개
              </Out>
              와{" "}
              <Out href="https://www.digikey.kr/ko/help-support/delivery-information/delivery-time-and-cost">
                6만 원 미만 국내 배송비 2만 원
              </Out>
              을 더했습니다. 수입 관련 비용은 주문 시 확인합니다. 공구, 수지 출력, 고정구와 시험용
              전원·계측기 비용은 이 소계에서 빠져 있습니다.
            </p>
            <div className="actions">
              <Go href="/build/?item=rod#price">미정 항목 채우기</Go>
            </div>
          </div>
          <div className="stack">
            <h3>고리가 돌아도 남는 문제</h3>
            <p>
              감은 구리선에는 잘 닫힌 전류 경로가 있습니다. 금속 액체 속의 전류는 표면 모양과 깊이에 따라
              달라집니다. 구리 고리로 얻은 회전각은 액체의 회전 속도나 유리벽과 만나는 선의 이동 거리로
              변환할 수 없습니다.
            </p>
            <p>
              양방향 반전과 심의 차이가 모두 보일 때만 회로와 받침을 다음 비교에 씁니다. 최종 용기의 바닥과
              방호 구조를 더한 간격이 다르면 해당 간격부터 다시 검사합니다.
            </p>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/vessel/#height", "움직임 다시 보기", "같은 구동이 금속에 남기는 압력"],
          ["/fountain/wall/", "물로 판독 연습", "액면과 유리벽을 따로 확인"],
        ]}
      />
    </>
  )
}
