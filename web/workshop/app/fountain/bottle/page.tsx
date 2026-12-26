import { Part, Lead, Plate, Plans, Plan, Notes, End, Out, Step, Go, Figures } from "../../ui"
import { repo, won } from "../../paths"
import { initialize, total } from "../../build/bill"
import { bottle, closure, cups } from "./catalog"
import { Paper, Check } from "./jig"
import { Guard } from "./seal"
import { Response, Spacing } from "./response"
import "./bottle.css"

export const metadata = { title: "병 안에 열린 컵을 넣을 수 있을까 · 입구, 압력과 가격" }
const cost = (key: string) => won(total(initialize(key), {}).known)
const small = total(
  initialize("shell").filter((i) => i.group === "kolab"),
  {},
)
const lab = repo + "/tree/main/workshop"
export default function BottleStudy() {
  return (
    <>
      <Lead
        tag="02　/　금속 분수　·　용기 선택"
        title={
          <>
            27 mm를
            <br />
            지날 수 있을까
          </>
        }
        aside={
          <Plate
            name="bottle-full"
            priority
            alt="네이비색 띠를 두른 종이 외통, 창으로 보이는 26 mm 원통과 양옆의 두 원통"
            caption="바깥 병의 폭과 높이만 옮긴 종이 모형입니다. 네모난 종이는 통과 시험용입니다."
          />
        }
        trail={[
          ["paper", "종이 모형"],
          ["fit", "치수 확인"],
          ["bore", "물결 크기"],
          ["gap", "바닥 간격"],
          ["seal", "산소 투과"],
          ["cost", "가격과 품질"],
        ]}
      >
        <p>
          유리를 직접 불어 봉하는 공정을 빼고, 공장에서 진공용으로 만든 병 안에 열린 컵을 두면 어떨까요?
          14,690원인 병을 찾았습니다. 먼저 해결할 문제는 컵을 넣고 다시 꺼내는 일입니다.
        </p>
        <p>
          바깥 병과 열린 컵 안팎에 기체가 통하면 둘은 같은 저압이 됩니다. 대기압을 견디는 부품은 바깥 병과
          그 마개입니다. 코일은 병 바닥 아래 대기에 둡니다.
        </p>
        <p>
          30 mm 컵의 통과는 보장되지 않습니다. 26 mm 컵은 손잡이를 둘 공간이 작고, 더 좁은 컵은 같은 발열로
          맞췄을 때 은빛 물결이 작아질 수 있습니다.
        </p>
        <div className="actions">
          <Go href="#paper">종이로 확인하기</Go>
          <Go href="#cost" quiet>
            구매를 보류한 이유
          </Go>
        </div>
      </Lead>
      <Part
        id="paper"
        tag="01　/　실제 크기"
        title="구멍 하나를 세 번 비교합니다"
        intro="가정에서 필요한 것은 종이 한 장, 자, 가위와 테이프입니다. 종이판에 지름 27 mm 구멍을 내고, 30·26·22 mm 원통을 번갈아 대 봅니다."
      >
        <Paper />
        <div className="pair center space">
          <Plate
            name="bottle-through"
            alt="지름 27 mm의 구멍을 26 mm 종이 원통이 통과할 때 남는 가느다란 틈"
            caption="모형에서 한쪽에 0.5 mm가 남습니다. 종이와 실제 병의 모양 오차는 별개입니다."
          />
          <div className="stack">
            <h3>종이를 겹치지 않는 이유</h3>
            <p>
              두께 0.10 mm를 가정하면 종이 한가운데를 따라 잰 둘레는 π × (바깥지름 − 0.10 mm)입니다. 양 끝을
              맞대고 안쪽에 테이프를 붙입니다. 겹쳐 말거나 눌러 통과시키면 지름이 바뀝니다.
            </p>
            <p>
              창과 구멍부터 오리고 테두리를 자릅니다. 큰 원통 위에 종이판을 올려 구멍을 맞추세요. 작은
              원통을 수직으로 내릴 때 걸리면 멈춥니다. 이 종이는 병의 곡면과 유리 바닥, 마개를 재현하지
              않습니다.
            </p>
            <Plans>
              <Plan file="bottle.pdf">A4 한 장 · 50 mm 검사선</Plan>
            </Plans>
            <p className="small">
              유리병끼리 끼워 보지 않습니다. 치수를 잴 때는 작은 병 하나만 열어 두고 물과 자를 사용합니다.
              이 모형을 실제 용기에 넣지 마세요.
            </p>
          </div>
        </div>
      </Part>
      <Part
        id="fit"
        tag="02　/　조립 가능성"
        title="45는 나사 규격입니다"
        intro="용기와 뚜껑에 GL 45가 쓰여 있으면 나사 규격을 맞출 수 있습니다. 지름 45 mm의 물건이 지나갈 수 있다는 뜻은 아닙니다."
      >
        <div className="pair">
          <div className="stack">
            <h3>바깥 병의 입구</h3>
            <p>
              <Out href={bottle.spec}>DURAN pressure plus+ 100 mL</Out>는 붕규산유리 3.3으로 만든 지름 56
              mm, 높이 100 mm의 병입니다. 제조사가 준수한다고 밝힌{" "}
              <Out href={bottle.standard}>ISO 4796-1 표 1</Out>에서 이 용량의 목 안지름 d₂는 최소 27
              mm입니다.
            </p>
            <p>
              이 숫자는 이 제품을 재서 얻은 값이 아닙니다. 실제 목이 더 넓을 수도 있습니다. 한편 안으로 더
              들어간 곳의 어깨 모양, 기울기와 바닥 높이는 치수 표준의 한 숫자로 알 수 없습니다.
            </p>
          </div>
          <div className="stack">
            <h3>안쪽 컵의 입구</h3>
            <p>
              작은 병에 붙은 치수는 밑지름과 높이입니다. 입구는 더 좁아서 내벽에 띠를 넣을 때 다시 제약을
              받습니다. 여기 나온 세 제품 모두 합금이 닿을 몸통 안지름과 유효 바닥 높이는 실측해야 합니다.
            </p>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>삼우과학 규격</th>
                    <th>밑지름 × 높이</th>
                    <th>목 안지름</th>
                  </tr>
                </thead>
                <tbody>
                  {cups.map((c) => (
                    <tr key={c.id}>
                      <th>
                        <Out href={c.spec}>{c.id}</Out>
                      </th>
                      <td>
                        {c.width} × {c.height} mm
                      </td>
                      <td>{c.mouth} mm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="space">
          <Check />
        </div>
      </Part>
      <Part
        id="bore"
        dark
        tag="03　/　작은 컵"
        title="지름을 줄이면 물결은 얼마나 남을까"
        intro="같은 질량을 좁은 컵으로 옮기면 액체가 깊어집니다. 코일과 멀어지는 부분이 늘고 표면이 잘 흔들리는 속도도 달라집니다. 아래 지름은 안쪽 띠를 대기 전 몸통 안지름입니다."
      >
        <Response />
        <div className="space pair">
          <div className="stack">
            <h3>크기를 바꾼 뒤 처음부터 계산했습니다</h3>
            <p>
              심 끝에서 금속 바닥까지 8 mm로 고정하고, 막대 네 개에 각각 0.7 mm 구리선을 100회 감은 가상
              받침을 씁니다. 전류의 중심 주파수는 3.5 kHz입니다. 여기에 살짝 높은 주파수와 낮은 주파수를
              더해 물결의 속도를 정합니다. 6.1 Hz라면 둘레를 따라 미는 방향이 1초에 6.1번 돕니다.
            </p>
            <p>
              초당 물결이 몇 번 돌지 정한 뒤, 코일과 액체에 유도되는 전류를 다시 풉니다. 구리의 교류 추가
              손실과 합금의 열을 포함해 합이 4 W가 되게 전류를 조정합니다. 심과 구동 회로의 열은 별도입니다.
              이 조건은 구리 고리 시험용 5 V 회로로 만들 수 없습니다.
            </p>
            <div className="actions">
              <Go href="/fountain/orbit/#drive" quiet>
                세 주파수로 미는 힘
              </Go>
              <Go href="/fountain/liner/#gap" quiet>
                권선 손실
              </Go>
            </div>
          </div>
          <div className="stack">
            <h3>움직이는 폭을 세는 방법</h3>
            <p>
              컵 안에서 나뉘지 않은 금속을 가정합니다. 벽과 표면이 만나는 선을 47곳으로 나누고, 24바퀴 중 끝
              두 바퀴에서 높이의 최댓값과 최솟값 차이를 잽니다. 위치마다 구한 이동 폭의 평균과 한 바퀴씩
              따로 계산한 최솟값을 함께 표시합니다.
            </p>
            <p>
              <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=17">
                산화막이 없는 합금과 소다석회 유리 또는 백운모의 접촉각
              </Out>
              을 사용합니다. 병의 실제 표면은 미확인입니다. 운모는 두께 25 µm인 띠 두 조각을 가정하고
              이음매마다 한 구간이 20배 강하게 붙는다고 놓습니다. 평균이 커도 이음매에서는 움직임이 없을 수
              있습니다.
            </p>
            <div className="actions">
              <Go href="/fountain/liner/#seams" quiet>
                걸리는 구간 확대
              </Go>
            </div>
          </div>
        </div>
      </Part>
      <Part
        id="gap"
        tag="04　/　바닥 두 겹"
        title="몇 mm를 더 쓰는 대가"
        intro="안지름 23 mm에 16 g을 담은 가상 시편을 골랐습니다. 바닥 간격은 구동 심의 끝에서 액체의 가장 낮은 바닥까지입니다. 이 거리가 실제 제품에서 나오는지는 미확인입니다."
      >
        <Spacing />
        <Notes title="탐색 범위와 숫자를 재현하는 법">
          <p>
            먼저 원둘레를 31곳으로 나눕니다. 벽에서 금속이 자유롭게 미끄러질 때와 완전히 붙었을 때의 첫 번째
            좌우 흔들림 속도 근처를 0.1 Hz마다 계산합니다. 이 단계에서는 구리의 추가 교류 손실만 속도 구간
            한가운데 값으로 고정합니다. 평균 폭이 가장 큰 지점 주변 ±0.2 Hz를 47곳에서 다시 계산하면서 다섯
            속도마다 구리의 추가 손실도 새로 풉니다. 약한 구동에서는 별도로 일곱 속도와 기준 속도를
            비교합니다. 탐색 범위와 속도 간격 밖에 더 큰 값이 있을 수 있습니다.
          </p>
          <p>
            계산표에서 band는 첫 탐색, detail은 두 번째 탐색, original은 6.1 Hz 고정, mesh는 63곳,
            duration은 72바퀴입니다. 안쪽 띠 두께를 뺀 금속 반지름은 radius_mm, 컵 안지름은 cup_inner_mm,
            이동 폭은 mean_mm, 합계 열은 projected_W입니다. <Out href={lab + "/bore.py"}>실행 코드</Out>와{" "}
            <Out href={lab + "/README.md"}>재현 순서</Out>도 확인할 수 있습니다.
          </p>
          <Plans>
            <Plan file="bore.csv">지름·질량·속도별 계산표</Plan>
            <Plan file="retune.csv">발열을 낮춰 다시 고른 속도</Plan>
          </Plans>
        </Notes>
      </Part>
      <Part
        id="seal"
        tag="05　/　산화와 보관"
        title="진공이 유지돼도 산소는 들어옵니다"
        intro="압력계는 기체의 압력을 읽습니다. 표면과 이미 반응해 버린 산소까지 알려 주지는 않습니다. 대기 시료를 오래 보관하는 연구에서 다른 접근을 빌렸습니다."
      >
        <Guard />
        <p className="note space">
          비교한 고리는 대기 시료 연구에 쓰인 작은 밸브 치수입니다. 아래의 마개에 이중 고리가 있거나 같은
          효과가 나온다는 근거는 없습니다. 별도 기체 공간도 온도와 압력 차, 누설을 다시 검증해야 하므로
          가정에서 병을 개조하는 방법으로 쓰지 않습니다.
        </p>
      </Part>
      <Part id="cost" tag="06　/　한국에서의 비용" title="병 한 개 가격으로는 결정할 수 없습니다">
        <div className="pair">
          <div className="stack">
            <h3>같은 판매처에서 함께 보낼 때</h3>
            <dl className="bottleTotals">
              <div>
                <dt>
                  <Out href={bottle.shop}>코랩샵 DU.21810240 한 개</Out>
                </dt>
                <dd>{won(bottle.price)}</dd>
              </div>
              <div>
                <dt>
                  <Out href={closure.shop}>두 구멍 마개 1129750 한 개</Out>
                </dt>
                <dd>{won(closure.price)}</dd>
              </div>
              <div>
                <dt>기본 배송 한 번</dt>
                <dd>{won(small.ship)}</dd>
              </div>
              <div>
                <dt>병과 마개 비교액</dt>
                <dd>{won(small.known)}</dd>
              </div>
            </dl>
            <p>
              부가세 포함 표시가 기준입니다. 제조사의 218102406은 10개 포장이고 판매처는 낱개를 표시합니다.
              주문 전 몸통의 내압 표시와 품번 대응, 로트 추적 자료를 확인해야 합니다.
            </p>
            <Figures
              items={[
                ["두 크기 빈 병과 배송", cost("vials")],
                ["구리 고리와 받침 시험 확인분", cost("rod")],
                ["내압병과 마개 포함 누적", cost("shell")],
                ["100형 외부 용기 포함 누적", cost("lab")],
              ]}
            />
            <p className="small">
              두 누적액은 서로 다른 선택지입니다. 내압병 쪽은 26 mm 내컵 한 개, 100형은 30 mm 한 개를
              포함합니다. 시설, 보호구, 계측기, 실제 합금과 구동 전원, 마개 연결 부품과 검증 비용은
              미정입니다. 낱개 판매, 배송비와 재고는 바뀔 수 있습니다.
            </p>
            <div className="actions">
              <Go href="/build/?item=shell#price">내압병 견적 열기</Go>
              <Go href="/build/?item=vials#price" quiet>
                빈 병 두 크기만 보기
              </Go>
            </div>
          </div>
          <div>
            <Step n="1" title="병에 쓰인 압력 범위">
              <p>
                <Out href={bottle.spec}>제조사의 몸통 사양</Out>은 DIN EN 1595에 따라 주변 대기와 비교한
                −1~+1.5 bar의 압력 범위와 고진공 사용을 명시합니다. 일반 시약병에는 적용되지 않습니다. 표준
                대기와 내부 4 Torr 사이 차압은 약 100.79 kPa입니다. 표시한 −1 bar의 자릿수로 한계 여유를
                판단하지 않고 해당 조건의 사용 범위를 확인합니다. 제조사는 감압 중 급격한 온도 변화를
                피하라고 명시합니다. 차가운 바닥과 뜨거운 권선 사이의 온도 변화도 확인 항목입니다.
              </p>
            </Step>
            <Step n="2" title="마개에는 별도 근거가 필요합니다">
              <p>
                <Out href={closure.spec}>폴리프로필렌 마개와 불소고무 고리</Out>는 음압으로 액체를 옮길 수
                있습니다. 이 제품 설명에서는 4 Torr 장기 보관, 밸브와 관을 합친 허용 차압이나 누설률을
                확인할 수 없습니다. 가격을 비교하는 단계에서 멈춥니다.
              </p>
            </Step>
            <Step n="3" title="정격 병도 방호 없이 시험하지 않습니다">
              <p>
                병에 구멍을 내거나 재가열하지 않습니다.{" "}
                <Out href="https://ehrs.upenn.edu/health-safety/lab-safety/chemical-hygiene-plan/standard-operating-procedures/sop-pressure-and-0">
                  감압 장치의 파편 방호
                </Out>
                와 금속 누출 회수, 전도와 과열 차단을 시험 시설에서 검토합니다. 바깥 병이 내파할 가능성을
                없앴다는 뜻은 아닙니다.
              </p>
            </Step>
            <Plans>
              <Plan file="vessel.pdf">조립체 정격과 견적 요청표</Plan>
            </Plans>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/vessel/#load", "압력과 어닐링", "어느 표면이 대기압을 받는지 확인합니다."],
          ["/fountain/light/#oxygen", "남아 있는 산소", "처음 들어 있는 기체와 이후 유입을 구분합니다."],
          ["/fountain/poles/", "집에서 하는 시험", "유리와 금속을 치우고 구리 고리로 힘을 봅니다."],
        ]}
      />
    </>
  )
}
