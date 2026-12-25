import { Bench, Waist } from "./bench"
import { Lead, Part, Plate, Plan, Plans, End, Notes, Step, Go, Out } from "../../ui"
export const metadata = { title: "철선 굽힘 도안과 조립" }
export default function Bend() {
  return (
    <>
      <Lead
        tag="01 A　/　작업 도안"
        title={
          <>
            작은 핀으로
            <br />
            숫자 굽히기
          </>
        }
        aside={<Plate name="jig-form-5" alt="인쇄한 본에 나무 핀을 꽂아 숫자 5를 굽힌 모습" priority />}
        trail={[
          ["kit", "준비"],
          ["bend", "핀별 작업표"],
          ["waist", "8 누르기"],
          ["stack", "유리 받침"],
          ["cards", "종이 모형"],
        ]}
      >
        <p>
          처음에는 선 두 가닥과 유리 네 장이면 됩니다. <strong>전기를 연결하지 않고</strong> 구부리는 손과
          선의 움직임을 먼저 맞춥니다.
        </p>
        <div className="actions">
          <Go href="/build/#price">재료비 계산</Go>
        </div>
      </Lead>
      <Part
        tag="01　/　준비"
        id="kit"
        title="50 mm부터 확인합니다"
        intro="유리 받침용 본은 숫자 자체가 단자까지 이어집니다. 가정용 인쇄에서 자동 축소가 켜져 있으면 선의 시작점부터 달라집니다."
      >
        <Plans>
          <Plan file="pair.pdf">6과 9 · 첫 장</Plan>
          <Plan file="photo.pdf">복원각과 사진 검사</Plan>
          <Plan file="add-1.pdf">8 → 4 → 0 → 5</Plan>
          <Plan file="add-2.pdf">1 → 2 → 7 → 3</Plan>
          <Plan file="align.pdf">8의 허리와 단자</Plan>
        </Plans>
        <div className="pair space">
          <div>
            <Step n="01" title="도구와 작업면">
              <p>
                0.4 mm 연질 선, 지름 3 mm의 매끈한 핀, 끝이 둥근 1.5 mm 누름봉, 긴 자, 평집게, 선재용
                절단기와 보안경을 준비합니다. 유리 받침의 6과 9는 핀 아홉 개, 열 숫자는 최대 열한 개를
                씁니다. 종이 모형용 숫자는 여섯 개까지 씁니다. 핀은 미리 구멍을 낸 나무판에 수직으로
                꽂습니다. 종이 아래에서 흔들리지 않아야 합니다.
              </p>
            </Step>
            <Step n="02" title="눈금과 간격">
              <p>
                A4 실제 크기 100%로 출력합니다. 가로 검사선 길이가 50 mm인지 재고 사진용 네모의 세로 간격도
                84 mm인지 확인하세요. 오차가 있으면 새 배율을 현재 배율 × 50 ÷ 실제 가로 길이로 맞추고 두
                축을 다시 잽니다.
              </p>
            </Step>
          </div>
          <div>
            <Step n="03" title="시험편 세 개">
              <p>
                42.7 mm 길이로 자른 짧은 선을 핀 둘레로 직각만큼 감습니다. 20 mm 직선 두 개와 가운데 약 2.67
                mm의 원호가 생깁니다. 놓은 뒤 직각보다 얼마나 더 열리는지 세 번 재고 가운데 값을 씁니다.
              </p>
            </Step>
            <Step n="04" title="선이 튀지 않도록">
              <p>
                보안경을 쓰고 잘려 나갈 끝을 잡습니다. 날카로운 절단면은 다듬고, 코일이 튀거나 긁지 않도록
                주변을 정리합니다. 유리는 자르거나 구멍을 뚫지 않습니다. 금이 갔거나 가장자리가 깨진 판은
                쓰지 마세요.
              </p>
            </Step>
            <Go href="/nixie/check/">사진에서 복원각 재기</Go>
          </div>
        </div>
      </Part>
      <Part
        tag="02　/　감기"
        id="bend"
        title="직선이 어디서 꺾이는지 봅니다"
        intro="시험편을 놓았을 때 안쪽 각이 94°라면 복원각은 4°입니다. 값을 정한 뒤 선 길이와 핀 위치를 같은 도안에서 가져오세요. 0°는 보정하지 않은 기준 도안입니다."
      >
        <Bench />
        <div className="space">
          <Notes title="선의 어디를 잡고 누를까요?">
            <p>
              핀은 한 번에 하나씩 순서대로 꽂습니다. 앞에서 굽힌 핀은 남겨 두고, 숫자 한 개가 끝나면 모두
              뽑아 다음 도안에 옮깁니다. 이미 굽힌 쪽을 평집게로 움직이지 않게 잡고, 곧게 남은 선을 핀에
              접하게 댑니다. 그림의 청록색 누름봉은 접점에서 2.1 mm 앞의 선을 바깥에서 받칩니다. 봉은 판에
              수직으로 세우고 선이 위로 올라타지 않게 한 평면에서 움직입니다.
            </p>
            <p>
              먼저 연습 선에서 굽힌 부분을 확인하세요. 두꺼운 손잡이와 집게까지 통과하는지는 수직으로 선 봉
              끝만 그린 그림과 다릅니다. 긴 꼬리가 닿거나 핀이 흔들리면 억지로 넘기지 말고 직전 굽힘과
              위치를 확인합니다.
            </p>
          </Notes>
          <Notes title="복원각이 핀 자리와 자를 길이를 바꾸는 이유">
            <p>
              3 mm 핀의 반지름은 1.5 mm입니다. 선의 중심은 핀 표면보다 0.2 mm 바깥을 지나므로 하중을 받는
              동안 반지름은 1.7 mm입니다. 원호 길이는 반지름에 회전각을 라디안으로 바꿔 곱한 값입니다.
            </p>
            <p>
              90°에서 δ만큼 펴진다면 남는 비율을 k = (90 − δ) ÷ 90으로 둡니다. 목표 회전을 k로 나눈 만큼 더
              감고, 힘을 빼도 선의 길이가 유지된다고 놓습니다. 풀린 원호의 반지름은 1.7 ÷ k입니다. 이 원호가
              양쪽 직선에 닿는 위치를 다시 찾아 핀을 옮깁니다. 4°라면 목표 90°에 약 94.19°까지 감고 풀린
              반지름은 1.78 mm로 봅니다.
            </p>
            <p>
              보정은 같은 스풀에서 잘라 낸 선이 비슷한 비율로 펴진다는 가설입니다. 새로운 선을 쓰거나 각도가
              큰 모서리에서는 먼저 시험편으로 대조하세요. 8°를 넘거나 값이 매번 크게 달라지면 표의 끝값으로
              대체하지 않습니다.
            </p>
            <p>
              각 동작을 720등분하고 그 사이에 움직일 수 있는 거리도 여유에서 뺐습니다. 긴 꼬리와 기존 핀 및
              선의 간격을 확인한 계산입니다. 실제 공구 지름, 마찰, 나무의 눌림은 작업대에서 확인합니다.
            </p>
            <div className="space">
              <Plans>
                <Plan file="metal-bends.csv">기본 핀 좌표</Plan>
                <Plan file="relax.csv">복원각 17단계</Plan>
                <Plan file="tool.csv">누름봉과 긴 꼬리</Plan>
              </Plans>
            </div>
          </Notes>
        </div>
      </Part>
      <Part
        dark
        tag="03　/　8"
        id="waist"
        title="긴 0을 만든 다음, 허리를 누릅니다"
        intro="8을 처음부터 한 획으로 돌면 아홉 번째 굽힘에서 긴 꼬리가 앞의 선을 만납니다. 먼저 0을 길게 만들면 마지막 두 곡선을 동시에 접을 수 있습니다."
      >
        <Waist />
        <div className="pair space">
          <div>
            <h3>선 길이는 어디에서 오나</h3>
            <p>
              허리가 휘는 만큼 위와 아래의 직선이 짧아져야 합니다. 위쪽은 아래로, 아래쪽과 단자는 위로 각각
              4.70 mm 가까이 이동합니다. 단자 쪽을 고정하면 선이 뜨거나 바깥으로 휩니다.
            </p>
          </div>
          <div>
            <h3>힘을 뺀 뒤가 중요합니다</h3>
            <p>
              기본 종이 선의 중심 길이 130.61 mm를 유지하는 101개 자세를 검사했습니다. 유리판용은 단자가 긴
              대신 같은 허리 모양을 갖습니다. 양쪽 핀이 같은 만큼 이동했는지, 허리가 서로 닿지 않는지,
              한쪽으로 기울지 않는지 재세요. 허리에는 직각 시험편의 보정식을 그대로 쓰지 않습니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Plans>
            <Plan file="align.pdf">누르는 핀의 실제 위치</Plan>
            <Plan file="press.csv">중간 자세 101개</Plan>
          </Plans>
        </div>
      </Part>
      <Part tag="04　/　조립" id="stack" title="작업대에서 가까운 쪽부터">
        <div className="pair center">
          <Plate
            name="pair-wide"
            alt="판 네 장에 위아래로 나눠 올린 6과 9"
            caption="두 줄 사이 40 mm가 비어 있습니다. 단자는 유리 바깥으로 약 9 mm 나옵니다."
          />
          <div>
            <Step n="A" title="윗줄에 6을 둡니다">
              <p>
                종이에 표시한 두 줄에 75 × 25 mm 슬라이드를 가로로 놓습니다. 윗줄은 아래부터 유리, 숫자 6,
                유리 순서입니다. 단자가 위쪽으로 나갑니다.
              </p>
            </Step>
            <Step n="B" title="아랫줄 바닥만 1.5 mm 올립니다">
              <p>
                두 선이 같은 높이에서 만나지 않게 평평한 높이판을 둡니다. 높이는 실제 유리 한 장과 선 지름을
                더한 값입니다. 판 위에 유리, 숫자 9, 유리 순서로 놓습니다.
              </p>
            </Step>
            <Step n="C" title="한 장마다 틈을 확인합니다">
              <p>
                슬라이드를 움직이지 말고 옆에서 선이 들뜬 곳을 확인합니다. 전원과 완전히 분리한 상태에서
                단자 사이가 이어지면 일단 멈춥니다. 뒤틀림을 바로잡아도 닿으면 그 선을 다시 만듭니다.
              </p>
            </Step>
          </div>
        </div>
        <div className="pair center space">
          <div>
            <h3>세 장에서 열 장으로</h3>
            <p>
              아랫줄에 <b>8 → 4 → 0 → 5 → 1 → 2 → 7 → 3</b> 순으로 숫자와 유리 한 장을 반복합니다. 위에서 본
              단자 순서는 왼쪽부터 3, 7, 2, 1, 5, 0, 4, 8, 9입니다. 위쪽에는 6 하나만 남습니다.
            </p>
            <p>
              완성하면 열 가닥 중 둘씩 45쌍을 확인합니다. 판이 들썩이거나 밀리면 쌓기를 멈춥니다. 이 상태는
              수평 조립 시험에만 씁니다.
            </p>
          </div>
          <Plate name="three-glass" alt="두 장 조립체의 9 앞에 8을 얹은 세 장 구조" />
        </div>
        <div className="space">
          <Plans>
            <Plan file="pair-gaps.csv">두 장 틈</Plan>
            <Plan file="three-gaps.csv">세 장 틈</Plan>
            <Plan file="bank-gaps.csv">열 장 틈</Plan>
            <Plan file="bank.step">가공용 3차원 형상</Plan>
          </Plans>
        </div>
      </Part>
      <Part tag="05　/　종이 모형" id="cards" title="유리를 사기 전에 시야만 보려면">
        <div className="split">
          <Plate name="cards-tilt" alt="숫자를 얹은 종이 카드와 간격띠를 쌓은 모습" />
          <div className="stack">
            <p>
              1 mm 판지에서 46 × 68 mm의 ㄷ자 열 장과 6 × 68 mm의 간격띠 스무 장을 자릅니다. 오른쪽을 열어
              두면 숫자와 카드가 만나는 곳을 확인하기 쉽습니다.
            </p>
            <p>
              선 끝을 짧은 ㄴ자로 만드는 종이용 본을 쓰세요. 각도 본에 놓고 6은 위, 나머지는 아래에
              고정합니다. 양옆에 띠를 붙이고, 앞에서부터 <b>7 → 3 → 1 → 2 → 5 → 0 → 8 → 9 → 6 → 4</b>가 되게
              쌓습니다. 맨 앞에 30 × 40 mm 창을 뚫은 얇은 종이를 댑니다.
            </p>
            <p>
              0.93 m 정도의 선이 필요합니다. 용도는 자세와 시야 확인입니다. 종이와 테이프를 가열하거나 진공
              장치 안에 넣지 않습니다.
            </p>
            <Go href="/nixie/check/">한 장씩 촬영해 검사하기</Go>
          </div>
        </div>
        <div className="space">
          <Plans>
            <Plan file="bend.pdf">종이용 선 굽힘</Plan>
            <Plan file="fit.pdf">고정 각도와 카드</Plan>
            <Plan file="photo.pdf">촬영 기준</Plan>
            <Plan file="wire.csv">핀별 치수</Plan>
            <Plan file="cards.dxf">평면 절단선</Plan>
            <Plan file="stack.step">종이 열 장</Plan>
            <Plan file="stack-gaps.csv">선 간격</Plan>
          </Plans>
        </div>
        <p className="small space">
          방법의 근거로{" "}
          <Out href="https://hackaday.io/project/166369-precise-wire-bending-machine">
            개인 제작 선재 가공기
          </Out>
          와 <Out href="https://link.springer.com/article/10.1007/s11740-024-01271-5">선재 굽힘 연구</Out>를
          참고했습니다. 위 보정표는 이 도안의 기하학으로 계산했습니다.
        </p>
      </Part>
      <End
        paths={[
          ["/nixie/check/", "사진으로 검사", "휴대폰으로 복원각과 위치 오차 읽기"],
          ["/nixie/#sight", "시야 계산", "어떤 층이 가리는지 확인하기"],
          ["/nixie/gas/", "방전 조건", "8이 양극으로 하는 일"],
        ]}
      />
    </>
  )
}
