import { view } from "../paths"
import { Part, Notes, Step, End, Go, Out, Plan, Plans, Plate, Figures } from "../ui"
import { ObjectStudy, Motion, Mirror, Field, Bounds } from "./current"
import { Axial, TorqueMap, CheckPressure } from "./height"
import "./water.css"

export const metadata = { title: "옆면 코일과 회전 · 액체금속 분수" }
const trail = [
  ["surface", "움직임"],
  ["glass", "압력 경계"],
  ["drive", "회전의 원리"],
  ["height", "위쪽의 회전"],
  ["stroke", "높이 계산"],
  ["limits", "실패 조건"],
  ["optics", "반사광"],
  ["build", "제작 판단"],
]

export default function Fountain() {
  return (
    <>
      <header className="ampouleHero">
        <div className="wrap">
          <div>
            <div className="heroCopy">
              <div className="tag">02　/　이전 구동 연구 · 보류</div>
              <h1>
                유리 안에서
                <br />숨 쉬는 거울
              </h1>
              <p className="intro">
                유리의 전하와 발광을 확인할 때까지 구동 설계를 보류했습니다. 이 페이지는 옆면 코일의 회전
                시험 기록입니다. 원통 아래에 코일을 숨기는 설계와 비교하기 위해, 금속이 한 덩어리로 돌 때와
                바닥에서만 빨리 돌 때를 따로 계산했습니다.
              </p>
              <div className="actions">
                <Go href="/fountain/contact/">현재 실험 · 맨유리와 갈륨 합금</Go>
                <Go href="/fountain/rock/" quiet>
                  바닥에서 좌우로 밀기
                </Go>
                <Go href="#surface" quiet>
                  옆면 코일의 9초 계산
                </Go>
              </div>
            </div>
            <img
              src={view("column-front")}
              alt="검은 원형 받침과 뚜껑 사이에 세운 투명한 유리관. 아래에 얕은 은빛 표면이 보인다."
            />
          </div>
          <nav className="trail" aria-label="이 페이지에서">
            {trail.map(([id, label], i) => (
              <a href={"#" + id} key={id}>
                <span>0{i + 1}</span>
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <Part
        id="surface"
        tag="01　/　지금 기대할 수 있는 것"
        title="표면 중앙과 유리벽을 따로 보세요"
        intro="아래 영상에서는 한 덩어리의 금속이 회전하며 가운데가 내려앉고, 가장자리가 조금 올라옵니다. 흰 무늬는 실내 조명의 반사입니다."
      >
        <div className="ampoupeek">
          <Mirror />
          <div className="stack">
            <h3>분수의 첫 목표를 1 mm로 잡았습니다</h3>
            <p>
              저절로 구동되고 같은 자리를 반복해 적셔야 합니다. 금속이 유리를 덮었다가 물러나면서 전하를
              남기면, 남은 기체가 잠깐 빛날 가능성이 있습니다. 중앙만 움직이고 금속과 유리가 만나는 원이
              고정되면 이 방식은 실패입니다.
            </p>
            <Figures
              items={[
                ["유리벽의 이동 폭", "1.06 mm"],
                ["중앙의 이동 폭", "2.72 mm"],
              ]}
            />
            <p className="small">
              안지름 18 mm에서 산화막 없이 전체가 같은 각속도로 돈다고 가정한 값입니다.{" "}
              <a className="source" href="#height">
                위쪽과 아래쪽을 나눠 계산
              </a>
              하면 압력이 실험값과 어긋납니다. 이 거리와 자체 발광은 아직 실물에서 확인되지 않았습니다.
            </p>
            <div>
              <div className="row">
                <Go href="/fountain/wall/">물로 1 mm 판독하기</Go>
                <Go quiet href="/fountain/light/">
                  어느 정도의 전하가 필요할까
                </Go>
              </div>
            </div>
          </div>
        </div>
        <div className="space">
          <Notes title="왜 일정한 간격으로 떨어지는 방울을 기대하지 않나요?">
            <p>
              출구에 매달린 금속의 무게와 표면장력의 크기가 비슷한 시점만 알아서는 떨어질지, 길게 늘어질지,
              벽에 붙을지 알 수 없습니다. 이전 구상은 출구 둘레에 작용하는 표면장력의 70%를 분리 조건으로
              두고 두 줄이 서로 엇갈린다고 가정했습니다. 일정한 방울과 그 타이밍에는 근거가 부족합니다.
            </p>
            <p>
              <Out href="https://gfm.aps.org/meetings/dfd-2020/5f5adfd3199e4c091e67bc2b">
                미국물리학회 유체 영상
              </Out>
              과{" "}
              <Out href="https://www.ericbrownlabs.org/XBJ13.pdf#page=1">산화막 유무에 따른 충돌 실험</Out>
              에서는 갈륨·인듐 합금의 표면 상태에 따라 튀고 퍼지는 모양이 달라집니다.{" "}
              <Out href="https://weitzlab.seas.harvard.edu/files/weitzlab/files/2008_afm_dickey.pdf#page=6">
                산화막 자체가 버티는 힘
              </Out>
              도 있습니다. 이 자료에서 다른 조성의 합금이 저압 유리관 속에서 떨어지는 빈도를 읽어낼 수는
              없습니다.
            </p>
            <p>
              더 직접적인 비교는{" "}
              <Out href="https://engineering.purdue.edu/oxidemems/conferences/mems2014/PDFs/Papers/247_0937.pdf#page=3">
                갈린스탄 잉크젯 실험의 그림 4
              </Out>
              입니다. 펌프로 분당 0.5 mL 미만을 밀어도 실리콘 고무 출구에서는 금속이 달라붙어 커지기만
              했습니다. 연구진이 산화막을 제거하는 염산 처리 출구를 쓰자 약 0.5 mm 방울이 반복해서
              끊어졌습니다. 촬영한 모양도 완전한 구가 아니었습니다. 출구의 재료와 표면 상태를 함께 바꾼
              실험입니다. 이 처리법은 가정용 조명에서 제외했습니다.
            </p>
            <p>
              자석으로 한 덩어리를 움직인 사례도 있습니다.{" "}
              <Out href="https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/liquid-metal-slug-actuated-by-an-unsteady-magnetic-field/B6731275360A3CEBCE3377C508107887">
                2026년 유체역학 저널의 실험
              </Out>
              에서는 지름 86 mm 폴리스티렌 용기 속에 합금을 놓고 모터로 자석 한 쌍을 돌렸습니다. 자석 가까운
              벽의 기준 자기장은 100 mT였습니다. 산화막과 마찰을 줄이기 위해 합금 전체를 수산화나트륨
              수용액에 잠기게 했습니다. 건조한 저압 기체에서 자유롭게 방울이 떨어진 증거로 쓸 수 없습니다.
            </p>
            <p>
              실제 분사로 넘어갈 조건은 독립된 시험에서 관로가 저절로 채워지고, 한 번 껐다 켜도
              분리·회수·재시동이 반복되는 고속 영상과 질량 수지가 확보되는 것입니다. 현재는 출구도 순환
              관로도 없는 구조입니다.
            </p>
          </Notes>
          <Notes title="영상에서 물리로 정한 것과 디자인으로 정한 것">
            <p>
              유리의 굴절률은{" "}
              <Out href="https://www.promal.si/wp-content/uploads/Borosilicate-Glass-Technical-Data.pdf#page=1">
                붕규산 유리 자료
              </Out>
              의 1.473을 썼습니다. 금속의 표면 높이는 아래 힘의 평형식을 초당 24번 풀어 얻었습니다. 회전축
              주위로 단면을 돌려 만든 216개 표면을 Blender Cycles로 광선 추적했습니다. 높이나 재생 속도는
              키우지 않았습니다.
            </p>
            <p>
              카메라, 면광원, 외장의 색과 재질, 금속의 유효 반사율과 거칠기는 외관을 검토하기 위한
              선택입니다. 산화로 생기는 주름·잔류물, 비대칭 파동은 넣지 않았습니다. 3D 뷰는 같은 형상을
              가볍게 표시하고 유리 안쪽을 볼 수 있게 투명도를 조절합니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="glass"
        dark
        tag="02　/　원통 한 개와 받침"
        title="저압은 유리 안에만 가둡니다"
        intro="멈춰 있는 유리 벽을 자기장이 통과합니다. 모터 축을 통과시킬 구멍도, 액체와 닿는 펌프도 없습니다. 받침을 열어도 기체가 새지 않아야 합니다."
      >
        <div className="split">
          <Plate name="rod-front" alt="밸브가 보이지 않는 짧은 원통과 나무 받침" />
          <div className="stack">
            <h3>유리 밑에 코일을 모두 숨기는 안</h3>
            <p>
              옆면이 깨끗해지는 대신 바닥 두께가 성능을 좌우합니다. 심 끝에서 합금까지 5 mm인 계산에서는
              중앙이 내려가도 유리와 만나는 선은 멈춰 있습니다. 유리의 두께를 줄이지 않고 이 거리를 확인하는
              시험을 먼저 합니다.
            </p>
            <div className="actions">
              <Go href="/fountain/vessel/">압력이 걸리는 곳</Go>
              <Go href="/fountain/poles/" quiet>
                감압 없이 힘 재기
              </Go>
            </div>
          </div>
        </div>
        <div className="space">
          <h3>아래는 원통 옆면을 코일로 감싼 비교안입니다</h3>
        </div>
        <ObjectStudy />
        <div className="pair space">
          <div className="stack">
            <Plate
              name="column-open"
              alt="동그란 바닥이 있는 유리관에서 사방으로 벌린 네 개의 코일"
              caption="구리선은 유리 밖에 있습니다. 받침은 절연 재료로 만듭니다. 코일 근처의 닫힌 금속 고리는 그 자체가 전류가 흐르는 회로가 됩니다."
            />
            <h3>기성 용기에 긴 뚜껑이 필요한 이유</h3>
            <p>
              기성 용기의 밸브와 옆관을 숨기기 위해 윗덮개와 뒷기둥이 길어졌습니다. 뚜껑이 없는 매끈한 유리
              앰플에는 별도 봉입과 어닐링 검증이 필요합니다. 여기서 어닐링은 가열한 유리의 내부 응력을
              줄이도록 식히는 공정입니다.
            </p>
          </div>
          <div>
            <Step n="A" title="시판 치수로 배치를 정합니다">
              <p>
                <Out href="https://www.sigmaaldrich.com/US/en/product/sigma/synf580020">
                  Synthware F580020
                </Out>
                은 20 mL, 외경 22 mm, 길이 110 mm 표기와 0–4 mm 밸브가 있는 슐렝크관입니다. 슐렝크관은
                기체를 바꿀 수 있도록 밸브를 단 실험용 유리 용기입니다.{" "}
                <Out href="https://twdtradewinds.com/wp-content/uploads/2025/05/KemtechCatalog2025_draft4_compressed_web2.pdf#page=72">
                  옆관이 보이는 제조사 도면
                </Out>
                도 확인합니다.
              </p>
              <p>
                두께 2 mm, 반구형 바닥, 옆관 길이, 외장 안쪽 틈은 가정입니다. 외경 공차와 실제 바닥 두께부터
                확인해야 합니다. 진공 밸브가 달렸다는 표기만으로 몸통과 밀봉부의 장기 정격이 정해지지
                않습니다.
              </p>
            </Step>
            <Step n="B" title="부품의 정격과 조립체의 정격을 나눕니다">
              <p>
                <Out href="https://www.dwk.com/duran-pressure-plus-gl-45-laboratory-bottle-protect-plastic-safety-coated-without-screw-cap-and-pouring-ring-100-ml-218152484">
                  DURAN pressure plus+ protect+ 100 mL
                </Out>
                처럼 몸통에 진공·압력 범위를 명시한 예도 있습니다. 뚜껑은 별도입니다. 지름 56 mm라 이 코일에
                들어가지 않고 바닥도 다릅니다. 용기를 바꾸면 코일과 합금량을 다시 계산합니다.
              </p>
            </Step>
            <Step n="C" title="실내 설치 전에 판정합니다">
              <p>
                유리 외장의 흠집, 잔류 응력, 옆관에 가는 힘, 밀봉 누설과 파편 방호는 각각 검증해야 합니다.
                이 외장은 코일을 가리는 용도이며 파편 방호 등급이 없습니다. 가정에서는 유리관을 가열하거나
                감압하지 않고 받침부터 시험합니다.
              </p>
            </Step>
            <div className="actions">
              <Go href="/fountain/light/#qc">성적서와 중단 기준</Go>
              <Go href="/fountain/atmosphere/" quiet>
                처음부터 1기압이라면
              </Go>
            </div>
            <p>
              1기압으로 봉입하면 처음의 큰 차압을 피할 수 있습니다. 같은 세로 원통에 네온이나 헬륨을 넣고,
              온도와 시간이 지날 때 압력과 빛이 생길 조건을 따로 따져 봅니다.
            </p>
          </div>
        </div>
        <div className="pair space center">
          <Plate
            name="beat-front-168"
            alt="아래 녹색 받침 속으로 코일을 숨기고 윗부분에는 원통만 남긴 구상"
            caption="짧은 외관 구상. 높이 73 mm일 때 은빛 띠의 높이는 5.41 mm입니다."
          />
          <div className="stack">
            <h3>매끈한 원통을 원한다면</h3>
            <p>
              밸브 없이 봉입한 모습을 가정해 받침 안의 코일 하나로 물결을 만드는 방법도 계산했습니다. 받침
              위에 드러내는 금속을 늘리면 표면의 움직임이 작아집니다. 중앙만 흔들려서는 마찰전기로 빛을 낼
              수 없습니다.
            </p>
            <p>
              실제 유리를 주문하기 전에 A4 용지 한 장으로 세 높이를 비교할 수 있습니다. 유리의 제조와 안전
              검증 비용은 아직 확정할 수 없습니다.
            </p>
            <div className="actions">
              <Go href="/fountain/beat/">세 높이의 표면 비교</Go>
              <Go href="/fountain/beat/#paper" quiet>
                종이로 만들기
              </Go>
              <Go href="/fountain/swing/" quiet>
                구리 고리로 힘 재기
              </Go>
            </div>
          </div>
        </div>
      </Part>
      <Part
        id="drive"
        tag="03　/　코일 네 개로 돌리는 법"
        title="방향만 도는 자기장을 만듭니다"
        intro="서로 마주 보는 두 코일을 한 묶음으로 연결합니다. 동서 묶음과 남북 묶음의 전류를 한 주기의 ¼만큼 어긋나게 하면, 자기장이 가리키는 방향이 유리 안에서 한 바퀴 돕니다."
      >
        <div className="pair">
          <div>
            <Step n="1" title="자기장이 합금 안에 전류를 만듭니다">
              <p>
                갈륨 합금은 전기가 통합니다. 자기장이 변하면 그 변화를 방해하는 고리 모양 전류가 금속 안에
                생깁니다. 이를 와전류라고 합니다. 유리에 선을 꽂을 이유가 없습니다.
              </p>
            </Step>
            <Step n="2" title="전류와 자기장이 만나 금속을 밉니다">
              <p>
                힘의 밀도는 전류 밀도와 자기장의 벡터곱인 J × B입니다. 원주 방향의 힘에 축까지의 거리를 곱해
                더하면 돌리는 힘, 즉 토크가 됩니다. 회전력의 일부는 벽과 바닥에서 사라집니다.
              </p>
            </Step>
            <Step n="3" title="전원을 끈 뒤에도 액체는 잠시 돕니다">
              <p>
                빨리 도는 액체에서는 바깥쪽 압력이 커집니다. 회전력이 줄면 감속하면서 표면이 돌아옵니다.
                전류가 사라진 뒤에도 움직인다면, 코일의 전기 잡음을 피해서 전하와 빛을 관측할 기회가
                생깁니다.
              </p>
            </Step>
          </div>
          <div className="stack">
            <Plate
              name="rig-rig"
              alt="네 코일 사이에 가느다란 실로 매단 작은 구리 고리"
              caption="먼저 공기 중에서 합금이 맡을 자리에 구리 고리를 매답니다. 이 고리는 시험이 끝나면 제거합니다."
            />
            <div>
              <Go href="/fountain/test/">코일 도안과 전류 방향 확인</Go>
            </div>
          </div>
        </div>
        <div className="space">
          <Field />
        </div>
        <div className="space">
          <Notes title="회전하는 자석과 교류 코일의 증거를 구분하는 법">
            <p>
              <Out href="https://www.youtube.com/watch?v=SO84VqfrXrc">
                회전 영구자석으로 GaInSn을 젓는 영상
              </Out>
              은 액체금속을 만지지 않고 움직일 수 있다는 사례입니다. 회전 자석은 외부에 모터가 남습니다.{" "}
              <Out href="https://www.jstage.jst.go.jp/article/isijinternational/57/3/57_ISIJINT-2016-495/_html/-char/en">
                상온 합금을 이용한 주조 모형
              </Out>
              은 회전 자기장이 만든 유동을 조사합니다. 두 사례의 크기와 용기 형상은 이 오브제와 다릅니다.
            </p>
            <p>
              <Out href="https://www.nature.com/articles/s41467-026-72798-7">연성 로봇의 액체금속 펌프</Out>
              는 전해액과 전극을 씁니다. 전해액이 자유 표면을 덮으면 금속이 저압 기체와 직접 만날 수
              없습니다. 유리 안쪽에는 고정 전극도 넣지 않는 구조를 먼저 살핍니다.
            </p>
          </Notes>
          <Notes title="전자기장 계산을 어떻게 검사했나요?">
            <p>
              둥근 모서리까지 포함한 사각 코일 네 개를 계산했습니다.{" "}
              <Out href="https://perso.univ-lyon1.fr/laurent.martin-witkowski/publis/Witkowski_ieee_2000.pdf#page=1">
                끝이 있는 도체에서의 유도
              </Out>
              처럼 전류가 옆면과 바닥에서 빠져나가지 못하게 합니다. 전하가 계속 쌓이지 않도록 각 칸에
              들어오는 전류와 나가는 전류도 맞춥니다. 전류가 만드는 자기장이 처음 자기장을 바꾸는 효과를
              포함합니다.
            </p>
            <p>
              자기장의 원주 방향 무늬를 1, −3, 5, −7, 9차로 분해합니다. 음수는 반대로 도는 무늬입니다. 각
              차수 m에서 발열 P와 회전력은 τ = mP / (2πf − mΩ)로 이어집니다. f는 전류의 주파수, Ω는 금속의
              회전 속도입니다. 회전력으로 전달한 기계적 일과 합금에서 나는 열은 따로 셉니다.
            </p>
            <p>
              정답을 해석식으로 구할 수 있는 구형 도체의 2,500 Hz 결과와 약 2.1% 차이가 났습니다. 액면
              모양까지 바꿔 다시 계산한 회전력 차이는 반지름 24칸에서 1% 미만입니다. 전자기장 계산의
              점검이며 표면 운동의 검증은 아래에서 따로 합니다.
            </p>
            <Plans>
              <Plan file="rotation.csv">주파수 14조건</Plan>
              <Plan file="coil-pair.csv">두 코일의 인덕턴스</Plan>
              <Plan file="sphere.csv">구의 해석해 대조</Plan>
              <Plan file="spin-modes.csv">방향별 회전력</Plan>
              <Plan file="spin-shape.csv">움직인 표면으로 재계산</Plan>
              <Plan file="spin-mesh.csv">격자 해상도 비교</Plan>
            </Plans>
          </Notes>
        </div>
      </Part>

      <Part
        id="height"
        tag="04　/　받침에서 표면까지"
        title="코일을 숨겨도 위쪽 금속이 움직일까요?"
        intro="바닥에서 16 mm까지 코일을 감추면 그 위에 약 5 mm의 금속이 보입니다. 자기장이 이 부분을 직접 미는 힘과, 아래쪽 흐름이 위로 전달하는 회전을 나눠 봅니다."
      >
        <TorqueMap />
        <div className="pair space">
          <div>
            <h3>코일 위쪽의 몫은 1% 안팎입니다</h3>
            <p>
              표면이 평평할 때 위쪽은 전체 회전 관성의 29.81%를 차지합니다. 이곳에서 합금 발열의 12.50%가
              생기지만, 합금을 돌리는 순수한 토크는 전체의 0.84%뿐입니다. 경계를 18 mm로 올려 보세요. 서로
              반대인 힘을 합치면 위쪽을 살짝 거꾸로 밉니다.
            </p>
            <p>
              영상의 처음과 가장 깊이 들어간 표면을 각각 넣으면 16 mm 위의 토크 비율은 0.69%와 1.17%입니다.
              이 작은 차이로 실제 표면 모양까지 결정할 수는 없습니다.
            </p>
          </div>
          <div className="stack">
            <h3>위를 돌리는 건 아래쪽의 흐름입니다</h3>
            <p>
              합금은 한 덩어리로 이어져 있습니다. 아래에서 회전하던 금속이 위로 올라가기도 하고, 서로 이웃한
              층이 점성으로 끌어당기기도 합니다. 위쪽이 회전을 얻는 동안 벽은 계속 마찰로 회전을 뺏습니다.
            </p>
            <p>
              아래 계산에서는 코일을 3초 켜고 6초 쉽니다. 두 번째로 켠 지 0.25초 뒤 위쪽 회전 속도는
              아래쪽의 35%였고, 3초 뒤에는 89%였습니다. 같은 시간에 모든 높이가 똑같이 회전한다고 보는
              가정을 점검하는 계산입니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Axial />
        </div>
        <div className="space pair">
          <div className="stack">
            <h3>압력까지 맞아야 높이를 말할 수 있습니다</h3>
            <p>
              표면을 밀어 올리는 건 압력 차입니다. 먼저 실제 압력을 잰{" "}
              <Out href="https://www.mdpi.com/2075-4701/14/3/368#tab3">갈륨·인듐 실험의 표 3</Out>과
              대조했습니다. 지름 25 mm, 높이 60 mm의 꽉 찬 원통을 50 Hz 자기장으로 돌린 실험입니다. 용기
              중심에서 먼 곳과 가까운 곳의 오차가 다릅니다.
            </p>
            <p>
              반지름을 90칸으로 나눈 계산은 바깥에서 61% 높고, 점도를 2배로 놓은 60칸 계산은 안쪽에서 44%
              낮습니다. 어느 쪽도 네 위치를 동시에 설명하지 못합니다. 이 계산으로 유리벽을 1 mm 적신다고
              결론 내릴 수 없습니다.
            </p>
            <div>
              <Go href="/fountain/test/#lift" quiet>
                네 높이에서 코일 시험하기
              </Go>
            </div>
          </div>
          <CheckPressure />
        </div>
        <div className="space">
          <Notes title="위쪽 회전이 어디서 왔는지 세는 법">
            <p>
              회전 방향을 따라 더한 힘에 축까지 거리를 곱한 값이 토크입니다. 토크가 일정 시간 작용해 쌓인
              양을 각운동량이라고 합니다. 반지름을 54칸으로 나눈 벽 보정 계산에서 위쪽이 3초 동안 얻은
              각운동량은 12.84 µN·m·s입니다. 자기장이 그 안에 직접 준 몫은 1.32, 아래에서 전달받고 벽에 잃은
              양을 합친 순증가분은 11.52입니다.
            </p>
            <p>
              구리 손실 15 W, 주파수 2,500 Hz일 때의 힘을 각 높이와 반지름에서 구했습니다. 칸을 건너가는
              유체가 지닌 각운동량을 보내는 쪽에서 빼고 받는 쪽에 더합니다. 압력을 풀어 각 칸의 부피를
              지킵니다. 전체 회전 속도로 자기장과의 속도 차를 매초 24번 보정했습니다. 합금의 국소 유속이
              자기장에 주는 영향은 여기서 한 값으로 줄였습니다.
            </p>
            <p>
              반지름 27~54칸과 세 가지 저항 가정을 조합한 10개 계산에서 위와 아래의 속도 비는 0.25초에
              11~36%, 3초에 84~94%였습니다. 벽 보정은{" "}
              <Out href="https://cpp.openfoam.org/dev/classFoam_1_1nutUSpaldingWallFunctionFvPatchScalarField.html">
                스폴딩의 벽 법칙
              </Out>
              을 속도 성분별로 적용한 근사입니다. 대조군은 점도만 키웠습니다. 어느 쪽에도 3차원 소용돌이,
              움직이는 액면과 산화막은 들어 있지 않습니다.
            </p>
            <Plans>
              <Plan file="drive-height.csv">세 가지 액면 비교</Plan>
              <Plan file="drive-slices.csv">1 mm마다 힘과 열</Plan>
              <Plan file="drive-time.csv">시간에 따른 회전 속도</Plan>
              <Plan file="drive-transport.csv">각운동량 수지 10조건</Plan>
            </Plans>
          </Notes>
          <Notes title="논문 속 압력 구멍의 위치와 크기">
            <p>
              <Out href="https://www.mdpi.com/2075-4701/14/3/368#fig10">실험 장치 그림 10~12</Out>에서
              중심과 안쪽 세 곳은 덮개에, 가장 바깥은 옆벽 상단에 지름 2 mm 구멍이 있습니다. 구멍에 해당하는
              면의 압력을 평균해 중심과의 차를 구했습니다. 옆 구멍은 윗테두리가 덮개와 맞닿는 것으로
              가정했습니다. 관 속 액주와 구멍이 흐름을 바꾸는 효과는 뺐습니다.
            </p>
            <p>
              논문의 각 실험에서 자기장은 14.66~14.72 mT, 압력 측정 정확도는 20 Pa입니다. 계산은 14.70 mT로
              고정하고 24초 중 마지막 12초를 평균했습니다. CSV에 시간 변동과 옆 구멍을 1 mm 내린 결과도
              남겼습니다. 아래 높이 계산에서 마찰을 맞춘 것과 달리 이 계산에는 논문의 압력에 맞춘 계수가
              없습니다.
            </p>
            <Plans>
              <Plan file="drive-pressure.csv">네 곳의 압력과 시간 변동</Plan>
            </Plans>
          </Notes>
          <Notes title="실험에서도 액체금속 표면이 움직였나요?">
            <p>
              <Out href="https://meetings-archive.aps.org/dfd/2012/a28/3/">
                바닥에서 영구자석을 돌린 실험
              </Out>
              에서 얕은 갈륨·인듐·주석 층에 표면 진동이 나타난 경우가 있습니다.
              <Out href="https://pamir.sal.lv/2014_/mhd/51.3/mahyd-Riga-51.3-419.pdf#page=1">
                두 자기장을 겹친 실험
              </Out>
              에서는 먼저 회전을 주고 훨씬 강한 이동 자기장으로 표면 유체를 가운데로 모아 깔때기 모양을
              만들었습니다. 여기서 검토하는 하단의 고정 코일 네 개와는 구동 방식도 크기도 다릅니다. 어느
              쪽도 이 유리관에서 방울이 나온다는 증거가 되지 않습니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="stroke"
        tag="05　/　액체가 벽에 남기는 띠"
        title="얼마나 빨리 돌아야 경계가 움직일까요?"
        intro="유리와 금속, 기체가 만나는 선을 접촉선이라고 합니다. 속도가 바뀌어도 한동안 이 선은 같은 자리에 붙어 있고, 액체 표면의 각도만 바뀔 수 있습니다."
      >
        <p className="intro">
          여기서는 위의 유동 계산과 별개로, 전체가 한 각속도로 돌 때 필요한 조건을 역으로 구합니다. 이
          조건대로 움직이면 첫 영상과 같은 모양이 됩니다.
        </p>
        <div className="space">
          <Motion />
        </div>
        <div className="pair space">
          <div>
            <h3>눌려도 움직이지 않는 구간</h3>
            <p>
              금속이 바깥으로 밀릴수록 벽에 닿는 각이 커집니다. 전진각에 닿아야 새 유리 면을 적십니다.
              감속할 때는 반대로 후퇴각에 닿아야 벽에서 물러납니다. 두 각의 차이가 크면 같은 구동으로
              움직이는 거리가 줄어듭니다.
            </p>
            <p>
              <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=2">
                산소와 수분을 낮춘 질소 속 측정
              </Out>
              에서 가져온 유리의 전진각은 146.8°, 후퇴각은 121.5°입니다. 28 °C에서 시험한 소다석회 유리의
              값입니다. 이 값을 붕규산 내벽에 옮기는 가정을 가장 먼저 재야 합니다.
            </p>
          </div>
          <div className="stack">
            <Figures
              items={[
                ["처음 움직일 때", "343 rpm"],
                ["벽을 1 mm 쓸 때", "523 rpm"],
              ]}
            />
            <p>
              후퇴각에서 멈춘 액체가 출발할 때의 기준입니다. 위의 9초 반복에서는 완전히 멈추지 않아 두
              시점의 차이가 조금 다릅니다. 표면이 한쪽만 움직이면 원 전체가 움직인다고 잡은 면적은
              과대평가입니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Notes title="벽의 마찰과 표면 모양을 구한 과정">
            <p>
              <Out href="https://www.mdpi.com/2075-4701/14/3/368#tab2">2024년 Ga₇₅In₂₅ 실험 표 2</Out>의
              지름 25 mm, 높이 60 mm인 밀폐 원통에서 압력 차로 환산한 회전 속도를 사용했습니다. 자기장
              13조건 중 5개에서 벽 때문에 잃는 회전력을 맞췄습니다. 남긴 8개에서 절대 백분율 오차의 평균은
              2.25%, 최대는 7.00%였습니다.
            </p>
            <p>
              기준 실험은 50 Hz입니다. 유동에서 관성의 크기를 점성과 비교하는 레이놀즈수 Re = ρΩR²/μ를
              씁니다. ρ는 밀도, R은 반지름, μ는 점도입니다. 실험을 맞춘 마찰계수는 약 0.207 ×
              Re⁻⁰·³⁵⁹입니다. 바닥을 반구로 바꾸고 윗벽의 마찰을 빼서 작은 용기의 운동을 추정했습니다. 앞의
              오차율을 이 용기에 적용할 수는 없습니다.
            </p>
            <p>
              한 시간 단계마다 회전을 빠르게 하는 토크에서 느리게 하는 토크를 빼고, 회전 속도가 바뀌기
              어려운 정도인 관성모멘트로 나눕니다. 전류가 꺼지면 마찰만 남깁니다. 주기 처음과 끝의 속도와
              표면이 같아질 때까지 반복합니다.
            </p>
            <p>
              반지름 r에서 회전으로 더해진 압력이 ρΩ²r²/2라고 놓습니다. 이를 중력에 의한 ρgz와 표면장력에
              의한 곡률 압력으로 나눠 받습니다. 이 관계를 영–라플라스 식이라고 합니다. 96개 고리에서 금속
              부피를 보존하며 표면을 풀고, 벽의 각도가 두 한계 안에 들면 직전 높이를 유지합니다.
            </p>
            <p>
              압력에서 환산한 속도 하나로 실제 유속 분포를 다 알 수는 없습니다. 중심부 또는 벽 근처의 유속
              곡선을 바꾸면 벽의 이동 폭은 약 1.00~1.19 mm였습니다. 파도가 한쪽으로 치우치거나 표면막이
              찢어지는 장면은 이 축대칭 모델로 계산할 수 없습니다.
            </p>
            <Plans>
              <Plan file="spin-check.csv">문헌값과 계산값</Plan>
              <Plan file="pinning.csv">접촉각 경계와 해상도</Plan>
              <Plan file="cycles.csv">네 주기의 24 Hz 표본</Plan>
            </Plans>
          </Notes>
        </div>
      </Part>
      <Part
        id="limits"
        tag="06　/　실패 조건"
        title="0.06 mm밖에 움직이지 않는 설계도 있습니다"
        intro="외관을 위해 코일을 4 mm만 더 내리면 같은 열을 내면서 대부분의 움직임을 잃습니다. 실제 유리의 안지름과 합금의 마찰도 결과를 크게 바꿉니다."
      >
        <Bounds />
        <div className="space pair">
          <div>
            <h3>코일을 바꾸면 어디까지 나아질까요?</h3>
            <p>
              평평한 틀은 네 개를 같은 본으로 감을 수 있습니다. 반면 원통을 감싸는 안장 모양으로 바꾸면 같은
              180회, 같은 5 W에서 시동 토크가 약 41% 커집니다. 선은 22% 더 길고, 옆 코일과의 여유는 2.12
              mm에서 0.98 mm로 줄어듭니다.
            </p>
            <p>
              작은 용기에서 감을 수 있는 평면 틀부터 확인한 뒤, 토크가 부족할 때만 곡면 틀을 비교합니다.
              단순히 크게 만드는 방안은 18개 크기, 고정 마찰계수 0.01과 5 W를 둔 1차 비교에서 모두 접촉선이
              움직이지 않았습니다.
            </p>
          </div>
          <div>
            <h3>열이 빠지는 길을 확인해야 합니다</h3>
            <p>
              기준은{" "}
              <Out href="https://www.jayteealloys.com/file/TDS-Galinstan.pdf#page=1">Ga–In–Sn 물성표</Out>의
              밀도 6.44 g/cm³, 점도 2.4 mPa·s, 비열 296 J/(kg·K)입니다. 위 부피는 약 4.58 mL로 질량은 29.5
              g입니다.
            </p>
            <p>
              9초 주기에서 합금만 평균 0.31 W를 흡수합니다. 밖으로 열이 빠지지 않는다고 가정하면 합금 자체
              발열로만 분당 약 2.1 °C 오릅니다. 외장 안의 구리에서도 평균 5 W 이상 발생합니다. 정지, 오작동,
              통풍구가 가려진 경우에 대한 독립 차단 검증이 필요합니다.
            </p>
          </div>
        </div>
        <div className="space pair center">
          <Plate
            name="wave-section-0"
            alt="단면으로 본 원통 바깥의 두 원형 코일과 고정된 자석"
            caption="대안으로 비교한 공진 방식입니다. 단면에서 왼쪽과 오른쪽에 보이는 구리는 서로 이어진 한 고리입니다."
          />
          <div className="stack">
            <h3>밑에서 물결을 일으키면 어떨까요?</h3>
            <p>
              원통 주위에 감은 두 코일과 아래에 고정한 자석으로 동그란 물결을 만드는 방법도 계산했습니다.
              중앙이 약 1.32 mm를 왕복해도 벽은 처음 조금 밀린 자리에 붙어 있는 조건을 찾았습니다. 매 주기
              벽 전체를 1 mm 움직이기에는 전자기장이 줄 수 있는 일이 부족합니다.
            </p>
            <div>
              <Go href="/fountain/waves/" quiet>
                공진 방식의 단면과 180주기 시험
              </Go>
            </div>
          </div>
        </div>
        <div className="space">
          <Plans>
            <Plan file="spin-bounds.csv">조건별 움직임</Plan>
            <Plan file="spin-size.csv">용기 크기 18종</Plan>
            <Plan file="spin-coils.csv">평면과 안장 모양</Plan>
          </Plans>
        </div>
      </Part>
      <Part
        id="optics"
        tag="07　/　외부 빛으로 보는 움직임"
        title="무늬는 얼마나 멀리 움직일까요?"
        intro="앞쪽에 얇은 화면을 붙이고 뒤에서 작은 빛을 보내면, 휘어지는 금속이 거울 역할을 합니다. 전하가 거의 남지 않아도 볼 수 있는 반사광입니다."
      >
        <div className="ampoupeek">
          <div className="relayCompare">
            <Plate name="relay-crop-0" alt="화면 위쪽에 넓게 퍼진 빛" caption="0초" />
            <Plate name="relay-crop-72" alt="화면 아래쪽의 반사 무늬" caption="3초" />
            <Plate name="relay-crop-96" alt="작게 모이는 등불 모양의 빛" caption="4초" />
          </div>
          <div className="stack">
            <h3>빛의 중심이 약 39 mm를 오갑니다</h3>
            <p>
              광원은 고정되어 있습니다. 표면 높이와 기울기가 바뀌면서 빛을 받는 곳이 달라집니다. 이 이동
              폭은 유리벽과 금속에서 굴절·반사되는 경로를 따라간 계산값입니다.
            </p>
            <p>이 무늬로 마찰전기 발광을 판단할 수 없습니다. 자체 발광 시험에서는 광원을 분리합니다.</p>
            <div>
              <Go href="/fountain/optics/">반사광 영상과 종이 모형</Go>
            </div>
          </div>
        </div>
      </Part>
      <Part
        id="build"
        dark
        tag="08　/　제작 판단"
        title="용기를 주문하기 전, 구리 고리 한 개"
        intro="집에서는 종이 모형과 코일 받침을 만들고, 회전력의 방향을 검증할 수 있습니다. 유리를 직접 녹여 이을 공정이 없고 진공 장비나 합금도 필요 없습니다."
      >
        <div className="pair">
          <Plate
            name="rig-loop"
            alt="네 코일의 가운데에 실로 매달아 둔 직사각형 구리 고리"
            caption="전류 방향을 바꾸고, 고리를 열어 같은 시험을 반복합니다. 전원선의 움직임과 공기 흐름부터 걸러냅니다."
          />
          <div className="stack">
            <h3>구매를 멈추는 세 지점</h3>
            <p>
              촬영부터 시험하려면{" "}
              <a className="source" href="wall/#setup">
                열린 관과 물을 쓰는 도안
              </a>
              을 고릅니다. 물이 젖힌 한 줄과 바깥 유리의 반사가 구분되어야 합니다.
            </p>
            <p>
              <b>회전력.</b> 고리에서 방향이 뒤집히는 힘을 분명히 구분할 수 없으면 다음 부품을 사지
              않습니다. 배선과 실제 전류부터 확인합니다.
            </p>
            <p>
              <b>표면.</b> 기체 조건을 제어할 수 있는 시험실에서 실제 합금과 같은 유리의 접촉각, 움직이는
              면적, 잔류물, 반복 후의 변화를 먼저 잽니다. 유리에 붙으면 압력을 조절하기 전에 표면 문제를
              해결합니다.
            </p>
            <p>
              <b>빛.</b> 전하와 빛을 함께 확인하기 전까지는 반사형 오브제의 외관만 평가합니다. 저압
              봉입·누설·내파 방호와 무인 구동 비용이 밝혀지기 전에는 가정용 완성품의 가격이나 안전성을
              보증할 수 없습니다.
            </p>
            <div className="row">
              <Go href="/fountain/test/">구리 고리 시험</Go>
              <Go href="/build/#price" quiet>
                비용 계산
              </Go>
            </div>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/light/", "전하와 빛", "산소·압력·잔류 전하가 바꾸는 결과"],
          ["/fountain/test/", "구리 고리 시험대", "실물 크기 도안과 5 V 배선"],
          ["/nixie/", "적층 닉시관", "첫 제작 대상인 6과 9"],
        ]}
      />
    </>
  )
}
