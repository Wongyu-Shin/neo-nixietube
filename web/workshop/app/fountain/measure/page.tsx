import { Lead, Go, Part, Plate, Notes, Step, Plans, Plan, Out, End } from "../../ui"
import { number as n, repo, plan } from "../../paths"
import { cups } from "../bottle/catalog"
import { Inspect, Ledger } from "./reading"
import { Width, Corner } from "./contours"
import reference from "../../data/gauge.json"
import "./measure.css"

export const metadata = { title: "물로 재는 안지름 · 빈 컵의 검사와 금속 단면" }
const code = repo + "/blob/main/workshop/"
const sample = reference.sections[1]

export default function Measure() {
  return (
    <>
      <Lead
        tag="02　/　액체금속　·　집에서 재는 치수"
        title={
          <>
            물로 재는
            <br />
            안지름
          </>
        }
        aside={
          <Plate
            name="gauge-hero-1"
            priority
            alt="저울 위의 열린 작은 병 양쪽에 붙인 두 종이 눈금과 가운데로 보이는 수면"
          />
        }
        trail={[
          ["eyes", "3D와 눈금"],
          ["read", "기록과 판정"],
          ["width", "벽에 닿는 양"],
          ["corner", "바닥의 둥근 부분"],
          ["exit", "다음 결정"],
        ]}
      >
        <p>
          바깥지름 26 mm인 유리컵을 고르더라도 그 안에 금속이 놓일 공간은 알 수 없습니다. 입구는 더 좁아서
          자를 넣어 재기도 어렵습니다.
        </p>
        <p>
          물을 세 번에 나눠 채우고 올라간 높이와 무게로 지름을 구해 봅니다. 아래쪽과 위쪽의 안지름이 같은지,
          받침을 더하면 자성체 끝에서 4 mm가 되는지 확인합니다.
        </p>
        <p>집에서는 물과 열린 컵만 사용합니다. 전기나 액체금속, 진공 펌프는 필요 없습니다.</p>
        <div className="actions">
          <a className="go" href={plan("gauge.pdf")} download>
            A4 눈금과 기록지 받기 ↓
          </a>
          <Go quiet href="#read">
            내 치수 입력
          </Go>
        </div>
      </Lead>
      <Part
        tag="01　/　먼저 준비할 것"
        title="어디까지 물을 부어야 할까요?"
        id="eyes"
        intro="유리컵과 물, 눈금을 뽑은 종이 한 장, 테이프와 자, 무게를 잴 저울을 준비합니다. 깊이를 재기에 알맞은 둥근 플라스틱 막대도 필요합니다. 물과 닿지 않도록 저울 위의 물기를 닦고 컵이 안정적인지 확인합니다."
      >
        <Inspect />
        <div className="space pair">
          <div className="stack">
            <Step n="1" title="두 눈금의 밑선을 맞춥니다">
              <p>
                위아래, 좌우 50 mm 검사선 두 개를 자로 확인하세요. 폭 12 mm인 눈금 두 개를 자릅니다. 주황색
                밑선을 저울의 윗면에 맞춰 컵 겉에 붙입니다. 왼쪽과 오른쪽 눈금 사이로 물이 보이게 둡니다.
              </p>
            </Step>
            <Step n="2" title="빈 컵과 눈금까지 올린 뒤 영점을 맞춥니다">
              <p>
                물을 채우며 A에서 한 번, B에서 한 번, C에서 한 번 저울 값을 적습니다. 도중에 다시 영점을
                맞추지 않습니다. 컵을 비운 뒤 같은 방식으로 두 번 더 반복합니다. 기포가 붙거나 물이 바깥으로
                흐르면 다시 잽니다.
              </p>
            </Step>
            <Step n="3" title="높이와 깊이를 구분합니다">
              <p>
                컵을 말린 뒤 입구까지 바깥 높이 H를 잽니다. 같은 입구에서 컵 안쪽 중앙 바닥까지 깊이 D를
                빼면 금속이 놓일 바닥이 탁자보다 얼마나 높은지 알 수 있습니다. 유리 바깥쪽이 오목하면 유리
                두께와 이 높이는 다릅니다.
              </p>
            </Step>
          </div>
          <div className="stack">
            <Plate
              name="gauge-probe"
              alt="입구 옆면에 닿지 않도록 컵 가운데에 수직으로 세운 깊이 막대"
              caption="첫 장면의 물을 비운 컵입니다. 3D의 ‘바닥 깊이’에서는 막대를 좌우로 옮길 수 있습니다."
            />
            <p>
              <Out href={cups[1].spec}>삼우 SCV2660</Out>의 외경 26 mm와 높이 60 mm, 입구 안지름 15 mm가
              기준입니다. 바닥에서 6~30 mm가 곧은 구간이라는 가정은 실제 컵에서 확인해야 합니다. 아래가
              둥글거나 어깨가 시작되는 위치에 눈금이 걸리면 이 도면은 쓰지 마세요.
            </p>
            <p>
              받침 간격 B는 안쪽 자성체의 윗면과 유리컵을 올리는 면 사이의 높이입니다. 아직 받침이 없다면
              도면값 2 mm를 넣어 보세요. 그때 나오는 거리는 설계 검토용입니다.
            </p>
          </div>
        </div>
        <Plans>
          <Plan file="gauge.pdf">두 눈금과 깊이 · 3회 기록지</Plan>
          <Plan file="gauge-water.csv">물 접촉각에 따른 세 눈금의 무게</Plan>
        </Plans>
      </Part>
      <Part
        id="read"
        tag="02　/　오차까지 입력"
        title="두 구간에서 같은 지름이 나올까요?"
        intro="아래와 위에서 잰 무게 차이를 따로 비교합니다. 저울과 자의 오차를 허용해도 맞지 않으면 평균 한 개로 덮지 않습니다. 예시 중 ‘기울어진 벽’과 ‘거친 저울’부터 비교해 보세요."
      >
        <Ledger />
        <div className="space pair">
          <Notes title="무게로 안지름을 구할 수 있는 이유">
            <p>
              물의 무게 차이를 밀도로 나누면 더 부은 물의 부피입니다. 원통에서는 부피를 올라간 높이로 나누면
              단면적입니다. 이 면적을 π로 나눈 다음 제곱근을 구하고 두 배로 하면 안지름입니다. g, g/mL와
              mm를 쓰면 식은 √(4000 × 무게 차이 ÷ 밀도 ÷ π ÷ 높이 차이)입니다.
            </p>
            <p>
              계산 예시에서 물과 유리의 접촉각을 10°에서 60°로 바꾸면 B의 무게는 약 7.08 g에서 6.86 g으로
              변합니다. 같은 접촉각을 유지한 채 12 mm를 채우면 어느 쪽도 약 4.98 g씩 증가합니다. 그래서 같은
              방향으로 채우고 두 수위 사이의 차이를 봅니다. 벽이 오염돼 중간에 접촉각이 바뀌면 이 효과는
              사라집니다.
            </p>
            <p>
              물의 표면장력은 20 °C에서 약{" "}
              <Out href="https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=935265#page=43">
                72.7 mN/m
              </Out>
              를 썼습니다. 밀도는{" "}
              <Out href="https://www.nist.gov/system/files/documents/2019/05/14/glp-10-purity-water-20190507.pdf#page=4">
                NIST GLP 10
              </Out>
              의 공기로 포화된 순수한 물 기준입니다.{" "}
              <Out href="https://www.nist.gov/system/files/documents/2019/05/14/sop-14-gravimetric-calibration-20190508.pdf#page=10">
                실험실의 부피 교정 절차
              </Out>
              에서는 공기 부력과 저울 교정도 다룹니다. 여기서는 입력한 수온에 따른 밀도만 반영했습니다. 물의
              불순물이나 공기 부력의 영향은 따로 보정하지 않으므로 측정 오차에 여유를 둡니다.
            </p>
          </Notes>
          <Notes title="오차 범위가 겹치는지 계산하는 법">
            <p>
              눈금 높이를 z, 저울 값을 m이라 하면 단면이 같은 원통에는 m = kz + b인 직선 하나가 필요합니다.
              k는 1 mm를 채울 때 더해지는 물의 무게, b는 바닥 모양과 물 표면 때문에 생기는 공통 차이입니다.
            </p>
            <p>
              높이를 ±u, 무게를 ±e만큼 다르게 읽을 수 있을 때 각 기록에서 b는 m − e − k(z + u)부터 m + e −
              k(z − u) 사이입니다. 모든 기록의 아랫값이 모든 윗값보다 작거나 같은 k만 남깁니다. 세 수위가
              공통으로 쓰는 가운데 값을 따로 두 번 가정하지 않습니다. 남은 k 범위를 지름으로 바꿉니다.
            </p>
            <p>
              길이 오차가 한 번에 ±0.1 mm라면 B + H − D에는 최악의 경우 ±0.3 mm가 남습니다. 이 범위는 입력한
              한계 안에서만 유효합니다. 통계적 신뢰구간이 아니며 세 번을 반복해도 같은 방향의 오차가
              지워지지는 않습니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        dark
        id="width"
        tag="03　/　벽에 처음 닿는 조건"
        title="16 g이 유리벽까지 퍼질까요?"
        intro="이제 물을 내려놓고 계산으로 돌아갑니다. 평평한 유리 위에서 금속을 잡아당기는 표면장력과 아래로 누르는 중력이 균형을 이룰 때의 단면입니다. 주변에 벽이 없는 경우를 먼저 구해 실제 컵이 들어갈 자리를 겹쳤습니다."
      >
        <Width />
        <Notes title="어느 높이의 폭을 재야 하나요?">
          <p>
            접촉각은 표면이 유리와 이루는 각을 금속 쪽에서 잰 값입니다. 90°보다 크면 바닥에 닿는 면보다
            위쪽이 더 넓을 수 있습니다.{" "}
            <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=2">
              산화를 억제한 갈륨 합금 실험
            </Out>
            에서 나온 유리의 전진각 146.8°와 후퇴각 121.5°를 양 끝에 놓고, 두 코사인의 평균을 기준값으로
            썼습니다. 처음 두 값은 앞뒤로 움직이기 직전의 각도여서 서로 다른 초기 상태의 비교에 씁니다.
          </p>
          <p>
            꼭대기에서 표면을 따라 아래로 갈 때 수평선과 이루는 각이 90°인 곳에서 반지름이 가장 큽니다. 그
            폭이 컵 안지름과 같아지도록 꼭대기 곡률을 바꾸고, 이어서 바닥의 접촉각까지 내려가 부피를
            적분했습니다.{" "}
            <Out href="https://www.amm.shu.edu.cn/fileup/0253-4827/HTML/20150302.htm">
              축대칭 방울의 압력과 부피 관계
            </Out>
            를 이용해 힘의 합도 확인합니다.
          </p>
          <p>
            안지름 23 mm에서 기준 접촉각의 첫 접촉 질량은 {n(sample.threshold, 3)} g입니다. 벽에 닿는
            순간까지의 조건입니다. 닿은 뒤 금속이 어느 높이까지 올라갈지, 매번 다시 움직일지는 이 값으로
            판정하지 않습니다.
          </p>
        </Notes>
        <Plans>
          <Plan file="gauge-touch.csv">18~28 mm · 처음 닿는 질량</Plan>
          <Plan file="gauge-profile.csv">평판과 컵의 윤곽 좌표</Plan>
        </Plans>
      </Part>
      <Part
        id="corner"
        tag="04　/　바닥 모서리"
        title="벽에 닿은 뒤에는 밑면도 봅니다"
        intro="몸통 안지름 23 mm, 합금 16 g으로 고정합니다. 아래쪽 모서리에 유리가 더 있거나 기체가 남으면 같은 양의 금속이 더 높은 곳까지 올라옵니다. 여기서 보이는 차이는 코일을 켜기 전부터 있습니다."
      >
        <Corner />
        <Notes title="모서리에 남은 기체와 유리 부피를 구하는 법">
          <p>
            컵 안쪽 반지름 R, 모서리 곡률 반지름 f에서 바닥 위 높이가 h인 단면의 반지름은 R − f + √(2fh −
            h²)입니다. h = 0부터 f까지 이 원과 반지름 R인 원의 넓이 차이를 더합니다. 이 부피를 몸통
            단면적으로 나누면 윗면이 얼마나 올라가는지 알 수 있습니다.
          </p>
          <p>
            기체가 남은 경우에는 직각으로 만나는 바닥과 옆면을 가정합니다. 금속 위의 기체와 같은 압력을 받는
            틈을 가정하고, 위쪽 표면과 아래쪽 틈을 따로 구해 부피를 맞춥니다. 표면이 아래로 꺾이는 각은
            위쪽에서 0°부터 접촉각 − 90°까지, 아래에서는 270° − 접촉각부터 접촉각까지 변합니다. 이 각이
            증가하는 작은 틈은 두 면에 같은 접촉각을 놓았을 때 135°를 넘어야 가능합니다.
          </p>
          <p>
            이 해는 틈이 남을 수 있는 모양 하나입니다. 실제 모서리가 둥글거나 기체가 눌리거나 산화막이
            남으면 모양이 달라집니다. 옆면과 바닥에서 기체가 실제로 갇히는지는 따로 관찰해야 합니다.
          </p>
        </Notes>
        <Plans>
          <Plan file="gauge-fit.csv">접촉각과 기체 틈의 크기</Plan>
          <Plan file="gauge-rim.csv">둥근 모서리 때문에 높아진 양</Plan>
        </Plans>
      </Part>
      <Part dark tag="05　/　판정" id="exit" title="다음으로 넘어갈 기준">
        <div className="pair">
          <div className="stack">
            <h3>먼저 다시 잴 때</h3>
            <p>
              컵의 위아래가 다르게 나오거나 오차가 크면 눈금을 다시 붙이고 같은 방법으로 한 번 더 잽니다.
              둥근 바닥의 실제 안쪽 형상은 이 세 깊이에서 알 수 없습니다. 제조사 단면도나 같은 로트의 광학
              단면이 필요합니다.
            </p>
          </div>
          <div className="stack">
            <h3>원통 가정과 맞아도</h3>
            <p>
              치수 비교로는 유리 속 잔류응력, 미세 균열, 어닐링 품질과 밀봉 상태를 확인할 수 없습니다. 이
              컵은 계속 열린 상태로만 취급하세요. 저압의 용기와 파편 방호는 따로 검토해야 합니다.
            </p>
            <div className="actions">
              <Go href="/fountain/single/#seal">차압을 받는 유리</Go>
              <Go quiet href="/fountain/sole/">
                코일을 감춘 받침
              </Go>
            </div>
          </div>
        </div>
        <Notes title="계산과 도면의 출처">
          <p>
            <Out href={code + "gauge.py"}>물과 금속의 비교</Out>,{" "}
            <Out href={code + "contact.py"}>접촉선과 모서리</Out>,{" "}
            <Out href={code + "gaugeprint.py"}>A4 도면</Out>과{" "}
            <Out href={repo + "/tree/main/workshop#빈-컵의-치수와-접촉-조건"}>재현 순서</Out>를 공개합니다.
            종이 눈금과 렌더링은 같은 인쇄 파일에서 가져옵니다.
          </p>
        </Notes>
      </Part>
      <End
        paths={[
          ["/fountain/single/", "세로 원통의 물결", "벽과 액면의 이동 폭 비교"],
          ["/fountain/coin/", "코일 한 개와 동전", "금속이 받침에 미치는 신호"],
          ["/fountain/bottle/", "외병과 내컵", "병 입구와 안지름의 차이"],
        ]}
      />
    </>
  )
}
