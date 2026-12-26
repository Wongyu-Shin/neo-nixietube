import { Part, Lead, Plate, Plans, Plan, Notes, End, Out, Step, Go } from "../../ui"
import { number as n, repo } from "../../paths"
import d from "../../data/liner.json"
import { sizes } from "./calculation"
import { Materials, Seams, Collar, Heat } from "./bench"
import { Gap } from "./gap"
import "./liner.css"

export const metadata = { title: "액체금속이 덜 붙는 내벽 · 이음매와 코일 발열" }
const lab = repo + "/tree/main/workshop"
const foil = sizes(26, 0.025, 0.4)
const run = d.grids.find((x) => x.arcs === 63 && x.count === 2 && x.width === 1)!
const bands = d.grids.filter((x) => x.family === "band")
const baseline = d.grids.find((x) => x.arcs === 31 && x.count === 2)!
const pct = (a: number) => n(100 * a, 1) + "%"
export default function LinerPage() {
  return (
    <>
      <Lead
        tag="02　/　금속 분수　·　내벽과 발열"
        title={
          <>
            얇은 띠로
            <br />
            벽을 바꾸면
          </>
        }
        aside={
          <Plate
            priority
            name="liner-full"
            alt="눈금이 있는 바깥 고리 안에 주황색과 청록색 종이 띠 두 조각을 둔 모습"
            caption="도면과 같은 크기의 종이 모형입니다. 색은 두 조각을 구별합니다."
          />
        }
        trail={[
          ["contact", "벽의 재료"],
          ["seams", "걸리는 곳"],
          ["paper", "종이로 맞춤"],
          ["heat", "받침 발열"],
          ["gap", "8 mm 간격"],
          ["test", "시험 순서"],
        ]}
      >
        <p>
          원통 아래에 숨긴 코일만으로 갈륨 합금을 움직이려면 유리에 붙은 가장자리부터 떼어야 합니다. 안쪽에
          얇은 백운모 띠를 둘러 그 힘을 줄일 수 있을까요?
        </p>
        <p>
          4 W로 비교한 계산에서 유리의 평균 이동 폭은 0.21 mm, 이음매 없는 백운모는 0.93 mm입니다.
          실물에서는 띠 끝에 금속이 걸리거나 전하가 새는지부터 확인해야 합니다.
        </p>
        <div className="actions">
          <Go href="#seams">이음매에서 멎는 곳</Go>
          <Go href="#paper" quiet>
            종이로 확인하기
          </Go>
          <Go href="#gap" quiet>
            받침을 두껍게 하면
          </Go>
        </div>
      </Lead>
      <Part
        id="contact"
        tag="01　/　같은 발열로 비교"
        title="금속이 움직이기까지 얼마나 버틸까요?"
        intro="금속이 벽을 타고 오를 때와 내려갈 때, 금속 표면과 벽이 이루는 각도가 다릅니다. 이 두 각도 사이에서는 표면이 기울어져도 벽에 닿은 경계가 그 자리에 머무를 수 있습니다."
      >
        <Materials />
        <div className="space pair">
          <div className="stack">
            <h3>면이 바뀌면 가장 잘 흔들리는 속도도 바뀝니다</h3>
            <p>
              코일 네 개가 원통 아래에서 돌아가며 금속을 밉니다. 같은 크기로 밀어도 물결이 되돌아올 때 맞춰
              밀어야 크게 흔들립니다. 재료에 따라 정지해 있을 때 가장자리의 곡률이 달라지고 잘 흔들리는
              속도도 변합니다.
            </p>
            <p>
              각 재료가 가장 크게 움직인 속도에서 <strong>같은 4 W</strong>로 한 번 더 비교했습니다. 4 W는
              구리선의 직류 저항과 합금 속 전류에서 생기는 열의 합입니다.{" "}
              <a className="source" href="#gap">
                고주파로 추가되는 열
              </a>
              은 뒤에서 다시 계산합니다.
            </p>
          </div>
          <div className="stack">
            <div className="gridtable">
              <table className="narrow">
                <thead>
                  <tr>
                    <th>접촉면</th>
                    <th>속도</th>
                    <th>17곳 평균</th>
                    <th>47곳 평균</th>
                  </tr>
                </thead>
                <tbody>
                  {d.checks.map((q, j) => (
                    <tr key={q.run}>
                      <th>{["유리", "테플론 AF", "백운모"][j]}</th>
                      <td>{n(q.speed)} Hz</td>
                      <td>
                        {n(
                          d.surfaces.find((x) => x.material === q.material && x.speed === q.speed)!.mean,
                          2,
                        )}{" "}
                        mm
                      </td>
                      <td>{n(q.mean, 2)} mm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small">
              평판 실험의 접촉각을 안지름 26 mm 전체에 대입한 가상 비교입니다. 합금 20 g, 심 끝에서 합금
              바닥까지 5 mm, 코일당 64회, 중심 주파수 4 kHz입니다. 이음매와 띠 두께는 다음 계산에 넣습니다.
            </p>
            <Go href="/fountain/bottle/#bore" quiet>
              컵 지름에 맞춘 비교
            </Go>
            <Go href="/fountain/orbit/#drive" quiet>
              코일 네 개로 물결을 만드는 원리
            </Go>
          </div>
        </div>
        <div className="space">
          <Notes title="측정한 값과 계산에 넣은 값">
            <p>
              <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=17">
                Liu 연구팀의 표 IV
              </Out>
              는 산소와 수분을 줄인 질소 속에서 산화되지 않은 갈린스탄의 전진각과 후퇴각을 비교합니다.
              유리는 146.8°와 121.5°, 백운모는 163.6°와 148.1°입니다. 운모는 얇게 쪼개지는 광물입니다. 같은
              운모류인 금운모는 148.0°와 124.5°로 다릅니다.
            </p>
            <p>
              표면장력 0.535 N/m에 두 각도의 코사인 차이의 절반을 곱해, 한 방향으로 밀 때 버틸 수 있는 단위
              길이당 힘을 잡았습니다. 가운데 값을 기준으로 양쪽으로 같은 여유를 둔 모형입니다. 유리 84.1
              mN/m, 백운모 29.5 mN/m입니다. 실제로 휜 띠에서 이 힘이 그대로 나올지는 실측 대상입니다.
            </p>
            <p>
              <Out href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
                테플론 AF 실험
              </Out>
              은 얇게 입힌 막을 썼습니다. 시판 불소수지 테이프와 같은 값으로 볼 수 없습니다.{" "}
              <Out href="https://research.chalmers.se/publication/530127">산화갈륨을 증착한 유리</Out>도
              정지 접촉각은 커졌지만, 두 방향의 각도와 반복 후 잔류물이 필요해 여기서는 점수를 매기지
              않았습니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="seams"
        tag="02　/　경계가 멈추는 곳"
        title="평균이 커져도 두 곳은 멈춥니다"
        dark
        intro="안지름 26 mm의 벽에 0.025 mm 두께의 백운모를 대고 초당 여섯 바퀴로 밀었습니다. 이음매 부근에서만 버티는 힘이 20배까지 커진다고 가정해 일부 구간을 강하게 붙잡았습니다. 20배는 이음매를 고정해 보는 시험값입니다."
      >
        <Seams />
        <div className="space pair">
          <div className="stack">
            <h3>두 띠 사이에서 튀는 파도</h3>
            <p>
              이음매가 두 곳이고 한 곳의 영향이 {n(run.arcLength, 2)} mm라면, 가장 큰 왕복 폭은{" "}
              {n(run.peak, 2)} mm입니다. 두 바퀴 연속 1 mm 이상 오간 곳은 둘레의 {pct(run.fraction1)}
              뿐입니다. 두 이음매에서는 거의 움직이지 않습니다.
            </p>
            <p>
              이음매가 붙으면 다른 곳에서 파도가 더 크게 오르내릴 수 있습니다. 화면에서 밝은 점이 돈다는
              사실만으로 원을 모두 다시 적셨다고 판단하면 안 됩니다.
            </p>
          </div>
          <div className="stack">
            <h3>영향 범위를 거의 같게 하고 다시 계산</h3>
            <div className="gridtable">
              <table className="narrow">
                <thead>
                  <tr>
                    <th>나눈 곳</th>
                    <th>한 곳의 폭</th>
                    <th>평균 이동</th>
                    <th>0.5 mm 이상</th>
                  </tr>
                </thead>
                <tbody>
                  {bands.map((q) => (
                    <tr key={q.run}>
                      <th>{q.arcs}</th>
                      <td>{n(q.arcLength * q.width, 2)} mm</td>
                      <td>{n(q.mean, 2)} mm</td>
                      <td>{pct(q.fraction05)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small">
              한 칸만 붙들면 원을 잘게 나눌수록 붙잡는 폭도 작아집니다. 이 표에서는 두 곳을 각각 2칸, 3칸,
              4칸씩 붙들었습니다. 5.2 mm는 종이의 틈이나 실제로 측정한 오염 폭과 무관한 비교 조건입니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Notes title="산화와 감쇠가 더 크면 결과가 유지될까요?">
            <p>
              31곳 중 두 칸을 붙들고 24바퀴 동안 계산했습니다. 감쇠는 진동이 약해지는 정도입니다. 단단한
              벽의 점성 손실에 더하는 감쇠비와 벽 전체가 버티는 힘을 하나씩 바꿨습니다. 벽의 힘을 두 배로
              잡으면 물결이 거의 사라집니다. 산화막을 특정 배수로 환산했다는 의미는 없습니다.
            </p>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>변경 조건</th>
                    <th>가장 큰 폭</th>
                    <th>평균 폭</th>
                    <th>0.5 mm 이상</th>
                  </tr>
                </thead>
                <tbody>
                  {[baseline, ...d.sensitivity].map((q, j) => (
                    <tr key={q.run}>
                      <th>
                        {!j
                          ? "기본 · 추가 감쇠비 0.005"
                          : q.cycles > 24
                            ? "72바퀴"
                            : q.reverse < 0
                              ? "반대로 회전"
                              : q.window > 1
                                ? "전체가 버티는 힘 × " + n(q.window)
                                : "추가 감쇠비 " + n(q.loss, 2)}
                      </th>
                      <td>{n(q.peak, 3)} mm</td>
                      <td>{n(q.mean, 3)} mm</td>
                      <td>{pct(q.fraction05)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              각 구간에서 마지막 두 바퀴 동안의 최고와 최저 높이 차를 구해 그 평균과 최댓값을 냈습니다. 가장
              작은 폭과 문턱을 넘긴 비율은 각 바퀴를 따로 구해 작은 쪽을 썼습니다. 각도는 구간 중심입니다.
              구간 수가 홀수라서 두 이음매의 중심은 정확히 반대편에서 반 칸 어긋납니다.
            </p>
            <p>
              합금이 바닥을 연속해서 덮고 띠가 움직이지 않는 조건입니다. 띠 뒤쪽으로 금속이 들어가거나
              안쪽에 기체를 가두면 이 계산을 적용할 수 없습니다. 해당 시편은 분리해 별도로 기록합니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="paper"
        tag="03　/　조립성"
        title="병에 넣기 전에 종이로 맞춰 봅니다"
        intro="안쪽이 좁아지지 않는 고리를 탁자에 세웁니다. 두 조각을 안에 대고 어디가 접히고 뜨는지 확인하세요. 바깥 고리의 이음매에만 테이프를 붙입니다."
      >
        <Collar />
        <div className="space pair center">
          <Plate
            name="liner-seam"
            alt="주황색과 청록색 눈금 사이의 좁은 종이 이음매"
            caption="눈금을 안쪽으로 향하게 합니다. 띠 끝의 종이와 종이 사이를 잽니다."
          />
          <div className="stack">
            <h3>입구 17 mm에서 생기는 문제</h3>
            <p>
              <Out href="https://sejinscience.com/goods/view?no=10887">낱개 760원인 병</Out>은 바깥지름 30
              mm, 입구 17 mm입니다. 완성한 고리 채로 집어넣을 수 없습니다. 더 작게 말아 넣다가 깨지거나
              안에서 펴지지 않을 수도 있습니다. 실험용으로는 입구부터 바닥까지 곧고, 띠를 손상 없이 회수할
              수 있는 열린 컵이 필요합니다.
            </p>
            <p>
              종이는 두께와 순서만 확인하는 데 씁니다. 실제 용기에는 종이와 테이프를 넣지 않습니다. 금속을
              넣지 않은 열린 구조로 시험하세요.
            </p>
            <Plans>
              <Plan file="liner.pdf">실제 크기 A4 전개도와 검사표</Plan>
            </Plans>
          </div>
        </div>
        <div className="space">
          <Notes title="휘는 한계와 비용을 먼저 확인하세요" open>
            <p>
              안지름을 D, 두께를 t, 한쪽 틈을 g라 하면 바깥 띠의 중심선 길이는 π(D+t), 안쪽 띠 하나는
              π(D−t)/2−g입니다. 25 µm 백운모에 0.4 mm씩 틈을 두는 예에서는 한 조각이 {n(foil.strip, 2)}{" "}
              mm입니다. 실제 틈은 금속이 새는지 보고 정해야 합니다.
            </p>
            <p>
              굽힐 때 바깥쪽이 늘어나는 비율은 t/(D−t)로 약 {n(100 * foil.strain, 3)}%입니다.{" "}
              <Out href="https://doi.org/10.1016/j.cap.2018.09.002">20 µm 운모를 반복해 휜 실험</Out>은
              반지름 5 mm까지 다뤘습니다. 새 띠의 절단면과 끝부분이 같은 강도를 낸다고 보장할 수 없습니다.
              바닥이 둥근 곳에서는 띠가 들뜰 수 있고 별도의 고정과 회수 방법도 필요합니다.
            </p>
            <p>
              <Out href="https://nanostoreltd.com/kr/product/natural-mica-substrate-for-afm-sem-microscopy/">
                천연 백운모 50 × 60 × 0.025 mm 열 장
              </Out>
              의 확인 가격은 140,663원입니다. 부가세를 10%로 잡으면 약 154,729원이며 배송비는 별도입니다. 한
              장만 써도 묶음 구매액을 지불하므로 가정용 기본 부품표에서 뺐습니다. 히터용 복합 운모판은
              바인더와 표면 마감이 다른 제품입니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="heat"
        tag="04　/　숨긴 코일의 열"
        title="작은 받침이 열을 다 내보낼 수 있을까요?"
        intro="호두나무 외장은 코일을 숨겨 주지만 내부의 열도 빠져나가야 합니다. 우선 전원과 심의 손실, 교류로 더 생기는 열을 빼고 비교합니다. 이 단계부터 부족하면 냉각 경로를 바꿔야 합니다."
      >
        <Heat />
        <Notes title="열을 내보내는 면적과 계산 가정">
          <p>
            받침을 높이 34.75 mm인 단순 원통으로 봤습니다. 옆면과 원통을 뺀 윗면을 더하고 탁자와 닿은 면은
            제외합니다. 유리까지 쓰면 바깥지름 30 mm, 드러난 높이 74 mm의 옆면과 윗면을 더합니다. 내부에서
            이 면까지 열이 잘 전달돼 전체가 같은 온도라는 낙관적인 가정입니다.
          </p>
          <p>
            공기로 나가는 열과 복사열을 하나의 계수에 합쳐 열전달계수 × 면적 × 온도 차로 계산했습니다.{" "}
            <Out href="https://www.ti.com/lit/an/snva419c/snva419c.pdf#page=9">TI의 기판 열설계 자료</Out>
            에서 10 W/(m²·K)를 비교의 출발점으로 가져왔습니다. 목재 외장의 실측값과 접촉 안전 기준은 별도로
            필요합니다. 내부 열저항, 받침을 통해 탁자로 가는 열과 통풍은 실제 조립 상태에서 잽니다.
          </p>
          <p>
            <Out href="https://www.kanthal.com/en/products/datasheets/material-datasheets/wire/conductive-wire/c11000-etp/">
              구리의 밀도와 비열
            </Out>
            은 8.89 g/cm³와 385 J/(kg·K)입니다. 온도 계수는 0.00393/K, 20 °C 비저항은 0.017241 Ω·mm²/m를
            썼습니다.{" "}
            <Out href="https://www.epsma.org/wp-content/uploads/2021/01/Thermal-measurments-Final.pdf#page=6">
              권선 저항으로 온도를 추정하는 방법
            </Out>
            도 비교할 수 있습니다.
          </p>
        </Notes>
      </Part>
      <Part
        id="gap"
        tag="05　/　두꺼운 바닥"
        title="8 mm를 건너려면 선을 더 굵게 감아야 할까요?"
        intro="굵은 선은 직류 저항이 낮습니다. 교류에서는 옆에 감긴 선의 자기장이 구리 내부에 전류를 더 만들고 열이 납니다. 이를 근접 효과라고 합니다."
      >
        <Gap />
      </Part>
      <Part id="test" tag="06　/　실증" title="물결과 전하를 따로 측정합니다">
        <div className="pair">
          <div>
            <Step n="1" title="집에서는 길이와 위치만">
              <p>
                기존 병은 열린 채로 치수를 재고, 두 띠는 탁자 위 종이 고리에만 맞춥니다. 이 단계에는 합금도
                구동 전원도 필요 없습니다. 띠를 넣고 뺄 수 없는 형상은 제외합니다.
              </p>
            </Step>
            <Step n="2" title="시험실에서는 같은 면적을 비교">
              <p>
                같은 합금과 기체, 같은 온도에서 유리와 백운모 평판을 비교합니다. 금속이 새로 덮고 떠난 면적,
                잔류막, 전극의 전하 변화를 함께 기록합니다. 같은 면적당 신호가 남지 않으면 물결이 크더라도
                발광 후보에서 뺍니다.
              </p>
              <p>
                <Out href="https://www.sciencedirect.com/science/article/pii/S1567173920302212">
                  백운모의 잔류 전하 측정
                </Out>
                에서는 탐침으로 만든 전하가 표면에 물이 흡착되면서 줄었습니다. 갈륨 합금으로 떼어낸 직후와
                한 주기 뒤를 각각 재야 합니다.
              </p>
            </Step>
            <Step n="3" title="정격 용기 안에서만 저압 시험">
              <p>
                열린 컵과 외부 정격 용기 사이에 기체가 통해야 합니다. 두께를 줄이거나 내파 방호를 생략하지
                않습니다. 실제 간격에서 벽이 움직이는지, 기존 전하로도 설명되는 신호인지, 외부 빛을 가려도
                빛이 남는지 순서대로 확인합니다.
              </p>
            </Step>
          </div>
          <div className="stack">
            <Plate
              name="rod-bare"
              alt="아래에 심 네 개를 둔 64회용 기본 받침"
              caption="기존 64회 시험용 형상입니다. 다른 코일은 틀부터 달라집니다."
            />
            <Plans>
              <Plan file="liner-study.csv">219개 조건과 이동 폭</Plan>
              <Plan file="liner-profile.csv">이음매와 접촉선의 시점별 값</Plan>
              <Plan file="clearance.csv">교류 손실과 간격별 재계산</Plan>
              <Plan file="surface-log.pdf">시험실 표면 기록지</Plan>
            </Plans>
            <p className="small">
              <Out href={lab + "/liner.py"}>벽이 버티는 힘</Out>
              {" · "}
              <Out href={lab + "/proximity.py"}>구리선 손실</Out>
              {" · "}
              <Out href={lab + "/README.md"}>계산 재현</Out>
            </p>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/orbit/#sense", "전하 신호", "네 방향의 측정값 비교"],
          ["/fountain/vessel/#load", "용기 선택", "내파 방호와 정격 확인"],
          ["/fountain/light/", "빛의 조건", "산화막과 기체의 역할"],
        ]}
      />
    </>
  )
}
