import { Part, Lead, Plate, Plans, Plan, Notes, End, Figures, Out, Step, Go } from "../../ui"
import { number as n, repo, won } from "../../paths"
import { initialize, total } from "../../build/bill"
import { Body, Pressure, Contact } from "./boundary"
import { Bottle } from "./bottle"
import { FieldSlice, Movement } from "./force"
import values from "../../data/baseplate.json"
import "./rod.css"
export const metadata = { title: "유리 원통과 바닥 코일 · 압력과 움직임" }
export default function Vessel() {
  return (
    <>
      <Lead
        tag="02　/　금속 분수　·　바닥 구동"
        title={
          <>
            유리 위로는
            <br />
            아무것도 꺼내지 않고
          </>
        }
        aside={
          <Plate
            name="rod-front"
            priority
            alt="낮은 호두나무 받침과 검은 덮개 위에 서 있는 투명 원통. 바닥에 얕게 담긴 은빛 금속"
          />
        }
        trail={[
          ["form", "외관"],
          ["load", "압력과 품질"],
          ["fit", "병 입구"],
          ["measure", "원통 실측"],
          ["wet", "금속의 폭"],
          ["field", "숨긴 코일"],
          ["height", "움직임"],
          ["plan", "제작 판단"],
        ]}
      >
        <p>
          합금을 건드리는 날개도, 유리를 관통하는 축도 없습니다. 받침 안에 숨긴 코일로 금속을 돌리거나
          양옆으로 밉니다. 문제는 유리를 두껍게 할수록 자기장이 멀어진다는 것입니다.
        </p>
        <p>
          회전만 시켰을 때 멈췄던 유리벽의 경계를 움직이는 두 방법을 비교합니다. 양쪽을 번갈아 밀거나 높은
          곳을 한 바퀴 돌립니다. 집에서는 열린 병의 치수와 구리 고리가 받는 힘부터 검증합니다.
        </p>
        <div className="actions">
          <Go href="/fountain/orbit/">둘레를 도는 파도</Go>
          <Go href="/fountain/single/" quiet>
            코일 하나로 줄이면
          </Go>
          <Go href="#load" quiet>
            압력과 내파 위험
          </Go>
          <Go href="/fountain/poles/" quiet>
            구리 고리 도면
          </Go>
        </div>
      </Lead>
      <Part
        id="form"
        tag="01　/　외관"
        title="장식을 걷으면 네 코일이 나옵니다"
        intro="원통의 옆면은 가리지 않습니다. 바닥 안에 움직이는 부품이 없어도 전류의 방향과 시점을 바꾸면 자기장이 회전합니다."
      >
        <Body />
        <div className="actions">
          <Go href="#measure" quiet>
            열린 병 한 개로 실측
          </Go>
        </div>
        <div className="space pair center">
          <Plate
            name="rod-silver"
            alt="옆벽에서 살짝 굽은 금속에 흰 빛이 반사되는 단면"
            caption="합금의 모양은 정지 상태의 계산값입니다. 빛은 외부 광원의 반사입니다."
          />
          <div className="stack">
            <h3>방울의 개수보다 먼저 볼 것</h3>
            <p>
              규칙적으로 끊어지는 방울을 그리려면 합금이 출구에 달라붙는지, 목이 끊기는지, 돌아온 금속이
              다시 공급되는지부터 확인해야 합니다. 여기서는 출구를 없앴습니다. 물기 없는 유리벽에 닿은
              금속의 윗경계가 오르내리는지부터 봅니다.
            </p>
            <p>
              중앙의 굴곡만 달라져도 반사 무늬는 바뀝니다. 전하가 남으려면 금속과 벽이 다시 떨어져야 합니다.
              마지막으로 그 전하가 기체에서 빛을 내는지 확인합니다. 하나를 관측해도 다음 현상을 단정할 수
              없습니다.
            </p>
            <div className="actions">
              <Go href="/fountain/#surface" quiet>
                방울 실험과 기존 영상
              </Go>
              <Go href="/fountain/optics/" quiet>
                반사 무늬의 이동
              </Go>
            </div>
          </div>
        </div>
      </Part>
      <Part
        id="load"
        tag="02　/　압력과 품질"
        title="안팎이 다른 곳을 한 번만 만듭니다"
        intro="진공은 낮은 내부 압력을 뜻합니다. 밖의 대기는 여전히 용기를 누릅니다. 4 Torr까지 낮췄다면 용기는 대기압의 99.47%를 차압으로 받습니다. 설계에서 완전 진공과 거의 같은 하중입니다."
      >
        <Pressure />
        <div className="space pair">
          <div className="stack">
            <h3>집에서 선택할 수 있는 범위</h3>
            <p>
              외장을 만들고, 감은 코일을 비교하고, 열린 컵에서 물의 경계를 촬영합니다. 같은 유리라도 흠집과
              두께 편차, 봉입 과정의 열 이력이 다릅니다. 손으로 만든 유리의 내파 가능성을 전부 없앨 방법은
              확인하지 못했습니다.
            </p>
            <p>
              <Out href="https://ehrs.upenn.edu/health-safety/lab-safety/chemical-hygiene-plan/standard-operating-procedures/sop-pressure-and-0">
                펜실베이니아대의 감압 유리기구 지침
              </Out>
              은 손으로 성형한 유리의 적절한 어닐링과 사용 전 손상 검사, 파편을 막는 방호를 요구합니다.
              감압한 플라스틱 데시케이터에도 방호를 권고합니다. 데시케이터는 시료를 넣고 주변 기체의
              압력이나 습도를 관리하는 용기입니다.
            </p>
            <p className="note">
              손상, 적합한 정격 자료 누락, 방호 검증 누락 중 하나라도 있으면 감압하지 않습니다. 얇은 일반
              바이알을 진공 용기로 바꾸거나 목재 받침을 방호벽으로 쓰지 않습니다.
            </p>
          </div>
          <div>
            <Step n="1" title="몸통과 마개 전체의 정격">
              <p>
                납품 상태에서 양쪽 방향의 허용 차압·온도·유지 시간·반복 횟수를 확인합니다. 밸브, 충전구,
                밀봉부, 받침 하중까지 시험 조건과 같아야 합니다. 규격서에 없는 바닥 두께와 편차는 실측
                도면으로 받습니다.
              </p>
            </Step>
            <Step n="2" title="마지막 열 가공 뒤의 품질">
              <p>
                어닐링은 성형 뒤 적절히 식혀 유리 안에 남는 응력을 줄이는 공정입니다. 마지막 봉입 이후의
                공정 기록과 로트별 치수·손상·잔류 응력 검사가 필요합니다.{" "}
                <Out href="https://store.astm.org/c0148-17r22.html">ASTM C148의 편광 검사</Out>가 잔류 응력
                평가에 쓰입니다. 이 결과만으로 허용 차압을 정할 수 없습니다.
              </p>
            </Step>
            <Step n="3" title="장기 설치 전의 시험">
              <p>
                시험 시설에서 조립체 누설, 열 주기, 예상 충격과 파손 시 비산·누출 방호, 전원 고장과 과열
                차단을 평가합니다. 보호 구조를 추가한 최종 거리로 다시 구동을 확인합니다.
              </p>
            </Step>
            <Plans>
              <Plan file="vessel.pdf">정격과 검사 자료 요청표</Plan>
              <Plan file="surface-log.pdf">실험실 시편 기록지</Plan>
            </Plans>
          </div>
        </div>
        <div className="space stack">
          <h3>시험실에서는 유리컵과 압력 용기를 분리할 수 있습니다</h3>
          <p>
            유리를 자르거나 다시 녹여 붙이면 최종 가공품까지 새로 검증해야 합니다. 대신 바깥의 정격 용기
            하나에 열린 작은 컵을 넣으면 유리의 종류를 바꿀 때 압력을 받는 부품은 그대로 둘 수 있습니다. 두
            공간 사이에 기체가 충분히 통하고 압력이 같아져야 합니다. 뚜껑이나 흘러넘친 금속으로 통로를
            막으면 이 전제가 깨집니다.
          </p>
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>후보와 용도</th>
                  <th>확인한 항목</th>
                  <th>해결할 항목</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>
                    <Out href="https://samwoovial.co.kr/shop/shopdetail.html?GfDT=bm14W11C&branduid=10&current_category=066&mcode=001&scode=&search=&sort=manual&type=Y&xcode=066">
                      삼우 SCV3075
                    </Out>
                    <br />
                    열린 내컵
                  </th>
                  <td>붕규산 유리 5.1, 외경 30 × 높이 75 mm. 입구 17 mm. 표시 682원, 150개/상자.</td>
                  <td>
                    <Out href="https://sejinscience.com/goods/view?no=10887">세진과학 낱개</Out>는 760원,
                    기본 배송비 4,000원입니다. 몸통 안지름과 바닥 두께를 확인해야 합니다. 마개를 열어
                    둡니다.
                  </td>
                </tr>
                <tr>
                  <th>
                    <Out href="https://axel.as-1.co.jp/asone/d/2-4920-13/">AS ONE 2-4920-13</Out>
                    <br />
                    바깥 용기 후보
                  </th>
                  <td>
                    안지름 60 × 높이 100 mm, 투명 아크릴, NBR 고무 씰. 허용 진공도 약 133 Pa.{" "}
                    <Out href="https://panilab.co.kr/m/goods/view.php?gidx=50469">국내 100형 표시가</Out>{" "}
                    336,000원, 부가세 별도.
                  </td>
                  <td>
                    바닥 두께, 밸브와 받침 간섭, 합금 유출, 코일 열 및 방전과의 적합성 미확인.{" "}
                    <Out href="https://faq.as-1.co.jp/faq/show/233938?site_domain=default">
                      제조사의 양압 답변
                    </Out>
                    에 따라 가압은 제외합니다.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            표시 치수로는 옆에 15 mm씩, 위에 25 mm가 남습니다. 이 여유로 실제 사용 승인을 대신할 수
            없습니다. 외부 용기와 내컵 바닥을 다 통과해야 해서 구동 거리가 늘고, 큰 용기는 같은 압력에서도
            남은 기체가 많습니다.{" "}
            <Out href="https://www.pfeiffervacuum.com/global/en/knowledge/vacuum-technology/knowledge-book/1-introduction/1_3_influences/">
              표면에서 나오는 기체, 씰을 통과하는 기체와 누설
            </Out>
            도 나눠 봐야 합니다. 용기와 펌프만으로 산화 상태가 결정되지 않습니다.
          </p>
          <p>
            4 Torr 공기 중 산소의 분압은 약 0.84 Torr입니다. 대기압에서 산소가 100만 분의 1인 기체보다 약
            1,100배 높습니다. 이미 생긴 산화막도 감압만으로 제거되지 않습니다. 낮은 압력과 산소가 적은
            환경은 각각 검증합니다.
          </p>
          <div className="actions">
            <Go href="/build/?item=lab#price">실험실 비용 검토</Go>
            <Go href="/fountain/liner/#gap" quiet>
              두 바닥을 합쳐 8 mm 이상이면
            </Go>
            <Go href="/fountain/light/#oxygen" quiet>
              기체와 산화막 계산
            </Go>
            <Go href="/fountain/atmosphere/" quiet>
              처음에 압력을 맞춘다면
            </Go>
          </div>
        </div>
        <div className="space pair center" id="fit">
          <Plate
            name="bottle-full"
            alt="27 mm 구멍 아래의 청록색 종이 원통과 양옆의 주황색과 황토색 원통"
          />
          <div className="stack">
            <h3>더 저렴한 바깥 병에 내컵을 넣으면</h3>
            <p>
              진공용으로 만든 DURAN pressure plus+ 100 mL의 국내 몸통 가격은 14,690원입니다. 병에 적힌 GL
              45는 나사 규격입니다. 이 병이 따르는 치수 표준에서 100 mL 병의 목 안지름은 최소 27 mm입니다.
              30 mm 내컵이 들어간다고 보장할 수 없습니다.
            </p>
            <p>
              입구가 27 mm라면 폭 26 mm인 내컵을 골라도 한쪽에 0.5 mm만 남습니다. 유리끼리 끼워 보지 말고
              종이 도안에서 걸리는 곳을 확인하세요. 마개와 밸브를 갖춘 완성품의 정격도 필요합니다.
            </p>
            <div className="actions">
              <Go href="/fountain/bottle/">세 크기의 원통 비교</Go>
              <Go href="/fountain/bottle/#cost" quiet>
                병과 마개를 따로 계산하기
              </Go>
            </div>
          </div>
        </div>
        <Bottle />
      </Part>
      <Part
        id="wet"
        tag="03　/　흐르기 전"
        title="벽까지 닿을 만큼 넓을까요?"
        intro="20 g은 밀도 6.44 g/mL로 약 3.11 mL입니다. 바닥에 둔 금속이 차지하는 폭은 부피 외에 중력, 표면장력과 유리에 닿는 각도로 결정됩니다."
      >
        <Contact />
        <div className="pair space">
          <div className="stack">
            <h3>동그란 단면을 가정하지 않았습니다</h3>
            <p>
              넓은 평판에 놓인 금속은 중력으로 납작해집니다. 유리를 잘 적시지 않으면 가장 넓은 곳이 바닥보다
              위에 생깁니다. 20 g에서 계산한 최대 폭은 약 28.7~30.1 mm입니다. 안지름이 26 mm라면 두 경우
              모두 벽이 모양을 제한합니다.
            </p>
            <p>
              바닥이 움푹하거나 산화막으로 주름이 생기면 이 판단은 달라집니다. 아래의 회전 계산은 바닥을
              채우고 벽 전체와 접촉한 금속만 취급합니다. 가운데에서 한쪽으로 치우치거나 가장자리에 기체를
              가둔 시료는 따로 관찰합니다.
            </p>
          </div>
          <div>
            <Notes title="두 각도를 고른 근거와 계산식" open>
              <p>
                <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=2">
                  건조하고 산소가 적은 질소 속의 갈륨·인듐·주석 합금
                </Out>
                에서 소다석회 유리의 후퇴각은 121.5°, 전진각은 146.8°였습니다. 접촉각은 금속 안쪽에서 본
                유리와 표면의 각입니다. 두 값은 접촉선이 물러서거나 전진할 때의 양 끝입니다. 새 바이알의
                실측 범위는 아직 모릅니다.
              </p>
              <p>
                압력 차이는 표면의 두 주곡률 합에 표면장력 0.535 N/m를 곱한 값입니다. 낮아질수록 정수압이
                커집니다. 정점에서 바깥으로 호의 길이를 따라 계산해 접촉각에 이르는 지점을 찾고, 회전 부피가
                질량을 밀도로 나눈 값과 같아질 때까지 정점 곡률을 바꿉니다.
              </p>
            </Notes>
            <Plans>
              <Plan file="footprint.csv">질량별 접촉 폭과 힘의 오차</Plan>
            </Plans>
            <div className="actions">
              <Go href="/fountain/liner/#paper" quiet>
                두 조각으로 안쪽 띠 맞추기
              </Go>
            </div>
          </div>
        </div>
      </Part>

      <Part
        id="field"
        tag="04　/　바닥에서 미는 힘"
        title="유리까지 남은 몇 mm가 중요합니다"
        intro="두 코일은 동서 방향의 장을 만들고, 나머지 두 개는 남북 방향의 장을 만듭니다. 전류의 시점을 ¼주기씩 어긋나게 하면 도체 안에 유도 전류가 생깁니다. 이 전류와 자기장이 만나 금속을 돌립니다."
      >
        <div className="pair center">
          <Plate
            name="rod-bare"
            alt="작은 원형 받침의 동서남북에 꽂은 네 개의 짧은 코일"
            caption="네 코일의 축을 모두 세웠습니다. 실물 부품의 공차는 맞춤 시험으로 확인합니다."
          />
          <div className="stack">
            <h3>바깥 통을 씌운다면 코일도 다시 설계합니다</h3>
            <p>
              기존 옆면 코일의 중심을 축에서 12.5 mm 떨어진 곳에서 35 mm로 옮겨 봤습니다. 지름 60 mm인 외부
              용기의 영향을 가늠하는 가정입니다. 합금량과 구리의 발열을 그대로 두면 시작 회전력이 62.1에서
              0.95 µN·m로 줄어듭니다.
            </p>
            <p>
              그래서 원통 바닥에 코일을 모았습니다. 구리선 안에 페라이트를 넣으면 아래로 빠져나가던 자기장의
              일부를 심 끝까지 안내할 수 있습니다. 바깥 통의 옆벽 두께 대신 두 바닥의 합과 틈이 변수가
              됩니다.
            </p>
            <small>
              위의 위치 비교는 안지름 18 mm에 29.5 g, 구리 발열 15 W, 2.5 kHz인 계산입니다. 새 바닥 설계와
              입력이 다릅니다.
            </small>
          </div>
        </div>
        <div className="space">
          <FieldSlice />
        </div>
        <div className="space">
          <Notes title="왜 64회씩 감고 1.8 kHz로 계산했나요?" open>
            <p>
              코일이 전류의 변화를 방해하는 정도를 인덕턴스라고 합니다. 많이 감을수록 강해지지만 같은 교류
              전류를 흘리려면 더 큰 전압이 필요해집니다. 216회씩 감은 예는 구리 발열을 15 W로 제한해도 2.5
              kHz에서 한 쌍에 93 V가 필요해 제외했습니다.
            </p>
            <p>
              간격 8 mm에서 심 길이·선 지름·층수·한 층의 감은 수를 바꿔 {values.coarse.coils}종을
              만들었습니다. 금속 두 크기와 전압·전류 제한 세 가지를 조합해 {n(values.coarse.rows, 0)}가지
              각각에서 200~8,100 Hz를 100 Hz씩 바꿨습니다. 구리 발열 15 W 이내에서 정지한 합금을 가장 세게
              돌리는 조합을 남겼습니다.
            </p>
            <p>
              안지름 26 mm, 20 g, 한 쌍 기준 12 V·3 A에서 70 mm 심은 13.44 µN·m, 25.4 mm 심은 9.78
              µN·m였습니다. 낮은 받침을 위해 짧은 쪽을 택했습니다. 0.5 mm 선을 16회씩 4층 감으면 2 kHz에서
              11.96 V로 여유가 없어 1.8 kHz로 낮춰 다시 풀었습니다. 모두 교류 실효값입니다.
            </p>
            <p>
              한 쌍의 전압 약 11.08 V × 3 A × 두 쌍은 약 66.5 VA입니다. 피상전력은 구동기가 감당해야 하는
              전압과 전류의 곱입니다. 실제로 구리에서 열로 바뀌는 양은 통전 중 네 코일 합계 8.64 W, 9초 주기
              평균 2.88 W입니다. 심과 전력회로의 손실은 따로 잽니다.
            </p>
            <p className="note">
              이 조건은 계산 전용입니다. 12 V 직류 어댑터에서 11.08 V 실효값의 정현파가 바로 나오는 것도
              아닙니다. 고리 시험용 5 V 보드에는 이 전류를 흘리지 않습니다.
            </p>
          </Notes>
          <Notes title="페라이트의 효과를 어디까지 믿을 수 있나요?">
            <p>
              심은 <Out href="https://fair-rite.com/product/rods-4061378111/">Fair-Rite 4061378111</Out>을
              기준으로 했습니다.{" "}
              <Out href="https://fair-rite.com/61-material-data-sheet/">61 재질 자료</Out>의 초기 비투자율
              125는 1 mT보다 약한 조건에서의 값입니다. 이 수치가 클수록 약한 장에서 자화가 잘됩니다. 막대의
              길이와 지름 때문에 실제 내부에 걸리는 장은 다릅니다.
            </p>
            <p>
              심의 표면을 작은 면으로 나눠 한 면이 만든 장이 나머지 면의 자화에 주는 영향을 연립방정식으로
              풀었습니다. 심 끝 단면에 걸친 평균 자속 밀도의 최댓값은 선형 계산에서 약 50 mT입니다. 초기값을
              그대로 적용하기에는 훨씬 강합니다. 제조사가 공개한 MHz 영역의 발열 실험도 1.8 kHz 조건으로
              그대로 옮길 수 없습니다.
            </p>
            <p>
              같은 계산법을{" "}
              <Out href="https://fair-rite.com/wp-content/uploads/2023/05/Fair-Rite_Catalog_17th_Edition.pdf#page=98">
                제조사의 다른 막대 예제
              </Out>
              에 적용했습니다. 지름 3 × 길이 25 mm, 30 AWG의 권선 안쪽 반지름을 1.58 mm로 가정했습니다. 이
              비교는 약한 장의 계산과 길이 단위를 점검하는 용도입니다.
            </p>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>감은 수</th>
                    <th>제조사 실측</th>
                    <th>계산</th>
                    <th>상대 오차</th>
                  </tr>
                </thead>
                <tbody>
                  {values.reference.map((q) => (
                    <tr key={q[0]}>
                      <th>{q[0]}회</th>
                      <td>{n(q[5], 2)} µH</td>
                      <td>{n(q[6], 2)} µH</td>
                      <td>{n(q[7])}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              세로 코일 실물에서는 같은 전류의 자속과 전압, 온도, 전류 파형의 일그러짐을 측정해야 합니다.
              1차 계산의 3 mm 조건에서 비투자율을 125에서 30으로 바꾸면 벽 이동은 0.89에서 0.31 mm로
              줄었습니다. 전류만 10% 줄여도 0.45 mm입니다.
            </p>
          </Notes>
          <Notes title="심이 금속에, 금속이 다시 심에 미치는 영향">
            <p>
              코일이 만드는 장은 각 원형 전선이 만든 장의 합입니다. 금속의 유도 전류는 바깥으로 흐를 수 없고
              각 지점에서 같은 양이 들어오고 나가야 합니다. 전류가 만든 장도 심을 자화하므로 이 두 계산은
              서로 연결됩니다.
            </p>
            <p>
              네 자리가 대칭이므로 원을 따라 한 바퀴 돌며 1, −3, 5, −7, 9번 변하는 성분을 묶어 풉니다.
              음수는 반대 방향입니다. 가장 촘촘한 두 계산에는 −11과 13도 넣었습니다. 아래는 3 mm에서 동시에
              격자와 성분 수를 바꾼 점검입니다.
            </p>
            <div className="gridtable">
              <table className="narrow">
                <thead>
                  <tr>
                    <th>반지름 분할</th>
                    <th>심 둘레 분할</th>
                    <th>성분 수</th>
                    <th>서로 반영</th>
                    <th>금속에서 심으로 가는 영향 제외</th>
                  </tr>
                </thead>
                <tbody>
                  {values.mesh
                    .filter((r) => r[0] === 3)
                    .map((r) => (
                      <tr key={r[5]}>
                        <th>{r[1]}</th>
                        <td>{r[2]}</td>
                        <td>{r[6]}</td>
                        <td>{n(r[7], 2)} µN·m</td>
                        <td>{n(r[10], 2)} µN·m</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p>
              별도로 표면을 평면에서 정지 곡면과 구동 중 곡면으로 한 번씩 바꿨습니다. 반지름을 42칸으로
              나누고 심에 돌아가는 영향은 뺀 경우 3 mm에서 36.68 → 35.45 또는 38.67 µN·m입니다. 구동 중
              변하는 모양을 매번 되먹임한 값은 아닙니다.
            </p>
            <p>
              <Out href={repo + "/tree/main/workshop"}>전체 계산 코드와 재현 순서</Out>에서 권선, 금속 전류,
              자화와 전력 검사를 각각 확인합니다. 자기장 지도 CSV의 x와 z는 mm이며 각 성분은 구동 전류
              실효값 1 A당 mT입니다. y 성분만 ¼주기 어긋납니다.
            </p>
          </Notes>
        </div>
        <Plans>
          <Plan file="rod-position.csv">옆면 및 바닥 배치 비교</Plan>
          <Plan file="rod-screen.csv">권선 176종의 주파수 선택</Plan>
          <Plan file="rod-cycle.csv">상한 적용 후의 32조건</Plan>
          <Plan file="rod-field.csv">중앙과 심 끝의 자기장</Plan>
          <Plan file="rod-scan.csv">단면 1,029점의 자기장</Plan>
          <Plan file="rod-reference.csv">제조사 예제와 비교</Plan>
          <Plan file="rod-mesh.csv">전자기장 계산 오차</Plan>
          <Plan file="rod-surface.csv">표면 모양을 바꾼 영향</Plan>
          <Plan file="rod-sensitivity.csv">전류·투자율·접촉각 변경</Plan>
        </Plans>
      </Part>
      <Part
        id="height"
        tag="05　/　움직임"
        title="회전할 때 중앙이 내려가도 벽은 멈출 수 있습니다"
        intro="바닥과 윗면의 회전 속도를 다르게 허용했습니다. 안지름 26 mm에 20 g을 놓고 3초 구동과 6초 감속을 두 번 계산했습니다. 가장 촘촘한 계산의 2주기째를 봅니다."
      >
        <Movement />
        <div className="space pair center">
          <Plate name="rock-study-66" alt="바닥 코일로 좌우를 번갈아 밀었을 때 한쪽으로 기운 액면" />
          <div className="stack">
            <h3>같은 받침에서 코일 하나의 연결을 바꾸면</h3>
            <p>
              양옆을 번갈아 밀면 표면이 기울어집니다. 5 mm에서 벽을 따라 움직이는 폭은 최대 1.10 mm, 원주
              평균 0.41 mm로 계산됩니다. 1 mm를 넘긴 구간은 원주의 12.5%입니다. 두 계산은 힘을 주는 방식과
              유동을 푸는 방법이 달라 실물에서는 같은 용기와 같은 발열로 다시 비교해야 합니다.
            </p>
            <div>
              <Go href="/fountain/rock/#look">두 주기 재생과 위치별 비교</Go>
            </div>
          </div>
        </div>
        <div className="space">
          <div className="pair center">
            <div className="stack">
              <h3>밀어 올리는 곳을 바닥에서 한 바퀴 돌리면</h3>
              <p>
                높은 쪽을 바꿔 가며 밀면 원통과 금속을 관통하는 부품 없이도 파도를 만들 수 있다는
                계산입니다. 5 mm 간격에서 63곳이 모두 1 mm 이상을 오갑니다. 코일을 개별 제어할 전원과
                산화막이 없는 표면이 필요한 조건입니다.
              </p>
              <p>
                정격 용기와 방호재를 넣어 8 mm가 됐다면 속도를 바꿔도 가장 적게 움직인 곳은 약 0.39 mm에
                그칩니다. 튼튼한 용기를 그대로 두고 먼저 속도와 표면을 시험합니다.
              </p>
              <div>
                <Go href="/fountain/orbit/#motion">한 바퀴 도는 모습과 전하 비교</Go>
              </div>
            </div>
            <Plate
              name="orbit-film-0"
              alt="한 덩어리의 금속에서 유리벽 근처의 파도가 한쪽으로 높아진 모습"
            />
          </div>
          <Notes title="표면을 그리는 두 방법이 다른 이유">
            <p>
              위의 전압 표는 금속 전체가 같은 각속도로 돈다고 놓고,{" "}
              <Out href="https://www.mdpi.com/2075-4701/14/3/368#tab2">다른 크기의 밀폐 실험</Out>에서 얻은
              마찰을 적용했습니다. 5 mm 거리의 중앙 이동 폭은 1.04 mm였습니다. 여기서 이동 폭은 한 주기 안의
              최대 높이와 최소 높이의 차이입니다.
            </p>
            <p>
              여기서는 먼저 윗면 높이가 고정되고 옆으로 미끄러지는 조건에서 반지름·높이 방향으로 압력과 세
              방향의 속도를 풉니다. 그 평면에 걸리는 압력을 따로 꺼내 중력·표면장력·접촉각이 버티는 모양을
              구합니다. 5 mm 거리에서 중앙은 1.76 mm 움직인다는 결과가 나왔습니다. 두 방식 모두 이
              거리에서는 벽이 멈췄습니다.
            </p>
            <p>
              두 번째 방식도 실제 액면이 오르내리며 유동에 미치는 영향까지는 돌려주지 않습니다. 3 mm의 기본
              조건에서 뒤 세 격자의 벽 이동 폭은 0.75, 0.67, 0.77 mm로 오르내립니다. 이 구간을 오차 보증이나
              실물 성능 범위로 쓰지 않습니다. 모양이 크게 달라질수록 압력만 가져오는 가정도 약해집니다.
            </p>
          </Notes>
          <Notes title="산화막이 있으면 점도를 올리면 될까요?">
            <p>
              산화막은 잡아당기면 주름지거나 찢어지고 다시 붙을 수 있습니다. 액체 전체의 점도를 키우는
              것으로 이런 거동을 재현할 수 없습니다. 기본값 2.4 mPa·s의 두 배와 네 배는 운동이 더 강하게
              감쇠할 때 결론이 바뀌는지 보는 계산입니다.
            </p>
            <p>
              세 경우 모두 벽 근처의 마찰을 같은 식으로 보정했습니다. 보정 없이 선형 점성만 적용한 결과는
              별도로 비교합니다. 거리 3 mm, 가장 촘촘한 격자에서 벽 이동은 기본 점도에서 0.767 → 0.712 mm,
              두 배에서 0.250 → 0.248 mm였습니다. 네 배면 둘 다 0입니다. 표면을 붙잡는 산화막과 유리의
              오염은 실제 시료로 확인해야 합니다.
            </p>
          </Notes>
        </div>
        <Plans>
          <Plan file="rod-pressure.csv">세 거리 × 여섯 격자 × 세 점도</Plan>
          <Plan file="rod-trace.csv">0.05초 간격 압력과 높이</Plan>
          <Plan file="rod-shear.csv">벽 보정 없이 다시 계산</Plan>
        </Plans>
      </Part>
      <Part
        id="plan"
        tag="06　/　판정"
        title="첫 구매에서 뺄 것부터 정합니다"
        intro="유리 용기와 합금은 아직 주문하지 않습니다. 금속을 건드리지 않는 구동이 실제로 전달되는지부터 확인합니다."
      >
        <div className="pair center">
          <Plate name="rod-test" alt="코일 네 개의 위에 실 하나로 작은 구리 고리를 매단 대기압 시험대" />
          <div className="stack">
            <Figures
              items={[
                ["수지 심 시험 소계", won(total(initialize("bench"), {}).known)],
                ["페라이트 포함 소계", won(total(initialize("rod"), {}).known)],
              ]}
            />
            <p>
              구매 단위가 확인된 부품과 알려진 배송비를 더한 값입니다. 기본 공구·고정대·전류 제한
              전원·계측기와 수입 관련 비용은 빠져 있습니다. 설치 가능한 조명의 총비용은 산정할 수 없습니다.
            </p>
            <p>
              회전만으로는 5 mm 간격에서 벽을 따라 1 mm 움직이지 못했습니다. 3 mm에서도 벽의 마찰이나 물성에
              따라 멈출 수 있습니다. 안전한 용기와 방호 구조의 실제 치수로 먼저 거리를 정합니다. 유리를 얇게
              만드는 방법으로 목표를 맞추지 않습니다.
            </p>
            <p>
              전류의 순서를 바꾸고 열린 고리와도 비교해 자기장으로 힘이 전달됐는지 판정합니다. 이후 같은
              간격에서 합금의 표면과 접촉선을 따로 촬영하고, 같은 벽에 남은 전하와 배경을 뺀 빛을 각각 재야
              합니다. 그 전에는 그릇 속 빛을 마찰전기 발광으로 부르지 않습니다.
            </p>
            <div className="actions">
              <Go href="/fountain/sole/">종이로 외장부터 세우기</Go>
              <Go href="/fountain/poles/" quiet>
                받침과 고리 만들기
              </Go>
              <Go href="/fountain/coin/" quiet>
                USB와 100원 두 장으로 시작
              </Go>
              <Go href="/fountain/poles/#lateral" quiet>
                좌우 힘 시험
              </Go>
              <Go href="/build/?item=rod#price" quiet>
                보유 장비 반영
              </Go>
            </div>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/wall/", "경계의 움직임 측정", "같은 카메라로 물과 눈금부터 확인"],
          ["/fountain/light/#qc", "봉입과 발광의 검증", "품질 기록과 외부 빛을 구별하는 시험"],
        ]}
      />
    </>
  )
}
