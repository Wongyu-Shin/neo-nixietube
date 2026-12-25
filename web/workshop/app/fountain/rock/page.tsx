import { Part, Lead, Step, Figures, Notes, Plan, Plans, Plate, Out, End, Go } from "../../ui"
import { number as n, repo } from "../../paths"
import d from "../../data/rock.json"
import { Timeline } from "./timeline"
import { Control, Tune, Sensitivity, Charge } from "./control"
import "./rock.css"

export const metadata = { title: "유리병 속 액체금속을 좌우로 흔들기 · 바닥 코일 네 개" }
const code = repo + "/tree/main/workshop"
const a = d.reference
const angleSource = "https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=17"
export default function Rock() {
  return (
    <>
      <Lead
        tag="02　/　금속 분수　·　좌우 구동"
        title={
          <>
            유리벽을 따라
            <br />
            한쪽씩 오르는 은빛
          </>
        }
        aside={
          <Plate
            name="rock-night-66"
            priority
            alt="갈색 나무 받침 위 세로 유리 원통. 오른쪽이 올라온 금속 표면에 실내 조명이 비친다."
          />
        }
        trail={[
          ["look", "움직임"],
          ["force", "코일 네 개"],
          ["tune", "거리와 속도"],
          ["wet", "표면과 산화"],
          ["charge", "전하와 빛"],
          ["test", "검산과 실험"],
        ]}
      >
        <p>
          한 덩어리의 금속을 받침 아래에서 번갈아 밉니다. 왼쪽이 올라가면 오른쪽 유리가 드러납니다. 유리
          안에는 모터도, 축도, 전극도 없습니다.
        </p>
        <p>
          안지름 26 mm에 합금 20 g을 넣은 계산입니다. 옆면을 가리지 않고도 벽을 따라 금속이 가장 많이
          오르내린 곳의 이동 폭은 약 1 mm입니다. 합금이 유리에 붙거나 보호재가 더 두꺼워지면 결과가
          달라집니다.
        </p>
        <div className="actions">
          <Go href="#look">두 주기 보기</Go>
          <Go href="/fountain/orbit/" quiet>
            둘레를 도는 파도와 비교
          </Go>
          <Go quiet href="/fountain/vessel/#load">
            직접 만들 수 있는 범위
          </Go>
        </div>
      </Lead>
      <Part
        id="look"
        tag="01　/　형상"
        title="방울로 끊지 않고 한쪽을 들어 올립니다"
        intro="반짝이는 곳은 실내 조명을 반사하는 면입니다. 유리와 금속, 기체가 만나는 선을 접촉선이라 부릅니다. 이 선이 움직일 때만 유리의 새 부분이 금속에 닿았다 떨어집니다."
      >
        <Timeline kind="rock" data={a.film} speed={d.signal.speed} />
        <div className="space pair">
          <div className="stack">
            <h3>가장 크게 보이는 곳과 전하가 남을 곳</h3>
            <p>
              한쪽으로 기울 때 정중앙은 {n(a.center, 2)} mm를 오갑니다. 중심에서 약 {n(a.farthest)} mm
              떨어진 곳에서는 이동 폭이 {n(a.surface, 2)} mm로 커집니다. 벽에서는 가장 많이 움직인 구간이{" "}
              {n(a.peak, 2)} mm, 원주 평균은 {n(a.mean, 2)} mm입니다.
            </p>
            <p>
              처음 목표로 잡은 1 mm를 넘긴 구간은 64곳 중 8곳입니다. 20곳은 0.01 mm도 움직이지 않았습니다.
              한 지점만 촬영하면 전체를 잘못 판단할 수 있습니다.
            </p>
            <p>
              수은처럼 일정한 방울이 연달아 떨어진다는 전제는 쓰지 않았습니다.{" "}
              <Out href="https://engineering.purdue.edu/oxidemems/conferences/mems2014/PDFs/Papers/247_0937.pdf#page=3">
                갈륨 합금 출구 실험의 그림 4
              </Out>
              에서는 달라붙는 면적과 유량에 따라 떨어지는 양이 달라집니다. 규칙적인 방울과 연속 순환은 아직
              입증하지 못했습니다.
            </p>
          </div>
          <div className="stack">
            <Plate
              name="rock-study-66"
              alt="한쪽 벽은 젖고 다른 쪽은 드러나는 금속 표면. 유리 너머로 외부 조명이 둥글게 비친다."
            />
            <Figures
              items={[
                ["벽의 최대 이동", n(a.peak, 2) + " mm"],
                ["원주에서 차지한 비율", "1 mm 이상 " + n(a.portion * 100, 1) + "%"],
                ["금속이 드나든 벽", n(a.area, 1) + " mm²"],
                ["바닥 위 최저 높이", n(a.lowest, 2) + " mm"],
              ]}
            />
            <p className="small">
              마지막 두 주기의 최고점에서 최저점을 뺀 값입니다. 가장 큰 구간은 각 주기를 따로 보아도{" "}
              {n(a.perCycle, 2)} mm 이상입니다. 그림에서 높이를 따로 늘리지 않았습니다.
            </p>
          </div>
        </div>
        <Notes title="표면의 96장과 3D 모형이 같은지 확인하기">
          <p>
            모든 시점의 형상은 반지름을 따라 121점, 각도에 따라 32가지 코사인 성분으로 저장했습니다. 해당
            방향에서 각 성분의 높이를 더합니다. 금속 부피는 모든 장면에서 약 3.106 mL로 일정합니다. 위의
            64구간은 마찰을 판정하는 위치입니다. 그 사이의 형상은 같은 코사인 전개로 그립니다.
          </p>
          <p>
            Blender Cycles는 원을 384등분해서 빛이 유리에서 굴절되고 은빛 면에서 반사되는 경로를 계산합니다.
            유리 안쪽의 기체 경계와 금속 옆면은 같은 선에서 끝납니다. 화면에서 돌려보는 3D는 96등분한 형상에
            간단한 반사를 입힙니다. 조명과 금속의 반사색은 외관을 보기 위한 선택입니다.
          </p>
          <Plans>
            <Plan file="rock-wall.csv">시각과 구간별 벽 높이</Plan>
            <Plan file="rock-surface.f32">96장 좌표 계수</Plan>
          </Plans>
        </Notes>
      </Part>
      <Part
        id="force"
        dark
        tag="02　/　구동"
        title="코일 한 개의 두 선을 바꿉니다"
        intro="일반 철 조각은 자석이 당깁니다. 여기서는 전기가 잘 통하는 합금 안에 바깥 코일이 전류를 유도합니다. 그 전류가 다른 쌍의 자기장을 만나 힘을 받습니다."
      >
        <Control />
        <div className="space pair">
          <div className="stack">
            <h3>어느 코일이 먼저 미느냐가 중요한 이유</h3>
            <p>
              네 코일을 돌려 가며 켜면 금속을 한 방향으로 돌리는 힘이 생깁니다. 반 바퀴 떨어진 두 곳이
              대칭이면 왼쪽만 들어 올리는 힘은 서로 상쇄됩니다. 같은 5 mm 간격의{" "}
              <a className="source" href="../vessel/#height">
                회전 계산
              </a>
              에서는 금속과 벽이 만나는 선이 움직이지 않았습니다.
            </p>
            <p>
              한 쌍에서 코일 하나의 양 끝을 서로 바꾸면 대칭이 깨집니다. 두 쌍이 서로 만든 전류와 자기장을
              곱했을 때 중심을 기준으로 왼쪽과 오른쪽에서 반대 방향으로 작용하는 성분이 남습니다. 어느 쪽이
              먼저 힘을 주는지 바꾸면 기울기도 뒤집힙니다.
            </p>
            <p>
              <Out href="https://doi.org/10.1007/s11663-003-0038-5">갈륨에서 두 주파수를 사용한 연구</Out>
              에는 동심원 모양의 물결이 나옵니다.{" "}
              <Out href="https://www.jstage.jst.go.jp/article/isijinternational1989/39/12/39_12_1245/_article/-char/en">
                간헐적으로 자기장을 건 실험
              </Out>
              에서는 주기에 따라 높이가 달라졌습니다. 이 네 코일의 배선과 26 mm 유리병의 수치는 이번
              계산에서 나왔습니다.
            </p>
          </div>
          <div className="stack">
            <Plate
              name="rod-bare"
              alt="유리병과 덮개를 들어낸 받침. 세로로 세운 짧은 심 네 개에 구리선이 감겨 있다."
            />
            <h3>같은 구리 발열에서 비교했습니다</h3>
            <p>
              각 코일은 0.5 mm 선 64바퀴입니다. 두 코일씩 한 쌍이라 네 개의 저항에서 나는 열은 합쳐서 약
              8.64 W입니다. 5 mm 기준에서 합금에도 약 0.30 W의 열이 납니다. 무게 20 g과 비열 296 J/(kg·K)를
              쓰면 금속 자체 발열만으로 약 2.92초 동안 0.15 °C 오를 분량입니다.
            </p>
            <p className="note">
              코일 한 쌍에 전류 실효값 3 A가 흐르는 연구 계산입니다. 전압 실효값은 각각 11.52 V와 10.76 V,
              두 쌍의 피상전력 합은 약 66.84 VA입니다. 5 V 시험대로 재현할 수 없습니다. 상시 전원으로 켜
              놓을 수 있는 조건도 아닙니다.
            </p>
          </div>
        </div>
        <Notes title="전류 신호부터 수평 힘까지 계산한 순서">
          <p>
            t를 초로 두고 두 전류를 각각 √2 I cos(2π f t − φ)와 √2 I cos(2π f t)로 둡니다. I는 3 A, f는
            1,900 Hz입니다. φ는 A가 B보다 늦는 각도입니다. 차례 바꾸기에서는 φ = 0.20 + (π/2) tanh(k cos(2π
            × 6.5 t)) 라디안으로 두고 k = 3을 사용합니다. tanh는 값을 −1에서 1 사이로 부드럽게 제한합니다.
          </p>
          <p>
            첫 번째 신호를 1,900 Hz 주위로 6.5 Hz씩 떨어진 65개 주파수의 합으로 분해했습니다. 코일이 심에
            만드는 자기장과 금속의 유도 전류가 다시 심에 만드는 자기장을 함께 풉니다. 금속의 경계에서는
            바깥으로 전류가 흐르지 않습니다. 전류 자체가 만드는 자기장 때문에 표면과 내부의 전류가
            달라집니다.
          </p>
          <p>
            전류 밀도 J와 자기장 B를 벡터곱한 J × B가 단위 부피에 작용하는 힘입니다. 높은 주파수의 합으로
            생기는 빠른 떨림은 평균을 내고 차이로 생기는 느린 힘은 남깁니다. 이 힘을 각 물결이 움직이려는
            방향으로 투영했습니다.
          </p>
          <p>
            전류의 시점을 바꾸기 때문에 순간 최대 전압은 실효값과 다릅니다. 계산한 A의 전압은 구간별 진폭을
            실효값으로 바꾸면 최대 {n(a.monitor.peakV, 2)} V입니다. 실제 한순간의 크기는 그 값의 √2배까지
            고려해야 합니다. 심과 구리선의 추가 손실, 배선, 전원 손실을 재기 전에는 전원장치의 입력 전력이나
            표면 온도를 정할 수 없습니다.
          </p>
          <Plans>
            <Plan file="rock-drive.csv">조건별 전압·발열·이동</Plan>
            <Plan file="rock-force.csv">수평 힘과 전력 검산</Plan>
          </Plans>
        </Notes>
      </Part>
      <Part
        id="tune"
        tag="03　/　거리와 공진"
        title="보호재를 그대로 두고 움직임을 되찾을 수 있을까"
        intro="멈춘 금속을 한 번 밀면 제 속도로 출렁입니다. 같은 박자로 다시 밀어 움직임을 키우는 현상이 공진입니다. 벽에 붙은 경우 계산한 박자는 초당 6.92번, 자유롭게 미끄러지면 5.49번입니다. 실제로 붙었다 떨어질 때는 힘의 크기와 재료도 영향을 줍니다."
      >
        <Tune />
        <div className="space">
          <Notes title="세 번 켰다 끄면 어떻게 달라질까요?">
            <p>
              19주기 동안 밀고 두 배인 38주기 동안 쉽니다. 각각 약 2.92초, 5.85초입니다. 멈췄을 때 남은
              기울기와 속도를 초기화하지 않고 다음 구동을 시작합니다. 그래프의 한 줄은 한 주기 안에서 가장
              많이 움직인 구간입니다.
            </p>
            <div className="rkRepeat">
              <svg
                viewBox="0 0 574 157"
                role="img"
                aria-label="세 차례 전원을 켜고 쉬는 동안 한 주기 최대 이동 폭"
              >
                {[0, 57, 114].map((k) => (
                  <rect key={k} x={41 + 3 * k} y="7" width="57" height="119" fill="#da7034" opacity=".13" />
                ))}
                <path d="M40 126H555 M40 29H555" stroke="#8d918e" strokeDasharray="3 4" />
                <polyline
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  points={d.restart.map((r, j) => [42.5 + j * 3, 126 - r[3] * 97].join(",")).join(" ")}
                />
                <text x="6" y="14">
                  mm
                </text>
                <text x="18" y="34">
                  1
                </text>
                <text x="18" y="129">
                  0
                </text>
                <text x="40" y="151">
                  0
                </text>
                {[57, 114, 171].map((k) => (
                  <text key={k} x={41 + k * 3} y="151" textAnchor="end">
                    {n(d.restart[k - 1][1], 2)}초
                  </text>
                ))}
              </svg>
            </div>
            <p>
              색칠한 구동 구간의 마지막 주기에는{" "}
              {[18, 75, 132].map((k) => n(d.restart[k][3], 4)).join(" / ")} mm를 움직였습니다. 같은 조건을
              반복했을 때 수치가 돌아오는지 확인한 것입니다. 합금의 산화, 유리의 오염과 누설, 전기적
              고장이나 누적 발열까지 견디는지는 따로 시험해야 합니다.
            </p>
            <Plans>
              <Plan file="rock-restart.csv">171주기와 에너지</Plan>
              <Plan file="rock-tuning.csv">3·8·12 mm에서 속도 바꾸기</Plan>
            </Plans>
          </Notes>
          <Notes title="병을 바꾸거나 금속을 더 넣을 때">
            <p>
              같은 외경의 유리라도 벽 두께가 1 mm 달라지면 안지름은 2 mm가 달라집니다. 아래에서는 각 조건당
              두 속도만 계산했습니다. 둘째 속도는 금속이 벽에 붙은 상태에서의 고유진동수에 기준 비율 6.5 ÷
              6.924를 곱한 값입니다. 그 속도가 최선인지는 따로 비교해야 합니다.
            </p>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    {[
                      "안지름",
                      "질량",
                      "접촉각 출처",
                      "기준 6.5 Hz 최대",
                      "둘째 속도",
                      "둘째 최대",
                      "둘째 면적",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.material.map((a, i) => {
                    if (i % 2) return null
                    const alt = d.material[i + 1]
                    return (
                      <tr key={i}>
                        <th>{a.diameter} mm</th>
                        <td>{a.grams} g</td>
                        <td>{a.advance > 160 ? "Teflon AF" : "유리"}</td>
                        <td>{n(a.peak, 2)} mm</td>
                        <td>{n(alt.speed, 3)} Hz</td>
                        <td>{n(alt.peak, 2)} mm</td>
                        <td>{n(alt.area, 1)} mm²</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p>
              <Out href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
                Teflon AF 박막
              </Out>
              은 전진각 161.2°, 후퇴각 144.4°를 썼습니다. 벽의 표면 조건만 바꾸었을 때의 비교입니다. 시판
              필름의 접착제와 굴곡, 기체 방출, 바닥에서 금속이 차지하는 폭은 따로 확인해야 합니다.
            </p>
            <Plans>
              <Plan file="rock-glass.csv">16회 전산 시험</Plan>
            </Plans>
          </Notes>
        </div>
      </Part>
      <Part
        id="wet"
        tag="04　/　산화와 접촉선"
        title="유리에 막이 남으면 이 계산을 멈춥니다"
        intro="수은을 갈륨 합금으로 바꾸면 공기에 닿자마자 얇은 산화막이 생길 수 있습니다. 그 막이 벽에 붙으면 속의 금속이 출렁여도 새 유리면은 드러나지 않습니다."
      >
        <div className="pair center">
          <div className="stack">
            <h3>두 장면의 경계가 실제로 이동했는지 봅니다</h3>
            <Plate name="rock-dusk-42" alt="왼쪽에 금속이 높게 걸린 원통" />
            <Plate name="rock-dusk-66" alt="오른쪽에 금속이 높게 걸린 원통" />
          </div>
          <div className="stack">
            <h3>겉모양이 둥글어도 유리가 깨끗하다는 뜻은 아닙니다</h3>
            <p>
              <Out href="https://escholarship.org/content/qt057587tb/qt057587tb.pdf#page=34">
                UCLA 논문의 그림 2-2
              </Out>
              에서 공기 중 합금을 회수할 때, 안쪽 금속이 거의 다 빠져도 산화막은 유리에 남았습니다.{" "}
              <Out href="https://pubmed.ncbi.nlm.nih.gov/34491063/">산화된 액체금속의 접촉각 연구</Out>도
              정지 사진의 각도만으로 부착을 예측하기 어려운 이유를 보여줍니다.
            </p>
            <p>
              이 계산은 <Out href={angleSource}>산화를 억제한 건조 질소와 소다석회 유리에서 얻은 각도</Out>
              를 사용합니다. 유리와 표면이 만나는 각도가 금속 쪽에서 보아 146.8°가 되면 올라가고 121.5°가
              되면 내려갑니다. 그 사이에서는 선이 멈춰 있고 각도만 달라집니다.
            </p>
            <p>
              산소가 남은 4 Torr 공기에서 이 조건은 보장되지 않습니다. 전체 압력을 낮추는 일과 산소를 줄이는
              일은 다릅니다. 같은 합금, 후보 유리와 실제 기체로 회수 후 잔류물과 두 방향의 접촉선을 먼저
              확인해야 합니다.
            </p>
            <div>
              <Go href="/fountain/light/#oxygen" quiet>
                산소 분압과 접촉각
              </Go>
            </div>
          </div>
        </div>
        <div className="space">
          <Notes title="붙는 힘이 달라지면 얼마까지 움직일까요?" open>
            <Sensitivity />
            <p>
              기준에서는 두 접촉각의 코사인 평균에서 출발합니다. 금속이 벽의 선 1 m당 더 밀어야 움직일 힘은
              표면장력 0.535 N/m에 두 각도의 코사인 차이 절반을 곱한 약 {n(a.limit, 3)} N/m입니다. 각 구간의
              힘이 이 값을 넘으려 할 때만 미끄러지게 했습니다.
            </p>
            <p>
              실제 산화막은 고체처럼 버티다가 찢어질 수 있습니다.{" "}
              <Out href="https://weitzlab.seas.harvard.edu/files/weitzlab/files/2008_afm_dickey.pdf#page=6">
                갈륨·인듐 두 성분 합금의 표면 항복 실험
              </Out>
              에서 보고한 막의 강도는 이 세 성분 합금이 특정 유리에서 떨어지는 힘과 다른 물성입니다. 위
              슬라이더에서 산화막을 재현한 것으로 해석하지 않습니다.
            </p>
          </Notes>
        </div>
      </Part>

      <Part
        id="charge"
        dark
        tag="05　/　접촉대전"
        title="움직인 면적을 전하량으로 바꿔 보면"
        intro="금속이 물러난 자리에 전하가 남는 현상이 접촉대전입니다. 조명을 만들려면 그 전하가 사라지기 전에 기체에서 전자를 가속해 빛을 낼 수 있어야 합니다."
      >
        <div className="pair">
          <div className="stack">
            <h3>원주 전체가 같은 높이로 움직였다고 가정하면 {n(a.peak / a.mean, 2)}배 큽니다</h3>
            <p>
              한 구간의 길이는 약 1.28 mm입니다. 각 길이에 그 자리의 이동 폭을 곱해서 더하면 약{" "}
              {n(a.area, 2)} mm²입니다. 같은 유리 자리를 다음 주기에 또 덮어도 새 면적으로 더하지
              않았습니다.
            </p>
            <p>
              아직 이 유리와 합금의 전하 밀도를 측정하지 않았습니다. 처음 값은 0입니다. 다른 원통을 계산할
              때 가정한 58 µC/m²를 넣어 면적에 따른 차이만 비교할 수 있습니다.
            </p>
            <div>
              <Go href="/fountain/atmosphere/#sensor" quiet>
                유리 밖에서 전하를 재는 원리
              </Go>
            </div>
          </div>
          <div className="stack">
            <Charge />
          </div>
        </div>
        <div className="space">
          <Notes title="빛을 확인할 때 분리해야 할 신호">
            <p>
              움직이는 동안 외부광을 가립니다. 같은 시각에 유리 바깥 양쪽에서 전하와 광량을 기록합니다.
              금속이 없어도 코일만 켜면 나타나는 전기적 간섭, 빈 용기에서도 나타나는 방전, 광원이 있을 때만
              보이는 반사를 먼저 구별합니다.
            </p>
            <p>
              벽이 드러나는 위치와 순간을 영상으로 정하고, 그 지점에서 반대 부호 전하와 빛이 반복되는지
              비교합니다. 한쪽 센서만 보고 판정하면 다른 쪽의 반대 움직임을 놓칠 수 있습니다. 유리 표면이
              젖지 않는 대조 시료와 구동을 끈 뒤의 잔류 신호도 필요합니다.
            </p>
            <p>
              19주기 동안 이 모델에서 물결이 받은 기계적 일은 약 {n(a.work, 1)} µJ입니다. 접촉선에서{" "}
              {n(a.friction, 1)} µJ, 점성과 감쇠에서 {n(a.heat, 1)} µJ를 잃고 {n(a.energy, 1)} µJ가 운동과
              높이 변화에 남았습니다. 전기장에 에너지가 쌓이면 힘의 균형도 바뀝니다. 이 전부를 빛으로
              환산하면 손실을 중복해서 계산하게 됩니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="test"
        tag="06　/　검산과 실험"
        title="구리 고리로 힘의 방향부터 확인합니다"
        intro="전류의 순서를 바꾸면 고리가 좌우로 밀리는지부터 확인합니다. 이때부터 힘이 예상과 다르면 합금과 진공 장비를 사기 전에 배선과 계산부터 다시 확인할 수 있습니다."
      >
        <div className="pair center">
          <div className="stack">
            <Plate
              name="lateral-wide"
              alt="받침 위에 실 두 가닥으로 매달린 구리 고리와 검은 세로선 세 개"
            />
            <div className="actions">
              <Go href="/fountain/poles/#lateral">실 두 가닥으로 시험하기</Go>
              <Go quiet href="/build/?item=rod#price">
                확인한 부품 비용
              </Go>
            </div>
          </div>
          <div>
            <Step n="1" title="집에서 배선과 판독부터">
              <p>
                코일 받침과 구리 고리만 씁니다. 전선의 시작과 끝을 표시하고 5 V 시험에서 좌우 순서를
                바꿉니다. 고리를 열어도 같은 신호가 보이면 먼저 지지대 흔들림이나 바람을 의심합니다.
              </p>
            </Step>
            <Step n="2" title="같은 표면에서 금속이 실제로 떨어지는지">
              <p>
                산소와 수분을 관리하는 시험실에서 금속이 지나간 유리에 막이 남는지 봅니다. 깨끗하게 떨어질
                때에만 실제 안지름과 바닥 거리로 속도를 다시 계산하고 양옆 영상과 비교합니다.
              </p>
            </Step>
            <Step n="3" title="용기는 마지막에">
              <p>
                감압하지 않아도 구동 원리는 시험할 수 있습니다. 먼저 대기압 부근에서 움직이는 면적과 전하를
                확인합니다. 그 다음 저압이 필요한지 판정합니다. 외형 그림의 유리는 진공 정격이 없고, 받침은
                파손 방호물이 아닙니다.
              </p>
            </Step>
          </div>
        </div>
        <div className="space">
          <Notes title="물에서 알려진 다섯 가지 물결과 비교">
            <p>
              <Out href="https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/abs/surfacewave-damping-in-a-circular-cylinder-with-a-fixed-contact-line/FCDA72F4765531CD4C9D13C264BC3D3E">
                Henderson과 Miles의 표 1
              </Out>
              은 접촉선이 고정된 반지름 27.66 mm, 깊이 38 mm의 물 실험입니다. 수면에서 움직이지 않는 지름과
              내부 원이 몇 개인지에 따라 물결의 모양을 구분합니다. 한 줄의 지름을 사이에 두고 양쪽이 반대로
              움직이는 것이 첫째 줄입니다.
            </p>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    {["지름 / 원", "실측 Hz", "계산 Hz", "차이", "실측 감쇠 Δ", "계산 Δ", "차이"].map(
                      (h, j) => (
                        <th key={j}>{h}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {d.water.map(([m, k, hz, theory, err, delta, model, e]) => (
                    <tr key={m + "-" + k}>
                      <th>
                        {m} / {k}
                      </th>
                      <td>{n(hz, 2)}</td>
                      <td>{n(theory, 3)}</td>
                      <td>{n(err, 2)}%</td>
                      <td>{n(delta, 1)}</td>
                      <td>{n(model, 3)}</td>
                      <td>{n(e, 2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              물의 밀도 998 kg/m³, 동점도 10⁻⁶ m²/s, 표면장력 0.0724 N/m를 썼습니다. 감쇠 Δ는 한 초마다
              진폭이 지수적으로 줄어드는 비율에 4 × 반지름을 곱하고, 2 × 동점도 × 논문 기준 각진동수의
              제곱근으로 나눈 값입니다. 추가 감쇠를 맞추지 않았습니다. 이 비교가 확인하는 범위는 고정된
              접촉선이 있는 물의 주파수와 감쇠입니다.
            </p>
            <Plans>
              <Plan file="rock-water.csv">물 실험·해석식과 비교</Plan>
            </Plans>
          </Notes>
          <Notes title="공간과 시간을 나눌수록 얼마나 달라지나요?">
            <p>
              정지한 표면은 중력과 표면장력이 균형을 이루도록 구했습니다. 원통을 지나는 세로 단면을
              삼각형으로 나눠 각 물결이 금속 안에서 어떤 속도를 만드는지 구합니다. 물결이 작고 액체가
              압축되지 않으며 소용돌이 성분을 제외할 수 있다는 가정입니다.
            </p>
            <p>
              둥근 둘레에서는 한쪽이 오르고 반대쪽이 내려가는 모양, 마주 보는 두 곳이 함께 오르는 모양 등을
              겹칩니다. 각 지점이 붙어 버틸 수 있는 힘을 따로 적용합니다. 기울기가 변할 때 겉넓이가 바뀌는
              효과도 넣었습니다. 흐름의 관성과 자기장은 처음 표면에서 계산한 값을 계속 씁니다. 저절로
              돌아가는 물결, 막의 파단, 전기력에 따른 재부착을 확인하려면 세 방향의 실제 영상과 다시
              대조해야 합니다.
            </p>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    {[
                      "벽 구간",
                      "반지름 분할",
                      "한 주기 분할",
                      "최대 이동",
                      "평균 이동",
                      "추가 감쇠 2% 최대",
                    ].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.steps
                    .filter((r) => r.loss === 0.005)
                    .reverse()
                    .map((row) => (
                      <tr key={row.n}>
                        <th>{row.n * 2}</th>
                        <td>{row.r}</td>
                        <td>{row.p}</td>
                        <td>{n(row.peak, 3)} mm</td>
                        <td>{n(row.mean, 3)} mm</td>
                        <td>{n(d.steps.find((q) => q.n === row.n && q.loss === 0.02)!.peak, 3)} mm</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p>
              가장 촘촘한 두 계산에서도 최대 이동은 약 0.015 mm 다릅니다. 추가 감쇠를 0.5%에서 2%로 바꾼
              차이는 약 0.25 mm입니다. 격자를 더 잘게 나누기보다 실제 금속의 감쇠를 재는 일이 우선입니다.
            </p>
            <p>
              같은 1,900 Hz에서 수평 힘을 별도로 검산했습니다. 금속 내부의 전류와 자기장을 합쳐 구하는
              방법과, 전체의 움직임에는 내부끼리 미는 힘이 상쇄된다는 점을 이용해 코일과 심의 자기장만으로
              합산하는 방법입니다. 전류 계산의 반지름 분할을 12에서 60으로 높이면 결과의 상대 차이가 약{" "}
              {n(100 * d.field[0][5], 2)}%에서 {n(100 * d.field.at(-1)![5], 3)}%로 줄었습니다.
            </p>
            <Plans>
              <Plan file="rock-resolution.csv">12회 해상도 비교</Plan>
              <Plan file="rock-force.csv">힘을 구한 두 가지 방법</Plan>
            </Plans>
            <p>
              <Out href={code + "/README.md"}>재현 명령</Out>의 rock 단계를 실행하면 같은 자료를 만들 수
              있습니다. <Out href={code + "/rock.py"}>물결 모양</Out>,{" "}
              <Out href={code + "/modulate.py"}>전류와 힘</Out>,{" "}
              <Out href={code + "/rimstick.cpp"}>구간별 부착과 이동</Out>을 나눠 검사할 수 있습니다.
            </p>
          </Notes>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/vessel/", "원통과 받침", "유리의 정격과 내파 방호"],
          ["/fountain/poles/#lateral", "좌우 힘 시험", "합금 없이 확인할 수 있는 부분"],
          ["/fountain/light/", "전하와 발광", "갈륨과 유리에 남는 전하"],
        ]}
      />
    </>
  )
}
