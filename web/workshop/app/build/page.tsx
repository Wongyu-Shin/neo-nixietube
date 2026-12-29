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
          <Notes title="작은 부품과 시험 장비를 함께 계산하는 이유">
            <p>
              <b>종이와 유리.</b> 판지와 테이프를 따로 배송받으면 종이 열 장의 확인액도 {price("cards")}
              입니다. 집에 있는 판지와 테이프를 쓸 때 절약 효과가 큽니다.
            </p>
            <p>
              <b>열린 원통.</b>{" "}
              <Out href="https://sejinscience.com/goods/view?no=10887">삼우 SCV3075 낱개</Out>와 기본
              배송비를 더하면 {price("fit")}입니다. 집에 비슷한 유리병이 있다면{" "}
              <a className="source" href="../fountain/vessel/#measure">
                원통 치수 확인
              </a>
              부터 합니다. 감압 없이 실온의 물을 씁니다.
            </p>
            <p>
              <a className="source" href="../fountain/sole/">
                하단 코일 받침
              </a>
              의 비례는 A4 한 장과 테이프로 살필 수 있습니다. 둘을 새로 준비하면 {price("silhouette")}
              입니다. 선까지 감아 넣을 때는 {price("sole")}에 출력과 공구 실비가 추가됩니다.
            </p>
            <p>
              <b>USB로 동전부터 확인.</b>{" "}
              <a className="source" href="../fountain/coin/">
                100원 두 장과 코일 하나
              </a>
              에 필요한 부품은 {price("coin")}까지 확인했습니다. 여기에 작은 코일을 하나 더 감으면{" "}
              <a className="source" href="../fountain/probe/">
                코일의 위치를 읽는 시험
              </a>
              도 시작할 수 있습니다. 두 도안 가운데 하나를 기준으로 Uno 보드와 선, 구리선, 저항·축전기
              묶음과 인쇄 세 장에 판지·테이프를 더했습니다. 틀, 기둥, 단자와 도구를 가진 경우에만 그대로 쓸
              수 있는 비교액입니다. 병이나 구동 전원을 살 필요가 없습니다.
            </p>
            <p>
              <b>실험 장비.</b> 구리 고리 시험의 확인액은 {price("bench")}입니다.{" "}
              <a className="source" href="../fountain/poles/">
                바닥에 세운 네 코일
              </a>
              에 페라이트 심과 해당 배송비를 더하면 {price("rod")}입니다. 수입 관련 비용, 계측기와 전원은
              별도입니다. 이 단계의 목적은 비싼 합금을 사기 전에 자기장으로 힘을 전달할 수 있는지 확인하는
              것입니다.
            </p>
            <p>
              <b>바닥 구동과 저압 시험.</b> 실제 합금을 다루는 시험실에서 쓸 외부 용기 후보{" "}
              <Out href="https://panilab.co.kr/m/goods/view.php?gidx=50469">2-4920-13</Out>은 336,000원에
              부가세 별도입니다. 부가세 10%를 가정하면 369,600원입니다. 치수 시험과 고리 시험을 합친 누적
              확인액은 {price("lab")}입니다. 여기에도 합금과 구동 전원, 방호와 시설 사용료 등이 빠져
              있습니다.
            </p>
            <p>
              <b>합금의 조성과 묶음.</b> 바닥 코일 한 개를 쓰는 내컵은 16 g, 네 코일 기준 원통은 20 g, 옆면
              코일 비교안은 약 29.5 g입니다. 국내에서 같은 조성으로 확인한 판매 단위는 250 g입니다.{" "}
              <Out href="https://www.goodfellow.co.kr/en/product/gallium-indium-tin-lump-GA05-LP-000100.htm">
                100 g 규격
              </Out>
              은 견적이 필요합니다.{" "}
              <Out href="https://unitednuclear.com/chemicals-metals-c-69/liquid-metal-alloy-gallium-indium-tin-p-1354.html?language=en">
                미국 20 g과 10 g을 합친 63달러
              </Out>
              는 미국 내 배송으로 제한되어 국내 예산에서 제외했습니다. 합금은 조성 외에 산소에 노출된 이력도
              확인합니다. 용기와 합금만 구매해도 별도의 봉입과 방호, 시험 비용이 남습니다.
            </p>
          </Notes>
          <Notes title="몸통이 14,690원이면 저압 실험을 할 수 있을까요?">
            <p>
              실온에서 물을 쓸 열린 병은 26 mm와 22 mm 두 크기를 함께 주문한다고 가정하면 {price("vials")}
              입니다. 측정 공구는 별도입니다.
              <a className="source" href="../fountain/bottle/#paper">
                {" "}
                종이 도안
              </a>
              으로 크기를 먼저 볼 수 있습니다.
            </p>
            <p>
              <Out href="https://www.kolabshop.com/shop/item.php?it_id=1542398039">100 mL 내압병</Out> 한
              개에 <Out href="https://www.kolabshop.com/shop/item.php?it_id=1542388163">별매 마개</Out>와
              기본 배송 한 번을 더하면 97,820원입니다. ‘내압병 가격 비교’에는 구리 고리 시험과 26 mm 병 한
              개를 포함해 {price("shell")}이 잡힙니다. 마개와 밸브를 갖춘 조립체의 허용 차압과 누설률을
              확인하지 못해 구입을 권하지 않습니다. 위 100형 외부 용기와는 별개로 검토하는 대안입니다.
            </p>
            <p>
              <a className="source" href="../fountain/single/#home">
                한 코일과 내압병
              </a>
              은 별도 견적입니다. 네 코일 시험대와 측정 회로를 빼고 1 mm 선 한 묶음, 막대 하나와 배송비를
              넣어 {price("single")}입니다. 외병과 마개를 뺀{" "}
              <a className="source" href="../fountain/cup/#price">
                한 겹의 상압 비교
              </a>
              는 {price("cup")}입니다.{" "}
              <a className="source" href="../fountain/fiber/#price">
                긴 봉을 넣을 250 mL 비교안
              </a>
              은 국내에서 확인한 부품만 {price("fiber")}입니다. 유리봉 비용은 따로 확인해야 합니다. 같은
              부품을 공유하므로 각 견적을 더하지 마세요.
            </p>
            <p>
              <a className="source" href="../fountain/bottle/#cost">
                병과 마개를 비교한 근거
              </a>
              에서 누락된 비용을 먼저 확인합니다. 이미 시험실에서 정격 조립체를 제공한다면 중복되는 항목은
              보유로 처리합니다.
            </p>
          </Notes>
          <Notes title="10 g씩 세 개를 사면 해결될까요?">
            <p>
              16 g 내컵에서는 10 g 두 팩으로 4 g의 여유가 생깁니다. 20 g 원통에서는 이송 손실분이 남지
              않습니다. 옆면 구동의 부피 4.58 mL에 밀도 6.44 g/mL를 곱하면 약 29.5 g입니다. 30 g을 사면
              옮기는 과정에서 잃을 수 있는 양은 0.5 g 정도입니다. 유리에 남는 양과 실제 내경부터 확인해야
              합니다.
            </p>
            <p>
              <Out href="https://shsigma.co.kr/shop/ALFA00000005114">국내 판매처의 014634.09</Out>는 10 g에
              251,900원으로 표시됩니다. 세 팩이면 755,700원이지만{" "}
              <Out href="https://www.thermofisher.com/order/catalog/product/014634.09">
                제조사의 10 g 상품 설명
              </Out>
              과{" "}
              <Out href="https://documents.thermofisher.com/TFS-Assets/GC/certificate/Certificate-of-Analysis/014634-E20X024.pdf#page=1">
                과거 제조분의 분석 성적서
              </Out>
              에는 질량비 62 / 22 / 16으로 나옵니다. 같은 번호의{" "}
              <Out href="https://assets.thermofisher.com/chem-specs-pdf/retrievePdf?countryCode=kr&erp_type=KR_E1_LCD&rootSku=014634&sku=014634.09">
                한국용 10 g 규격서
              </Out>
              에는 66 / 20.5 / 13.5로 나옵니다. 어느 쪽도 기준 조성과 같지 않습니다. 제품 이름과 순도만 보고
              대체하지 말고 실제 제조분의 분석 성적서를 확인하세요. 다른 합금으로 바꾸면 밀도와 녹는 온도,
              전기전도도와 젖음성부터 다시 재야 합니다.
            </p>
            <p>
              먼저{" "}
              <Out href="https://hanarotr.co.kr/shop/high-purity-materials/high-purity-materials-alloys/high-purity-materials-alloys-lump/gallium-indium-tinga68-5-in21-5-sn10-lump/">
                하나로티알 GA056100
              </Out>
              에 같은 질량비 68.5 / 21.5 / 10의 소분이 가능한지 확인할 수 있습니다. 최소량, 부가세, 배송료,
              액체 상태를 유지하는 온도와 산소 노출 이력, 봉입 가능 여부를 함께 확인합니다. 위 계산기에서 한
              코일과 내컵은 ‘한 코일과 내압병’, 네 코일은 ‘바닥 구동 실증’, 옆면 구동은 ‘소분 문의’를 골라
              실비를 넣습니다. 금액란을 비워 두면 미정으로 남습니다.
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
            <Plate
              name="sole-inside"
              alt="종이 원통 아래 받침의 윗판을 열고 한쪽으로 치우친 코일을 드러낸 단면"
            />
            <h3>분수　받침에 숨기는 코일 하나</h3>
            <p>
              A4 한 장으로 원통의 크기를 정합니다. 구리선 세 가닥을 감으면 받침을 평평하게 닫을 수 있는지
              살핍니다. 이 모형에는 전원을 연결하거나 실제 유리병을 얹지 않습니다.
            </p>
            <p>
              전기 반응은 별도의 USB 회로에 동전 두 장을 올려 확인합니다.{" "}
              <a className="source" href="../fountain/poles/#lateral">
                힘의 방향
              </a>
              은 실에 매단 구리 고리와 네 코일로 비교합니다. 신호가 변해도 금속이 분리되거나 빛을 낸다는
              보장은 없습니다.
            </p>
            <p>
              열린 원통에 실온의 물을 담아{" "}
              <a className="source" href="../fountain/measure/">
                눈금 세 곳에서 안지름을 재고
              </a>{" "}
              <a className="source" href="../fountain/wall/#read">
                사진에서 1 mm 이동을 구별하는지
              </a>{" "}
              확인합니다. 물을 쓰는 곳과 전기 시험대는 따로 둡니다.
            </p>
            <div className="actions">
              <Go href="/fountain/sole/">받침 조립 도면</Go>
              <Go href="/fountain/coin/" quiet>
                동전 두 장
              </Go>
              <Go href="/fountain/single/#lift" quiet>
                방울의 에너지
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
                합니다. 고리에 작용한 힘은 합금의 움직임이나 발광을 입증하지 않습니다.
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
          ["/fountain/single/", "액체금속 분수", "관 속에서 금속만 움직이는 구조"],
        ]}
      />
    </>
  )
}
