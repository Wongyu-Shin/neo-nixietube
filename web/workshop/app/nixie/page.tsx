import { Lead, Part, Notes, Plate, End, Plan, Plans, Out, Go, Figures, Step } from "../ui"
import { Rack } from "./rack"
import { Occlusion } from "./occlusion"
import { Read } from "./read"

export const metadata = { title: "집에서 겹치는 숫자 열 장" }
export default function Nixie() {
  return (
    <>
      <Lead
        tag="01　/　적층 닉시관"
        title={
          <>
            두 장으로 시작해
            <br />한 자리를 만듭니다
          </>
        }
        aside={<Plate name="bank-glass" alt="유리 위에 놓인 열 개의 숫자와 아홉 개의 아래 단자" priority />}
        trail={[
          ["layers", "조립해 보기"],
          ["choice", "재료와 구조"],
          ["sight", "시야 계산"],
          ["read", "읽기 시험"],
          ["gas", "방전과 테두리"],
        ]}
      >
        <p>
          닉시관의 숫자는 서로 다른 깊이에 놓인 금속선입니다. 한 숫자를 음극으로 고르면 그 선을 둘러싼
          기체가 빛납니다. 첫 작업은 <strong>선을 굽히고, 겹치고, 닿는 곳을 찾는 것</strong>입니다.
        </p>
        <div className="actions">
          <Go href="/nixie/bend/">실물 크기 도안</Go>
          <Go href="/nixie/gas/" quiet>
            방전 조건
          </Go>
        </div>
      </Lead>
      <Part
        id="layers"
        tag="01　/　조립"
        title="6은 위로, 9는 아래로"
        intro="보통은 가는 선에 단자를 따로 붙입니다. 여기서는 숫자를 만든 선을 받침 뒤로 세 번 왕복시키며 길게 빼냅니다. 양쪽에서 받친 두 숫자는 같은 자리에서 서로 다른 깊이에 놓입니다."
      >
        <Rack />
        <div className="pair space">
          <div>
            <h3>집에서 끝낼 수 있는 부분</h3>
            <p>
              도면을 실제 크기로 인쇄합니다. 지름 3 mm 핀에 0.4 mm 선을 감아 모양을 만들고, 가공하지 않은
              현미경 슬라이드 사이에 눕힙니다. 숫자와 단자가 한 가닥이라 개별 절단기나 점용접기가 필요
              없습니다.
            </p>
            <p>
              6과 9를 맞춘 뒤 8을 위에 올립니다. 이어서 4, 0, 5, 1, 2, 7, 3을 한 장씩 더하면 열 장입니다. 선
              전체 길이는 약 2.24 m입니다.
            </p>
          </div>
          <div>
            <h3>어디까지 확인했나</h3>
            <p>
              3D 부품 파일을 다시 열어 세 장은 36쌍, 열 장은 253쌍의 겹침을 검사했습니다. 빛을 켠 화면은
              목표로 삼은 외관입니다. 실제로 굽힌 선의 평탄도와 기체의 발광은 아래 시험에서 확인할
              대상입니다.
            </p>
            <p className="note">
              <b>유리판은 위치를 맞추는 받침입니다.</b> 위아래 판을 밀봉하거나 감압하지 마세요. 누른 채로
              들고 움직이면 판과 숫자가 미끄러질 수 있습니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Plans>
            <Plan file="pair.step">두 장 조립체</Plan>
            <Plan file="three.step">8을 얹은 세 장</Plan>
            <Plan file="bank.step">열 장 조립체</Plan>
            <Plan file="bank-gaps.csv">열 장의 선 간격</Plan>
          </Plans>
        </div>
      </Part>
      <Part id="choice" tag="02　/　제작 방식" title="비싼 가공을 줄이는 세 가지 선택">
        <div className="split">
          <Plate
            name="bank-ends"
            alt="한 줄로 빠져나온 서로 다른 숫자의 단자"
            caption="아래쪽 단자는 5.5 mm 간격입니다. 맨 뒤의 6만 위쪽으로 나갑니다."
          />
          <div>
            <Step n="01" title="깎는 대신 굽힐 수 있는 획">
              <p>
                <Out href="https://www.youtube.com/watch?v=v1iEvRrmtfM&t=1149s">polymatt의 절단 과정</Out>
                에는 녹은 금속이 다시 붙는 장면이 있습니다. 여기서는 각 숫자를 끊기지 않는 선으로 그립니다.
                0과 8도 끝을 붙이지 않습니다.
              </p>
            </Step>
            <Step n="02" title="카드 또는 기성 유리로 위치 결정">
              <p>
                <Out href="https://www.youtube.com/watch?v=3xf3A6VSyqA&t=716s">
                  기판을 한꺼번에 맞추는 방식
                </Out>
                에서 얻은 장점은 반복 조립입니다. 종이는 칼로 잘라 고정하고, 유리는 표준 크기 그대로 써서
                별도의 구멍 가공을 없앴습니다.
              </p>
            </Step>
            <Step n="03" title="나머지 숫자를 양극 후보로">
              <p>
                선택하지 않은 선을 전자를 받는 쪽으로 쓰면 별도의 앞망을 생략할 수 있습니다.{" "}
                <Out href="https://patric-sokoll.de/Roehrenmuseum/Datenbank/PDF/Datenblatt%20GI-10%20Version%201%20%5BScan%20von%20Dieter%20Waechter%5D.pdf#page=2">
                  GI-10 자료
                </Out>
                에 선례가 있습니다. 여기서 새로 시험할 점은 어떤 숫자를 먼저 더해야 가림과 방전의 불균형을
                함께 줄이는가입니다.
              </p>
            </Step>
          </div>
        </div>
        <div className="space">
          <Notes title="유리 두께와 처짐을 포함하면 얼마가 남을까?">
            <p>
              두 선의 중심 간 거리는 유리 1.1 mm와 선 0.4 mm를 합한 1.5 mm입니다. 둥근 선의 표면 간격은 1.1
              mm입니다. 유리가 실제로 1.0 mm라면 표면 사이도 1.0 mm에서 시작합니다.
            </p>
            <p>
              유리 끝에서 선이 완전히 고정된다고 두고{" "}
              <Out href="https://www.australwright.com.au/technical-data/alloys/stainless-steel/304-stainless-steel/">
                304 스테인리스
              </Out>
              의 탄성과 무게로 휨과 비틀림을 합쳤습니다. 가장 많이 처지는 숫자는 3으로 약 0.075 mm입니다.
              이웃 선 두 개의 최대 변위를 모두 빼는 보수적인 계산에서 최소 0.870 mm가 남습니다.
            </p>
            <p>
              실제 받침은 무게로 누릅니다. 유리가 들리거나, 둥근 선이 구르거나, 굽힐 때 생긴 비틀림이 남으면
              고정 가정이 깨집니다. 네 모서리의 높이와 선 끝의 틈을 눕힌 상태에서 확인하고, 한 장을 추가할
              때마다 전원이 분리된 상태로 이웃 선끼리 도통하는지 검사합니다.
            </p>
          </Notes>
          <Notes title="왜 선이 빛나는 것이 아닐까?">
            <p>
              선택한 선이 음극이고 다른 선은 양극입니다. 음극을 떠난 전자가 기체 속에서 가속되다가 네온
              원자에 에너지를 줍니다. 들뜬 원자가 낮은 에너지 상태로 돌아오면서 빛을 냅니다. 한편 전자가 더
              큰 에너지를 전달하면 네온에서 전자가 하나 더 떨어져 나와 양이온도 생깁니다.
            </p>
            <p>
              양이온은 반대 방향으로 돌아와 음극에 부딪힙니다. 그때 새 전자를 충분히 꺼내야 처음 방전을
              일으킨 전자가 사라진 뒤에도 방전이 계속됩니다. 금속을 달궈서 숫자를 밝히는 전구와 원리가
              다릅니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="sight"
        dark
        tag="03　/　광학"
        title="뒤에 있는 6은 얼마나 보일까요?"
        intro="숫자의 획을 따라 같은 간격으로 1,536곳을 찍고, 각 점에서 눈까지 가는 직선이 앞의 철선을 스치는지 계산합니다. 앞에 8을 둘 때와 0을 둘 때를 바꿔 보세요."
      >
        <Occlusion />
        <div className="pair space">
          <div>
            <h3>순서만 바꾸는 데는 한계가 있습니다</h3>
            <p>
              전부 같은 폭과 높이의 기본 도안으로 만들면 가로획이 겹칩니다. 가능한 모든 순서에서 정면 기준
              가장 불리한 숫자가 최대한 많이 보이도록 계산해도 그 숫자의 중심선은 5.03%만 보입니다.
            </p>
            <p>
              그래서 숫자별로 폭과 높이를 바꾸고, 일부를 평면 안에서 4°씩 돌렸습니다. 회전한 6과 9의
              가로획은 교차하는 짧은 구간에서만 겹칩니다.
            </p>
          </div>
          <div className="stack">
            <table>
              <thead>
                <tr>
                  <th>구조</th>
                  <th>정면 최저</th>
                  <th>모든 방향 최저</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>같은 크기 · 0부터</td>
                  <td>2.86%</td>
                  <td>0%</td>
                </tr>
                <tr>
                  <td>개별 크기 최적화</td>
                  <td>45.57%</td>
                  <td>44.01%</td>
                </tr>
                <tr>
                  <td>종이 도안 · 회전 제거</td>
                  <td>21.16%</td>
                  <td>21.03%</td>
                </tr>
                <tr>
                  <td>종이 도안 · 회전 적용</td>
                  <td>78.71%</td>
                  <td>67.58%</td>
                </tr>
                <tr className="selected">
                  <td>유리 도안 · 회전 적용</td>
                  <td>77.99%</td>
                  <td>67.19%</td>
                </tr>
              </tbody>
            </table>
            <small>
              좌우 ±12°, 상하 ±6° 안에서 0.5° 간격으로 1,225개 방향을 비교했습니다. 맨 위 네 줄은 층 간격 2
              mm, 마지막 줄은 1.5 mm입니다. 최저값은 숫자별 결과 중 최솟값입니다.
            </small>
          </div>
        </div>
        <div className="space">
          <Notes title="순서 탐색과 실제 제작 오차">
            <p>
              정면에서는 같은 숫자 한 개 앞에 어떤 숫자들이 있는지만 알면 됩니다. 앞선끼리의 순서를 다시
              따질 필요가 없습니다. 앞에 놓은 숫자의 집합 1,024개를 기억하는 동적 계획법으로 3,628,800개
              순서를 포괄했습니다. 이 비교는 획마다 4,096점을 씁니다.
            </p>
            <p>
              너비와 회전까지 함께 바꾸는 단계는 후보 탐색입니다. 핀 간섭을 점검한 뒤 130개 조합을 다시
              평가하고, 최종 도안은 더 촘촘한 각도에서 계산했습니다. 표의 회전 제거 행은 최종 종이 도안의
              크기와 순서를 고정한 채 각도만 없앤 대조군입니다.
            </p>
            <p>
              창 크기는 30 × 40 mm입니다. 화면에서 길이를 잰 값은 가리지 않은 중심선의 비율입니다. 주변
              기체가 내는 빛의 폭이나 눈부심은 이 지표에서 빠집니다. 실제 조립 오차도 살피기 위해 종이
              모형의 각 층을 무작위로 움직인 계산을 함께 제공합니다.
            </p>
            <div className="space">
              <Plans>
                <Plan file="orders.csv">130개 후보 비교</Plan>
                <Plan file="views.csv">종이 시야</Plan>
                <Plan file="bank-views.csv">세 두께의 유리 시야</Plan>
                <Plan file="hand.csv">조립 오차</Plan>
              </Plans>
            </div>
          </Notes>
        </div>
      </Part>
      <Part
        id="read"
        tag="04　/　판독"
        title="보이는 길이와 읽히는 숫자"
        intro="중심선이 길게 보여도 6을 8로 읽으면 표시기로 쓰기 어렵습니다. 먼저 외관 설계의 숫자 열 장으로 연습하고 완성 후 같은 시간으로 비교하세요."
      >
        <Read />
        <p className="small space">
          첫 선별 기준으로 750 ms에서 열 장 중 아홉 장 이상을 제안합니다. 오답을 외운 효과를 줄이려면 다른
          사람도 첫 회를 기록하고 정면과 좌우 시점의 사진 묶음을 따로 시험하세요. 열 장만으로 판독률을
          확정할 수는 없습니다.
        </p>
      </Part>
      <Part
        id="gas"
        tag="05　/　방전"
        title="세 번째 선도 일을 합니다"
        intro="8을 양극 쪽에 더하면 6의 비어 있던 윗부분에서도 전자가 이동할 경로가 생깁니다. 숫자 전체를 빛내기 위해 먼저 살필 곳은 양전하가 가장 적게 돌아오는 부분입니다."
      >
        <div className="split">
          <Plate
            name="three-pilot-6"
            alt="8과 9 뒤에 놓인 6이 빛나는 목표 상태"
            caption="앞에서 8 → 9 → 6. 각 구간에 같은 폭의 빛이 둘러싼 상태를 가정한 외관입니다."
          />
          <div className="stack">
            <h3>양전하가 가장 적게 돌아온 구간</h3>
            <Figures
              items={[
                ["9·6", "0.56"],
                ["0·9·6", "3.33"],
                ["8·9·6", "4.08"],
              ]}
            />
            <p>
              음극 6을 같은 길이로 열두 구간으로 나누고, 구간마다 전자 2,048개씩을 보냈습니다. 각 구간으로
              돌아온 양전하를 2,048로 나눈 값 중 가장 작은 값입니다. 숫자 8을 더하자 가장 약한 구간에도
              전하가 더 많이 돌아왔습니다.
            </p>
            <small>
              네온 6 Torr, 전극 사이 190 V에서의 초기 전자 충돌 계산입니다. 밝기 단위나 회로의 설정
              권장값으로 쓸 수 없습니다.
            </small>
            <p>
              앞에 8이 오면 1,225개 방향 중 6이 가장 많이 가려지는 각도에서 보이는 선의 비율은 92.45%에서
              83.72%로 줄어듭니다. 0을 앞에 두면 91.08%가 남습니다. 읽기와 방전을 함께 비교하려면 세 번째
              판만 바꿉니다.
            </p>
            <Plans>
              <Plan file="three.csv">세 번째 숫자별 시야 비교</Plan>
            </Plans>
            <small>
              extra가 −1이면 두 장만 씁니다. digit은 관찰하는 숫자, min은 남는 선의 최소 비율입니다.
            </small>
            <div>
              <Go href="/nixie/gas/">발광에 필요한 조건 계산</Go>
            </div>
          </div>
        </div>
        <div className="pair center space">
          <Plate name="rim-pilot-3" alt="테두리와 함께 놓인 열 숫자 중 맨 앞의 3이 켜진 목표 외관" />
          <div className="stack">
            <h3>열 장이 되면 양끝에 같은 선을 더합니다</h3>
            <p>
              맨 앞 3의 앞쪽과 맨 뒤 6의 뒤쪽에 전자를 받을 자리가 부족합니다. 같은 선을 두 번 직각으로 굽혀
              만든 테두리 두 장을 서로 반대 방향으로 놓았습니다.
            </p>
            <p>
              네온 6 Torr, 190 V에서 열 숫자의 최소 귀환은 3.79에서 4.82로 약 27% 늘었습니다. 정면에서
              숫자의 중심선을 추가로 가리는 구간은 발견되지 않았습니다. 이 효과가 다른 압력에서도 유지되는지
              확인해 보세요.
            </p>
            <div>
              <Go href="/nixie/gas/#rim">앞뒤 테두리 조립과 비교</Go>
            </div>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/nixie/bend/", "한 가닥 굽히기", "단자부터 첫 핀까지, 실제 크기의 작업 순서"],
          ["/nixie/check/", "사진으로 검사하기", "복원각과 어긋난 부분 찾기"],
          ["/build/", "도구와 예산", "가지고 있는 도구와 새로 살 물건 구분"],
        ]}
      />
    </>
  )
}
