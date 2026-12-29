import { Lead, Go, Part, Notes, Step, Plan, Plans, Plate, Out, End } from "../ui"
import { Basket } from "./basket"
import { initialize, total } from "./bill"
import { won } from "../paths"
export const metadata = { title: "제작 순서와 국내 구매비" }
const price = (id: string) => won(total(initialize(id), {}).known)
export default function Build() {
  return (
    <>
      <Lead
        tag="04　/　작업대"
        title={
          <>
            처음에는
            <br />두 장만 만듭니다
          </>
        }
        aside={
          <Plate name="pair-wide" alt="윗줄과 아랫줄에 나누어 얹은 6과 9, 두 줄 사이로 뻗은 선" priority />
        }
        trail={[
          ["start", "첫 제작"],
          ["price", "구매비 계산"],
          ["test", "다음 실험"],
          ["limit", "집에서 할 일"],
        ]}
      >
        <p>
          국내에서 선과 핀, 유리를 한 묶음씩 사면 인쇄·배송 포함 <strong>{price("pair")}</strong>부터
          시작합니다. 작업판과 공구를 준비할 비용은 별도입니다. 처음 확인할 것은 숫자가 겹쳤을 때 서로 닿지
          않고 읽히는지입니다.
        </p>
        <div className="actions">
          <Go href="#price">내 예산에 맞춰 보기</Go>
          <Go href="/nixie/bend/" quiet>
            도안부터 보기
          </Go>
        </div>
      </Lead>
      <Part tag="01　/　약 60 cm의 선" id="start" title="자르고, 굽히고, 한 장씩 확인하기">
        <div className="trio">
          <div className="stack">
            <Plate name="jig-form-1" alt="출발점에서 핀을 따라 방향을 바꾸는 철선" />
            <h3>01　도안에 맞게 굽힙니다</h3>
            <p>
              실제 크기로 인쇄한 50 mm 선을 잽니다. 42.7 mm 선 세 개로 직각을 만들고 놓았을 때 얼마나
              펴지는지 확인합니다. 보정 전 6은 247.6 mm, 9는 221.2 mm입니다. 손으로 잡을 여분을 두고 나중에
              다듬으세요.
            </p>
            <Plans>
              <Plan file="pair.pdf">첫 두 장과 배치</Plan>
              <Plan file="photo.pdf">각도 측정과 촬영</Plan>
            </Plans>
          </div>
          <div className="stack">
            <Plate name="scan-zero-6" alt="사진에 찍힌 네 표시점과 6의 목표 선" />
            <h3>02　선 한 장을 검사합니다</h3>
            <p>
              이상적인 모양과 실제 선을 포개 봅니다. 전체가 돌아간 오차와 모서리 하나가 밀린 오차를
              나눕니다. 단자를 가리면 사진을 다시 찍고, 앞서 잰 복원각을 바꿔도 차이가 남으면 핀 위치를
              확인합니다.
            </p>
            <div>
              <Go quiet href="/nixie/check/">
                내 사진과 비교
              </Go>
            </div>
          </div>
          <div className="stack">
            <Plate name="three-glass" alt="아래에서부터 6, 9, 8과 유리 사이의 틈" />
            <h3>03　한 장 더 얹어 봅니다</h3>
            <p>
              전원을 연결하지 않고 같은 가닥 양끝이 이어지는지, 다른 가닥끼리는 끊겨 있는지 도통계로
              확인합니다. 9와 6 사이에 틈이 유지되면 8을 얹습니다. 세 장은 세 쌍, 열 장은 45쌍, 테두리까지
              열두 장은 66쌍입니다.
            </p>
            <div>
              <Go quiet href="/nixie/bend/#stack">
                받침과 단자 방향
              </Go>
            </div>
          </div>
        </div>
        <p className="note space">
          보안경을 쓰고 선이 튀지 않게 양끝을 잡습니다. 유리에 힘을 가하지 마세요. 도통 검사는 붙은 선을
          거르는 검사입니다. 고전압 절연이나 용기의 내압은 따로 검증해야 합니다.
        </p>
      </Part>
      <Part
        tag="02　/　한국에서 사는 비용"
        id="price"
        title="실제로 결제하는 단위로 계산합니다"
        intro="조금만 쓸 재료도 판매 묶음 전체로 셉니다. 보유한 도구를 빼고, 미확인 칸에는 직접 받은 견적과 배송비를 넣어 보세요. 처음 보이는 3만 원은 바꿀 수 있는 비교 기준입니다."
      >
        <Basket />
        <div className="space">
          <Notes title="구매 전에 확인할 규격과 배송비">
            <p>
              2026년 12월 국내 판매 페이지에서 확인한 표시가입니다. 품목명을 누르면 판매 화면이 열립니다.
              할인, 세금, 지역별 요금, 재고, 최소 수량은 결제 전에 확인하세요. 기준 금액이 바뀌면 실제 청구
              금액으로 대체하세요.
            </p>
            <p>
              핀은{" "}
              <Out href="https://kr.misumi-ec.com/guide/category/regist/register_benefit.html">
                개인 주문
              </Out>
              과{" "}
              <Out href="https://kr.misumi-ec.com/pr/misumi_evolution/pr/new_feature/free_shipping/">
                배송 조건
              </Out>
              을 확인하고 수량별 단가와 부가세를 다시 보세요. 굽힌 곳의 핀을 모두 남기도록 유리 받침의
              6·9에는 아홉 개, 열 숫자에는 열한 개를 잡았습니다. 단자가 짧은 종이 모형에는 여섯 개면 됩니다.
              8의 허리를 누르는 단계에서는 그중 여섯 개를 다시 씁니다.{" "}
              <Out href="https://www.panilab.co.kr/goods/view.php?gidx=3299">유리는 1.1 ± 0.1 mm</Out>여서
              받침 높이도 실측에 맞춰야 합니다.
            </p>
            <p>
              보드와 USB 선은 한 주문, 구동 보드와 저항은 다른 한 주문입니다. 같은 주문은 배송비 중 큰 값 한
              번만 적용합니다.{" "}
              <Out href="https://www.devicemart.co.kr/service/cs">디바이스마트 배송 조건</Out>을 별도로
              확인합니다.
            </p>
          </Notes>
          <Notes title="전하량을 확인하려면 무엇을 사야 하나요?">
            <p>
              화면에서 연습할 때는 구매할 항목이 없습니다. 예제에는 교정 네 번과 비접촉 여섯 번, 서로 다른
              시료 세 번의 합성 신호가 들어 있습니다. 집에 두 채널 계측기가 있다면 합금 없이 신호만
              확인합니다. 축전기 네 개와 별도 배송비로 {price("signal")}입니다.
            </p>
            <p>
              멀티미터를 쓰는{" "}
              <a className="source" href="../fountain/contact/pail/">
                전하 상자
              </a>
              는 확인한 항목을 모으면 {price("pail")}입니다. 상자 두 장의 도안만 인쇄한 경우입니다. 금속박,
              건전지, 배선, 계측기 등은 보유 여부에 따라 더 듭니다.
            </p>
            <p>
              소다석회 슬라이드 한 팩을 더하면 {price("pailGlass")}입니다. 시험실에서 갈륨·인듐 합금(EGaIn)
              한 병까지 새로 사면 확인액만 {price("egain")}입니다. 배송, 취급과 회수 비용은 따로 확인해야
              합니다. 먼저 시험실에 시료가 있는지 확인하세요.
            </p>
            <p>
              두 채널로 측정하는 원판은 별도 실험입니다. {price("contact")}은 교정 부품과 유리 한 쌍의
              확인액입니다. 합금과 보호 장비, 세금, 유리 배송료, 추가 시료와 장비 사용 비용이 더 필요합니다.
              기체와 시료의 조건을 갖춘 실험실에서 제공하는 범위를 먼저 확인하세요.
            </p>
            <p>
              <a className="source" href="../fountain/contact/#next">
                시험 순서와 수량 기준
              </a>
            </p>
          </Notes>
        </div>
      </Part>
      <Part tag="03　/　다음 실험" id="test" title="무엇을 확인하면 다음 단계로 갈까">
        <div className="split">
          <Plate name="rim-pilot-3" alt="테두리 안에 숫자 3이 보이는 목표 외관" />
          <div className="stack">
            <h3>우선순위 1　숫자 열 장</h3>
            <p>
              9와 6 사이의 틈을 유지하는 방법으로 열 장을 쌓습니다. 정면과 비스듬한 각도에서 같은 사람에게
              같은 시간 동안 보여 줍니다. 특히 6과 8, 3과 9를 구별하는지 봅니다. 마지막으로 같은 테두리를
              앞뒤에 더해 판독과 간격을 다시 검사합니다.
            </p>
            <div>
              <Go href="/nixie/#read">숫자 읽기 시험</Go>
            </div>
          </div>
        </div>
        <div className="pair space">
          <div className="stack">
            <Plate name="coupon-hero" alt="금속이 유리에서 떨어진 뒤의 틈을 살피는 두 유리판과 외부 전극" />
            <h3>액체금속　전하량부터 확인</h3>
            <p>
              예제에서 비접촉과 시료를 번갈아 보세요. 전압이 크게 변해도 한 번의 왕복 뒤에는 신호가 지워질
              수 있습니다. 두 채널을 함께 읽어 무엇이 남았는지 확인합니다.
            </p>
            <p>
              실물 계측은 합금을 넣지 않은 교정 회로부터 시작합니다. 유리와 합금의 전하가 검증될 때까지 구동
              부품은 구입하지 않습니다.
            </p>
            <div className="actions">
              <Go href="/fountain/contact/#meter">파형 분석</Go>
              <Go href="/fountain/contact/#fixture" quiet>
                시험편 3D
              </Go>
            </div>
          </div>
          <div className="stack">
            <Plate name="matrix-layers" alt="종이 격자 아래 여덟 줄과 위 여덟 줄을 분리한 모습" />
            <h3>점 배열　16선으로 64칸 고르기</h3>
            <p>
              종이에서 행과 열이 닿지 않는지 먼저 확인합니다. 그다음 5 V 표시판에 모서리를 그려 회전과 반전
              방향을 맞춥니다. 이 두 작업으로 배선 방향과 픽셀 주소를 확인하고, 실제 가스의 행 선택은 별도
              시험으로 남깁니다.
            </p>
            <div>
              <Go href="/matrix/">그림을 코드로 옮기기</Go>
            </div>
          </div>
        </div>
      </Part>
      <Part id="limit" tag="04　/　가정에서의 합격 기준" title="비용, 직접 제작, 안전을 각각 봅니다" dark>
        <div className="pair">
          <div>
            <Step n="1" title="가격이 확인된 항목만 더합니다">
              <p>
                견적을 모르는 항목이 남아 있으면 예산 판정을 보류합니다. 이미 가진 도구를 쓸 수 있고 건별
                외주 없이 자를 수 있는지 확인합니다. 적층 숫자의 핵심인 전극 제작, 지지, 정렬과 검사는 모두
                직접 하는 설계입니다.
              </p>
            </Step>
            <Step n="2" title="집에서는 대기압에서 시험합니다">
              <p>
                철선·유리 조립과 종이판은 무전원입니다. 저전압 시험도 합선, 발열, 움직이는 선을 막아야
                합니다. 합금 없이 회로만 확인하고 실제 시료는 시험실에서 다룹니다.
              </p>
            </Step>
          </div>
          <div>
            <Step n="3" title="설비가 필요한 일을 분리합니다">
              <p>
                실제 네온이나 저압 합금 실험에는 정격 용기, 파손 방호, 누설 시험과 전기적 차단이 필요합니다.
                전극을 직접 만든 뒤 시험 공간을 같이 쓰면 매번 관 전체를 주문할 필요가 없습니다. 가정에서
                유리를 감압하거나 노출된 고전압을 쓰지 마세요.
              </p>
            </Step>
            <Step n="4" title="실제로 켜 놓는 제품의 조건">
              <p>
                분수는 재시동, 누출, 산화, 과열 차단, 집 안 조도에서의 밝기와 장기 동작을 따로 시험해야
                합니다. 무수은은 재료 선택입니다. 완성품의 인체 안전성과 무인 운전 가능 여부는 실물 시험을
                통과해야 판단할 수 있습니다.
              </p>
            </Step>
          </div>
        </div>
      </Part>
      <End
        paths={[
          ["/nixie/bend/", "첫 번째 작업", "철선과 핀을 놓는 순서"],
          ["/fountain/contact/", "액체금속 조명", "맨유리에 남는 전하"],
        ]}
      />
    </>
  )
}
