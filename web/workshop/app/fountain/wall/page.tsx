import { Lead, Part, Plate, Go, Step, Notes, Plans, Plan, Out, End } from "../../ui"
import { repo, number as n } from "../../paths"
import { Rig, Scope } from "./view"
import { Record } from "./record"
import { tubes } from "./instrument"
import "./wall.css"

export const metadata = { title: "유리벽을 따라 움직인 거리 · 물과 카메라로 시작하기" }
export default function Wall() {
  return (
    <>
      <Lead
        tag="02 H　/　열린 원통 · 무전원 관찰"
        title={
          <>
            유리벽을 따라
            <br />몇 mm 움직였나
          </>
        }
        aside={
          <Plate
            priority
            name="scope-wide"
            alt="A4 도안을 따라 세운 원통과 거치대 위 휴대폰. 원통 옆의 눈금과 뒤의 흰 띠가 보인다."
          />
        }
        trail={[
          ["kit", "촬영대"],
          ["setup", "집에서 하는 시험"],
          ["read", "두 사진 비교"],
          ["ray", "광선과 편광판"],
          ["limit", "검출 한계"],
        ]}
      >
        <p>
          원통 안쪽을 물이 적시면 특정 각도에서 밝은 반사가 약해집니다. 이 차이를 이용해 벽에서 물과 공기가
          갈리는 높이를 잽니다. 합금이나 진공 장비를 사기 전에 카메라로 1 mm 차이를 볼 수 있는지부터 확인해
          보세요.
        </p>
        <div className="actions">
          <Go href="#read">예시 두 장 판독하기</Go>
          <Go href="#setup" quiet>
            실물 크기 도안
          </Go>
        </div>
      </Lead>
      <Part
        id="kit"
        tag="01　/　먼저 확인할 것"
        title="움직이는 반사와 실제로 젖은 자리는 다릅니다"
        intro="중앙이 출렁여도 벽에 붙은 가장자리는 그대로일 수 있습니다. 접촉선은 액체와 기체, 유리가 한꺼번에 만나는 선입니다. 이 선이 움직여야 새로 드러난 유리에 전하가 남을 수 있습니다."
      >
        <Rig />
        <div className="pair center space">
          <Plate
            name="scope-close"
            alt="위쪽이 열린 원통 옆에 두 줄이 그어진 흰 눈금판이 서 있고 더 뒤에는 세로로 긴 흰 종이가 있다."
            caption="옆에서 본 배치입니다. 검은 바탕은 다른 방향에서 오는 반사를 줄입니다. 실제 촬영은 아래 도안에 표시한 렌즈 위치에서 합니다."
          />
          <div className="stack">
            <h3>유리 안에서 한 번 튕긴 빛을 씁니다</h3>
            <p>
              유리에서 공기로 가는 빛은 비스듬히 부딪히면 모두 되돌아옵니다. 이를 전반사라고 합니다. 같은
              자리에 물이 닿으면 대부분 물속으로 지나갑니다. 그래서 흰 띠의 반사가 물을 만나는 곳에서
              끊깁니다.
            </p>
            <p>
              <Out href="https://research.utwente.nl/files/219506098/1_s2.0_S0017931019333009_main.pdf#page=3">
                물방울이 닿는 자리를 촬영한 연구
              </Out>
              에서는 평평한 프리즘을 썼습니다. 여기서는 둥근 관의 양쪽 경계에서 빛이 꺾이는 방향을
              구했습니다. 이 원통에서 측정 가능한지는 직접 확인해야 합니다.
            </p>
            <p>
              물이 보이는 조건과 금속이 보이는 조건은 다릅니다. 금속도 빛을 잘 반사하므로 아래에서 빛의 진동
              방향을 선택하는 편광판 두 장의 효과를 따로 계산합니다.
            </p>
          </div>
        </div>
      </Part>
      <Part
        dark
        id="setup"
        tag="02　/　가정에서 하는 범위"
        title="원통과 물, 검은 종이와 흰 종이로 시작합니다"
        intro="어떤 단계에서도 유리를 가공하거나 압력을 바꾸지 않습니다. 입구가 열린 투명한 원통을 사용합니다. 둥근 바닥은 혼자 서지 못하므로 크기가 맞고 넘어지지 않는 전용 꽂이가 먼저입니다."
      >
        <Plans>
          {tubes.map((t, j) => (
            <Plan file={"wall-" + (j + 1) + ".pdf"} key={j}>
              {2 * t.outer} / {2 * t.inner} mm 배치도 A4
            </Plan>
          ))}
        </Plans>
        <div className="pair space">
          <div className="stack">
            <Step n="A" title="관에 맞는 종이를 두 장 뽑습니다">
              <p>
                앞 숫자가 바깥지름, 뒤가 안지름입니다. A4 세로에 실제 크기 100%로 출력해 50 mm 선을 자로
                확인합니다. 첫 장은 책상에 고정하고 둘째 장의 흰 띠와 눈금을 자릅니다. 검은 가로선 중심
                간격은 10 mm입니다.
              </p>
            </Step>
            <Step n="B" title="렌즈와 물 가장자리의 높이를 맞춥니다">
              <p>
                휴대폰에서 쓸 렌즈를 정해 원통 중심에서 190 mm 떨어진 자리에 고정합니다. 물은 이 높이까지만
                담고 눈금의 중간을 맞춥니다. 물과 휴대폰을 분리하고 충전선은 빼 둡니다. 금이 가거나 이가
                빠진 유리는 사용하지 않습니다.
              </p>
            </Step>
            <Step n="C" title="가느다란 반사를 찾습니다">
              <p>
                원통 중심에서 55 mm 떨어진 주황선에 흰 띠를 세워 원통 쪽으로 향하게 합니다. 검은 종이 앞의
                흰 종이를 주위 빛으로 밝힙니다. 원통 오른쪽 가장자리에서 위는 밝고 물 아래는 어두운 세로줄을
                찾습니다. 통째로 밝은 줄은 피합니다.
              </p>
            </Step>
          </div>
          <div className="stack">
            <Step n="D" title="먼저 물을 바꾸지 않고 두 장 찍습니다">
              <p>
                관을 건드리지 않고 노출, 초점과 렌즈를 고정합니다. 외부 눈금과 반사 줄이 선명해야 합니다.
                같은 위치를 두 번 읽었을 때의 차이가 먼저 확인할 오차입니다. 줌에 따라 렌즈가 바뀌면
                처음부터 맞춥니다.
              </p>
            </Step>
            <Step n="E" title="물만 조금 더 넣고 다시 찍습니다">
              <p>
                안지름 20 mm에서 평균 높이 1 mm는 약 0.314 mL입니다. 둥근 바닥 위 직선부에서 단면적 π × (10
                mm)²에 1 mm를 곱한 값입니다. 움직임이 멎은 뒤 찍습니다. 벽에 물이 붙으면 가장자리의 높이는
                평균과 다를 수 있습니다.
              </p>
            </Step>
            <Step n="F" title="두 사진에서 같은 부분을 자릅니다">
              <p>
                거의 정사각형으로 자릅니다. 밝다가 끊기는 세로줄은 화면 왼쪽에서 ⅓, 눈금판은 ⅔ 지점에
                놓습니다. 눈금 간격이 화면 높이의 약 60%가 되게 맞춥니다. 고해상도 사진에선 눈금 사이가
                200픽셀 이상이면 판독하기 좋습니다.
              </p>
            </Step>
          </div>
        </div>
        <div className="space">
          <Notes title="국내에서 새로 산다면">
            <p>
              가격 확인일은 2026년 12월 26일입니다.{" "}
              <Out href="https://samwoovial.co.kr/shop/shopdetail.html?GfDT=bmt%2BW11C&amp;branduid=168&amp;current_category=059&amp;mcode=001&amp;scode=&amp;search=&amp;sort=manual&amp;type=X&amp;xcode=059">
                삼우바이알 TT22150
              </Out>
              은 22 × 150 mm, 입구 안지름 20 mm, 표시가 297원입니다. 한 상자 100개로 적혀 있어 낱개 구매
              가능 여부와 결제 단위를 확인해야 합니다.
            </p>
            <p>
              <Out href="https://sciencetool.co.kr/product/%EC%9C%A0%EB%A6%AC-%EC%8B%9C%ED%97%98%EA%B4%80-24x200mm/3984/category/795/display/1/">
                사이언스툴 24 × 200 mm 시험관
              </Out>
              은 입구 안지름 22 mm, 표시가 570원입니다. 두 상품 모두 입구 치수로 곧은 부분의 안지름까지
              보장할 수 없습니다.{" "}
              <Out href="https://yooscience.kr/product/%ED%8E%B8%EA%B4%91%ED%95%84%EB%A6%8410cm10cm/24444/">
                유사이언스 10 × 10 cm 편광필름
              </Out>
              은 1,100원, 기본 배송비 3,500원입니다. 선형 편광 특성과 빛샘은 별도 확인이 필요합니다.
            </p>
            <p>
              시험관 지지대, 거치대와 배송비는 가지고 있는 물건에 따라 달라집니다. 같은 지름의 관이 이미
              있다면 먼저 그것을 사용하세요. 물 실험에는 편광필름이 없어도 됩니다. 이 제품들은 압력 용기
              후보에서 제외합니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="read"
        tag="03　/　사진 판독"
        title="눈금은 그대로인데 경계가 올라갔나요?"
        intro="위와 같은 22 / 20 mm 장면에서 물 가장자리의 위치를 정해 두고 카메라에 도달하는 빛을 추적했습니다. 숫자 1.060과 0.081 mm는 서로 다른 두 계산에서 확인하려는 거리입니다. 여기서는 물의 높이를 그만큼 바꿔 판독부터 시험합니다."
      >
        <Record />
        <div className="space">
          <Notes title="실패도 확인할 수 있는 세 가지 대조">
            <p>
              첫 예시는 네 코일이 합금을 돌린다고 가정한 경우의 높이 차이입니다. 두 번째는 유리의 전기력이
              표면을 끌어당길 때의 계산값입니다. 셋째는 물 높이를 바꾸지 않고 카메라만 올립니다. 셋째에서
              움직임이 크게 나오면 눈금판과 카메라 고정을 확인합니다.
            </p>
            <p>
              프로그램은 눈금 두 개의 기울기와 10 mm 간격으로 사진별 길이를 맞춥니다. 세로로 밝기가 한 번만
              바뀌는 줄을 찾고 대비가 높은 이웃 열에서 높이의 중앙값을 냅니다. 판독에 쓰는 밝기는 픽셀의
              빨강 30%, 초록 55%, 파랑 15%를 합한 값입니다.
            </p>
            <p>
              눈금 크기가 2.5% 넘게 다르거나 두 사진 속 검출선의 위치가 가로로 0.45 mm 넘게 바뀌면 두 결과를
              합치지 않습니다. 여러 경계가 비슷한 세기로 잡히거나 밝기 차가 255단계 중 55 미만인 열도
              제외합니다. 이 수치는 예시의 구도에서 잘못 읽는 경우를 줄이기 위해 고른 판독 기준입니다.
            </p>
            <p>
              거울 같은 합금, 거품, 벽에 남은 물막이나 여러 겹의 반사가 있으면 다른 선을 읽을 수 있습니다.
              실물 합금의 경계를 재려면 같은 벽과 조명 조건에서 독립적인 높이 기준으로 다시 확인해야 합니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="ray"
        tag="04　/　측정 원리"
        title="흰 띠를 어느 쪽에서 비춰야 할까요?"
        intro="위에서 본 원통입니다. 카메라에 들어오는 빛을 거꾸로 따라가면 흰 띠를 놓을 방향이 나옵니다. 안쪽 벽에서 돌아온 광선은 주황색, 바깥면에서 바로 반사한 광선은 점선입니다."
      >
        <Scope />
        <div className="space">
          <Notes title="광선을 따라가는 계산과 물성의 출처">
            <p>
              R은 바깥 반지름, r은 안쪽 반지름, b는 입사 광선과 관 중심 사이의 최단 거리입니다. n은 유리
              굴절률입니다. 관 축에 수직인 광선에 대해 중심선까지의 거리와 굴절률을 곱한 값이 경계 양쪽에서
              같습니다. 그래서 안쪽 벽의 입사각은 arcsin(b / (n × r))입니다. r보다 b가 크고 R보다 작으면
              공기 쪽에서 전반사가 가능합니다.
            </p>
            <p>
              렌즈와 원통 중심 거리 D, 흰 띠와 원통 중심 거리 L에 대해 바깥 반사 방향은 2 arcsin(b/R) −
              arcsin(b/D) − arcsin(b/L)입니다. 안쪽 반사는 여기에 2 × [arcsin(b / (n × r)) − arcsin(b / (n ×
              R))]를 더합니다. 기준 b는 r + 0.35 × (R − r)로 정했습니다.
            </p>
            <p>
              <Out href="https://media.schott.com/api/public/content/233668732b2143d680351c9941d1e92c?download=true&v=7e966c66#page=1">
                SCHOTT의 유리 표
              </Out>
              를 참조해 n = 1.471로 고정하고 물은 1.332로 두었습니다.{" "}
              <Out href="https://iapws.org/technical-guidance/release/Rindex">물의 굴절률</Out>과{" "}
              <Out href="https://iapws.org/technical-guidance/release/Surf-H2O">표면장력</Out>은 파장이나
              온도에 따라 달라집니다. 3D 물 표면은 25 °C, 밀도 997 kg/m³, 표면장력 0.072 N/m, 접촉각 45°를
              가정해 중력과 표면장력이 평형을 이루게 구했습니다. 이 접촉각은 시판 시험관에서 잰 값이
              아닙니다.
            </p>
            <p>
              <Out href="https://www.rp-photonics.com/fresnel_equations.html">프레넬 식</Out>은 빛이
              비스듬히 닿을 때 두 진동 방향의 반사 강도와 위상 차이를 구합니다. 각 경계에서 진동축을 다시
              맞춰 광선을 추적하고{" "}
              <Out href="https://www.edmundoptics.com/knowledge-center/application-notes/optics/introduction-to-polarization/">
                선형 편광판
              </Out>
              은 통과축을 1, 직교축을 0.01로 둡니다. 빛은 파장 633 nm, 표준편차 10 nm로 두고 지름 2.8 mm의
              렌즈 입구를 통과하는 경로 2,048개를 평균했습니다.
            </p>
            <p>
              <Out href="https://www.degruyterbrill.com/document/doi/10.1515/nanoph-2019-0411/html">
                갈륨·인듐 합금의 광학 자료
              </Out>
              에서 고주파 유전율 1.08과 플라스마 에너지 13.5 eV, 감쇠 에너지 1.05 eV를 사용했습니다. 주석도
              든 목표 합금에는 대신 대입한 값입니다. 산화막 굴절률은 1.82로 가정했습니다.{" "}
              <Out href="https://pmc.ncbi.nlm.nih.gov/articles/PMC6640574/">
                금속이 가까워질 때 전반사가 약해지는 원리
              </Out>
              를 적용해 기체와 산화막을 지나는 빛이 합쳐질 때의 변화를 계산합니다.
            </p>
          </Notes>
          <Notes title="어느 정도 믿어도 될까요?">
            <p>
              표에서는 평행한 막과 매끈한 원통에서 안쪽 반사 3회까지와 직접 투과 경로를 더합니다. 중앙
              조건에서 반사를 6회까지, 경로를 16,384개로 늘렸을 때 세 규격과 모든 기체 틈의 세 판독값 중
              가장 큰 차이는 {n(100 * Math.max(...tubes.map((t) => t.error)), 5)}%p입니다. 수치가 수렴하는지
              확인한 범위입니다.
            </p>
            <p>
              조명 방향별 수치는 건조한 부분과 완전히 젖은 부분을 따로 풉니다. 구부러진 물 표면 근처에서의
              추가 반사, 렌즈의 회절과 초점 흐림, 유리의 흠집과 응력, 편광판 품질, 휴대폰의 자동 보정은 이
              값에 더해질 수 있습니다. 별도 3D 장면은 굽은 표면을 거쳐 카메라로 오는 빛을 계산하고 두
              편광판은 쓰지 않습니다.
            </p>
          </Notes>
          <Plans>
            <Plan file="wall-light.csv">광선 경로별 세기</Plan>
            <Plan file="wall-error.csv">위치·굴절률·필름 오차</Plan>
            <Plan file="wall-scan.csv">띠 너비와 줄 선택</Plan>
          </Plans>
        </div>
      </Part>
      <Part dark id="limit" tag="05　/　멈출 조건" title="어디까지 확인했을까요?">
        <div className="pair">
          <div className="stack">
            <h3>이 시험이 통과하면</h3>
            <p>
              정지한 사진을 이동으로 오인하지 않고, 물 높이를 바꾼 두 장에서 같은 접촉선을 반복해서 찾으면
              촬영 배치가 쓸 만한 것입니다. 결론은 그 장소와 그 원통에 한정됩니다.
            </p>
            <p>
              줄이 여러 곳에서 끊기거나, 물을 바꾸지 않아도 값이 크게 달라지면 원통을 바꾸기 전에 배경과
              렌즈, 눈금판부터 고정합니다. 이 단계에서는 합금과 코일을 사지 않아도 됩니다.
            </p>
          </div>
          <div className="stack">
            <h3>아직 결정할 수 없는 것</h3>
            <p>
              밝기만으로는 금속이 실제 유리에 닿았는지, 얇은 막이나 기체가 남았는지 알기 어렵습니다.
              전하량과 발광 여부도 각각 따로 측정해야 합니다. 이 배치로 유리의 어닐링 품질이나 내파 안전성을
              검사할 수 없습니다.
            </p>
            <p>
              <Out href={repo + "/tree/main/workshop/README.md"}>광학 계산·3D 장면 재현</Out>
            </p>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/", "원통의 운동", "벽과 중앙에서 다른 움직임"],
          ["/fountain/atmosphere/#sensor", "전하를 읽는 법", "위치 오차가 미치는 영향"],
          ["/fountain/light/#qc", "유리 검사", "구매 전 확인할 자료"],
        ]}
      />
    </>
  )
}
