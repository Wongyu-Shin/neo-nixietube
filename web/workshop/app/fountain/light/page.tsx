import { view } from "../../paths"
import { Lead, Part, Out, Plan, Plans, Notes, Step, Plate, End, Go } from "../../ui"
import { Atmosphere, Spark } from "../spark"
import "../water.css"
export const metadata = { title: "유리벽의 전하와 빛 · 진공 용기 검증" }
export default function Light() {
  return (
    <>
      <Lead
        tag="02 B　/　액체금속 분수"
        title={
          <>
            남은 전하가
            <br />
            빛이 되려면
          </>
        }
        aside={<Plate name="column-macro-24" priority alt="유리벽에 닿은 액체의 둥근 경계와 실내의 반사" />}
        trail={[
          ["history", "수은과 갈륨"],
          ["oxygen", "산소량"],
          ["charge", "발광 조건"],
          ["test", "증거 수집"],
          ["qc", "용기 검사"],
        ]}
      >
        <p>
          금속이 물러난 유리벽에 전하가 남고, 그 힘으로 전자가 기체 분자에 부딪혀야 합니다. 마지막 단계는 그
          자리에서 나온 빛을 외부 조명과 구별하는 일입니다.
        </p>
        <div className="actions">
          <Go href="/fountain/contact/">맨유리에 남는 전하부터 확인</Go>
          <Go quiet href="#charge">
            발광 조건 계산
          </Go>
          <Go href="/fountain/#glass" quiet>
            앰플 구조
          </Go>
        </div>
      </Lead>
      <Part
        tag="01　/　기압계의 빛"
        id="history"
        title="수은의 관찰을 갈륨의 증거로 옮길 수 있을까요?"
        intro="고전적인 기압계에서는 수은이 유리 안에서 움직일 때 희미한 빛을 볼 수 있습니다. 금속과 유리가 닿았다가 떨어질 때 전하가 갈라지는 현상을 접촉대전이라고 합니다."
      >
        <div className="pair">
          <div>
            <h3>수은에서 관찰한 현상</h3>
            <p>
              <Out href="https://acoustics-research.physics.ucla.edu/triboelectrification/">
                UCLA의 회전 유리관 영상
              </Out>
              과 <Out href="https://www.nature.com/articles/34617">수은 접촉선 연구</Out>는 유리와 금속의
              경계가 순간적으로 멎었다가 움직일 때 매우 짧은 전하 이동이 동반된다는 단서를 줍니다.
            </p>
            <p>
              <Out href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1612s">제작 영상 26분 52초</Out>에는
              수은·크립톤 관과 외부 코일이 나옵니다.{" "}
              <Out href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1759s">29분 19초</Out>에는 갈륨계
              금속이 유리에 묻는 문제가 등장합니다. 밝은 장면 하나로 갈륨 합금의 자체 발광을 입증할 수
              없습니다.
            </p>
          </div>
          <div>
            <h3>유리의 어느 성질이 걸림돌일까요?</h3>
            <p>
              유리에 붙어 움직이지 않으면 두 표면이 새로 떨어지지 않습니다. 매끈하게 움직이더라도 남은
              전하가 습기나 잔류 금속을 따라 바로 돌아가면 전위차가 생기지 않습니다. 두 실패를 분리해
              봅니다.
            </p>
            <p>
              <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=2">
                합금과 유리의 접촉각
              </Out>
              은 산화 이력을 관리한 조건에서 측정됐습니다.{" "}
              <Out href="https://onlinelibrary.wiley.com/doi/10.1002/smll.74609">2026년 계면 연구</Out>는
              유리 표면의 수분과 기포까지 다룹니다. 금속을 넣기 전 유리의 보관 이력도 시험 조건입니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Notes title="잘 미끄러지는 표면과 전하가 많이 남는 표면을 구별합니다">
            <p>
              <Out href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
                얇게 입힌 Teflon AF
              </Out>
              의 전진각 161.2°, 후퇴각 144.4°를 대입하면 9초 주기의 접촉선 이동 폭이 약 1.44 mm입니다. 이
              실험의 표면은 시중 PTFE 시트와 제조법이 다릅니다. 먼저 평판 시편에서 유리와 비교합니다.
            </p>
            <p>
              <Out href="https://www.nature.com/articles/ncomms9376#Fig4">FEP 필름과 갈륨 합금</Out>에서
              보고된 133.24 µC/m²는 건조한 아르곤 1기압의 결과입니다.{" "}
              <Out href="https://www.sciencedirect.com/science/article/abs/pii/S0169433226011566">
                2026년 PTFE 실험
              </Out>
              은 필름 뒤 구리 전극에서 40 V와 전달 전하 4.79 nC를 보고했습니다. 측정기에 이동한 전하 전부가
              유리 위에 남지는 않습니다.
            </p>
            <p>
              <Out href="https://doi.org/10.1016/j.cej.2026.175078">2026년 초음파 발전 실험</Out>에서는
              갈륨계 합금의 산화막이 고무와 닿으며 전하가 분리되는 데 기여했습니다. 40 kHz, 30 W로 가진했을
              때 한 전극을 쓰고 회로를 열어 잰 전압은 최대 6 kV, 두 전극에 부하를 연결한 전압은 최대 2.5
              kV였습니다. 저압 유리관 속 금속이 스스로 빛났다는 결과로 해석할 수 없습니다. 산화막은 물결을
              막을 수도 있고 특정 재료와의 대전을 도울 수도 있습니다.
            </p>
            <p>
              <Out href="https://www.nature.com/articles/s41467-020-15926-1.pdf#page=5">
                무기 재료의 전하량 표
              </Out>
              에도 상대 금속으로 수은을 쓴 측정이 있습니다. 아래 계산의 입력값은 갈륨 합금과 실제 붕규산
              관을 함께 측정해야 정할 수 있습니다. 유리, Teflon AF, FEP, PTFE는 각각 별도 시료로 기록합니다.
            </p>
          </Notes>
          <div className="actions">
            <Go href="/fountain/liner/" quiet>
              같은 발열에서 표면 여섯 가지 비교
            </Go>
          </div>
        </div>
      </Part>
      <Part
        tag="02　/　진공과 산화"
        id="oxygen"
        title="공기를 빼도 이미 생긴 막은 남습니다"
        intro="기체가 얼마나 들어 있는지와 그중 산소가 얼마나 되는지를 따로 봅니다. 첫 번째는 전체 압력이고 두 번째는 산소 분압입니다."
      >
        <Atmosphere />
        <div className="space pair">
          <div>
            <h3>같은 4 Torr라도</h3>
            <p>
              공기가 남아 있으면 산소 분압은 약 0.838 Torr입니다. 대기압에서 산소 1 ppm이 만드는 분압의 약
              1,100배입니다. 합금을 공기 중에서 옮긴 뒤 감압하는 방법으로 깨끗한 표면을 기대하기 어렵습니다.
            </p>
            <p>
              <Out href="https://liquids.seas.harvard.edu/alexey/pdfs/regan97.pdf#page=1">
                순수 갈륨의 표면 분석
              </Out>
              에서는 산소 노출량 약 180 L에서 약 0.5 nm 두께의 막이 관찰됐습니다. 여기서 L은 리터가 아니라
              10⁻⁶ Torr·초의 노출량인 랭뮤어입니다. 계속 산소를 공급한 실험과 산소 분자가 한정된 봉입관은
              구분합니다.
            </p>
          </div>
          <div>
            <h3>산소를 셌을 때의 한계</h3>
            <p>
              기성관은 20 mL에서 합금 부피를 뺀 약 15.42 mL, 짧은 원통은 약 7.38 mL를 25 °C로 가정했습니다.
              실제 밸브와 목 부분의 빈 부피는 따로 재야 합니다. 이상기체식 n = pV/RT로 구한 산소 3몰이 Ga₂O₃
              2몰이 된다고 놓습니다.
            </p>
            <p>
              계산에는{" "}
              <Out href="https://www.sigmaaldrich.com/AW/en/product/aldrich/215066">
                고체 산화갈륨의 밀도 5.88 g/mL
              </Out>
              를 쓰고 지름 18 mm의 평평한 면 전체에 펼쳤습니다. 실제 막의 두께와 성장 속도는 달라집니다.
              처음 묻은 막, 흡착수, 밸브와 벽에서 나온 기체, 이후 유입량은 별도입니다. 같은 지름에 같은 양의
              산화물을 더 만드는 조건은 부피에 관계없이 같은 양의 산소가 필요합니다.
            </p>
            <div className="space">
              <Go href="/fountain/beat/#form" quiet>
                짧은 원통의 단면
              </Go>
            </div>
          </div>
        </div>
      </Part>
      <Part
        tag="03　/　잔류 전하와 저압 기체"
        id="charge"
        title="벽에 얼마가 남아야 할까요?"
        intro="여기부터는 네 코일 회전식의 계산입니다. 금속이 내려가며 드러낸 좁은 띠에 같은 밀도로 양전하가 남았다고 가정합니다. 반대 부호의 전하는 외부 전선과 연결되지 않은 금속 전체에 다시 퍼집니다."
      >
        <Spark />
        <div className="space">
          <Notes title="1　전하량을 전압으로 바꾸는 방법">
            <p>
              안지름 18 mm의 원통에서 벽을 1.06 mm 쓸면 약 60 mm²가 드러납니다. 1 µC/m²가 남으면 총전하는 약
              60 pC입니다. 간격이 일정한 두 평행판과 달리 유리와 금속이 좁은 각도로 만나는 아래쪽에 전기장이
              몰릴 수 있습니다.
            </p>
            <p>
              반구형 바닥, 물러난 액면, 두께 2 mm의 유리와 외부 공기를 작은 삼각형으로 나눕니다. 유리의 상대
              유전율은{" "}
              <Out href="https://www.promal.si/wp-content/uploads/Borosilicate-Glass-Technical-Data.pdf#page=1">
                자료값 4.6
              </Out>
              을 가정합니다. 축을 한 바퀴 돌렸을 때의 부피를 반영해 전위를 풉니다. 금속은 모든 점이 같은
              전위가 되게 묶고 총전하만 −Q로 둡니다.
            </p>
            <p>
              기준에서 24,984개 점을 55,683개로 늘리면 1 µC/m²당 최대 전위차가 14.850 V에서 14.859 V로
              바뀝니다. 계산 영역의 바깥 경계를 85 mm에서 145 mm로 옮기면 0.001 V 이내로 변합니다. 반면 유리
              두께를 2 mm에서 1 mm로 가정하면 15.87 V로 달라집니다.
            </p>
            <p>
              구동을 끈 뒤의 정전기만 비교했습니다. 절연 유리의 표면 전도, 국소적으로 끊긴 전하 자국, 반복
              충전과 방전 중 전하 재분포는 별도로 측정해야 합니다. 반대 극성이면 전자가 출발하는 표면과 방출
              계수도 달라집니다.
            </p>
          </Notes>
          <Notes title="2　압력에 관계없이 필요한 전압의 하한">
            <p>
              자유전자 하나가 움직이며 새 전자를 만드는 비율을 길이당 α로 씁니다. 전기장 E가 클수록 충돌
              직전까지 에너지를 얻지만, 분자 수가 너무 적으면 충돌 자체가 드뭅니다.{" "}
              <Out href="https://iopscience.iop.org/article/10.1088/1361-6595/ac4574/pdf#page=7">
                기체 방전 계수표
              </Out>
              의 근사식은 α = Ap exp(−Bp/E)입니다.
            </p>
            <p>
              길이는 cm, 압력 p는 Torr, 전기장은 V/cm입니다. 질소의 A와 B는 12와 342, 공기는 15와 365입니다.
              E/p가 각각 100~600, 100~800인 구간에 적용합니다. 전자가 지나온 경로에서 α를 더한 값이 ln(1 +
              1/γ)에 닿아야 다음 전자의 공급까지 이어지는 모형입니다.
            </p>
            <p>
              x = Bp/E라 쓰면 α/E = Ax exp(−x)/B입니다. x exp(−x)는 x = 1에서 최대값 1/e를 가집니다. 경로에
              따라 E를 더하면 전위차 V이므로 이 식의 이온화 적분은 AV/(Be)를 넘지 못합니다. 이 관계로 압력을
              고르기 전에 최소 전압을 구할 수 있습니다.
            </p>
            <p>
              각 높이에서 45개 전기장 선을 따라가며 48구간으로 나눕니다. 유효 구간만 더한 수치와 나머지
              부분을 이 식의 최대 이득으로 채운 낙관적 추정을 나란히 계산합니다. 이 하한은 선택한 식에
              한정됩니다. 실제 기체에서 전자의 이전 충돌 이력, 벽 손실, 공기의 전자 포획과 표면 섬광에는
              다른 설명이 필요합니다.
            </p>
          </Notes>
          <Notes title="3　작은 섬광과 방을 밝히는 조명의 차이">
            <p>
              저장 에너지는 띠의 각 전하에 그 지점과 금속 사이의 전위차를 곱해 모두 더한 값의 절반입니다. 한
              번에 다 소모한다고 가정해도 1.06 mm, 30 µC/m²에서는 약 0.32 µJ입니다. 9초마다 한 번이면 평균
              약 36 nW입니다.
            </p>
            <p>
              <Out href="https://www.bipm.org/en/committees/cg/cgpm/26-2018/resolution-1">
                사람의 눈에 가장 유리한 683 lm/W
              </Out>
              를 적용한 상한도 약 25 µlm입니다. 짧은 빛이 어두운 곳에서 보일 가능성은 광자의 수와 시간
              분포를 재서 따로 판단합니다. 이 값은 단일 충전 가정의 결과라서 충전이 연속으로 반복되는
              경우에는 횟수와 각각의 에너지를 다시 재야 합니다.
            </p>
          </Notes>
          <div className="space">
            <Go href="/fountain/atmosphere/#generation">1기압 네온과 헬륨의 전자 추적</Go>
          </div>
          <Plans>
            <Plan file="track-floor.csv">기체·방출 계수별 전압 하한</Plan>
            <Plan file="track.csv">전기장 선 135개의 좌표와 전위</Plan>
            <Plan file="track-mesh.csv">격자 변화 검사</Plan>
            <Plan file="track-tests.csv">벽과 경계·적분 민감도</Plan>
          </Plans>
        </div>
      </Part>

      <Part
        tag="04　/　시험실에서 확인할 신호"
        id="test"
        title="전류를 끄고도 접촉선이 움직이는 시간"
        intro="기준 계산에서 구동은 3초에 끝납니다. ⅛초 간격으로 뽑은 표본에서는 3.375초에 접촉선이 처음 내려옵니다. 실제 전류와 카메라를 같은 시계로 기록해 이 구간을 다시 찾습니다."
        dark
      >
        <div className="pair">
          <div className="stack">
            <Plate
              name="column-macro-0"
              alt="낮은 속도에서 희게 비치는 주위 조명"
              caption="밝은 방의 반사 기록과 암실의 자체 발광 기록은 분리합니다. 노출과 센서 감도는 고정합니다."
            />
            <h3>유리 밖에서 전하를 읽습니다</h3>
            <p>
              금속이 지나간 높이에 센서를 대면 유리 너머 전하의 변화가 보입니다. 기준 계산은 띠 위아래로 1
              mm씩 더 넓은 접지 전극을 둡니다. 유리벽에 30 µC/m²가 남으면 센서에서 약 108 pC를 예상합니다.
            </p>
            <p>
              실제 제작에서는 자기장 때문에 전류가 한 바퀴 돌지 않도록 전극을 끊고, 대칭 위치에 참조 전극을
              둡니다. 센서를 더하면 원래 전기장도 바뀝니다. 센서 유무를 교차하고, 알려진 전하로 계측 감도를
              교정합니다. 닫힌 고리를 가정한 계산값을 측정기의 변환 계수로 쓰지 않습니다.
            </p>
          </div>
          <div>
            <Step n="1" title="금속이 없어도 나타나는 신호부터 뺍니다">
              <p>
                같은 구동 파형에서 빈 용기, 움직이지 않는 금속, 광학 입구를 가린 검출기로 잡음을 잽니다.
                코일을 끈 순간의 전류와 전기 잡음이 바탕 수준으로 돌아온 뒤만 비교합니다.
              </p>
            </Step>
            <Step n="2" title="반사와 접촉선의 움직임을 나눕니다">
              <p>
                보조 조명 아래에서 중앙 높이와 접촉선 위치를 따로 기록합니다. 중앙만 흔들리는 조건과 벽에서
                실제로 떨어지는 조건을 나눕니다. 회전 방향을 뒤집어도 같은 높이에서 반응하는지 봅니다.
              </p>
            </Step>
            <Step n="3" title="한 번에 표면 하나만 바꿉니다">
              <p>
                같은 합금·기체·온도에서 유리, Teflon AF, FEP와 PTFE의 후퇴각과 잔류 전하를 따로 잽니다.
                산소에 노출된 시료는 다음 조건에 재사용하지 않습니다. 자국이 남는 면적과 처음 및 마지막
                주기의 이동 폭을 함께 기록합니다.
              </p>
            </Step>
            <Step n="4" title="빛이 나온 위치와 시각을 맞춥니다">
              <p>
                보조 조명을 끈 반복 시험에서 벽 가까이의 광신호와 전하 감소가 겹치는지 봅니다. 검출기를
                가리면 사라지는지, 기체를 바꾸면 방출 스펙트럼이 바뀌는지 확인합니다. 움직임이 멎거나 전류가
                남은 구간만 보이면 판정을 보류합니다.
              </p>
            </Step>
            <Step n="5" title="성공의 종류를 구분합니다">
              <p>
                주변 조명이 있어야 보이면 반사형, 전하를 감지해 외부 광원을 켜면 전하 감응형입니다. 기체의
                자체 발광은 별도 전원으로 빛을 보태지 않은 암실 결과로만 판정합니다.
              </p>
            </Step>
          </div>
        </div>
      </Part>
      <Part
        tag="05　/　용기와 품질 관리"
        id="qc"
        title="어디까지 직접 만들 수 있을까요?"
        intro="사용자가 직접 제작하는 것은 받침과 고정 코일, 제어와 측정입니다. 감압, 봉입과 방호 검증은 조건을 갖춘 시험실에 제한합니다. 필요한 자료가 빠진 유리관을 실내 조명으로 상시 운전하지 않습니다."
      >
        <div className="pair">
          <div className="stack">
            <div className="portraitStudy">
              <img
                src={view("column-wall")}
                alt="외장을 걷어낸 원통 유리, 상부 밸브와 옆관, 아래 고정 코일"
              />
            </div>
            <p className="small">
              상단에서 뒤로 뻗은 관과 밸브까지 외장 안에 들어갑니다. 밸브에 힘을 실어 지지하지 않습니다.
              실제 밀봉 구조는 제조사 치수와 시험 성적이 우선입니다.
            </p>
            <h3>표본을 사면 단계를 건너뛸 수 있나요?</h3>
            <p>
              <Out href="https://smart-elements.com/shop/liquid-gallium-metal-under-vacuum-does-not-stick/">
                진공에 봉입한 순수 갈륨 표본
              </Out>
              은 특수 처리한 유리에서 녹은 금속이 구슬처럼 합쳐진다고 설명합니다. 흥미로운 비교 사례입니다.
              상온 액체합금의 동작, 기체 조성, 반복 구동과 내파 방호를 입증한 제품은 아닙니다.
            </p>
            <p>
              <Out href="https://www.sigmaaldrich.com/JP/en/product/aldrich/gf98079777">
                Ga–In–Sn 합금의 물질 정보
              </Out>
              에는 금속 부식 위험 H290이 표시됩니다. 수은을 배제해도 합금, 주위 금속, 밀봉 재료의 상용성과
              누출 때의 회수·폐기를 검토해야 합니다.
            </p>
          </div>
          <div>
            <Step n="A" title="발주 전에는 제조사 자료부터">
              <p>
                본체·밸브·씰·옆관을 포함한 조립 상태에서 안팎 양방향의 허용 차압과 온도, 사용 시간, 개폐와
                열 주기, 도면 공차를 확인합니다. 몸통만의 성적서나 밸브의 명칭으로 승인하지 않습니다. 같은
                로트의 재질, 내면 처리 이력과 손상 이력도 남깁니다.
              </p>
            </Step>
            <Plans>
              <Plan file="vessel.pdf">발주 전 검토표 A4</Plan>
              <Plan file="surface-log.pdf">시험 시설용 기록지 A4</Plan>
            </Plans>
            <Step n="B" title="유리 가공이 있었다면 다시 검사">
              <p>
                공장 출하 상태의 검증을 유지하려면 몸통에 구멍을 뚫거나 절단·재가열하지 않습니다. 봉입 때
                가열했다면 가공 후의 재질별 어닐링 기록, 잔류 응력과 치수 검사, 최종 용기의 정격 근거가 다시
                필요합니다.
              </p>
              <p>
                <Out href="https://store.astm.org/c0148-17r22.html">ASTM C148</Out>은 유리 용기의 어닐링
                상태를 편광으로 평가합니다. 광학 판독은 두께와 조성의 영향도 받습니다. 가정에서 편광판으로
                무늬가 안 보인다는 관찰은 내파 안전 판정이 될 수 없습니다.
              </p>
            </Step>
            <Step n="C" title="샘과 산화는 따로 검사">
              <p>
                조립 후 누설 시험의 추적 기체, 차압, 온도, 검출 한계와 측정값을 기록합니다.{" "}
                <Out href="https://www.leybold.com/en-uk/knowledge/vacuum-fundamentals/leak-detection/definition-and-measurement-of-vacuum-leaks">
                  헬륨 표준 누설률
                </Out>
                은 공기 유입량과 그대로 같지 않습니다. 압력이 오르는 원인에는 표면에서 나오는 기체도
                있습니다. 산소와 수분, 초기 피막까지 확인합니다.
              </p>
            </Step>
            <Step n="D" title="깨져도 사람에게 닿지 않도록">
              <p>
                수직 지지와 전도 방지, 파편을 가두는 방호물, 금속을 받는 이차 용기와 전기 차단 장치를 별도로
                평가합니다.{" "}
                <Out href="https://ehrs.upenn.edu/health-safety/lab-safety/chemical-hygiene-plan/standard-operating-procedures/sop-pressure-and-0">
                  펜실베이니아대 지침
                </Out>
                과{" "}
                <Out href="https://www.drs.illinois.edu/Page/SafetyLibrary/VacuumSafety">
                  일리노이대 지침
                </Out>
                처럼 사용 전 흠집과 균열을 살피고 맞는 방호 설비를 씁니다. 외관용 덮개와 일반 투명판에는
                방호 성능을 부여하지 않습니다.
              </p>
            </Step>
            <Step n="E" title="중지 조건">
              <p>
                정격·방호·이력 중 하나라도 빠지면 감압하지 않습니다. 흠집, 충격, 누출, 압력 변화, 비정상
                가열, 제어기 고장이 있으면 재가동을 중단합니다. 정상 운전과 고장 상태의 발열·장기 누설·낙하
                검증 전에는 무인 운전을 허용하지 않습니다.
              </p>
            </Step>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/", "회전하는 액면", "속도·접촉선·외장 비교"],
          ["/fountain/test/", "첫 제작", "원통 없이 힘만 검증"],
          ["/build/#price", "국내 구매비", "용기·합금·시험을 나누어 보기"],
        ]}
      />
    </>
  )
}
