import { Lead, Part, Plate, Out, Notes, Go, End, Plans, Plan, Step } from "../../ui"
import { repo } from "../../paths"
import { Pressure, Oxygen } from "./pressure"
import { Generation } from "./generation"
import { Validation } from "./validation"
import { Meter, Tolerance } from "./meter"
import { Lines } from "./lines"
import "../water.css"
import "./air.css"

export const metadata = { title: "1기압에 가까운 네온 원통 · 압력과 접촉 대전" }
const src = repo + "/tree/main/workshop/"
export default function Atmosphere() {
  return (
    <>
      <Lead
        tag="02 G　/　세로 원통 · 다른 봉입 조건"
        title={
          <>
            원통 안을
            <br />
            1기압으로 맞추면
          </>
        }
        aside={<Plate priority name="column-macro-0" alt="원통 안 은빛 액면이 투명한 벽에 닿는 가장자리" />}
        trail={[
          ["pressure", "압력과 산화"],
          ["generation", "전자 증폭"],
          ["check", "실측과 대조"],
          ["sensor", "전하 읽기"],
          ["spectra", "빛의 정체"],
          ["decision", "진행 조건"],
        ]}
      >
        <p>
          코일은 공기 중에 둡니다. 금속을 움직이는 힘은 안팎의 압력 차에서 오지 않습니다. 원통 안을 건조한
          네온으로 채워 처음의 큰 차압을 없애면, 금속이 스친 자리에서 전자가 충분히 늘어날까요?
        </p>
        <div className="actions">
          <Go href="#generation">헬륨과 네온 비교</Go>
          <Go quiet href="/fountain/light/#qc">
            유리 검사 기준
          </Go>
        </div>
      </Lead>
      <Part
        tag="01　/　압력 차와 산소량"
        id="pressure"
        title="처음 안팎이 같아도 압력은 달라집니다"
        intro="4 Torr는 표준 대기압의 약 0.53%입니다. 밖에서 안으로 100.79 kPa가 누릅니다. 봉입할 때 내부를 760 Torr로 맞추면 이 차이를 0에서 시작할 수 있습니다. 그래도 보관 중의 변화는 남습니다."
      >
        <Pressure />
        <div className="pair space">
          <div className="stack">
            <h3>틈이 없어도 기체가 유리 속을 지납니다</h3>
            <p>
              25 °C에서 5년이 지나면 7740 유리 원통의 내부 압력은 헬륨에서 약 14 kPa, 네온에서 약 14 Pa
              줄어듭니다. 네온의 경우 이 기간에 사라진 양의 대부분이 유리 안에 있습니다. 밸브나 마개로 새는
              양은 이 계산에 들어 있지 않습니다.
            </p>
            <p>
              처음 상태로 되돌린 뒤 온도를 40 °C로 올려 보세요. 부피가 일정하면 기체가 데워져 이번에는
              밖으로 약 5.1 kPa 밉니다. 유리의 최소 두께, 끝 모양과 마개를 포함해 두 방향 모두 허용하는지
              확인해야 합니다.
            </p>
            <Notes title="유리 데이터와 계산 조건">
              <p>
                <Out href="https://s3df.slac.stanford.edu/data/fermi/acd/internal/pmts/ACD_PMT_helium.pdf#page=2">
                  SLAC의 광전자증배관 검토 자료 2~3쪽
                </Out>
                에 나온 투과율과 확산계수를 사용했습니다. 작은 투과율은 높은 온도의 자료에서 추정한 값이고,
                네온의 용해도는 헬륨의 절반으로 놓았습니다. 7740과 7052·7056은 유리 조성에 붙은 번호입니다.
                판매 중인 원통의 조성은 공급사에서 확인해야 합니다.
              </p>
              <p>
                안지름 18 mm, 바깥지름 22 mm의 직선부만 잘라 옆벽을 128겹으로 나눕니다. 처음에는 유리와
                외부에 해당 기체가 없다고 둡니다. 내부 기체가 벽으로 녹아들고 바깥쪽으로 퍼지는 양을 층마다
                맞춥니다. 32·64겹 계산과의 차이는 아래 표에서 확인할 수 있습니다. 바닥, 목, 빈틈과 공기
                유입은 별도로 다뤄야 합니다.
              </p>
              <p>
                보관 중 온도는 25 °C로 고정합니다. 마지막 온도만 순간적으로 바꾼 뒤{" "}
                <Out href="https://www.grc.nasa.gov/WWW/K-12/Numbers/Math/Mathematical_Thinking_ppc/ideal_gases_under_constant.htm">
                  일정한 부피에서의 기체 법칙
                </Out>
                을 적용합니다. 외부 기압에서 내부 압력을 뺀 값이 차압입니다. 시간축에서 처음 여섯 구간은
                간격이 서로 다릅니다.
              </p>
            </Notes>
            <Plans>
              <Plan file="he-pressure.csv">기체 보존과 격자 대조</Plan>
              <Plan file="vessel.pdf">발주 전 검토표 A4</Plan>
            </Plans>
          </div>
          <div>
            <Oxygen />
            <div className="space">
              <Go quiet href="/fountain/light/#oxygen">
                합금의 산화 예산
              </Go>
            </div>
          </div>
        </div>
      </Part>
      <Part
        dark
        tag="02　/　유리벽에서 생기는 전기장"
        id="generation"
        title="빛나려면 금속이 물러난 자리에 전하가 남아야 합니다"
        intro="여기부터는 새 원통, 25 °C, 760 Torr입니다. 위의 보관 시간과 온도는 적용하지 않습니다. 먼저 네 코일이 금속을 돌려서 유리벽에 1.06 mm의 띠를 적셨다가 드러낸다고 가정합니다. 실제로 이만큼 움직일지가 첫 관문입니다."
      >
        <div className="pair">
          <div className="stack">
            <h3>전자 한 개의 다음 세대</h3>
            <p>
              서로 떨어진 유리와 금속이 반대 전하를 띠면 전기장이 생깁니다. 음전하 쪽을 떠난 전자가 빨라져
              기체 원자에서 전자를 떼어 냅니다. 이렇게 전자를 잃은 양이온이 되돌아와 표면에서 다시 전자를
              꺼낼 수 있습니다.
            </p>
            <p>
              돌아오는 양전하 한 개당 표면에서 나오는 평균 전자 수를 γ라고 씁니다. 1%는 100개당 한 개라는
              시험 가정입니다. 금속과 유리 중 어느 쪽에서 전자가 나오는지도 바뀝니다.
            </p>
          </div>
          <div className="stack">
            <h3>유리 띠에 전하가 얼마나 남을까</h3>
            <p>
              전하 밀도는 면적으로 나눈 전하량입니다. 1 µC/m²는 1 m²에 100만분의 1쿨롬이 쌓였다는 뜻입니다.{" "}
              <Out href="https://www.nature.com/articles/ncomms9376#Fig4">불소수지 FEP와 합금</Out>의 133.24
              µC/m²는 건조한 아르곤에서 나온 값입니다. 지금 쓸 유리는 따로 측정해야 합니다.
            </p>
            <p>
              <Out href="https://iopscience.iop.org/article/10.1088/0022-3727/23/8/014">
                금속과 석영 유리·소다 유리의 비교
              </Out>
              에서는 유리의 종류에 따라 부호도 달랐습니다. 양쪽 가능성을 놓고 계산합니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Generation />
        </div>
        <div className="space">
          <Notes title="네온 2.08배와 헬륨 0.78배는 어떻게 구했나요?">
            <p>
              양전하 58 µC/m²가 유리에 고르게 남은 예를 봅니다. 금속 가장자리의 모양을 고정하면 네온은 약
              3.89배, 헬륨은 약 1.33배입니다. 전기장이 액체를 당기는 압력까지 반영하면 같은 회전 속도에서
              접점이 약 81 µm 올라와 드러난 폭은 약 0.98 mm로 줄어듭니다. 두 기체의 결과는 각각 약 2.08배와
              0.78배로 바뀝니다.
            </p>
            <p>
              전자 하나를 보낸 자리와 양이온이 돌아오는 구역을 함께 적은 표를 K라고 부릅니다. 각 구역에서
              시작한 전자 수에 이 표를 적용해 귀환량을 얻고 γ를 곱하면 다음 세대의 구역별 전자 수가 됩니다.
              분포가 일정한 모양으로 자리 잡을 때 세대마다 곱해지는 수가 γ × ρ(K)입니다. ρ는 행렬의 고윳값
              중 절댓값이 가장 큰 값입니다.
            </p>
            <p>
              표면의 방출률은 위치마다 같고, 전기장은 아직 전자가 적은 처음 상태라고 둡니다.{" "}
              <Out href="https://iopscience.iop.org/article/10.1088/1361-6463/ae4993">
                헬륨·네온 고주파 방전의 방출률 연구
              </Out>
              처럼 기체와 실제 전극 표면을 함께 봐야 합니다. 합금 산화막과 이 유리에서 이온이 얼마나 많은
              전자를 방출시키는지, 최초 전자가 있는지, 전하가 언제 빠지는지는 실험으로 판별합니다.
            </p>
          </Notes>
          <Notes title="분리된 전하가 내놓을 수 있는 빛은 얼마나 될까요?">
            <p>
              위 예에서 유리의 전하량은 약 3.21 nC이고 금속 기준 가장 큰 전위차는 약 797 V입니다. 전위는
              위치마다 다릅니다. 전기장에 저장된 에너지를 전체 공간에 걸쳐 합하면 약 1.04 µJ입니다. 9초에 한
              번 이 에너지만 쓴다면 평균 전력은 약 0.12 µW입니다.
            </p>
            <p>
              사람 눈이 밝을 때 가장 민감한 파장으로 전부 바꾸는 한계를{" "}
              <Out href="https://www.bipm.org/en/si-base-units/candela">국제도량형국의 환산값 683 lm/W</Out>
              로 계산해도 평균 약 79 µlm입니다. 1 lm의 1만분의 1보다 작습니다. 짧은 섬광의 순간 밝기나 실제
              네온의 색을 알려 주는 값은 아닙니다. 여러 번 대전된다면 매번 전하와 에너지를 새로 재야 합니다.
            </p>
          </Notes>
          <Plans>
            <Plan file="he-meniscus.csv">전기력과 액면</Plan>
            <Plan file="he-cases.csv">모든 계산 조건</Plan>
            <Plan file="he-return.csv">양전하 출발·귀환 표</Plan>
            <Plan file="he-events.csv">충돌과 에너지</Plan>
            <Plan file="he-births.bin">발생 지도 48장 · 이진 파일</Plan>
          </Plans>
        </div>
      </Part>
      <Part
        tag="03　/　독립 대조"
        id="check"
        title="실제로 측정한 기체에서도 맞을까요?"
        intro="평평한 전극에서 오래 축적된 실측 자료와 먼저 비교했습니다. 계산과 실험이 어긋나는 정도를 알면 위의 배수 중 무엇을 실험으로 확인해야 할지 정할 수 있습니다."
      >
        <Validation />
      </Part>
      <Part
        dark
        tag="04　/　유리 바깥에서 읽기"
        id="sensor"
        title="센서가 0.1 mm 빗나가면 다른 답이 나옵니다"
        intro="벽 안쪽에 전하가 남으면 바깥의 금속판에도 전하가 유도됩니다. 유리 위아래의 전하를 따로 알아내기 위해 전극 두 개를 놓고 신호를 계산합니다. 여기서는 전기력이 당기기 전의 1.06 mm 띠를 기준으로 합니다."
      >
        <Meter />
        <p className="space heExample">
          유리에 한 부호의 전하만 남아도 두 센서 신호의 부호가 서로 다를 수 있습니다. 금속에는 반대 부호의
          전하가 모입니다. 아래 센서는 이 금속에 더 가깝고, 위 센서는 유리가 만드는 전기장에 더 민감합니다.
        </p>
        <div className="actions">
          <Go href="/fountain/wall/">사진에서 접촉선의 높이 재기</Go>
        </div>
        <div className="space">
          <Notes title="신호를 밀도로 바꾸는 방법과 위치 공차">
            <p>
              1 pC는 1조분의 1쿨롬입니다. 아래쪽 절반에만 1 µC/m²가 있을 때 두 전극에서 읽힐 값을 구합니다.
              위쪽 절반에 대해서도 반복합니다. 이 두 쌍의 값을 각 영역 밀도에 곱해 더하면 두 신호가
              나옵니다. 반대로 밀도를 추정할 때는 두 식을 연립해서 풉니다.
            </p>
            <Tolerance />
            <p>
              전극이 가상의 접지 전위에 고정된 상태의 차분값입니다. 전극 자체가 전기장을 바꾸므로 위쪽 전자
              추적에는 전극을 붙이지 않은 원래 조건을 씁니다. 합금이 움직이며 만드는 신호는 같은 경로에서
              전하가 없는 대조군과 비교해야 합니다.
            </p>
            <p>
              실제 도체가 원통을 한 바퀴 두르면 코일 자기장 때문에 전류가 흐를 수 있습니다. 계산에서 가정한
              닫힌 고리를 감아 구동하지 않습니다. 원주를 끊은 전극과 배선을 포함해 재교정하고, 구동을 끈 뒤
              전류가 사라진 구간부터 확인합니다.
            </p>
          </Notes>
          <Plans>
            <Plan file="pickup.csv">전극과 유리 두께</Plan>
            <Plan file="pickup-shift.csv">위치별 변환 행렬</Plan>
            <Plan file="pickup-precision.csv">위치 오차 7단계</Plan>
            <Plan file="surface-log.pdf">접촉선·전하·빛 기록지</Plan>
          </Plans>
        </div>
      </Part>
      <Part
        tag="05　/　발광 판별"
        id="spectra"
        title="빛깔 한 가지로는 기체를 가릴 수 없습니다"
        intro="파장별로 빛을 펼쳐 놓은 그림을 스펙트럼이라고 합니다. 기체마다 특유의 위치에서 선이 생기지만, 668 nm 부근에서는 네온과 헬륨의 두 선이 불과 0.01245 nm 떨어져 있습니다."
      >
        <Lines />
      </Part>
      <Part
        tag="06　/　지금의 선택"
        id="decision"
        title="네온은 먼저 비교할 후보입니다"
        intro="같은 옆벽에서 헬륨보다 천천히 빠져나오고, 이번 전자 계산에서는 더 쉽게 늘어납니다. 대신 산소량·밀봉·실제 대전량을 모르면 완제품의 비용도 수명도 정할 수 없습니다."
      >
        <div className="pair">
          <div className="stack">
            <Step n="A" title="집에서 확인할 것">
              <p>
                열린 원통과 물로 촬영 각도와 움직임 판독을 먼저 검증합니다. 자기장의 방향과 크기는 합금 대신
                공기 중의 구리 고리로 시험합니다. 어느 시험도 유리 가공이나 감압이 필요하지 않습니다.
              </p>
            </Step>
            <Step n="B" title="시험 설비가 필요한 단계">
              <p>
                공급사가 보증하는 용기와 마개, 가스 취급·환기·파손 차폐를 갖춘 시설에서 합금과 유리의
                접촉선을 잽니다.{" "}
                <Out href="https://www.osha.gov/sites/default/files/publications/OSHA3404LABORATORY-SAFETY-GUIDANCE.pdf#page=26">
                  압축가스 취급 지침
                </Out>
                도 함께 확인합니다. 봉입과 이물 관리까지 포함한 견적을 받아야 저압 방식과 비용을 비교할 수
                있습니다.
              </p>
            </Step>
          </div>
          <div className="stack">
            <Step n="C" title="더 투자할 조건">
              <p>
                금속이 물러난 뒤 깨끗한 유리 띠가 주기마다 다시 생기고, 그 폭과 전하가 교정 오차보다 커야
                합니다. 실제 부호와 분포, 방출률을 넣어 전자 계산을 다시 하고 빛과 전하 감소가 함께
                나타나는지 확인합니다.
              </p>
            </Step>
            <Step n="D" title="장식용 조명으로서의 판단">
              <p>
                미세한 섬광이 검출되어도 실내에 두고 보일지는 별도 문제입니다. 관찰 거리와 배경 밝기를
                기록하고 외부 광원 없이 보이는 횟수와 지속 시간을 잽니다. 반사광으로 보이는 은빛 물결은 그
                자체로 따로 평가합니다.
              </p>
            </Step>
          </div>
        </div>
        <div className="space">
          <Out href={src + "README.md"}>모형과 계산을 다시 실행하는 방법</Out>
        </div>
      </Part>
      <End
        paths={[
          ["/fountain/light/", "저압 후보와 비교", "산소량과 용기 검사"],
          ["/fountain/", "원통의 구동", "액면이 움직이는 범위"],
          ["/fountain/swing/", "구리 고리 시험", "합금과 진공 없이 시작"],
        ]}
      />
    </>
  )
}
