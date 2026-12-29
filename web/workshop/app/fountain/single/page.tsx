import { Part, Lead, Plate, Plans, Plan, Notes, End, Out, Step, Go, Figures } from "../../ui"
import { number as n, repo, won } from "../../paths"
import { initialize, total } from "../../build/bill"
import { bottle, closure, cups } from "../bottle/catalog"
import { Comparison } from "./choice"
import { Pool, Cut, Wipe } from "./surface"
import { Screen, Response, Budget } from "./power"
import { Potential } from "./potential"
import { Photos } from "./photos"
import { Lift } from "./balance"
import { Pressure } from "../vessel/boundary"
import "../vessel/rod.css"
import "../rock/rock.css"
import "./single.css"

export const metadata = { title: "은빛 물결을 만드는 한 코일 · 세로 원통과 빛의 출처" }
const amount = (key: string) => total(initialize(key), {})
const budget = amount("single")
const code = repo + "/blob/main/workshop/"

export default function Single() {
  return (
    <div className="oneCoil">
      <Lead
        tag="02　/　금속 분수　·　세로 원통"
        title={
          <>
            은빛이
            <br />
            움직인 거리
          </>
        }
        aside={
          <Plate
            name="single-hero-12"
            priority
            alt="나무 받침에 세운 투명 원통과 어두운 덮개. 바닥의 작은 유리컵에 은빛 금속이 얕게 고여 있다."
          />
        }
        trail={[
          ["pool", "영상과 3D"],
          ["nozzle", "실제 분리 사진"],
          ["lift", "방울의 에너지"],
          ["reflection", "빛의 출처"],
          ["body", "원통의 단면"],
          ["seal", "압력과 밀봉"],
          ["loss", "한 코일의 힘"],
          ["limit", "표면과 오차"],
          ["charge", "전하와 발광"],
          ["home", "비용과 검증"],
        ]}
      >
        <p>
          이 구동안은 재료 시험이 끝날 때까지 보류합니다. 유리 원통 아래에 고정한 코일 하나가 금속 한쪽을
          밀었다 놓을 때의 계산입니다.
        </p>
        <p>
          계산에서 가장 눈에 띄는 것은 은빛 물결 위를 가로지르는 흰 점입니다. 광원을 하나 끄면 그 점이
          사라집니다. 금속 방울의 분리와 자체 발광은 확인하지 못했습니다.
        </p>
        <p>
          집에서 만들 수 있는 것은 원통 모형과 무전원 받침입니다. 두 겹 유리와 마개를 조립해 장기간 저압을
          견디는지는 시험 시설에서 확인해야 합니다.
        </p>
        <div className="actions">
          <Go href="#pool">물결 두 주기 보기</Go>
          <Go quiet href="/fountain/contact/">
            먼저 맨유리의 전하 확인하기
          </Go>
          <Go quiet href="#lift">
            방울 한 개의 조건
          </Go>
          <Go quiet href="#home">
            집에서 만들 범위
          </Go>
        </div>
      </Lead>
      <Comparison>
        <Part
          id="pool"
          tag="01　/　움직임"
          title="금속이 유리벽을 얼마나 적실까요?"
          intro="비어 있던 벽을 금속이 덮었다가 물러나야 새로 전하가 남을 자리가 생깁니다. 높이를 잴 곳은 금속과 벽, 기체가 만나는 선입니다. 목표는 이 선이 둘레 전체에서 매번 1 mm 이상 오르내리는 것입니다."
        >
          <Pool />
          <div className="pair space center">
            <Plate
              name="single-side-8"
              alt="유리 아래 모인 하나의 금속 덩어리와 볼록한 표면의 옆모습"
              caption="유리, 손실 1.25 W의 여덟 번째 시간 간격 뒤입니다. 바닥부터 벽까지 이어진 표면을 그렸습니다."
            />
            <div className="stack">
              <h3>실제로 방울이 떨어지는 조건</h3>
              <p>
                <Out href="https://www.techscience.com/fdmp/v17n3/42421/html">
                  갈륨·인듐 합금의 고속 촬영 실험 그림 3
                </Out>
                에서는 아르곤을 밀어 넣는 시간을 바꾸자 가느다란 줄, 여러 방울, 한 방울, 출구에 남은 금속이
                각각 관찰됐습니다. 압력과 분사 시점을 조절할 수 있는 노즐이 있었습니다.
              </p>
              <p>
                <Out href="https://pamir.sal.lv/2005/cd/vol.II/riga-pamir-vol.II-11.pdf#page=2">
                  갈륨 합금을 자기장으로 흔든 실험
                </Out>
                은 한 덩어리의 윤곽이 달라지는 과정을 위에서 찍었습니다. 산화를 막으려고 염산으로 덮고 20
                kHz의 코일 전류를 썼습니다. 저압 기체 속의 분사와 조건이 다릅니다.
              </p>
              <p>
                이 원통에는 노즐도, 위쪽에 금속을 모아 다시 내보낼 길도 없습니다. 하나로 이어진 표면의
                높이를 계산하는 방법은 가느다란 목이 끊어지는 순간을 표현하지 못합니다. 이 조건에서 규칙적인
                낙하를 예측할 근거가 없습니다.
              </p>
              <p>
                방울을 검증하려면 서로 다른 두 방향의 역광 영상에서 목이 끊겨 빈틈이 생기고, 분리된 양이
                다시 모이는 과정까지 반복해 보여야 합니다. 한 시점의 둥근 윤곽 하나로는 부족합니다.
              </p>
            </div>
          </div>
          <Photos />
          <Lift />
        </Part>
        <Part
          dark
          id="reflection"
          tag="02　/　반사와 발광"
          title="흰 점을 지우는 실험"
          intro="유리벽에서 금속이 평균 0.026 mm를 오가는 동안 반사광은 화면의 10분의 1 넘게 움직입니다. 고개를 조금 돌리면 거울 속 풍경이 크게 바뀌는 원리입니다."
        >
          <Wipe />
          <div className="pair space">
            <div>
              <h3>외부 조명을 이용하는 경우</h3>
              <p>
                금속 표면의 기울기가 조금 바뀌어도 반사 방향은 크게 달라집니다. 가느다란 실내 조명 대신 작은
                원형 광원을 비추면 기울기 변화를 움직이는 점으로 읽을 수 있습니다. 이 영상은 카메라와 조명의
                위치를 고정해 광선을 추적한 결과입니다. 다른 자리에 앉으면 점이 보이는 위치도 달라집니다.
              </p>
            </div>
            <div>
              <h3>접촉대전으로 생긴 빛을 찾는 경우</h3>
              <p>
                금속과 벽이 떨어지며 전하가 갈라지는 현상이 접촉대전입니다. 어두운 곳에서 전하와 광 신호를
                함께 재고, 빈 용기·움직이지 않는 금속·구동 전류가 끊긴 뒤에도 남은 물결과 비교합니다. 기체의
                방출선과 시점까지 맞춰야 외부 조명이나 전원 잡음을 가려낼 수 있습니다.
              </p>
            </div>
          </div>
          <Plans>
            <Plan file="single-light.csv">96장과 밝기 기준 세 가지의 좌표</Plan>
          </Plans>
        </Part>
        <Part
          id="body"
          tag="03　/　기계 구조"
          title="저압을 견디는 곳은 어디일까요?"
          intro="바깥병에 열린 컵을 하나 넣습니다. 컵 입구로 기체가 통하므로 평형에 이르면 컵 안팎의 기체 압력은 같습니다. 대기압을 받는 경계는 바깥병과 밀봉부입니다."
        >
          <div className="pair center">
            <Cut />
            <div className="stack">
              <Step n="1" title="안쪽의 작은 컵">
                <p>
                  외경 26 mm, 높이 60 mm인 <Out href={cups[1].spec}>유리 바이알</Out>을 크기 기준으로
                  삼았습니다. 입구 15 mm와 몸통 안지름은 다릅니다. 몸통 안지름 23 mm와 바닥 두께 2 mm는
                  계산용 가정입니다. 여기에 갈륨·인듐·주석 합금 16 g, 약 2.48 mL를 놓습니다.
                </p>
              </Step>
              <Step n="2" title="몸통과 마개가 함께 받는 압력">
                <p>
                  내부 4 Torr는 약 533 Pa입니다. 표준 대기압 101,325 Pa에서 빼면 약 100.79 kPa, 완전 진공일
                  때 차이의 99.47%입니다. 직경 27 mm의 원 하나에만 이 차압이 걸려도 약 58 N, 지구에서 5.9
                  kg을 받치는 힘과 비슷합니다. 실제 마개 하중은 밀봉 지름을 써야 합니다.
                </p>
              </Step>
              <Step n="3" title="공기 중의 받침">
                <p>
                  아래의 구리선에 교류가 흐르면 시간에 따라 자기장이 바뀝니다. 그 변화로 합금 안에 맴도는
                  전류가 생기고, 이 전류가 자기장 속에서 힘을 받습니다. 코일을 10 mm 치우치게 놓아 한쪽이 더
                  큰 힘을 받게 했습니다. 유리벽을 통과하는 축이나 선이 없습니다.
                </p>
              </Step>
              <div className="actions">
                <Go href="/fountain/bottle/">병 입구와 치수</Go>
                <Go quiet href="#seal">
                  차압 바꾸기
                </Go>
              </div>
            </div>
          </div>
          <div id="seal" className="space">
            <h3>유리 한 겹으로 만들면 어떻게 바뀔까요?</h3>
            <p>
              주황색 선은 기체를 가둬야 하는 경계입니다. ‘단일 앰플’을 고르면 금속을 담는 유리 자체가 차압을
              받습니다. ‘컵과 외부 용기’에서는 작은 컵의 입구로 기체가 통합니다. 어느 배치에서나 코일은 대기
              중에 둡니다.
            </p>
            <Pressure oneCoil />
            <p className="small">
              작은 컵에는 여전히 금속의 무게가 실립니다. 평균 깊이 약 6 mm의 합금이 바닥에 더하는 정수압은
              약 0.38 kPa입니다. 기체가 통하는 길이 막히거나 압력이 빠르게 바뀌면 평형 상태로 그린 이 그림과
              달라집니다.
            </p>
            <Notes title="바깥병에 −1 bar라고 쓰여 있으면 충분할까요?">
              <p>
                <Out href={bottle.spec}>제조사가 표시한 몸통 범위</Out>는 바깥 기압과 비교해 −1~+1.5 bar이고
                고진공 용도로도 설명합니다. 바깥이 표준 대기압이고 안이 4 Torr면 내부 압력에서 주변 압력을
                뺀 값은 약 −1.008 bar입니다. 제품표의 자릿수만으로 안전 여유나 파손 한계를 정하지 않습니다.
              </p>
              <p>
                완성한 조립체가 견디는 차압과 유지 시간, 허용 온도 변화는 시험 조건과 함께 확인합니다.{" "}
                <Out href={closure.spec}>포트 두 개가 있는 마개</Out>의 음압 이송 사양만으로 오랫동안 산소가
                들어오지 않는지 알 수 없습니다.{" "}
                <a className="source" href="../bottle/#seal">
                  밀봉부와 산소 유입
                </a>
                에서 압력이 거의 일정해도 표면이 변할 수 있는 이유를 살펴봅니다.
              </p>
            </Notes>
          </div>
          <div className="space pair center">
            <div className="stack">
              <h3>막대 끝에서 합금까지 8 mm</h3>
              <p>
                자기장을 모으는 막대 끝의 공기 틈 0.55 mm와 윗판 1.45 mm, 외병 바닥 3.5 mm, 내컵을 띄우는
                높이 0.5 mm, 내컵 바닥 2 mm를 합쳤습니다. 각 값은 설계에 배정한 두께입니다.
              </p>
              <div className="sgGap" role="img" aria-label="막대 끝에서 합금까지 다섯 구간이 차지하는 비율">
                {[0.55, 1.45, 3.5, 0.5, 2].map((w, i) => (
                  <div key={w} style={{ flex: w }}>
                    {i + 1}
                  </div>
                ))}
              </div>
              <p className="small">① 공기　② 윗판　③ 외병 바닥　④ 내컵 받침　⑤ 내컵 바닥</p>
              <p>
                밀도가 물의 약 6.44배라서 금속이 바닥에 납작하게 퍼질 수 있습니다. 산화막 없는 16 g을 평평한
                유리에 놓는 계산에서 밑면 폭은 24.4~26.6 mm입니다. 23 mm 원통이라면 벽에 닿을 만합니다. 실제
                바닥의 둥근 모서리와 그 아래에 남는 기체는 옆면 사진으로 확인할 항목입니다.
              </p>
            </div>
            <Plate
              name="single-glass-21"
              alt="바깥병과 내컵의 두 겹 바닥 및 은빛 합금"
              caption="겹쳐 보이는 윤곽은 유리 두 겹을 지난 반사와 굴절입니다. 간격은 영상의 픽셀로 재지 않고 각 부품 치수로 구합니다."
            />
          </div>
        </Part>
        <Part
          dark
          id="loss"
          tag="04　/　전기에서 힘으로"
          title="한 덩어리를 띄울 힘과 흔들 힘"
          intro="위로 미는 힘을 밀리뉴턴(mN)으로 셉니다. 1 mN은 지구에서 약 0.1 g을 받치는 힘입니다. 전력 표시는 구리와 합금에서 나는 열을 뜻합니다. 콘센트 소비전력과는 다릅니다."
        >
          <Budget />
          <div className="space">
            <Notes title="72바퀴를 고른 과정">
              <Screen />
            </Notes>
            <Notes title="다섯 주파수에서 힘과 열을 계산하는 방법">
              <p>
                주파수 하나만 계속 쓰면 금속을 미는 힘도 대체로 일정합니다. 가운데 4,500 Hz 양쪽에 물결
                속도만큼씩 두 주파수를 더해 다섯 전류를 합쳤습니다. 각 전류의 비는 1, 4, 6, 4, 1입니다. 유리
                1.25 W는 4,483.8 Hz에서 4,516.2 Hz까지입니다.
              </p>
              <p>
                각 주파수에서 코일과 막대가 만드는 자기장, 합금 안의 유도 전류, 이 전류가 다시 막대와 코일에
                미치는 영향을 함께 풉니다. 도선 자체의 저항과 교류가 표면에 몰리는 효과, 옆선의 자기장이
                더하는 발열도 포함했습니다. 실제 나선과 원의 차이는{" "}
                <a className="source" href="../sole/#magnet">
                  같은 받침의 자기장 비교
                </a>
                에 있습니다.
              </p>
              <p>
                힘은 전류와 자기장을 곱해 얻습니다. 두 주파수의 차이에 해당하는 느린 힘을 모두 남기고
                나머지는 빠른 진동에 걸쳐 평균했습니다. 한 주기를 4,096점으로 나눠 액체 전체에서 위로 미는
                힘을 합하고, 각도별로 전류와 자기장을 직접 복원한 계산과 세 시점에서 대조했습니다.
              </p>
              <p>
                막대의 <Out href="https://fair-rite.com/61-material-data-sheet/">초기 상대투자율 125</Out>는
                자기장 세기가 10가우스, 즉 1 mT 미만일 때의 자료입니다. 영상의 계산에서는 막대 끝면의 평균
                자속밀도 상한이 약 67~120 mT입니다. 이 구간에서의 재료 손실과 온도 상승을 재기 전에는 1.25
                W를 연속 운전 정격으로 쓸 수 없습니다.
              </p>
            </Notes>
          </div>
          <Plans>
            <Plan file="single-scan.csv">바퀴 수와 위치·주파수 728조합</Plan>
            <Plan file="single-load.csv">힘·여분선·전원 제한 32조건</Plan>
          </Plans>
        </Part>
        <Part
          id="limit"
          tag="05　/　형상과 재료"
          title="물결이 멈추는 조건"
          intro="계산에서 사용한 벽의 성질은 산소를 관리한 질소 속에서 잰 접촉각입니다. 먼저 물결에 맞는 속도를 찾고, 그 속도를 고정한 채 벽과 받침을 바꿨습니다."
        >
          <Response />
          <div className="pair space">
            <div>
              <h3>유리와 백운모는 얼마나 다를까요?</h3>
              <p>
                합금과 벽이 만나는 각도가 어느 범위 안에 있으면 표면만 기울고 벽에서는 멈춥니다.{" "}
                <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=17">
                  Liu 등의 표 III·IV
                </Out>
                에서 유리의 전진각과 후퇴각은 146.8°와 121.5°, 백운모는 163.6°와 148.1°입니다. 두 각도
                사이의 코사인 차이가 작을수록 경계를 붙잡는 힘도 작아집니다.
              </p>
              <p>
                논문은 세척한 소다석회 유리와 0.4 mm 백운모 평판을 썼습니다. 여기서는 이를 얇게 휜 띠와
                원통에 대입했습니다. 시중 유리병과 산화막이 생긴 합금에서 경계가 같은 힘으로 풀리는지는
                측정해야 합니다.
              </p>
            </div>
            <div>
              <h3>어떤 결과가 틀릴 수 있을까요?</h3>
              <p>
                표면을 잘게 나누고, 물결로 늘어나는 면적을 매번 다시 계산해 중력과 표면장력으로 되돌아가는
                힘을 구했습니다. 금속 안의 유도 전류와 물결의 관성은 정지한 모양을 기준으로 합니다. 산화막이
                구겨지거나 찢어지는 과정은 이 식에 들어 있지 않습니다.
              </p>
              <p>
                멈춘 벽에서 금속 본체만 변형되는지, 매번 벽이 젖었다 떨어지는지를 먼저 가려야 합니다. 손쉬운
                광학 연습은 감압 없이{" "}
                <a className="source" href="../wall/">
                  실온의 물을 넣은 열린 유리병
                </a>
                으로 할 수 있습니다. 물로 합금의 접촉각을 검증할 수는 없습니다.
              </p>
            </div>
          </div>
          <p className="space">
            코일을 하나만 두고 물결의 방향을 바꿀 수도 있을까요?{" "}
            <a className="source" href="../sectors/">
              서로 마주 본 두 띠
            </a>
            에서 금속을 붙잡는 힘이 달라지면 무게중심이 작은 타원을 그리는 계산이 나옵니다. 띠를 뒤집었을
            때의 회전과 카메라에 보이는 반사점을 따로 비교합니다.
          </p>
          <Plans>
            <Plan file="single.csv">형상과 파형을 바꾼 139회 계산</Plan>
            <Plan file="single-surface.f32">영상과 3D에 쓴 표면 높이 계수</Plan>
          </Plans>
        </Part>
        <Part
          id="charge"
          dark
          tag="06　/　자체 발광"
          title="물결이 남긴 전하로 빛날까요?"
          intro="영상의 마지막 한 주기에서 금속이 물러난 부분만 찾아 전하를 놓았습니다. 외부 전선이 없는 금속에는 반대 전하가 모입니다. 이 전하로 만들어진 전위차가 얼마나 되는지 살펴봅니다."
        >
          <Potential />
          <Notes title="전압이 부족한지 먼저 판정할 수 있는 이유">
            <p>
              자유전자가 기체와 부딪쳐 새 전자를 만들고 그 과정이 반복되어야 지속적인 방전이 됩니다. 단위
              길이당 이온화율을 α, 압력을 p, 전기장을 E로 두면{" "}
              <Out href="https://iopscience.iop.org/article/10.1088/1361-6595/ac4574/pdf#page=7">
                기체 계수표
              </Out>
              의 근사식은 α = Ap exp(−Bp/E)입니다. 압력을 Torr, 거리를 cm로 쓰면 공기의 A와 B는 15와 365이고
              질소는 12와 342입니다.
            </p>
            <p>
              x = Bp/E라 쓰면 α/E는 (A/B) x exp(−x)입니다. x exp(−x)의 최댓값은 1/e입니다. 전기장 방향을
              따라 더한 전기장이 전위차이므로, 한 경로에서 이온화율을 더한 값은 AV/(Be)를 넘지 못합니다. 이
              값이 ln(1 + 1/γ)에 도달하려면 V ≥ (Be/A) ln(1 + 1/γ)가 필요합니다.
            </p>
            <p>
              이 식을 계속 적용할 수 있다고 놓은 낙관적인 선별 기준입니다. 계수표의 E/p 범위는 공기 100~800,
              질소 100~600 V/(cm·Torr)입니다. 매우 짧은 틈의 방전이나 표면 섬광은 다른 기작을 확인해야
              합니다. 외부 빛이 없는 상태에서 실제 광 신호와 전하의 시점이 일치하는지 따로 기록합니다.
            </p>
          </Notes>
          <p className="space">
            다른 필름과 합금으로 얻은 전하량을 이 유리의 값으로 옮기면 결과가 크게 달라집니다. 같은 시편에서
            전하밀도와 누설을 재기 전에는 자체 발광을 목표로 감압 비용을 쓰지 않습니다.
          </p>
          <div className="actions">
            <Go href="/fountain/contact/#read">유리에서 남는 전하를 읽는 법</Go>
            <Go quiet href="/fountain/light/#history">
              재료별 대전 실험
            </Go>
            <Go quiet href="/fountain/light/#test">
              반사와 섬광 구별법
            </Go>
            <Go quiet href="/fountain/atmosphere/">
              1기압 기체도 비교
            </Go>
          </div>
          <Plans>
            <Plan file="single-charge.csv">전하량과 기체 전위차 · 공간 격자 확인</Plan>
            <Plan file="single-timing.csv">여섯 배 촘촘한 시간 간격 대조</Plan>
          </Plans>
        </Part>
      </Comparison>
      <Home />
      <End
        paths={[
          ["/fountain/sole/", "코일을 숨긴 받침", "종이 도면에서 선 간격 검사까지"],
          ["/fountain/vessel/", "코일 네 개와 비교", "더 큰 원통에서 물결을 돌리는 방법"],
          ["/fountain/bottle/", "두 겹 원통의 제약", "입구를 통과하는 크기와 병 두께"],
        ]}
      />
    </div>
  )
}
function Home() {
  return (
    <Part
      id="home"
      tag="07　/　제작 결정"
      title="집에서는 어디까지 만들까요?"
      intro="종이 원통과 무전원 받침은 집에서 시험할 수 있습니다. 실제 저압 조명은 지금의 가격과 검증 자료로는 가정용 제작 기준을 통과하지 못합니다."
    >
      <div className="pair center">
        <Plate
          name="sole-inside"
          alt="윗판을 뺀 받침에 구리선을 감은 코일이 오른쪽에 놓인 모습"
          caption="실물 병을 얹지 않는 조립용 모형입니다. 목재 무늬 외장은 열 차단이나 파편 방호를 맡지 않습니다."
        />
        <div className="stack">
          <Step n="1" title="빈 원통과 받침부터">
            <p>
              A4 한 장을 말아 책상 위에서 비례를 봅니다. 인쇄와 테이프 배송을 모두 넣으면{" "}
              {won(amount("silhouette").known)}입니다. 세 줄의 구리선을 감고 받침에 맞추는 단계는 확인한
              재료비 {won(amount("sole").known)}에 출력과 공구 실비가 더 듭니다.
            </p>
          </Step>
          <Step n="2" title="전기와 빛을 따로 확인">
            <p>
              금속을 만지지 않고 전류를 유도할 수 있는지{" "}
              <a className="source" href="../coin/">
                동전과 코일 시험
              </a>
              으로 확인합니다. 열린 컵의 실온 물로 유리의 왜곡과 조명 위치를 살핍니다. 이때 코일이 있는
              받침에는 물을 올리지 않습니다.{" "}
              <a className="source" href="../measure/">
                A4 눈금과 저울
              </a>
              로 컵의 안지름과 바닥 높이를 재고, 16 g의 금속이 실제로 벽까지 퍼질 수 있을지 계산합니다.
            </p>
          </Step>
          <Step n="3" title="시험실로 넘어갈 조건">
            <p>
              같은 합금과 표면에서 산화막, 왕복 폭, 전하량과 누설을 함께 측정합니다. 구동기의 순간 전류와
              전압, 막대와 코일의 온도가 장시간 안정적인지도 확인합니다. 이 단계에서 실패하면 감압 실험으로
              넘어가지 않습니다.
            </p>
          </Step>
          <div className="actions">
            <Go href="/fountain/sole/#paper">종이 한 장부터</Go>
            <Go quiet href="/fountain/measure/">
              물로 치수 재기
            </Go>
          </div>
        </div>
      </div>
      <div className="space pair">
        <div className="stack">
          <h3>시험실 후보의 국내 비교액</h3>
          <Figures
            items={[
              ["가격을 찾은 부품", won(budget.cost)],
              ["판매처별 기본 배송", won(budget.ship)],
              ["확인분 합계", won(budget.known)],
              ["견적이 남은 항목", n(budget.unknown.length, 0) + "개"],
            ]}
          />
          <p>
            구리선 한 묶음, 막대 한 개, 빈 내컵 한 개, 바깥병과 마개의 가격입니다.{" "}
            {budget.unknown.join(" · ")} 비용이 남아 있습니다. 종이 모형이나 네 코일 시험대와 따로 비교하는
            금액입니다.
          </p>
          <div>
            <Go href="/build/?item=single#price">부품별 견적 바꾸기</Go>
          </div>
          <p>
            감압 전에 벽에서 움직임부터 확인하려면{" "}
            <a className="source" href="../cup/">
              외병을 뺀 한 겹의 원통
            </a>
            을 비교하세요. 합금까지의 간격이 8 mm에서 4 mm로 줄고 확인한 금액은 {won(amount("cup").known)}
            입니다. 시험실에서 산소를 관리하는 비용과 구동기 등은 별도입니다.
          </p>
          <Notes title="밸브가 달린 유리관 하나로 줄이면">
            <p>
              <Out href="https://www.bkscience.co.kr/product/goods_detail.asp?g_no=5889&t_no=">
                LukeGL 3370213P
              </Out>
              는 용량 25 mL인 유리 반응관입니다.{" "}
              <Out href="https://shsigma.co.kr/shop/PDNN18051000027">F04-83-240</Out>의 표시액 51,100원에
              부가세 10%를 더하면 56,210원입니다. 14/23은 유리 이음 규격, 2.5 mm는 PTFE 밸브의 통로
              지름입니다. 몸통 안지름과 바닥 두께는 따로 재야 합니다.
            </p>
            <p>
              <Out href="https://www.sigmaaldrich.com/KR/ko/product/aldrich/synf580025">
                Synthware F580025
              </Out>
              는 외경 26 mm, 길이 110 mm, 용량 25 mL에 고진공 밸브가 달린 저장관입니다. 국내 제품표의 개당
              표시액은 부가세 별도 192,444원이고 공급 가능 여부는 문의 사항입니다.
            </p>
            <p>
              두 후보 모두 바닥이 휘어 있으면 이 페이지의 평평한 컵과 다른 계산이 필요합니다. 연결부와 마개,
              밸브를 포함한 조립체가 목표 온도와 차압에서 버티는 시간, 누설률, 설치 방향까지 확인한 뒤에야
              두 병을 대체할 수 있습니다. 각각의 제품 가격은 위 합계에서 뺐습니다.
            </p>
          </Notes>
        </div>
        <div className="stack">
          <h3>유리를 잘 식혀도 내파는 남습니다</h3>
          <p>
            어닐링은 가열한 유리를 알맞게 식혀 내부에 남은 응력을 줄이는 공정입니다. 유리의 조성과 가장
            두꺼운 부분에 맞춘 열처리 이력, 마지막 가공 뒤의 잔류응력과 결함 검사가 필요합니다.{" "}
            <Out href="https://store.astm.org/c0148-17r22.html">ASTM C148 편광 검사</Out>는 상업용 소다석회
            유리 용기가 대상입니다. 이 결과만으로 붕규산 용기의 허용 차압을 정할 수 없습니다.
          </p>
          <p>
            <Out href={bottle.spec}>외병의 압력 사양</Out>과 <Out href={closure.spec}>별매 마개</Out>를
            맞춰도 전체 조립체의 정격과 누설률이 정해지지는 않습니다. 몸통부터 밀봉부까지 허용
            차압·온도·유지 시간·반복 사용과 넘어졌을 때의 거동을 검토해야 합니다. 진공을 유지해도 봉입 전에
            생긴 산화막은 남습니다.
          </p>
          <p>
            <Out href="https://ehrs.upenn.edu/health-safety/lab-safety/chemical-hygiene-plan/standard-operating-procedures/sop-pressure-and-0">
              감압 유리기구 지침
            </Out>
            은 사용할 때마다 흠집과 손상을 살피고 작동 중 파편 방호를 유지하도록 합니다. 집에서 일반 유리를
            성형·봉합해 감압하는 방법은 채택하지 않습니다. 수은을 빼더라도 합금 누출 회수와 과열 차단은
            필요합니다.
          </p>
          <Plans>
            <Plan file="vessel.pdf">조립체 사양과 시험 견적 요청표</Plan>
          </Plans>
        </div>
      </div>
      <Notes title="표면 데이터와 3D를 다시 만드는 방법">
        <p>
          <Out href={repo + "/tree/main/workshop#바닥-코일-한-개의-물결과-전하"}>계산 재현 안내</Out>에 실행
          순서를 적었습니다. <Out href={code + "single.py"}>유도 전류와 물결</Out>에서 나온 4개 조건 × 96장
          × 각도 계수 24개 × 반지름 97점의 높이를 32비트 실수로 저장했습니다. 단위는 내컵 바닥 기준 mm이고
          각도 계수는 코사인 급수입니다.
        </p>
        <p>
          <Out href={code + "setsingle.py"}>Cycles 장면</Out>은 둘레 384점으로 빛의 반사·굴절을 계산합니다.
          브라우저에서는 같은 높이를 96개 방향에 복원합니다. 3D의 금속은 첫 장면에서 액면 바로 위를 둘러본
          360도 조명을 씁니다. 매 순간 금속의 기울기에 따라 반사 위치를 다시 찾습니다. 유리 전체의 굴절까지
          다시 계산한 영상과는 차이가 있습니다. 검은 덮개와 목 부분은 외형 예시입니다. 받침 안쪽은 3D에서
          실제 도면의 선 경로를, 액면 영상에서 가려진 권선은 계산에 쓰인 원환으로 표현했습니다.
        </p>
      </Notes>
    </Part>
  )
}
