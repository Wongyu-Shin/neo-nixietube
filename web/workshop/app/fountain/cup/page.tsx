import { Lead, Part, Go, Notes, Plate, Figures, Plan, Plans, Step, Out, End } from "../../ui"
import { repo, number as n, won } from "../../paths"
import { initialize, total } from "../../build/bill"
import { cups } from "../bottle/catalog"
import { Pool, MapPlot, Shapes, Tolerance, Low } from "./comparison"
import { Charge } from "./charge"
import { d, um } from "./data"
import "../rock/rock.css"
import "./cup.css"

export const metadata = { title: "외병을 빼면 · 열린 원통에서 확인할 것" }
const cost = total(initialize("cup"), {})
const shell = total(initialize("single"), {})
const code = repo + "/blob/main/workshop/"
const m = d.main

export default function Cup() {
  return (
    <div className="cupPage">
      <Lead
        tag="02　/　액체금속　·　상압 비교"
        title={
          <>
            유리 한 겹을
            <br />
            덜어 낸다면
          </>
        }
        aside={
          <Plate
            name="cup-hero-0"
            priority
            alt="뚜껑 없이 선 작은 원통 하나. 감은 선과 자성체가 검은 덮개와 목재 받침 아래에 숨는다."
          />
        }
        trail={[
          ["open", "한 겹 원통 3D"],
          ["gap", "간격과 속도"],
          ["charge", "전하가 남는 시간"],
          ["magnet", "고정 자석의 한계"],
          ["price", "첫 측정과 비용"],
        ]}
      >
        <p>
          진공을 만들기 전에, 먼저 물결이 유리를 쓸 만한지 확인합니다. 받침과 컵은 그대로 두고 바깥병과 그
          안의 받침 조각을 뺍니다. 코일 안쪽 자성 막대의 끝에서 금속 바닥까지 8 mm였던 거리가 4 mm로
          줄어듭니다.
        </p>
        <p>
          순간 전압 12 V와 전류 3 A를 한도로 놓은 계산에서 안쪽 물결은 약 1 mm 움직였습니다. 벽을 적시는
          선의 평균 이동 폭은 그 약 100분의 1입니다. 지금은 진공 부품을 살 이유가 약합니다.
        </p>
        <div className="actions">
          <Go href="#open">금속만 돌려 보기</Go>
          <Go quiet href="#price">
            줄어드는 비용
          </Go>
        </div>
      </Lead>
      <Part
        tag="01　/　비교할 시편"
        id="open"
        title="유리벽은 한 겹, 금속은 한 덩어리"
        intro="입구가 열려 있어 컵 안과 밖은 같은 압력입니다. 산소와 수분을 관리하는 상압 시험실을 가정했습니다. 진공용 앰플의 마개를 뺀 제품이나 집에 그대로 놓을 조명으로 쓰지 않습니다."
      >
        <Pool />
        <div className="pair space center">
          <Plate
            name="cup-rim-12"
            alt="유리와 금속이 만나는 가장자리는 낮게 머물고 가운데 물결에는 흰 띠와 작은 빛이 비칩니다."
            caption="3D의 12번째 간격 뒤. 둥근 흰 점과 긴 띠는 방 안의 두 광원이 금속에 비친 모습입니다."
          />
          <div className="stack">
            <h3>유리에 닿아야 하는 이유</h3>
            <p>
              금속이 올라와 벽에 닿았다 내려갈 때 새로 드러난 자리에 전하가 남을 수 있습니다. 가운데가 크게
              오르내려도 이 선이 멈추면 같은 방식으로 전하를 새로 만들기 어렵습니다. 1 µm는 1 mm의 천분의
              1입니다.
            </p>
            <Figures
              items={[
                ["액면 안쪽 최대", n(m.surface, 3) + " mm"],
                ["벽에서 가장 큰 폭", um(m.peak)],
                ["벽을 따라 평균", um(m.mean)],
                ["두 주기에 훑은 면적", n(m.area, 3) + " mm²"],
              ]}
            />
            <p>
              둘레 48곳 중 {n(48 * m.moving, 0)}곳만 두 주기 모두 10 µm 이상 움직였습니다.{" "}
              <strong>매번 1 mm를 넘은 곳은 0곳</strong>입니다. 이 계산은 이어진 물결만 표현합니다.
            </p>
          </div>
        </div>
        <Notes title="확인한 치수와 가정한 치수">
          <p>
            <Out href={cups[1].spec}>SCV2660</Out>은 외경 26 mm, 높이 60 mm, 입구 안지름 15 mm를 기준으로
            골랐습니다. 몸통 안지름 23 mm와 바닥 두께 2 mm는 가정입니다. 컵은 깎지 않습니다. 두께 1.45 mm의
            덮개와 그 아래 틈 0.55 mm, 컵 바닥 2 mm를 합치면 4 mm입니다.
          </p>
          <p>
            갈륨·인듐·주석 합금 16 g, 바닥 중심에서 10 mm 벗어난 코일 72회와 끝선 포함 구리선 6.30 m가
            기준입니다. 외경과 입구 치수만으로 실제 안지름이나 바닥 굴곡을 알 수 없습니다. 3D는 평평한
            바닥과 원통형 몸통을 가정했습니다. 진열용 받침에는 아직 유리 고정구와 유출 회수 구조가 없습니다.
          </p>
          <p>
            움직임은 72주기 각 288단계 중 마지막 두 주기에서 구했습니다. 각 위치에서 가장 높은 때와 낮은
            때의 차이를 재고 둘레에서 평균을 냅니다. 고리 눈금은 각 주기에서 따로 잰 후 둘 중 작은 값을
            표시합니다. 저점과 고점이 한 주기에 한 번씩 나타나는지 보기 위해서입니다.
          </p>
        </Notes>
        <Plans>
          <Plan file="cup-wall.csv">유리와 만나는 높이 · 반원 24곳과 시간</Plan>
          <Plan file="cup-surface.f32">3D 높이 계수 · 96장</Plan>
        </Plans>
      </Part>
      <Part
        dark
        tag="02　/　구동"
        id="gap"
        title="가까울수록 잘 움직일까요?"
        intro="3,750 Hz의 빠른 교류가 합금에 소용돌이 모양의 전류를 만듭니다. 그 전류가 자기장에서 힘을 받습니다. 힘이 물결의 박자에 맞도록 교류의 크기를 초당 여덟 번쯤 키웠다가 줄입니다. 같은 컵과 파형에서 간격만 바꿨을 때를 비교하세요."
      >
        <MapPlot />
        <Shapes />
        <div className="pair space">
          <div className="stack">
            <h3>적게 달라져도 결과가 바뀌는 부분</h3>
            <p>
              받침과 컵의 높이, 코일의 중심, 전원과 표면 상태는 만들면서 달라질 수 있습니다. 한 번에 하나씩
              바꿔 보세요. 3D 기준은 4 mm, 8.15 Hz, 넓은 봉우리입니다.
            </p>
            <p>
              전기 손실은 구리선 {n(m.copper, 3)} W와 합금 {n(m.pool, 3)} W입니다. 그 합계에 전원 회로와
              심의 발열은 포함되지 않습니다.{" "}
              <Out href="https://fair-rite.com/61-material-data-sheet/">자성체의 상대투자율 125</Out>는 1 mT
              미만에서 잰 값입니다. 여기서 추정한 막대 끝 평균 자속밀도 상한은 {n(m.flux, 1)} mT입니다. 실제
              손실과 온도 확인이 필요합니다.
            </p>
          </div>
          <div className="ccValues">
            <Tolerance />
          </div>
        </div>
        <Notes title="파형, 전력과 수치 오차를 검산하려면">
          <p>
            느린 한 주기를 2π로 보고 가운데 봉우리에서 각도 θ를 잽니다. x = cos θ라 두면 세 파형은 ((1 +
            x)/2)², (1 + x)/2, 1/2 + (3x − x³)/4입니다. 모두 0~1입니다. 이 값에 빠른 교류를 곱하면 원래
            주파수 양옆에 느린 주파수의 배수 간격으로 성분이 생깁니다.
          </p>
          <p>
            전류와 전압의 각 성분을 크기와 위상까지 더했습니다. 4,096개 시점 사이에서 놓칠 수 있는 꼭대기는
            기울기의 상한과 가장 가까운 점까지의 시간으로 보충했습니다. 넓은 봉우리의 실효 전류는{" "}
            {n(m.rms, 3)} A, 순간 전류 상한은 {n(m.boundA, 2)} A, 순간 전압 상한은 {n(m.boundV, 3)} V입니다.
            이 값을 실제 전원장치의 사양으로 환산하려면 전류 제어와 전압 강하를 재야 합니다.
          </p>
          <p>
            72주기 동안 느린 힘이 물결에 한 일 {n(m.work, 3)} µJ 중 {n(m.heat, 3)} µJ는 내부 감쇠,{" "}
            {n(m.friction, 3)} µJ는 접촉선에서 소모되고 마지막에 {n(m.stored, 3)} µJ가 남습니다. 입력 전력과
            물결의 에너지는 단위가 다릅니다. 이 값들은 방울이 생길 확률을 뜻하지 않습니다.
          </p>
          <p>
            시간 간격을 절반으로 줄이면 벽 평균은 {um(d.clock.mean)}, 공간을 더 잘게 나누면{" "}
            {um(d.high.mean)}입니다. 144주기로 늘리면 {um(d.late.mean)}입니다. 따라서 약 9 µm라는 규모에
            주목하세요. 감쇠 비교는 파동 방정식에서 추가한 감쇠율 0.005만 바꾸고, 벽 저항 비교는 접촉선이
            붙어 있는 동안 버티는 힘의 한계를 바꿉니다.
          </p>
        </Notes>
        <Plans>
          <Plan file="cup-drive.csv">속도·간격·파형·오차 · 재계산 2건 포함 118행</Plan>
        </Plans>
      </Part>
      <Part
        tag="03　/　접촉대전"
        id="charge"
        title="전하가 다음 물결까지 남는다면"
        intro="유리벽에서 금속이 사라진 자리와 그 시각을 기록합니다. 마지막 한 주기 동안의 자국을 모아 각 시각에 전기장을 다시 풉니다. 30 µC/m²는 계산을 시작할 가정입니다. 이 컵에서는 아직 재지 못했습니다."
      >
        <Charge />
        <Notes title="기체가 빛날지 판정하기 전 확인할 값">
          <p>
            유리의 상대유전율은 4.6으로 놓았습니다. 코일을 흐르는 교류의 영향과 접촉으로 남긴 전하의 영향을
            분리하기 위해 전하 계산에서는 목과 받침을 생략하고 금속을 접지하지 않았습니다. 가정한 밀도를 두
            배로 바꾸면 전위차는 두 배, 전기장 에너지는 네 배입니다.
          </p>
          <p>
            가령 공기에서 양이온 하나당 전자가 0.01개씩 더 나온다고 두면,{" "}
            <a className="source" href="../single/#charge">
              기체 이온화 식을 적용한 비교
            </a>
            에서 지속적인 전자 증식에 적어도 약 305 V가 필요합니다. 특정 압력에서 점화를 보장하는 수치가
            아닙니다. 산소를 줄인 시험실 기체, 벽을 따라 번지는 미세 방전, 외부 빛의 반사는 각각 따로
            확인해야 합니다.
          </p>
        </Notes>
        <p className="space">
          벽이 거의 젖지 않아도 컵 안쪽은 움직입니다.{" "}
          <a className="source" href="../fiber/">
            물결이 지나는 곳에 가는 유리봉을 세워
          </a>{" "}
          봉에 닿는 높이와 그 자리에 남을 전하를 다시 계산했습니다. 유리봉은 고정되어 있고 코일은 바깥에
          둡니다.
        </p>
        <Plans>
          <Plan file="cup-charge.csv">48점과 공간 격자 비교</Plan>
          <Plan file="cup-timing.csv">288점 × 누설 세 조건</Plan>
        </Plans>
      </Part>
      <Part
        dark
        tag="04　/　다른 원리"
        id="magnet"
        title="자석을 더하는 방법도 따져 봤습니다"
        intro={
          <>
            <Out href="https://doi.org/10.1016/j.jcrysgro.2019.125409">Milgrāvis 연구진의 실험</Out>에서는
            일정한 자기장과 변하는 자기장을 함께 걸어 상온의 갈륨 합금에 표면파를 만들었습니다. 이 방법이
            작은 받침에서도 유리한지는 다른 문제입니다. 앞에서 쓴 3,750 Hz를 없애고 낮은 주파수 하나만 남겨
            보겠습니다.
          </>
        }
      >
        <Low />
        <Notes title="고정 자석의 세기를 정하지 않고도 구할 수 있는 상한">
          <div className="ccForm">
            <p>
              금속이 늘 같은 자리에 있다고 보고 작은 움직임의 영향을 계산합니다. 전극이 없고 전류가 밖으로
              새지 않으며, 자성체가 선형으로 반응하는 한 주기 정상상태를 가정합니다. 움직이는 자석, 별도
              전극이나 고주파 성분이 있으면 이 상한을 그대로 적용할 수 없습니다.
            </p>
            <p>
              전류밀도를 J, 전기전도도를 σ, 코일이 만든 전기장 중 닫힌 전류를 흐르게 하는 성분을 E라고
              씁니다. 고정 자석은 시간에 따라 변하지 않아 E를 만들지 않습니다. 액체가 움직이며 유도한 전류는
              J에 포함됩니다. J가 자기장에서 받는 힘이 유체에 하는 일은 전기장이 공급한 일에서 저항열을 뺀
              값입니다.
            </p>
            <p>
              전류가 새지 않으므로 전하가 만드는 전위 기울기는 전체 부피에서 전류에 한 일이 0입니다. 전류
              자신의 자기장에 저장되는 에너지는 한 주기 뒤에 같습니다. 따라서 남은 항의 부피 적분을 한 주기
              평균하면 됩니다. 그 항은 J·E − |J|²/σ = σ|E|²/4 − |J − σE/2|²/σ입니다. 마지막 제곱을 빼기 전이
              최대입니다.
            </p>
            <p>
              유리벽이 금속을 붙잡는 힘은 한 바퀴 길이, 표면장력 0.535 N/m와{" "}
              <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=17">
                전진각과 후퇴각
              </Out>
              의 코사인 차로 계산합니다. 2π × 0.0115 m × 0.535 N/m × (cos 121.5° − cos 146.8°) × 0.001 m ×
              8.2 Hz가 1 mm에 필요한 초당 일입니다. 표면이 달라지면 이 값도 바뀝니다.
            </p>
            <p>
              <Out href="https://eng.libretexts.org/Bookshelves/Electrical_Engineering/Electro-Optics/Electromagnetic_Field_Theory%3A_A_Problem_Solving_Approach_%28Zahn%29/06%3A_Electromagnetic_Induction/6.03%3A_Energy_Stored_in_the_Magnetic_Field">
                자기장에 저장되는 에너지
              </Out>
              와 <Out href={code + "worklimit.py"}>계산식과 축대칭 코일 검산</Out>을 함께 볼 수 있습니다.
              실제 자석이 심의 자성을 바꾸면 E도 다시 계산해야 합니다.
            </p>
          </div>
        </Notes>
        <Plans>
          <Plan file="work-limit.csv">교류가 줄 수 있는 평균 일 · 벽·심·격자별</Plan>
        </Plans>
      </Part>
      <Part tag="05　/　결정" id="price" title="무엇을 사기 전에 멈춰야 할까요?">
        <div className="pair">
          <div className="stack">
            <Plate
              name="cup-aperture-24"
              alt="위에서 본 열린 유리컵. 좁은 입구 안으로 액체금속이 보이며 구리선은 뒤로 빠진다."
            />
            <Figures
              items={[
                ["한 겹 확인분", won(cost.known)],
                ["외병과 마개 포함", won(shell.known)],
                ["한 겹의 미견적", n(cost.unknown.length, 0) + "개"],
                ["덜어 낸 확인분", won(shell.known - cost.known)],
              ]}
            />
            <p>
              한 겹은 부품 {won(cost.cost)}과 기본 배송비 {won(cost.ship)}입니다. {cost.unknown.join(" · ")}{" "}
              비용이 남았습니다. 두 금액의 차이에는 조립체의 진공 검증이나 시험실 이용료가 들어 있지
              않습니다.
            </p>
            <Go href="/build/?item=cup#price">한 겹의 견적 바꾸기</Go>
          </div>
          <div className="stack">
            <Step n="01" title="집에서는 간격부터">
              <p>
                종이 모형으로 높이와 시선을 확인합니다. 실물 컵은 받침과 분리해{" "}
                <a className="source" href="../measure/">
                  A4 눈금과 물로 안지름을 잽니다.
                </a>{" "}
                바닥 굴곡, 받침의 평탄도와 막대 끝의 위치를 따로 재세요. 유리 가열이나 감압 없이 확인할 수
                있습니다. 4 mm를 맞추려고 유리를 연마하지 않습니다.
              </p>
            </Step>
            <Step n="02" title="시험실에서는 벽부터">
              <p>
                합금과 접촉면이 같은 시편으로 산소 이력과 산화막을 관리합니다. 역광으로 접촉선의 움직임을
                재고, 코일이 만드는 전기 잡음과 벽에서 남는 신호를 구별합니다. 감압으로 기존 산화막이
                사라지지 않습니다.
              </p>
            </Step>
            <Step n="03" title="다음 구매는 결과를 보고">
              <p>
                금속이 반짝여도 벽이 거의 멈추거나 전하가 금방 사라지면 이 구조로 저압 실험을 진행할 근거가
                없습니다. 목표는 전 둘레에서 1 mm를 반복해서 쓸고 전하와 빛을 함께 검출하는 것입니다.
              </p>
            </Step>
            <div className="actions">
              <Go href="/fountain/single/#seal">저압으로 바뀌는 부분</Go>
              <Go quiet href="/fountain/light/#oxygen">
                산소와 표면
              </Go>
            </div>
            <Notes title="결과 다시 만들기">
              <p>
                <Out href={repo + "/tree/main/workshop#한-겹-원통과-전력"}>실행 순서</Out>,{" "}
                <Out href={code + "basepulse.py"}>간격과 펄스 계산</Out>,{" "}
                <Out href={code + "cupcharge.py"}>전하 계산</Out>을 제공합니다. 3D 파일에는 첫 상태가
                들어갑니다. 웹에서는 시간별로 저장한 24개 코사인 계수와 반지름 방향 97개 점으로 금속 높이를
                다시 계산합니다.
              </p>
            </Notes>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/sole/", "종이 원통과 받침", "실제 크기와 코일 두께 확인"],
          ["/fountain/coin/", "동전 두 장으로 비교", "금속이 코일에 미치는 영향"],
          ["/fountain/single/", "외병과 열린 내컵", "저압, 방울과 실제 장치의 차이"],
        ]}
      />
    </div>
  )
}
