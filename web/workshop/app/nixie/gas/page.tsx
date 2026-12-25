import { Lead, Part, Notes, Figures, Plan, Plans, Plate, Go, End, Step, Out } from "../../ui"
import { number, repo } from "../../paths"
import data from "../../data/neon.json"
import { Guard, Sweep } from "./guard"
import guard from "../../data/guard.json"
import rim from "../../data/rim.json"
import { Compare, Worst } from "./engine"

export const metadata = { title: "어느 숫자부터 빛날까" }
function Repeat() {
  const rows = data.confirm
    .filter((d) => d.digit === 6)
    .sort((a, b) => b.n - a.n || b.tag.localeCompare(a.tag))
  return (
    <div className="gridtable">
      <table className="narrow">
        <thead>
          <tr>
            <th>앞 → 뒤</th>
            <th>격자</th>
            <th>구간당 출발</th>
            <th>최소 귀환</th>
            <th>평균 귀환</th>
            <th>필요한 γ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.tag}>
              <th>{d.tag.includes("896") ? "8 · 9 · 6" : d.tag.includes("096") ? "0 · 9 · 6" : "9 · 6"}</th>
              <td>{d.n === 24576 ? "0.125" : "0.0625"} mm</td>
              <td>{number(d.n / 12, 0)}</td>
              <td>{number(Math.min(...d.back), 2)}</td>
              <td>{number(d.returned, 2)}</td>
              <td>{number(1 / d.rho, 3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export default function Gas() {
  return (
    <>
      <Lead
        tag="01 C　/　네온 방전"
        title={
          <>
            어느 구간에서
            <br />
            빛이 이어질까
          </>
        }
        aside={<Plate name="three-pilot-9" alt="8·9·6을 넣고 가운데 9만 빛낸 목표 외관" priority />}
        trail={[
          ["start", "전압과 빛"],
          ["return", "두 장과 세 장"],
          ["stack", "열 장의 차이"],
          ["rim", "앞뒤 테두리"],
          ["sweep", "전압 비교"],
          ["compare", "반복 계산"],
          ["real", "실물 시험"],
        ]}
      >
        <p>
          네온이 빛나려면 전자가 원자에 에너지를 전해야 합니다. 빛이 계속되려면 사라진 전자만큼 새 전자가
          공급돼야 합니다. 두 조건을 각각 계산해 어떤 선을 한 장 더 넣을지 정합니다.
        </p>
        <div className="actions">
          <Go href="/nixie/bend/">먼저 두 장 만들기</Go>
        </div>
      </Lead>
      <Part id="start" tag="01　/　전자 한 개에서 출발" title="24 V로 시작해서 어디까지 갈 수 있나">
        <div className="split">
          <Plate
            name="pair-pilot-6"
            alt="앞의 9와 뒤의 6, 6 둘레에만 빛이 감긴 외관"
            caption="목표는 6의 끝까지 빛이 이어지는 것입니다. 사진 검사에는 전원을 넣지 않은 조립체를 씁니다."
          />
          <div>
            <Step n="1" title="한 번 빛나는 조건">
              <p>
                음극에서 나온 전자는 더 높은 전위의 선을 향해 가속됩니다. 전자 한 개가 1 V의 전위차를 지나며
                얻는 에너지가 1 eV입니다. 네온이 에너지를 받아 들떴다가 낮은 상태로 내려오면 빛이 나옵니다.
              </p>
            </Step>
            <Step n="2" title="다음 전자를 만드는 조건">
              <p>
                중성 네온에서 전자를 하나 떼어내려면{" "}
                <Out href="https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable1.htm">
                  21.56 eV
                </Out>{" "}
                이상이 필요합니다. 이때 남은 양이온이 음극에 도착하면 표면에서 다시 전자가 나올 수 있습니다.
                이 과정을 세대별로 셉니다.
              </p>
            </Step>
            <Step n="3" title="전압과 압력은 별개입니다">
              <p>
                24 V에서 출발 에너지를 5 eV로 제한하면 한 전자가 쓸 수 있는 에너지는 최대 29 eV입니다. 직접
                충돌로 한 경로에서 연속 두 번 이온화하기에는 모자랍니다. 압력을 낮추면 충돌 사이 거리가
                늘지만 부딪힐 원자 수도 줄어듭니다.
              </p>
            </Step>
          </div>
        </div>
        <p className="note space">
          <b>24 V 자체 점화는 채택하지 않았습니다.</b> 외부 전자 공급, 혼합 기체, 짧은 고전압 기동은 각각
          다른 시험입니다. 전원이 5 V여도 내부에서 승압한다면 전극 사이의 저전압 목표를 달성한 것으로 세지
          않습니다.
        </p>
      </Part>
      <Part
        id="return"
        tag="02　/　전극 하나의 차이"
        title="8을 끼웠을 때 바뀌는 곳"
        intro="6을 음극으로 고르면 9가 전자를 받아들입니다. 그 앞에 8을 넣고 9와 같은 전위로 묶으면 숫자 위쪽에도 가까운 선이 생깁니다. 압력과 전압을 고정한 채 두 결과를 비교하세요."
      >
        <Compare />
        <div className="pair space">
          <div>
            <h3>왼쪽 그림에서 읽는 것</h3>
            <p>
              주황빛 한 칸은 가로와 세로가 0.5 mm인 기체 기둥입니다. 깊이 방향을 합쳐 전자 충돌로 네온
              원자가 3p 상태에 직접 들뜬 횟수를 나타냅니다. 전자를 출발시킨 횟수는 그림마다 6,144번입니다.
              한 번에 밝아지는 정도를 재려면 방출선, 소광, 유리 투과율과 실제 전류까지 필요합니다.
            </p>
          </div>
          <div>
            <h3>표에서 읽는 것</h3>
            <p>
              양전하가 하나 돌아올 때 표면에서 나오는 전자 수의 평균을 γ로 둡니다. 기본값 0.18은 계산을
              비교할 예시입니다. 가장 약한 구간은 같은 수의 전자를 모든 구간에서 출발시켰을 때 양전하가 가장
              적게 돌아오는 곳입니다. 시작한 구간과 다른 곳에 도착할 수 있습니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Notes title="세대당 배수가 1이 되는 값은 어떻게 구하나요?">
            <p>
              선의 노출된 부분을 길이가 같은 열두 구간으로 나눕니다. 출발 구간 a에서 전자 512개를 내보내고,
              충돌로 이어진 전자와 이온까지 따라갑니다. 구간 b에 돌아온 양전하 수를 512로 나눈 값을 표 K의
              a행 b열에 저장합니다.
            </p>
            <p className="formula">다음 세대의 전자 수 벡터 = 이번 세대 × K × γ</p>
            <p>
              매번 같은 표를 곱하면 오래 남는 분포의 배수는 K의 가장 큰 고유값 크기 ρ와 γ의 곱으로
              정해집니다. 그래서 전자 수가 줄지 않기 위해 필요한 최소 γ는 1/ρ입니다. 한 구간에만 전자가
              몰려도 이 기준을 넘을 수 있어 가장 약한 구간을 함께 봅니다.
            </p>
            <p>
              이 식은 막 점화되기 전, 외부에서 정한 전기장이 유지되는 동안을 다룹니다.{" "}
              <Out href="https://iopscience.iop.org/article/10.1088/1361-6463/ae4993">
                네온에서 표면 방출을 측정한 연구
              </Out>
              는 고주파 구동 방식입니다. 그 값을 이 직류 스테인리스 선의 γ로 가져오지 않았습니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="stack"
        tag="03　/　3 → 7 → 2 → 1 → 5 → 0 → 4 → 8 → 9 → 6"
        title="열 장에서는 맨 앞의 3을 봅니다"
        intro="가운데 숫자는 양쪽에 전자를 받는 선이 있습니다. 맨 앞과 맨 뒤는 한쪽에만 있습니다. 나머지 아홉 선을 같은 전위로 둔 계산에서, 24 V를 제외한 네 조건 모두 3의 최소 귀환이 가장 작았습니다."
      >
        <Worst />
      </Part>
      <Part
        id="rim"
        tag="04　/　겹친 숫자의 양끝"
        title="테두리 한 쌍으로 전자를 받을 곳을 늘립니다"
        intro="글자를 가로지르는 망을 만들지 않고, 3 앞에 거꾸로 선 U자 한 장을 둡니다. 같은 모양을 반 바퀴 돌려 6 뒤에도 한 장 둡니다. 파란 선을 껐다 켜며 비교하세요."
      >
        <Guard />
        <div className="space">
          <Notes title="폭이 29.2 mm인 이유">
            <div className="pair">
              <Plate
                name="rim-glass"
                alt="아래로 열린 앞 테두리와 위로 열린 뒤 테두리, 나머지 열 개의 전극"
              />
              <div className="stack">
                <p>
                  테두리를 숫자에 가까이 가져가면 비스듬한 방향에서 겹칩니다. 1,225방향에서 숫자마다 1,536개
                  점을 검사해, 같은 시선과 숫자에서 줄어든 중심선 비율을 비교합니다. 뒤쪽 테두리는 숫자보다
                  멀리 있어서 직접 가리지 않습니다.
                </p>
                <div className="gridtable">
                  <table className="narrow">
                    <thead>
                      <tr>
                        <th>폭 × 반높이</th>
                        <th>정면 손실</th>
                        <th>최대 손실</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rim.scores.map((c) => (
                        <tr key={c.w}>
                          <td>
                            {number(c.w * 2)} × {number(c.h)} mm
                          </td>
                          <td>{number(100 * Math.max(...c.front), 2)}%p</td>
                          <td>{number(100 * c.delta, 2)}%p</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <small>
                  폭은 두 세로선의 중심 사이, 반높이는 표시창 중심에서 가로선까지의 거리입니다. 가장 넓은
                  안에서 12,250개 조합 중 {rim.scores[2].affected}개에 영향이 있고, 전체 최저 가시율은
                  67.19%로 유지됩니다.
                </small>
              </div>
            </div>
          </Notes>
          <Notes title="같은 선 두 개를 뒤집어서 만드는 순서">
            <div className="pair">
              <div>
                <Step n="1" title="두 번만 직각으로">
                  <p>
                    0.4 mm 선의 긴 끝에서 71 mm, 지름 3 mm 핀을 따라 시계 방향 90°, 직선 25.8 mm, 다시 90°,
                    남은 직선 63 mm입니다. 복원 보정 전 길이는 한 가닥 {number(rim.length, 2)} mm입니다.
                  </p>
                </Step>
                <Step n="2" title="뒷면이 먼저입니다">
                  <p>
                    윗줄에 유리 → 뒤 테두리 → 유리 → 6 → 유리를 얹습니다. 아랫줄은 유리 한 장과 선 하나의
                    두께를 더한 높이판을 두 장 깔고, 유리 → 9부터 시작합니다. 숫자는 9부터 3까지 아홉
                    장입니다. 각 선 위에는 유리를 한 장씩 얹습니다.
                  </p>
                </Step>
              </div>
              <div>
                <Step n="3" title="앞 테두리는 3 다음입니다">
                  <p>
                    맨 위 유리에 앞 테두리를 놓고 마지막 유리를 얹습니다. 슬라이드는 윗줄 세 장, 아랫줄 열한
                    장입니다. 1.1 mm 유리로 만든 형상 28개의 {rim.twin.pairs}쌍에서 체적 겹침은 없고 전극
                    사이 최소 간격은 {number(rim.twin.gap)} mm입니다.
                  </p>
                </Step>
                <Step n="4" title="66쌍을 검사합니다">
                  <p>
                    전극을 묶기 전, 전원을 모두 분리한 상태에서 한 가닥씩 다른 모든 가닥과 닿지 않는지
                    확인합니다. 이 모형은 가스를 담거나 감압하는 부품이 아닙니다.
                  </p>
                </Step>
              </div>
            </div>
          </Notes>
          <Plans>
            <Plan file="twin.pdf">앞뒤 테두리 한 장 본</Plan>
            <Plan file="twin.step">열두 전극과 받침</Plan>
            <Plan file="twin-gaps.csv">앞뒤 간격</Plan>
            <Plan file="guard.pdf">앞 테두리만</Plan>
            <Plan file="guard.step">앞만 조립</Plan>
            <Plan file="guard-gaps.csv">앞만 간격</Plan>
          </Plans>
        </div>
      </Part>
      <Part
        id="sweep"
        tag="05　/　표면에 따른 전압 차이"
        title="테두리를 달면 필요한 전압도 내려갈까"
        intro="가장 약한 구간이 좋아지는 효과와 방전 전체가 이어지는 효과를 분리합니다. 출발 전자를 다시 추출해 전압만 바꾸면서 전자가 한 세대에 몇 배로 늘거나 줄어드는지 계산했습니다."
      >
        <Sweep />
        <div className="space">
          <Notes title="두 구조에서 무엇을 같게 맞췄나요?">
            <p>
              테두리를 넣을 때마다 계산 상자 한가운데로 선 전체를 옮기면 같은 숫자의 표면이 격자 위에서 반
              칸 움직일 수 있습니다. 그래서 0.1 mm 격자에서 숫자 열 개의 중심과 계산 경계를 고정하고, 앞이나
              뒤에 선만 추가합니다. 이 비교는 구간당 1,024개, 숫자당 12,288개의 전자로 시작합니다.
            </p>
            <p>
              아래 파일에는 폭을 고른 예비 계산부터 표면과 전압 비교까지 {guard.count}개 조건, 출발 전자{" "}
              {number(guard.total, 0)}개가 들어 있습니다. 같은 표본 규칙의 세 구조는 aligned, matchWide,
              duo입니다. 전압을 따로 바꾼 반복은 plainV와 twinV입니다.
            </p>
          </Notes>
          <Plans>
            <Plan file="guard.csv">테두리와 전압 전 조건</Plan>
            <Plan file="guard-kernel.csv">구간별 귀환 행렬</Plan>
          </Plans>
        </div>
      </Part>
      <Part
        id="compare"
        tag="06　/　어떤 결과를 믿을까"
        title="표본과 격자를 바꿔 다시 계산했습니다"
        intro="음극 6, 네온 6 Torr, 전위차 190 V의 별도 반복입니다. 더 많이 추적한 계산과 더 가늘게 나눈 계산에서 모두 8을 더한 조합의 최소 귀환이 가장 컸습니다."
      >
        <Repeat />
        <p className="note space">
          위 조절판은 빠른 비교용 표본입니다. 이 표는 난수와 격자를 바꾼 독립 표본이라 수치가 조금 다릅니다.
          두 장에서 6과 9 중 어느 쪽이 항상 더 약한지는 이 자료로 정할 수 없습니다.
        </p>
        <div className="space">
          <Notes title="전기장, 기체, 시간 제한과 재현 방법">
            <p>
              32 × 40 mm 창을 두께 12 mm로 잡고, 열 장에서는 24 mm로 키웠습니다. 선의 지름은 0.4 mm, 층
              간격은 1.5 mm입니다. 도체 표면의 전위를 고정하고 바깥 면에서 수직 전기장을 0으로 놓아 라플라스
              방정식을 풉니다. 상자를 벗어난 입자는 잃은 것으로 셉니다.
            </p>
            <p>
              293.15 K 네온과{" "}
              <Out href="https://github.com/UTA-NURES/PyGasMix/tree/5f056fe099fba1c25ba22d2aa8f88a93992c0231">
                PyGasMix
              </Out>
              의 충돌 단면적을 사용합니다. 에너지 척도 0.5 eV, 상한 5 eV의 전자를 표면 법선 기준 코사인
              분포로 출발시킵니다. 각 전자는 부딪힐 때까지 이동하고, 이온화로 나온 전자도 같은 방식으로
              추적합니다. 이온은 전기장을 따라 이동한다고 두었습니다.
            </p>
            <p>
              두 직선의 해석해와 수치 전기장으로 구한 단위 길이당 전하를 대조했습니다. 0.125 mm 격자는
              −10.39%, 0.0625 mm는 −2.43%, 0.03125 mm는 +0.032% 차이가 났습니다. 이 검사는 기체의 충돌
              확률이나 재료의 정확도를 보증하지 않습니다.
            </p>
            <p>
              기본 시간 제한은 전자당 약 843 ns입니다. 전체 {data.count}건에서 시간 초과 전자 수는 출발 수
              대비 최대 {number(data.limits[0] * 100, 3)}%였습니다. 이온화에 충분한 에너지가 남은 채 중단된
              비율도 CSV에 적었습니다. ρ의 범위는 출발 전자 묶음을 구간별로 160번 재표집한 2.5·97.5
              백분위입니다.
            </p>
            <p>
              <Out href={repo + "/tree/main/workshop"}>재현 절차와 코드</Out>에 격자 생성, 힘 방향, 충돌표
              출처와 파일 형식을 함께 적었습니다.
            </p>
          </Notes>
          <Plans>
            <Plan file="neon.csv">전체 조건과 재표집 범위</Plan>
            <Plan file="neon-kernel.csv">구간 간 귀환 수</Plan>
            <Plan file="neon-map.bin">들뜸 분포 168장</Plan>
          </Plans>
        </div>
      </Part>
      <Part
        id="real"
        dark
        tag="07　/　실물로 확인하는 순서"
        title="같은 용기에서 숫자만 교체합니다"
        intro="매번 유리를 새로 봉합하면 유출, 압력, 표면 오염 중 무엇이 달라졌는지 알기 어렵습니다. 먼저 재사용할 수 있는 압력 용기에서 직접 만든 전극만 바꾸는 시험이 적합합니다."
      >
        <div className="split">
          <div className="stack">
            <Plate name="bank-ends" alt="아랫줄에서 각 숫자의 선 끝을 따로 잡을 수 있는 구조" />
            <Plate name="pair-wide" alt="두 전극과 위아래 유리판만으로 구성한 첫 모형" />
          </div>
          <div>
            <Step n="1" title="집에서 조립하고 선별">
              <p>
                손으로 만든 9·6과 8·9·6을 먼저 비교합니다. 모든 단자의 연속성과 서로 절연돼야 하는 쌍을
                무전원에서 검사합니다. 어긋난 각도, 처짐과 선 접촉을 사진으로 남깁니다. 열 장은 절연 확인이
                45쌍입니다.
              </p>
            </Step>
            <Step n="2" title="반복해서 여는 시험용 용기">
              <p>
                <Out href="https://www.daliborfarny.com/test-tube/">Farny의 시험관</Out>과{" "}
                <Out href="https://www.wrightindustries.com.au/projects/open-nixie-project/notes/test-tubes">
                  Open Nixie의 기록
                </Out>
                처럼 시험부를 재사용하면 관을 봉합하기 전에 빛을 확인할 수 있습니다. 숫자 전극 제작과 진공
                장비가 맡는 일을 이 단계에서 나눕니다.
              </p>
            </Step>
            <Step n="3" title="한 변수를 바꿀 때마다 기준으로 복귀">
              <p>
                승인된 설비의 담당자와 함께 두 장 → 세 장 → 두 장으로 돌아옵니다. 같은 가스·압력·표면
                상태에서 켜질 때와 꺼질 때 전압, 전류, 열두 구간의 밝기, 선택하지 않은 선의 잔광을
                기록합니다. 마지막 두 장이 처음과 다르면 표면 변화부터 조사합니다.
              </p>
            </Step>
            <Step n="4" title="실측으로 모델을 반박">
              <p>
                두 장의 관측 점화 지점에서 1/ρ를 구해 그 조건에서의 유효 γ로 잡습니다. 이 값을 바꾸지 않고
                세 장과 열 장의 점화 순서를 예측합니다. 순서가 어긋나면 표면 편차, 전기장을 바꾼 공간전하,
                준안정 원자와 광자 효과를 따로 검사합니다.
              </p>
            </Step>
          </div>
        </div>
        <p className="note space">
          <b>가정용 제작 도안은 전극 지지에 한정했습니다.</b> 시험 설비에는 등급을 확인한 투명 진공 경계,
          파손 방호, 덮개 연동 차단, 전류 제한, 잔류전압 확인이 필요합니다. 집에서 유리 슬라이드를
          감압하거나 개방된 고전압을 다루지 마세요.{" "}
          <Out href="https://ehs.cornell.edu/research-safety/chemical-safety/laboratory-safety-manual/chapter-16-physical-hazards/1612-glass">
            유리 감압 안전
          </Out>{" "}
          ·{" "}
          <Out href="https://www.drs.illinois.edu/Page/SafetyLibrary/ElectricalSafetyInTheResearchLaboratory">
            전기 실험 안전
          </Out>
        </p>
      </Part>
      <End
        paths={[
          ["/nixie/", "열 장의 구조", "다른 각도와 층 순서로 보기"],
          ["/nixie/check/", "사진 검사", "실제로 만든 선과 비교"],
          ["/matrix/", "점으로 확장", "숫자 대신 64칸을 골라 켜기"],
        ]}
      />
    </>
  )
}
