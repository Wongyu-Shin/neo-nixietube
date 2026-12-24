import Link from "next/link";
import { Download, Figure, Grid, Icon, Paper, Section } from "../lab/ui";
import { Basket,Notebook } from "./First";
import study from "../study/study.module.css";
import { FilmKit, LabSheet, ReadDeck, TiltPreview } from "./Instruments";
import styles from "./plan.module.css";

export const metadata = { title: "실행 계획" };
const toc = [
  ["start", "첫 실험 고르기"],
  ["budget", "구매 예산"],
  ["flat", "평면 표시판"],
  ["flow", "기포 관찰 기록"],
  ["metal", "실제 합금의 검증"],
  ["film", "적층형 판독 대조"],
  ["motion", "보드 비교 실험"],
  ["quote", "제작 의뢰 준비"],
  ["strike", "적층형 점화 비교"],
  ["flash", "구리 섬광 대조"],
  ["finish", "완성 판정"],
];

function Cameras() {
  return (
    <figure className={styles.cameras}>
      <svg
        className={styles.diagram}
        viewBox="0 0 610 282"
        role="img"
        aria-label="고정 카메라에서 본 중앙 시편과 왼쪽 배경 측정창. 아래 시간축은 반전 후 0.5초 안에 시작한 첫 후보만 세는 예시"
      >
        <defs>
          <linearGradient id="apTube">
            <stop stopColor="#c2d3f1" stopOpacity=".52" />
            <stop offset=".1" stopColor="#c6d6ff" stopOpacity=".08" />
            <stop offset=".6" stopColor="#324060" stopOpacity=".03" />
            <stop offset=".95" stopColor="#aec4fb" stopOpacity=".34" />
            <stop offset="1" stopColor="#607092" stopOpacity=".1" />
          </linearGradient>
          <radialGradient id="apBead" cx=".38" cy=".25" r=".72">
            <stop stopColor="#ffede4" />
            <stop offset=".37" stopColor="#da8e61" />
            <stop offset=".83" stopColor="#582712" />
            <stop offset="1" stopColor="#d58f69" />
          </radialGradient>
        </defs>
        <rect x="2" y="3" width="606" height="148" rx="9" stroke="#414c63" fill="#10141d" />
        <path
          d="M26 32V22H42M567 22H584V32M26 124V134H42M567 134H584V124"
          fill="none"
          stroke="#717b8e"
          strokeWidth="2"
        />
        <g transform="rotate(-27 305 77)">
          <rect x="288" y="12" width="34" height="130" rx="17" fill="url(#apTube)" stroke="#b7c0d7" />
          <circle cx="299" cy="97" r="9" fill="url(#apBead)" />
        </g>
        <rect x="32" y="47" width="121" height="59" fill="#88acff" fillOpacity=".07" stroke="#88acff" />
        <rect x="244.4" y="47" width="121" height="59" fill="#ff9855" fillOpacity=".06" stroke="#ff9855" />
        <g fontSize="15" fontWeight="600">
          <text x="93" y="82" fill="#adc6ff" textAnchor="middle">
            왼쪽 배경
          </text>
          <text x="397" y="82" fill="#ffb17e">
            중앙 시편
          </text>
        </g>
        <path d="M365 77H389" stroke="#ff9855" />
        <text x="19" y="181" fill="#afbacf" fontSize="15">
          반전 전
        </text>
        <rect x="171" y="162" width="225" height="89" rx="4" fill="#ff8e55" fillOpacity=".08" />
        <path d="M20 249H587M171 162V251M396 162V251" fill="none" stroke="#727a88" />
        <path d="M20 212H587" stroke="#ff975b" strokeDasharray="5 5" />
        <path
          d="M22 241l15 -3 17 3 13 -4 18 2 7 -38 5 38 14 -1 16 3 14 -2 15 2 23 -2 24 2 19 -2 15 2 9 -57 6 53 40 3 12 -35 6 34 24 -1 24 1 35 2 14 -3 23 1 16 -38 7 38 31 -1 17 2 34 -2 29 2 22 -2"
          fill="none"
          stroke="#a1bfff"
          strokeWidth="2.3"
        />
        <text x="280" y="181" fill="#ffaf80" fontSize="15">
          1회로 기록
        </text>
        <g fill="#b4bdcd" fontSize="14">
          <text x="171" y="272" textAnchor="middle">
            반전 0 s
          </text>
          <text x="396" y="272" textAnchor="middle">
            +0.5 s
          </text>
          <text x="531" y="204">
            문턱
          </text>
        </g>
      </svg>
      <figcaption>
        판독 연습용 파형입니다. 반전 전에 한 번, 판정 구간에 두 번, 그 뒤에 한 번 문턱을 넘었습니다. 이번
        반전에 연결할 후보는 한 건입니다.
      </figcaption>
    </figure>
  );
}

export default function ActionPlan() {
  return (
    <Paper
      index="FIELD GUIDE  /  01 — 11"
      title="첫 시편부터 실물 검증까지"
      summary="숫자를 한 판에 늘어놓고 읽어 봅니다. 기포와 프리즘으로 금속이 흐르는 인상을 먼저 확인합니다. 비용, 관찰 기록과 전문 시설에서만 확인할 항목을 순서대로 정리했습니다."
      sections={toc}
    >
      <Section id="start" n="01 / 11" title="오늘 확인할 질문을 고르세요">
        <div className={styles.routes}>
          <a className="btn" href="#flat">
            <Figure name="p10-room" alt="숫자 8 주변의 네온빛을 가정한 평면 표시판" />
            <span><small>01　PLANAR NIXIE</small><b>숫자가 자리를 옮겨도 읽힐까?</b>화면 → 종이 → 무전원 조립 <Icon name="arrow" /></span>
          </a>
          <a className="btn" href="#flow">
            <Figure name="bubble-macro" alt="기포에 비친 두 가닥의 은빛 반사광" />
            <span><small>02　LIQUID REFLECTION</small><b>휘고 움직이는 빛이 아름다울까?</b>종이 → 기포 → 갈라지는 흐름 <Icon name="arrow" /></span>
          </a>
        </div>
        <p>첫 질문에는 자와 화면이 있으면 됩니다. 두 번째 질문은 <Link href="/gallium#fusion">합금 두 방울이 합쳐지는 영상</Link>과 <Link href="/prism/bubble#move">기포의 반사광</Link>을 같은 크기로 보고 시작합니다. 거울 같은 표면을 원하는지, 갈라졌다 합쳐지는 동작이 더 중요한지 먼저 정합니다. 지출은 그다음입니다.</p>
        <p className="call">금속을 직접 만지거나 압력을 낮추는 일, 유리 가공과 기체 방전은 전문 시설에서 검토합니다. 가정용 첫 시험에는 금속 합금, 유리 용기, 전극 전원과 코팅제가 필요 없습니다. <Link href="/lab#rules">작업 장소와 중단 조건</Link></p>
        <div className="actions"><Link className="btn primary" href="/planar/bench">판독 시험 열기</Link><a href="#bowl" className="btn">한 방울과 두 거울</a><a href="#budget" className="btn">재료비 계산</a><a href="#metal" className="btn">갈륨과 유리의 실험 순서</a></div>
      </Section>
      <Section id="budget" n="02 / 11" title="국내에서 첫 시편을 사는 비용">
       <p>처음 한 번의 지출에 5만 원을 제안합니다. 시험마다 선택을 더하거나 뺄 수 있습니다. 한도를 넘으면 만들기 쉬운 실험부터 하나씩 진행합니다. 이 금액에 전문 제작과 시험 비용은 포함하지 않았습니다.</p>
       <Grid heads={["선택","단독 구매 · 15% 여유 포함","한 가지만 판정한다면"]} rows={[
        [<Link key="p10" href="/planar#film">P10 · 종이와 투명 필름</Link>,"9,200원 · 부자재 8천 원 가정","뒤에 겹친 전극 없이 읽히는가"],
        [<Link key="p0" href="/prism/bubble#build">P0 · 기포와 가림판</Link>,"15,433원","실제 움직이는 곡면에서 은빛이 느껴지는가"],
        [<Link key="p1" href="/prism/lens">P1 · 물과 프리즘 한 개</Link>,"17,020원","고정한 방울에 비친 띠가 시선에 따라 휘는가"],
        [<Link key="p2" href="/prism#cost">P2 · 프리즘 두 개</Link>,"49,795원 · 시트와 부자재 추정","한 방울이 둘로 갈라졌다 다시 만나는가"]
       ]}/>
       <Basket/>
       <p><Link href="/planar/comb/bench#paper">두 행 열선 모형</Link>은 종이 두 장에 인쇄하거나 화면에서 읽습니다. 기준 전극용 유리 한 장과 배송에는 14,580원이 들지만 판독 시험에서는 사지 않아도 됩니다. <Link href="/planar/comb/bench#quote">전문 시험 견적표</Link>에서는 접합과 밀봉, 재작업 비용을 따로 받습니다.</p>
       <p>예를 들어 P1과 P2를 따로 주문해도 프리즘은 두 개면 됩니다. 다만 두 번째 배송비 4,400원이 추가돼 여유분을 포함해 54,855원이 됩니다. P0와 P1은 서로 다른 광학 시험입니다. 두 시험을 다 사기 전에 어떤 움직임을 볼지 결정하세요. 비교용 <Link href="/lab#cost">USB 보드</Link>는 이 장바구니에서 뺐습니다.</p>
      </Section>
      <Section id="flat" n="03 / 11" title="P10 · 열 장의 숫자를 한 판으로 옮기기">
       <figure className={study.paper}><div className="pair"><Figure name="p10-open" alt="숫자와 두 줄의 바깥 테두리"/><Figure name="fixture-4" alt="숫자의 연결부를 양쪽에서 잡은 고정구"/></div><figcaption>왼쪽에서는 금속판의 테두리가 열 숫자의 상대 위치를 잡습니다. 오른쪽에서는 위아래 고정대가 그 일을 넘겨받습니다. 집에서는 종이 도안으로 순서를 확인합니다.</figcaption></figure>
       <ol>
         <li><b>실제 크기로 맞춥니다.</b> <Link href="/planar/bench">판독 시험</Link>에서 자를 대고 50 mm를 맞춥니다. 화면에서 50 cm 떨어져 망 없음·세로·17° 기울임을 섞은 두 세트 60회를 답합니다. 중간에 화면을 떠났다면 표시된 회차를 확인하고 따로 반복합니다.</li>
         <li><b>위치 단서를 없앱니다.</b> <Download file="p10-print.svg">실물 도안</Download>을 맞춤 없이 출력합니다. 50 mm 기준선을 잰 뒤 창으로 숫자 하나씩만 드러냅니다. 전체 판에서는 읽히는데 창 안에서는 틀린다면 획을 바꿉니다. 망을 얹을 때만 가려진다면 <Link href="/planar#screen">망의 방향과 간격</Link>을 바꿉니다.</li>
         <li><b>가공 전에 멈출 기준을 정합니다.</b> 17° 조건에서 20회 중 18회 이상을 맞혀도 같은 글자를 두 번 틀리면 보류합니다. 다른 날이나 다른 관찰자로 반복합니다. 모든 글자가 같은 자리에서 켜져야 한다면 이 판의 절감 효과와 <a href="#film">적층형 판독 시험</a>을 비교합니다.</li>
         <li><b>고정부터 검토합니다.</b> <Link href="/planar/fixture#dry">여섯 단계 조립도</Link>로 어떤 발이 먼저 풀리는지 확인합니다. 제작사에 무전원 고정구와 휨 확인용 작은 시험편까지 분리 견적을 요청합니다. 이때 밀봉이나 통전은 포함하지 않습니다.</li>
       </ol>
       <div className="actions"><Link href="/viewer?model=fixture" className="btn">고정구 분해</Link><Download file="p10-request.txt">가공 검토 요청안</Download><Link href="/planar#cost" className="btn">금속 가공 비용 판정</Link></div>
       <h3>첫 방전 시험을 고르는 기준</h3>
       <figure className={study.paper}><div className="pair"><Figure name="emitter-1" alt="얇은 전자원 한 줄에 몰린 네온 원자의 들뜸"/><Figure name="emitter-4" alt="같은 주입량을 네 줄에서 공급할 때의 계산"/></div><figcaption>24 V 전자 주입을 가정한 숫자 8. 같은 전류를 한 줄과 네 줄에 나눈 경우의 들뜸 분포를 비교합니다. 주입 전류가 확보되는지도 실물에서 확인해야 합니다.</figcaption></figure>
       <p>자기유지 방전에서는 숫자가 전자를 내보냅니다. 아래 시험표는 기준 적층형 R1과 평면 P10을 같은 기체, 같은 압력, 같은 재료와 같은 외부 구동 조건에서 비교하는 용도입니다. 각기 세 셀, 열 숫자, 스무 번씩 시험합니다. 구조 전체의 차이를 평가하므로 망 각도 하나만의 효과로 해석하지 않습니다. <a href="#strike">전압 집계 규칙</a>을 먼저 확인하세요.</p>
       <LabSheet kind="planar"/>
       <h3>24 V에서 빛나는 숫자가 필요할 때</h3>
       <figure className={study.paper}><div className="pair"><Figure name="comb-desk" alt="윗줄의 1과 아랫줄의 6 중 6을 선택한 두 행 표시판"/><Figure name="comb-open" alt="앞 유리와 열선, 가림판과 두 조각 숫자판을 벌린 모습"/></div><figcaption>한 열을 선택한 채 위아래만 바꾸면 1과 6이 교대합니다. 6과 7을 바꿀 때는 다른 열을 데워야 합니다. 두 동작의 시간을 따로 잽니다.</figcaption></figure>
       <ol>
       <li>먼저 <Link href="/planar/comb/bench">화면에서 20회</Link> 읽습니다. 실제 크기의 종이로 한 번 더 읽고 큰 화면에서는 맞았던 획을 확인합니다. 위치가 힌트라면 한 글자 크기의 창을 대고 시험합니다.</li>
       <li><Link href="/planar/comb/optics">조명과 반사</Link>를 바꿔 어느 자리에서 글씨가 사라질지 확인합니다. 주위가 너무 밝으면 차광판으로 줄일 수 있는 반사인지, 앞 유리에 그대로 남는 빛인지 구분합니다.</li>
       <li>시험을 의뢰한다면 먼저 기존 관찰 용기에서 <Link href="/planar/comb/bench#sample">한 쌍과 숫자 1·6</Link>의 발광선과 전력을 검토합니다. 열선이 필요한 전자를 보내기 전에 식거나 지나치게 늘어나면 열 가닥 조립을 중단합니다.</li>
       </ol>
       <div className="actions"><Link href="/viewer?model=comb&digit=6" className="btn">두 행 표시판 3D</Link><Download file="p10-comb-card.pdf">A4 판독표</Download><Link href="/planar/comb/clock" className="btn">6과 7을 바꾸는 시간</Link></div>
       <p><Link href="/planar/electrons#handoff">전자를 외부에서 공급하는 24 V 구조</Link>에서는 숫자가 전자를 받습니다. 이 방식은 별도 장치입니다. 전자원 전원까지 포함한 전력, 총 전류, 선택한 획의 면적과 이웃 숫자의 빛을 함께 측정합니다. 전자원을 껐을 때 빛이 사라지면 직접 점화 기록에 넣지 않습니다.</p>
      </Section>
      <Section id="flow" n="04 / 11" title="빛의 모양과 액체의 흐름 따로 보기">
       <figure className={study.paper} id="bowl">
         <div className="pair"><Figure name="bowl-bench-0" alt="둥근 거울 관과 탁상 받침"/><Figure name="bowl-kiss-27" alt="손잡이를 돌리면 세 쌍이 되는 은빛 무늬"/></div>
         <figcaption>한 방울이 여섯 곳에 비칩니다. 오른쪽에서 다가가는 두 점은 같은 방울의 상입니다. 실제 합금이 쪼개지거나 두 방울이 합쳐지는 장면은 아래에서 따로 봅니다.</figcaption>
       </figure>
       <ol>
         <li><Link href="/gallium/bowl#view">거울 속 무늬와 3D</Link>를 함께 열고 손잡이를 양쪽으로 움직입니다. 방울의 이동을 보려는지, 종이만 바꿔도 생기는 대칭 무늬가 좋은지 구분합니다.</li>
         <li><Link href="/gallium/bowl/paper#read">A4 색 표적</Link>에서 ‘예제 다섯 장 읽기’를 누릅니다. 30°에서 초록, 15°에서 분홍이 우세한지 확인합니다. 색이 마음에 들면 한 장만 인쇄해서 원판으로 같은 동작을 해 봅니다.</li>
         <li><Link href="/gallium/bowl/bench">거울 두 장의 치수와 비용</Link>을 입력해 종이 받침을 출력합니다. <Link href="/gallium/bowl/photo#reader">교점 사진</Link>을 읽지 못하면 판의 휨과 시야부터 봅니다. 두 단계가 모두 맞아야 실물 크기에서도 색 변화가 보일지 시험할 이유가 있습니다.</li>
       </ol>
       <figure className={study.paper}>
        <div className="pair"><Figure name="bowl-pathdisk-30" alt="중앙 초록 타원이 가려진 기울어진 방울"/><Figure name="bowl-relaxdisk-30" alt="방울이 아래로 내려와 드러난 초록 타원"/></div>
        <figcaption>같은 각도로 돌리고 0.5초 뒤입니다. 왼쪽은 벽에 끌린 채로 남은 가정이고 오른쪽은 수직으로 돌아온 가정입니다. 색점까지 함께 돌려야 두 경우가 구분됩니다.</figcaption>
       </figure>
       <p><Link href="/gallium/bowl/drive">두 시나리오를 동시에 재생</Link>하고 <Link href="/gallium/bowl/spots">조립 오차를 바꿔</Link> 보세요. 잘 구분되지 않으면 인쇄와 거울 배치부터 고칩니다. 움직임의 원인을 알고 싶다면 <Link href="/gallium/bowl/switch">전기 연결을 바꾸고</Link> <Link href="/gallium/bowl/reader">촬영 시각이 다른 예제</Link>에서 잘못된 판단이 얼마나 생기는지 비교합니다. 이 단계의 합금과 회로는 화면에서만 다룹니다.</p>
       <div className="actions"><Download file="metal-bowl-shutter.pdf">A4 색 표적</Download><Download file="metal-bowl-card.pdf">검은 원 세 줄</Download><Download file="metal-bowl-cross.pdf">사진용 교점</Download></div>
       <figure className={study.paper}><div className="pair"><Figure name="bubble-room" alt="책상 위 작은 병에 놓인 기포 장면"/><Figure name="bubble-open" alt="앞과 옆의 종이 면을 벌린 배치"/></div><figcaption>병의 앞면에 시선을 맞추고 양옆의 빛을 바꿉니다. 카메라를 옮기면 반사광 자체가 바뀝니다. 같은 위치에서 한 번에 한 조건만 바꿉니다.</figcaption></figure>
       <ol>
        <li><b>움직이는 거울.</b> <Link href="/prism/bubble#build">뚜껑 없는 PET 병에 가림판을 씌우는 순서</Link>를 따라갑니다. 처음에는 30 cm 앞에서 기포 하나를 관찰합니다. 반사 띠가 보이면 1 m로 물러서서 맨눈으로도 보이는지 살핍니다. 양쪽 가림판을 같은 조명에서 번갈아 봅니다.</li>
        <li><b>한 방울의 곡률.</b> 기포 가운데의 투명함이 먼저 눈에 띄면 <Link href="/prism/lens#setup">한 개짜리 프리즘과 물</Link>로 넘어갑니다. 종이만 바꾸고 밝은 띠가 움직이는 방향을 비교합니다. 물이 흘러내리면 쟁반에서 닦고 프리즘과 가림판이 마른 뒤 다시 봅니다.</li>
        <li><b>분리와 합류.</b> 가장 중요한 것이 덩어리의 흐름이라면 <Link href="/prism#home">프리즘 두 개 사이의 간격</Link>을 확인합니다. 액체를 넣기 전에 윤곽과 기둥 위치를 확인합니다. 한 번이라도 새면 중단합니다. 10번 중 8번 이상 갈라졌다가 합쳐지는 것을 첫 목표로 잡습니다.</li>
       </ol>
       <figure className={study.paper}><div className="pair"><Figure name="single-macro-6" alt="물방울에 맺힌 종이 무늬"/><Figure name="prism-close" alt="투명 액체가 기둥 양옆을 감싸는 형태"/></div><figcaption>물방울에 비친 띠와 기둥에서 갈라지는 흐름입니다. 두 실험에 금속이나 기체 방전은 쓰지 않습니다.</figcaption></figure>
       <div className="actions"><Download file="prism-bubble.svg">P0 가림판</Download><Download file="prism-print.svg">P1 무늬</Download><Download file="flow-print.svg">P2 배치도</Download></div>
       <h3>회전하는 오브제는 영상으로 먼저 판단합니다</h3>
       <figure className={study.paper}><div className="pair"><Figure name="oildrum-pair-1200" alt="앞뒤에 보호판을 두고 기울게 놓은 회전 원통"/><Figure name="orbitpair-open-120" alt="분리해 놓은 막 두 장과 원통, 통기판, 기계 받침"/></div><figcaption>지름 4 mm 방울의 전체 모습과 본체를 펼친 모양입니다. 외부 빛을 받아 은빛을 내고, 액체 속에서 궤도를 유지하는 설계입니다.</figcaption></figure>
       <ol>
        <li><Link href="/gallium/track#clip">촬영한 기포의 위치를 찍어</Link> 40 mm를 지나는 시간과 실제 크기에서 보이는 테두리를 기록합니다. 흐릿하면 광원과 카메라 배치부터 바꿉니다.</li>
        <li><Link href="/gallium/season#film">2 mm와 4 mm의 영상을 보고</Link> 한 바퀴에 7~10초 걸리는 움직임을 계속 보고 싶은지 정합니다. 속도는 <Link href="/gallium/orbit#play">가상 원통</Link>에서 바꿔 봅니다.</li>
        <li>실험실에는 <Link href="/gallium/center#lab">가라앉는 강구와 두 막의 대조 시험</Link>을 먼저 요청합니다. 기포는 복원 방향이 반대입니다. 정지 후 출발과 누출 방지, 장기 구동까지 확인한 뒤에 합금 셀을 검토합니다.</li>
       </ol>
       <figure className={study.paper}><div className="pair"><Figure name="settled-whole-28800" alt="정지한 합금 방울을 담은 유리 용기"/><Figure name="settled-detail-28800" alt="유리 바닥 위 은빛 방울의 8시간 뒤 옆모습"/></div><figcaption>정지한 뒤의 첫 검사는 평판에서 합니다. <Link href="/gallium/park#film">아래에서 본 고리</Link>가 1분과 8시간 사이에 어떻게 바뀌는지 계산하고, 같은 위치에서 오일 두께와 움직이기 시작한 각도를 따로 기록합니다.</figcaption></figure>
       <p>검은 고리가 접촉한 자리처럼 보이면 <Link href="/gallium/halo#camera">흐림과 가장자리 잘림</Link>을 먼저 비교합니다. 연구실에서 광량을 교정한 뒤 <Link href="/gallium/halo#area">면적 상한</Link>을 구합니다. 반사광만으로 유리에 남은 전하까지 결정할 수는 없습니다.</p>
       <figure className={study.paper}><div className="pair"><Figure name="through-profile-45" alt="두 전극 사이의 중앙을 통과하는 방울"/><Figure name="quiet-whole-0" alt="유리 맞은편으로 방울이 내려간 뒤 위에서 전하를 읽는 고정식 기판"/></div><figcaption>연구실에서 사용할 두 자세입니다. 왼쪽은 <Link href="/gallium/pass#record">통과 중 33개 시각</Link>, 오른쪽은 <Link href="/gallium/relax#record">도착 뒤 24개 시각</Link>을 읽습니다. 한 시료를 같은 전극으로 측정한 장면은 아닙니다.</figcaption></figure>
       <figure className={study.paper}>
        <div className="pair">
         <Figure name="turn-face-0" alt="방향을 뒤집기 전 납작한 윗면"/>
         <Figure name="turn-face-5000" alt="5초 뒤 아직 유리 쪽으로 뾰족한 부분이 남은 방울"/>
        </div>
        <figcaption>같은 방울을 옆에서 봅니다. 중심이 0.1 mm 움직인 시각과 위쪽 틈이 0.1 mm 열린 시각을 따로 적으세요. 두 숫자는 <Link href="/gallium/turn#gap">기준 계산에서 약 5.32초</Link> 차이 납니다. <Link href="/gallium/attraction#test">전하가 고리에 남은 경우</Link>는 고리의 폭과 전하량을 같이 봅니다.</figcaption>
       </figure>
       <h3>은빛 방울을 책상에 올려놓을 때</h3>
       <figure className={study.paper}>
        <div className="pair">
         <Figure name="loupe-station-1430" alt="책상 위 거울과 확대경을 결합한 조명"/>
         <Figure name="loupe-eye-1430" alt="확대경을 통해 본 지름 4 mm 금속 방울"/>
        </div>
        <figcaption>왼쪽은 시선을 위로 꺾는 거울까지 넣은 배치입니다. 오른쪽은 거울을 걷고 정면에서 렌즈를 통해 본 모습입니다. <Link href="/gallium/loupe#object">시간을 움직여 방울의 모양을 비교</Link>할 수 있습니다.</figcaption>
       </figure>
       <ol>
        <li><Link href="/gallium/loupe/desk#paper">A4 배치도와 흰 점</Link>으로 햇빛이 들지 않는 실내에서 앉은 자세를 맞춥니다. 점만으로 크기가 충분한지 확인합니다.</li>
        <li>렌즈와 거울을 고정하고 <Link href="/gallium/loupe/desk#photo">곁상을 재는 사진 시험</Link>을 합니다. 부품을 추가하기 전 <Link href="/gallium/loupe/desk#cost">배송비와 예산</Link>을 확인합니다.</li>
        <li>금속 용기는 <Link href="/gallium/loupe/seal#part">막 뒤 공간과 오일 통로</Link>를 검토한 전문 제작사가 기밀·회전·파손 시험 기록을 제공할 때만 검토합니다.</li>
       </ol>
       <h3>출발한 뒤의 3 mm와 마지막 1 mm를 나눠 잽니다</h3>
       <figure className={study.paper}>
        <div className="pair">
         <Figure name="transit-face-900" alt="용기 위쪽 3 mm를 지나가는 방울"/>
         <Figure name="transit-face-5800" alt="바닥에 접근하며 아랫면이 평평해진 방울"/>
        </div>
        <figcaption><Link href="/gallium/transit#pair">표면을 구속한 계산</Link>에서 0.90초와 5.80초입니다. 9 mm 높이의 용기 안에서 4 mm 방울이 보이는 시간입니다. 조명을 만들기 전 이 움직임을 정면으로 보고 원하는 속도를 고릅니다.</figcaption>
       </figure>
       <ol>
        <li><Link href="/gallium/transit/measure#card">종이 윤곽</Link>을 100%로 인쇄합니다. 중앙선과 앞면 9 mm가 실제로 몇 픽셀인지 기록합니다.</li>
        <li><Link href="/gallium/transit/measure#mine">영상 분석기</Link>에서 제공 영상으로 먼저 3, 6, 7 mm를 읽습니다. ‘앞면 자’와 굴절 보정의 판정이 왜 다른지 확인합니다.</li>
        <li>실물은 같은 내부 치수의 밀봉품 옆면을 촬영한 자료가 있을 때 비교합니다. 마지막 눈금까지 오지 않은 방울도 따로 기록합니다. 한 번의 판독으로 대전이나 산화막을 판단하지 않습니다.</li>
       </ol>
       <p><Link href="/gallium/oxygen#lab">오일 속 산소 대조 실험</Link>에서는 녹아 있는 산소, 기포, 유리의 시작 전위를 따로 기록합니다. 외관상 맑은 오일도 산소를 품을 수 있습니다.</p>
       <p>먼저 <Link href="/gallium/memory#pair">방울과 벽의 전하가 서로 가려지는 경우</Link>와 <Link href="/gallium/vane#dry">바깥 얼룩의 신호</Link>를 확인합니다. 밀봉 용기를 주문하기 전에 같은 유리의 건조·습윤 상태와 오일의 완화 시간을 재고, <Link href="/gallium/current#volts">빈 회로 전압 파일</Link>로 1 pC가 구분되는지 검증합니다. 이 정밀 측정은 가정용 예산과 분리합니다.</p>
       <Notebook/>
      </Section>
      <Section id="metal" n="05 / 11" title="갈륨이 유리에 남긴 전하를 추적하는 순서">
       <figure className={study.paper} id="peel">
         <div className="pair"><Figure name="peel-duet-0" alt="유리에서 물러나는 둥근 방울과 가운데가 가늘게 늘어난 방울"/><Figure name="peel-layers-260" alt="유리 밑면에 붙일 세 전극을 분리해 본 모습"/></div>
         <figcaption>같은 설정 속도에서 갈륨 합금이 유리에서 떨어지는 모양이 다릅니다. 먼저 접촉부가 사라지는지 살펴보고, 그 자리에 남은 전하를 재는 방법을 시험합니다.</figcaption>
       </figure>
       <ol>
         <li><Link href="/gallium/peel#view">입체로 복원한 ②와 ③</Link>을 비교하세요. 아래가 물러난 경우와 목이 끊어진 경우를 구분합니다. <Link href="/gallium/peel/skin#depth">숨은 깊이</Link>를 바꿔도 같은 판단이 가능한지 확인합니다.</li>
         <li><Link href="/gallium/peel/read#reader">전하 판독기</Link>에서 ‘약한 신호 · 이동’과 ‘약한 신호 · 정지’를 차례로 고르고 모든 소실 시간으로 검산하세요. 처음 양을 정할 수 있는지 비교합니다.</li>
         <li><Link href="/gallium/peel/test#cost">독립 반복 수와 소요량</Link>을 정해 의뢰 기록지를 저장합니다. 집에서는 영상·기포 대조까지만 확인합니다. 실제 금속은 제품별 취급과 회수, 밀봉 시험을 담당할 기관의 견적을 따로 받습니다.</li>
       </ol>
       <h3 id="shell">유리에서 떨어진 뒤에는 틈과 전하를 함께 봅니다</h3>
       <figure className={study.paper}>
         <div className="pair"><Figure name="shell-stack-4" alt="유리와 두 원판 위쪽에 놓인 은빛 방울"/><Figure name="shell-throat-4" alt="변형된 방울과 유리 사이로 빛이 지나가는 틈"/></div>
         <figcaption>왼쪽에서 유리가 방울과 전극 사이를 가릅니다. 오른쪽은 같은 평판을 옆에서 본 모습입니다. 전하를 넣으면 금속 표면이 아래로 당겨져 틈이 좁아질 수 있습니다.</figcaption>
       </figure>
       <ol>
         <li><Link href="/gallium/shell#view">3D 압력 지도</Link>에서 곡면과 평판을 바꾸고 같은 자리를 눌러 보세요. 흰색 띠는 주변 조명이 비치는 곳입니다. 색으로 바꿔야 가장 강한 힘의 위치를 확인할 수 있습니다.</li>
         <li><Link href="/gallium/shell/card#read">A4 판독기</Link>에서 인쇄 원본을 읽습니다. B와 D의 가운데가 같은데도 양끝에서 약 1.36 mm 차이가 나는지 확인합니다. 집에서는 금속을 꺼낼 필요가 없습니다.</li>
         <li><Link href="/gallium/shell/trace#three">세 곳의 밝기</Link>에서 ‘구 21 µm’를 고르고 실제 조명 반각을 바꾸세요. 멀쩡한 구를 변형됐다고 판단할 수 있다면 광원을 먼저 고정합니다.</li>
         <li><Link href="/gallium/shell/wall#response">유리 위 자국</Link>에 반대 전하 40%와 60%를 번갈아 둡니다. 그다음 <Link href="/gallium/shell/leads#calculator">전선과 누설</Link>을 바꿔도 두 경우를 가릴 수 있는지 봅니다. 작은 차이만 남으면 <Link href="/gallium/shell/audit#data">계산 해상도와 수치</Link>를 먼저 검산합니다.</li>
       </ol>
       <div className="actions"><Download file="metal-shell-card.pdf">틈을 180배 키운 비교판</Download><Link className="btn" href="/gallium/shell/cover#shop">국내 평판 가격과 두께</Link></div>
       <figure className={study.paper} id="cups">
         <div className="pair"><Figure name="cups-centre-0" alt="유리판을 떠난 갈륨 합금과 그림자"/><Figure name="cups-pocket-49" alt="금속관 중심에 들어간 방울"/></div>
         <figcaption>두 면이 분리됐다는 것을 확인한 뒤에는 양쪽에 남은 전하를 따로 봅니다. 두 관의 입구에서 전극까지 얼마나 떨어져야 할까요?</figcaption>
       </figure>
       <ol>
         <li><Link href="/gallium/cups#rig">두 관의 3D 화면</Link>에서 ‘방울 따라가기’를 고르고 ‘도착’을 누릅니다. <Link href="/gallium/cups/guard#depth">차폐관 길이</Link>를 15 mm에서 20 mm로 바꾸고 전하 오차를 비교하세요.</li>
         <li><Link href="/gallium/cups/return#reader">전압 두 기록</Link>에서 ‘홀더만 40 mV 변화’를 고릅니다. 두 부호가 달라도 시편 전하가 0일 수 있는 이유를 49곳의 신호로 확인합니다.</li>
         <li><Link href="/gallium/cups/circuit#comb">60 Hz와 두 배 주파수</Link>를 껐다 켜고 정지 구간의 두 계산을 비교합니다. <Link href="/gallium/cups/build#order">기관의 시편 시험</Link> 전에는 같은 장치의 무접촉 왕복을 먼저 검사합니다.</li>
       </ol>
       <figure className={study.paper}><div className="pair"><Figure name="gallium-join" alt="은빛 방울 두 개의 합류"/><Figure name="gallium-open" alt="관찰창과 접촉 바닥, 아래의 전하 감지 전극을 분리한 형상"/></div><figcaption>같은 외관을 얻더라도 합금의 반사광과 기체에서 나온 섬광을 구별해야 합니다. 관찰용 빛을 켜는 실험과 모든 외부광을 끄는 실험을 분리합니다.</figcaption></figure>
       <p>유리에 남은 전하의 합이 작다면 <Link href="/gallium/force#draw">같은 합을 갖는 여러 무늬</Link>를 그려 봅니다. 이어서 <Link href="/gallium/force/meter#load">두 거리의 힘과 포착 전하</Link>를 넣어 양전하와 음전하가 섞인 경우를 검토합니다. 계기 오차보다 작은 힘은 대전이 약하다는 근거로 쓰지 않습니다.</p>
       <figure className={study.paper}><div className="pair"><Figure name="rail-section-0" alt="두 관의 안쪽을 따라 휘어진 은빛 방울"/><Figure name="rail-water-0" alt="휴대폰으로 포착할 물방울과 튜브의 옆모습"/></div><figcaption>왼쪽은 <Link href="/gallium/rail">금속을 작은 두 관에 걸친 오브제</Link>, 오른쪽은 집에서 관의 정렬과 사진 판독을 연습할 물방울입니다.</figcaption></figure>
       <p><Link href="/gallium/rail/water#set">A4 도안</Link>으로 두 튜브의 중심을 2.70 mm 간격으로 맞춥니다. <Link href="/gallium/rail/water#read">사진에서 여섯 점을 골라</Link> 물이 걸리는지 다섯 번 확인합니다. 관찰이 반복되면 금속 연구에서 <Link href="/gallium/rail/load">버티는 간격</Link>, <Link href="/gallium/rail/slide">테두리가 처음 움직이는 순간과 남은 전하</Link>, <Link href="/gallium/rail/shade">조명이 관에 비치는 양</Link>을 분리해 비교합니다.</p>
       <figure className={study.paper} id="core"><div className="pair"><Figure name="core-inner-7" alt="유리를 사이에 두고 은빛 방울 아래로 지나가는 금속선"/><Figure name="core-fixture-7" alt="유리관의 구멍으로 들어가는 전극과 두 받침"/></div><figcaption>방울이 닿는 유리 바깥 면과, 가는 전극을 교환하는 마른 통로를 분리합니다. 셀과 선의 관계를 <Link href="/gallium/core#rig">3D로 돌려 보고</Link> 전극 두 개를 따라갑니다.</figcaption></figure>
       <ol>
         <li><Link href="/gallium/core/clip#measure">공개 영상</Link>에서 방울과 관의 상대 이동을 잽니다. 벽이 회색으로 변했는지, 꼬리가 생겼는지와 이동 거리를 따로 기록합니다.</li>
         <li><Link href="/gallium/core/meter#convert">모의 전압 파일</Link>에서 ‘두 부호 기록’을 열고 ‘이 값으로 판독표 채우기’를 누릅니다. 판독 오차를 키우며 어느 시점부터 부호가 불분명해지는지 확인합니다.</li>
         <li><Link href="/gallium/core/fixture#sag">선의 처짐</Link>과 <Link href="/gallium/core/circuit#sample">입력 전류와 시간차</Link>를 비교합니다. 마른 모형에서 계기 오차를 확인한 뒤에만 기관용 시편을 검토합니다. <Link href="/gallium/core/work#minimum">중력이 줄 수 있는 일</Link>도 함께 대조합니다.</li>
       </ol>
       <figure className={study.paper} id="stagger"><div className="pair"><Figure name="stagger-split--14" alt="중간을 기준으로 서로 반대쪽에서만 드러나는 가는 금속선"/><Figure name="stagger-crown-1" alt="두 감지 구간의 경계 위를 지나는 방울"/></div><figcaption>방울은 같은 유리에 닿게 두고, 속 전극만 바꿔 <Link href="/gallium/stagger#rig">같은 시각의 두 신호</Link>를 비교합니다. 검은 공간은 유리를 숨겨 안쪽을 보여 준 자리입니다.</figcaption></figure>
       <ol>
         <li><Link href="/gallium/stagger/decode#read">전압 판독</Link>에서 ‘앞쪽 + 뒤쪽 −’를 고른 뒤 ‘숨은 네 구간’으로 바꿉니다. 모의 전압 두 파일의 도착 판정과 <Link href="/gallium/stagger/blind#motion">이동 중 신호</Link>가 어떻게 다른지 봅니다.</li>
         <li>신호가 사라져도 전하가 남는 이유를 <Link href="/gallium/stagger/blind#change">네 구간 중 하나를 바꿔서</Link> 확인합니다. 전하가 작은지, 두 부호가 섞였는지에 따라 <Link href="/gallium/stagger/design#select">117가지 배치의 순위</Link>도 바뀝니다.</li>
         <li>시편을 의뢰하기 전에 <Link href="/gallium/stagger/calibrate">얼마나 작은 용량을 검증해야 하는지</Link>를 먼저 확인합니다. 감도를 검증하지 못했다면 <Link href="/gallium/stagger/audit#bench">대조 시험</Link>에서 멈춥니다.</li>
       </ol>
       <figure className={study.paper}><div className="pair"><Figure name="tilt-bench-0" alt="양쪽 반사 각도에 맞춘 두 광원과 두 촬영 경로"/><Figure name="tilt-comb-0" alt="시료 유리 아래의 두 빗살 전극"/></div><figcaption>전하의 합과 힘만으로 부호가 남은 위치를 알기 어려우면, 아래 빗살 사이에 전기장을 걸고 두 방향의 반사광을 읽습니다. 오른쪽 두 빗살의 전압을 바꾸면 가로 전기장의 방향이 바뀝니다.</figcaption></figure>
       <p><Link href="/gallium/tilt">전하가 섞인 아홉 위치</Link>에서 출발해 <Link href="/gallium/tilt/skin">잔막만 있어도 나타나는 신호</Link>를 확인합니다. 가정에서는 가상 사진과 CSV로 먼저 비교합니다. <Link href="/gallium/tilt/bench">190개 부품의 3D 도면</Link>은 시설 검토용입니다. 국내 비교품 소계가 66만 원을 넘어 가정용 첫 구매에서 제외했습니다.</p>
       <figure className={study.paper}><div className="pair"><Figure name="head-open-0" alt="유리창과 검출기 부품의 배치"/><Figure name="head-dry-1" alt="유리창을 금속 교정판으로 바꾼 비교 시험"/></div><figcaption><Link href="/gallium/force/head#parts">빈 검출기의 3D 조립도</Link>에서 왼쪽 시료를 바꿔 봅니다. 실제 합금을 준비하기 전에 <Link href="/gallium/force/travel#empty">공기가 막을 미는 시간</Link>과 <Link href="/gallium/force/gauge#control">초기 전기력의 상한</Link>부터 확인합니다. 금속 교정판의 신호에는 유리 전하 판정을 쓰지 않습니다.</figcaption></figure>
       <p><Link href="/gallium/glass#ledger">합금과 유리에서 실제로 확인된 근거</Link>를 먼저 골라 봅니다. 합금이 필름과 전하를 주고받은 값에 유리의 면적을 곱하면 잘못된 기준이 됩니다. <Link href="/gallium/glass#compare">시편 조건을 하나씩 바꾸는 표</Link>에서 측정이 필요한 칸을 정합니다.</p>
       <p>기판을 의뢰하기 전에는 <Link href="/gallium/board#check">바깥 기판 두 장의 검사 순서</Link>에서 종이 모형을 100% 배율로 인쇄합니다. 앞뒷면을 뒤집어 신호의 길을 따라갑니다. 이때 갈륨이나 유리는 필요하지 않습니다.</p>
       <div className="actions"><Download file="metal-board-paper.svg">기판과 간격재 A4</Download><Link className="btn" href="/gallium/board#steps">접촉선 위치로 검산</Link></div>
       <p>투명 창을 전극으로 가려야 한다면 <Link href="/gallium/edge#path">옆으로 빛을 넣는 3D 경로</Link>와 <Link href="/gallium/focus#meter">시점별 수광량 계산</Link>을 먼저 확인합니다. 유리가 드러나는 속도와 전하가 약해지는 속도를 구별하려는 검사입니다. 같은 기판의 <Link href="/gallium/ratio#record">용량 기록과 무신호 상한</Link>도 대조할 수 있습니다. 집에서 오브제를 만들 때는 이 검사를 건너뜁니다.</p>
       <p>이 절은 <b>전문 시설에 의뢰할 때 확인할 항목</b>입니다. 수은과의 대조는 문헌으로만 합니다. 독립된 셋 이상의 셀로 조성·산화 이력, 유리 종류, 습도와 온도를 기록합니다. 시편 견적을 받기 전에 <Link href="/gallium#decision">합금별 안전자료와 조성 불일치</Link>부터 대조합니다.</p>
       <Grid heads={["순서","보관할 기록","다음 단계로 갈 조건"]} rows={[
        [<Link key="a" href="/gallium#wetting">1 · 움직임</Link>,"유리와 평탄한 FEP 한 장에서 같은 방울 질량으로 이동 거리, 각도, 전후 모습, 붙잡힌 횟수","여러 번 지나도 구르며 투과광에서 창이 가려지지 않음"],
        [<Link key="b" href="/gallium/optics">2 · 닿았던 자리</Link>,"위에서 찍은 윤곽과 아래에서 본 간격. 필요할 때만 편광 시험대 의뢰","가까워진 면적과 새로 드러난 영역, 잔류막의 연결을 구분"],
        [<Link key="c" href="/gallium/measure#analyzer">3 · 전하가 생겼나</Link>,"빈 셀, 정지, 미리 대전된 비접촉 대조와 이동 방울의 두 센서 기록","가짜 신호보다 큰 차이가 나며 수집한 양과 벽·방울·외부 누설의 수지가 일치"],
        [<Link key="d" href="/gallium/slide#trial">4 · 어떻게 사라지나</Link>,"분리 직후부터 같은 위치의 감쇠, 판 저항, 움직이는 동안의 흡수량","속도에 따라 생성량이 달라지는 경우와 누설을 분리"],
        [<Link key="e" href="/gallium/back#trial">5 · 같은 양으로 어디가 빛나나</Link>,"고정된 좁은 받침과 넓은 받침을 비교. 전하량·분포·시작 전자·이온 귀환","전하 감소를 포함해도 이득이 남는지 확인. 아래쪽 섬광을 위쪽으로 세지 않음"],
        [<Link key="f" href="/gallium/patch#decision">6 · 한 곳에 남길 수 있나</Link>,"방울 중심이 0, 2, 4 mm 지점을 지날 때 유리 전체와 처음 4 × 4 mm의 전하를 동시에 기록","뒤에서 새로 생긴 전하, 옆으로 퍼진 전하와 사라진 전하를 구분할 수 있는지 확인"]
       ]}/>
       <figure className={study.paper}><div className="pair"><Figure name="bench-room" alt="유리 밑을 편광으로 관찰하는 시험대"/><Figure name="flare-open" alt="방울이 놓인 유리 아래의 빈 공간과 받침"/></div><figcaption>접촉을 읽는 광학계와 네온의 들뜸을 바꾸는 받침입니다. 두 시험에 같은 창을 썼더라도 아래 광학 부품과 금속판이 전기장을 바꿉니다.</figcaption></figure>
       <figure className={study.paper}><div className="pair"><Figure name="patch-macro-0" alt="네모가 드러난 직후 방울과 유리 사이의 들뜸 분포"/><Figure name="patch-macro-6" alt="더 이동한 방울과 자국 사이로 넓어진 빛의 분포"/></div><figcaption>전하가 있는 구역을 다 지나간 시점과 더 움직인 뒤의 계산입니다. 실제로 시험할 때는 카메라를 고정하고 같은 노출로 방울의 윤곽과 빛의 위치를 함께 기록합니다.</figcaption></figure>
       <h3>한 방울이 튀어 올랐다면</h3>
       <figure className={study.paper}><div className="pair"><Figure name="sleeve-macro-20" alt="두 띠와 방울이 보이는 공간"/><Figure name="annular-copper-20" alt="두 개의 감지 전극과 가운데 받침이 설 자리"/></div><figcaption>왼쪽은 유리 바닥에서 2 mm 높이에 중심을 둔 방울입니다. 오른쪽은 바닥으로부터 4 mm 아래에 놓을 기판입니다. <Link href="/gallium/annular#wiring">배선과 신호 변화</Link>를 비교하고 <Download file="metal-annular-sheet.svg">기판과 받침 실물 크기</Download>로 치수를 확인합니다.</figcaption></figure>
       <p><Link href="/gallium/bounce#flight">같은 높이를 지나는 두 시점</Link>과 <Link href="/gallium/catch#local">파형의 두 구간</Link>을 맞춥니다. 저압 기체를 시험하기 전에 <Link href="/gallium/sleeve#compare">전극을 옮긴 모형</Link>에서 측정 장치가 바꾼 전기장을 확인합니다. 신호가 충분히 커도 <Link href="/gallium/annular#blind">세 전극이 놓치는 분포</Link>가 있으므로 <Link href="/gallium/lift#experiment">발광 시각과 전하 측정</Link>을 함께 봅니다.</p>
       <h3>전하를 따로 공급하는 방법을 검토한다면</h3>
       <figure className={study.paper}><div className="pair"><Figure name="split-front-28" alt="전체 시험판과 네 금색 전극"/><Figure name="split-macro-28" alt="유리 사이에서 마주 보는 두 액체금속의 둥근 가장자리"/></div><figcaption>전극과 가까이 있다가 멀어진 두 방울입니다. 이 구조에는 외부 전원이 필요합니다.</figcaption></figure>
       <p><Link href="/gallium/split#device">전극을 유리 뒤에 둔 3D 모형</Link>에서 방울을 움직이고 <Link href="/gallium/posts">유리 받침 여섯 개의 위치</Link>를 확인합니다. 실험실에서 금속을 넣기 전에는 <Link href="/gallium/ammeter">50 mV 전기 신호의 대조 시험</Link>과 <Link href="/gallium/loop#reader">파형 판독기</Link>로 시작합니다. 누설 반례를 정상으로 판단하면 방전 시험으로 넘어갈 근거가 없습니다.</p>
       <p>전하 측정 전에 <Link href="/gallium/oxide">산소에 노출된 순서와 접촉 흔적</Link>을 구분합니다. 자국이 보이면 <Link href="/gallium/streak">금속과 연결된 띠의 영향</Link>을 따로 확인합니다. 한 번의 이동 동안 <Link href="/gallium/induction">방울과 두 면의 전기 신호, 빛의 시각</Link>을 함께 기록합니다. 늦게 읽은 전하만으로 합금의 대전 성능을 판정하기 어렵습니다.</p>
       <p>방울이 돌아오는 길에 같은 자국을 덮으면 결과가 달라집니다. 첫 왕복부터 가는 길과 오는 길을 따로 저장합니다. 각 위치에서 얼마나 남을지 먼저 예측해 두고 다음 위치의 기록을 열어 봅니다. <Link href="/gallium/patch#mix">뒤쪽 유리에서도 전하가 생겼을 때</Link>의 예측이 틀리면 표면을 더 가공하기 전에 생성량과 누설을 다시 구분합니다.</p>
       <figure className={study.paper}><div className="pair"><Figure name="reader-open" alt="유리 시편과 아랫틀을 구리 전극 기판 위에서 벌린 조립도"/><Figure name="reader-macro" alt="유리 뒤의 구리판 세 장과 한가운데 방울"/></div><figcaption>세 판에 흐르는 전류를 적분해 처음 전기와 새로 생긴 전기를 나눕니다. 전극을 가까이 하면 신호는 커지고, 방울 중심의 위치를 잘못 읽었을 때의 오차도 커집니다.</figcaption></figure>
       <p><Link href="/gallium/reader#inverse">연습 기록으로 대전 비율을 복원</Link>한 뒤 <Link href="/gallium/reader#accuracy">0.2 mm 늦게 찍은 기록</Link>과 바꿔 봅니다. 출발 시점, 2 mm, 4 mm 기록이 같은 설명에 맞아도 1 mm 기록에서 틀릴 수 있습니다. 세 전극, 영상, 기록 시계의 동기화와 지연 보정을 먼저 의뢰합니다.</p>
       <p>합금이 깨끗이 이동하지만 이탈 직후의 대전량이 검출 한계 이하면, <Link href="/gallium/pressure#test">막의 아래쪽만 유리에 닿게 하는 실험</Link>을 분리해 검토합니다. 금속 없이도 눌렀다 놓았을 때 아랫면에 전하가 남는지 먼저 확인할 수 있습니다.</p>
       <p>늦게 잰 미검출을 근거로 유리를 포기하기 전에 <Link href="/gallium/timing#clock">첫 측정 시각과 평균 시간</Link>을 확인합니다. 가장 빠른 변화에 근거가 없다면 그 전에 사라진 전하의 상한을 열어 둡니다.</p>
       <p>양쪽 부호의 전하가 섞이면 큰 면적에서 읽은 합계만으로 대전 부족을 판단하기 어렵습니다. 이송보다 전하가 오래 남는 시편에서만 <Link href="/gallium/sign">양면 판독과 순전하 대조</Link>를 추가로 의뢰합니다.</p>
       <p>기체 속에서 섬광을 확인한 다음에는 <Link href="/gallium/flash">각도와 시간에 따른 입사량</Link>을 확인합니다. <Link href="/gallium/guide">녹색 변환층과 집광판</Link>을 넣으면 금속과 벽이 같은 상태를 유지하는지부터 다시 검증합니다. 집에서 직접 만드는 단계의 비용과 분리합니다.</p>
       <p>첫 시험에 필요한 것은 <Link href="/gallium/measure#protocol">교정과 대조 기록</Link>입니다. 먼저 빈 셀과 접촉 없는 이동을 처리한 뒤 실제 기록을 같은 프로그램에 넣습니다. 불확도보다 작은 값을 0으로 반올림하지 않습니다. 대전량 자체가 작다면 아래 받침 실험을 미루고 <Link href="/gallium#texture">바닥 재질과 잔류물</Link>부터 바꿉니다.</p>
       <div className="actions"><Download file="metal-protocol.txt">기관별 검토 요청안</Download><Link href="/gallium/measure" className="btn">두 전극의 합성 기록</Link><Link href="/gallium/decay#fit" className="btn">누설 분석기</Link></div>
       <h3>섬광의 시각과 위치를 어떻게 비교할까</h3>
       <p>아래 표는 전하량을 먼저 확인한 뒤 독립된 광학 시험에 씁니다. 외부 조명과 셀의 전기 구동은 모두 끕니다. 미리 고정한 검출 시각 범위, 위치, 암계수 한계를 넘는 후보가 하나라도 있으면 해당 회차에 1을 씁니다. 방울이 움직이지 않아도 움직인 것처럼 시간을 부여하는 대조도 필요합니다.</p>
       <p>합금이 움직이는 셀, 합금이 고정된 셀, 빈 셀의 세 종류를 각각 세 개씩 준비합니다. 검출기만 차광하는 대조는 이동 셀을 다시 씁니다. 같은 번호끼리 짝지어 20회씩 총 240회입니다. 이동 셀마다 16회 이상, 각 대조에서 1회 이하를 <b>후속 시험에 쓸 임시 기준</b>으로 둡니다. 반복 횟수가 독립 셀의 수를 대신할 수 없습니다. 차광 대조에서 사건이 잡히면 빛과 전기 잡음부터 분리합니다.</p>
       <LabSheet kind="alloy"/>
       <p>후보가 충분하면 <a href="#flash">두 방향의 위치와 분광 대조</a>로 넘어갑니다. 스펙트럼은 빛을 파장별로 나눈 기록입니다. 네온의 선들이 맞아도 위쪽 셀인지 아래쪽 틈인지 확인해야 합니다. 반사형 오브제에는 무전원 직접 발광 목표를 적용하지 않습니다.</p>
      </Section>
      <Section id="film" n="06 / 11" title="적층형 대조 · 맨 뒤의 8이 얼마나 가려질까">
        <p>
          관 안에는 숫자 모양의 금속판 열 장이 있습니다. 선택한 숫자의 주변 기체만 빛나도 앞에 있는 금속은
          그대로 남습니다. 전자를 받는 망 두 장의 가로살을 줄이면 뒤의 획이 더 보일까요? 망을 바꿔 같은 숫자를
          확인해 보세요.
        </p>
        <ReadDeck />
        <h3>같은 질문을 실물 크기에서 반복합니다</h3>
        <ol>
          <li>
            <b>인쇄 축척부터 확인합니다.</b> 먼저 A4 일반지에 ‘실제 크기 100%’로 찍습니다. 자로 잰 50 mm
            기준선이 0.5 mm 이상 차이 나면 페이지 맞춤을 끄세요. 통과하면 프린터에 맞는 투명 필름에 인쇄하거나
            출력소에 맡깁니다.
          </li>
          <li>
            <b>앞뒤를 고정합니다.</b> 01번을 눈 쪽에 두고 양옆 십자선을 맞춰 12번까지 겹칩니다. 03번과 11번은
            둘 다 A로 시작합니다. 가장자리만 종이 집게로 고정하고 흰 바탕 앞에 세웁니다. 이어 두 망만 C로 갈아
            끼웁니다.
          </li>
          <li>
            <b>정답을 미리 보여 주지 않습니다.</b> 교체용 주황 숫자 도안도 같은 축척으로 출력합니다. 보조자만
            순서표를 봅니다. 시편을 가린 상태에서 해당 숫자의 검은 필름 한 장을 같은 번호의 주황 필름으로 바꾼
            뒤 공개합니다. 중앙에 가로 16 mm, 세로 14 mm 창을 낸 불투명한 종이로 번호와 아래쪽 연결부를
            가립니다. ‘없음’에서는 전부 검은 필름을 씁니다. 숫자마다 2회, 전부 검은 상태 20회를 섞어 정면 50
            cm에서 읽습니다. 한 조건을 마칠 때까지 답을 알려 주지 않습니다.
          </li>
          <li>
            <b>앞쪽 판을 한 장씩 빼 봅니다.</b> 8을 자꾸 3으로 읽으면 왼쪽 고리를 막는 판의 번호를 찾습니다.
            정면에서 통과한 뒤에만 층 중심 간격을 1.5 mm로 유지할 수 있는 간격재를 써서 좌우 15°를 따로
            시험합니다. 필름끼리 붙인 시험은 정면만 비교합니다.
          </li>
        </ol>
        <div className="actions">
          <Download file="r4-ac.svg">실물 크기 도안 A·C</Download>
          <FilmKit />
          <Link className="btn" href="/nixie#r4">
            R4 전극층 확인 <Icon name="cube" />
          </Link>
        </div>
        <p>
          <b>정답 18/20 이상, 빈 화면 오인 1/20 이하</b>를 각 조건의 1차 기준으로 제안합니다. 하나만 통과하면
          해당 망을 남기고, 둘 다 실패하면 같은 획을 덮는 숫자부터 옮깁니다. 둘 다 통과하면 가로살이 많은 A를
          기준으로 남깁니다. C는 지지점 사이가 길어지므로 휨 시험이 필요합니다. 관찰자마다 A와 C의 순서를
          번갈아 바꾸세요.
        </p>
        <p className="hint">
          화면, 필름, 실제 관은 각기 다른 시험입니다. 유리 굴절을 포함한 계산에서 가장 나쁜 시야는 −16.875°의
          숫자 1이었습니다. 가리지 않은 면적이 A에서 17.5%, C에서 20.2%였어도 사람이 읽을 확률은 직접 측정해야
          합니다. <Link href="/viewer?model=nixie">기준관을 3D로 돌려 보기</Link>에서는 별도의 원형 선재
          구조와 유리 반사를 관찰할 수 있습니다.
        </p>
      </Section>
      <Section id="motion" n="07 / 11" title="보드 대조 · 움직임과 빛의 시점을 맞추기">
        <p>별도 조명이 움직임에 반응하는 경우를 위한 선택 시험입니다. 갈륨이 유리에 남기는 전하와 액체의 미감을 이 보드로 판정하지 않습니다. 액체 시험과 작업대를 분리합니다.</p>
        <p>
          먼저 기울기를 읽는 작은 컴퓨터 micro:bit V2로 움직임을 연습합니다. 보드는 한쪽 방향을 기억한 뒤
          반대편으로 충분히 넘어갈 때만 LED를 켭니다. 최대 각도를 18°와 25°로 바꾸고 시간 막대를 움직여
          보세요. 가속도계가 읽는 가로축 값이 −340 mg보다 작았다가 +340 mg보다 커지거나, 그 반대일 때 한 번
          켜집니다. 여기서{" "}
          <a href="https://microbit-micropython.readthedocs.io/en/v2-docs/accelerometer.html">mg</a>는 중력
          가속도의 천분의 일입니다. 천천히 기울이면 약 20°에 해당합니다.
        </p>
        <TiltPreview />
        <h3>PC와 보드를 연결하는 순서</h3>
        <ol>
          <li>
            <b>프로그램을 옮깁니다.</b> 아래 파이썬 파일을{" "}
            <a href="https://python.microbit.org/v/3">공식 편집기</a>에서 엽니다. USB 데이터 케이블로 PC에
            연결하고 ‘Send to micro:bit’를 누릅니다. 브라우저에서 직접 전송이 안 되면 실행 파일인 HEX를
            내려받아
            <a href="https://microbit.org/get-started/user-guide/transfer-code-to-the-microbit/">
              {" "}
              MICROBIT 드라이브에 복사합니다
            </a>
            . 드라이브가 없으면 충전 전용 케이블인지 확인합니다. 쓰기가 끝나면 분리합니다.
          </li>
          <li>
            <b>거치대는 종이로 만듭니다.</b> 실물 크기로 출력해 실선을 자르고 점선을 접습니다. 밑면 70 mm,
            옆면 두 개가 각 50 mm인 삼각기둥을 붙입니다. 통풍되는 절연 케이스에 보드를 넣고 옆면에 고정합니다.
            보드의 좌우가 밑면의 긴 모서리와 평행해야 합니다.
          </li>
          <li>
            <b>전원은 PC의 일반 USB 데이터 포트만 씁니다.</b> 충전 전용 포트와 보조 배터리를 피하고 외부 핀은
            비워 두세요. 전원을 연결한 뒤에는 기판에 손대지 않습니다. 선을 느슨하게 두고 받침을 천천히 한쪽
            25°로, 이어 반대쪽 25°로 움직입니다. 처음에는 소등, 반대쪽에서 약 0.9초 동안 빛이 줄어드는 것이
            예상 동작입니다. B로 숫자 모드에 들어가 A를 눌러 표시가 바뀌는지 확인한 뒤 B로 돌아옵니다.
          </li>
          <li>
            <b>같은 길이의 영상을 비교합니다.</b> 스마트폰을 고정해 중앙에 LED, 왼쪽에 배경을 담고 초점과
            노출을 고정합니다. 처음 3초는 정지합니다. 이후 잔광이 끝날 때까지 기다리며 좌우를 20회 반전합니다.
            같은 길이의 정지 구간도 20개 찍습니다. 각 반전과 첫 점등의 시각을 기록합니다.
          </li>
        </ol>
        <div className="actions">
          <Download file="afterglow.py">보드 프로그램</Download>
          <Download file="bench.svg">거치대·각도 눈금</Download>
          <Link className="btn" href="/lab#photo">
            영상 분석기 <Icon name="arrow" />
          </Link>
        </div>
        <p>
          반전 20회 중 18회 이상 한 번씩만 켜지고 정지 20구간에서 1회 이하로 켜지면 촬영 조건을 유지합니다.
          숫자는 보이는데 반전에 반응하지 않으면 좌우축과 각도를 확인합니다. 정지 중에 켜지면 받침 흔들림과
          케이블 당김을 점검합니다. 이상 발열이나 냄새가 나면 전원을 끄고 시험을 중단합니다.
        </p>
        <p className="hint">
          빛의 에너지는 USB가 공급합니다. 기울기 시연은 동작과 촬영 조건을 정하는 단계입니다.{" "}
          <a href="https://microbit.org/get-started/user-guide/electrical-product-guidance/">
            제조사 전기 안전 지침
          </a>
          과 <Link href="/lab#bench">설치 방법</Link>을 확인하세요.
        </p>
      </Section>
      <Section id="quote" n="08 / 11" title="발주 전에 실패 비용부터 나누기">
        <p>
          시편은 같은 조건으로 만든 시험용 물건입니다. 한 개를 20번 켰을 때는 그 한 개의 반복성을, 따로 만든
          세 개를 비교할 때는 제작 편차를 볼 수 있습니다. 먼저 제작 가능 여부와 최소 시험의 가격을 묻고,
          결과가 좋을 때만 다음 묶음을 검토합니다.
        </p>
        <Grid
          heads={["요청 순서", "받아야 할 자료", "빠져 있으면"]}
          rows={[
            [
              "공정 검토",
              "수은 무첨가·교차 오염 방지 이력, 재료 성분, 누설 측정 한계와 차폐·회수 방법",
              "제작 보류. 가정 반입 제외",
            ],
            [
              "최소 시험",
              "닉시관은 단일 숫자 한 개, 조명은 반복 이동과 유리의 잔류막 확인",
              "누설·균열·흑화가 생기면 공정 검토로 복귀",
            ],
            [
              "비교 견적",
              "닉시관은 2종 × 3개, 조명은 한 재질당 3종 × 3개. 준비비와 단가, 시험·차폐·세금·운송비",
              "항목이 빠지면 총액 판정 보류",
            ],
            [
              "후속 시험",
              "24 h·100 h 열화, 분광, 불량 재제작과 회수 비용을 분리",
              "기본 시험이 실패하면 집행하지 않음",
            ],
          ]}
        />
        <p>
          전극 STEP 파일은 금속 부품의 3차원 형상입니다. 지지대, 용접, 유리 관통부와 밀봉을 설계할 수 있는지
          업체가 먼저 확인해야 합니다. 충전 가스의 순도·조성, 절대압과 온도, 조립 공차와 누설 시험 결과는
          시편마다 요청합니다. 받은 견적은 가정용 5만 원과 별도 예산으로 판단하세요.
        </p>
        <div className="actions">
          <Download file="p10-request.txt">평면 가공 검토</Download><Download file="metal-protocol.txt">합금 시험 검토</Download><Download file="request.txt">적층형과 구리 대조</Download>
          <Link className="btn" href="/nixie#r1">
            전극 도면 고르기 <Icon name="arrow" />
          </Link>
        </div>
      </Section>
      <Section id="strike" n="09 / 11" title="적층형 대조 · 가장 켜기 힘든 숫자">
        <p>
          점화 전압은 꺼진 관에서 방전이 처음 시작될 때 양단에 걸린 전압입니다. 유지 전압은 그 뒤 빛이
          안정됐을 때 잽니다. USB 입력과 관 양단 사이에 전압을 높이는 회로가 있으면 양쪽 수치가 다릅니다.{" "}
          <Link href="/discharge">기체가 빛을 내는 과정</Link>에서 구분을 확인하세요.
        </p>
        <div className={styles.comparison}>
          <figure>
            <Figure name="insert-8-49" alt="R1 전극 앞면에 놓인 양극 망 한 장" />
            <figcaption>R1 · 망이 맨 앞에 한 장</figcaption>
          </figure>
          <figure>
            <Figure name="split-8-49" alt="R2 숫자 사이에 자리한 두 양극 망" />
            <figcaption>R2 · 망이 두 곳으로 분리</figcaption>
          </figure>
        </div>
        <ol>
          <li>
            <b>공정부터 시험합니다.</b> 단일 숫자 시편이 새지 않고 순수 네온에서 점화되는지 확인합니다. 방전이
            한 점에 몰리거나 검게 변하면 다층 제작을 멈춥니다.
          </li>
          <li>
            <b>망 배치만 비교합니다.</b> R1은 맨 앞에 한 장, R2는 두 번째와 아홉 번째 숫자 뒤에 각각 한 장을
            둡니다. 숫자 순서·전극 표면·가스·압력은 맞춥니다. R4는 숫자와 망 모양도 바뀌어서 이 전압 비교에서
            뺍니다.
          </li>
          <li>
            <b>검사 조건을 고정합니다.</b> 시험실이 암실 대기 시간, 전압 상승률, 전류 제한, 점화로 인정할
            신호와 대기 한도를 먼저 기록합니다. 관 6개에서 숫자 10개를 20번씩 확인합니다. R2는 같은 전위에 둔
            두 망의 전류를 별도로 읽습니다. 한 망에만 전류가 흐르면 분할 효과를 재검토합니다.
          </li>
          <li>
            <b>실패를 지우지 않습니다.</b> 미점화와 다른 숫자의 동시 점등은 각각 실패로 기록합니다. 전부
            정상일 때만 각 관의 숫자별 전압 20개를 작은 순서로 놓고 19번째 값을 취합니다. 이 값이 표본의
            95백분위입니다. 구조마다 30개 값 중 가장 큰 값을 비교합니다.
          </li>
        </ol>
        <LabSheet kind="strike" />
        <p>
          예를 들어 R1의 최악값이 160 V라면 15% 낮춘 문턱은 136 V입니다. R2가 132 V이면 상대 목표를 넘었지만
          120 V에는 아직 12 V가 남습니다. 판독률이 떨어지거나 특정 숫자만 어두워지면 전압이 낮아도 채택하지
          않습니다.
        </p>
        <p>
          <b>다음 변경은 한 번에 한 가지입니다.</b> 구조가 유망하면 같은 구조에서 순수 네온과 조성이 확인된
          네온·아르곤 혼합 기체를 비교합니다. 점화 지연이 큰 경우에는 같은 관의 암실 대기와 외부 광원 조건을
          분리해 봅니다. <Link href="/nixie#trial">후속 비교와 기각 조건</Link>
        </p>
      </Section>
      <Section id="flash" n="10 / 11" title="구리 대조 · 빛이 관 안에서 났는지 확인하기">
        <p>다음은 고체 구슬용 비교 시험입니다. 두 방향에서 위치를 확인하는 원칙을 합금에도 적용합니다. 고체 입자에서 섬광이 검출돼도 액체가 흐르는 오브제의 검증은 별도로 진행합니다.</p>
        <p>
          기체만 넣은 빈 셀이 움직일 때도 카메라에 반짝임이 잡힐 수 있습니다. 빈 셀은 배경 반사를, 같은 지름의
          유리 구슬은 입자 움직임만으로 생길 수 있는 효과를 확인합니다. 세 번째 조건이 지름 2.8 mm의 매끈한
          구리 한 알입니다. 셀마다 구슬을 바꿔 넣지 않고 조건별로 독립 밀봉한 세 개씩을 씁니다.
        </p>
        <Link href="/viewer?model=baro">3D 관찰실에서 유리와 구슬 위치 확인하기 →</Link>
        <Cameras />
        <ol>
          <li>
            <b>실험실에서 운동을 맞춥니다.</b> 이중 파편 차폐와 고정 시험대를 확인합니다. 셀에는 전원을
            연결하지 않고 외부 코일도 쓰지 않습니다. 같은 노출에서 30초 정지 영상을 먼저 얻습니다. 시험대 반전
            시각과 각도, 구슬 속도·충돌 횟수도 기록합니다. 같은 지름이어도 구리와 유리의 질량은 다릅니다.
          </li>
          <li>
            <b>반전마다 최대 한 번 셉니다.</b> <Link href="/lab#photo">영상 분석기</Link>에서 셀 시험을
            고릅니다. 중앙 밝기에서 옆 배경 밝기를 뺀 값이 평소 평균보다 5표준편차 이상 커지는지 봅니다.
            분석기는 작은 잡음에 대비해 최소 차이를 2로 두며 문턱을 초과한 구간의 시작을 찾습니다. 반전 뒤
            0.5초 안에 시작한 경우만 기록합니다. 시편별 영상 CSV와 반전 시각 20개를
            <Link href="/barometric#compare"> 반전별 판독기</Link>에서 대조한 뒤 아래 시험표로 옮깁니다.
          </li>
          <li>
            <b>반사와 포화를 먼저 거릅니다.</b> 자동 노출이 바뀌거나 가장 밝은 부분이 하얗게 뭉개지면
            재촬영합니다. 빈 셀도 반짝이면 외부 반사와 카메라 조건부터 확인합니다. 유리에서도 자주 보이면 입자
            공통 효과로 따로 추적합니다. 균열·분진·금속막·이상음이 생기면 즉시 중단합니다.
          </li>
        </ol>
        <LabSheet kind="flash" />
        <p>
          구리 셀 세 개가 각각 20회 중 16회 이상, 빈 셀과 유리 셀 여섯 개가 각각 1회 이하일 때만 구리 효과의
          후보로 남깁니다. 두 방향에서 발광 위치를 맞추고 분광기로 빛을 파장별로 나눠 충전 기체의 고유한 선과
          대조합니다. 외벽의 방전과 반사를 배제한 뒤 1 m에서 운동 시점을 모르는 세 명 중 두 명이 반복해서
          감지하는지 확인합니다.
        </p>
        <details>
          <summary>섬광이 너무 짧거나 충격이 문제가 되면</summary>
          <p>
            지름 2.8 mm 구리 한 알이 30 mm 내려올 때 중력이 제공하는 에너지는 약 30 μJ입니다. 0.5초 동안 평균
            0.1 lm을 내려면 가장 유리한 파장의 빛으로도 약 73 μJ가 필요합니다. 한 번의 낙하만으로 목표에 닿지
            못하므로 짧게 반응하는 장식물로 평가하거나 에너지 공급 방식을 바꿉니다.
          </p>
          <p>
            충격 문제에는 <Link href="/barometric#charge">관 밖에서 전하를 만드는 방식</Link>을 따로
            시험합니다. 시험실에서 모의 부하와 무수은 성분을 확인한 표시등부터 거쳐 밀봉 셀로 넘어갑니다. 지속
            시간이 짧으면 <Link href="/barometric#energy">시계의 탈진기</Link>로 외부 추의 낙하를 여러
            구간으로 나눕니다. 처음 높이가 같은 자유 회전과 비교해 섬광 횟수와 총 광량을 모두 기록합니다.
          </p>
          <p>
            실내에서 잔광이 더 오래 보여야 한다면{" "}
            <Link href="/barometric#relay">섬광을 감지해 LED를 켜는 방식</Link>도 비교할 수 있습니다. 중앙의
            실제 기체광과 둘레의 USB 조명을 각각 차단해 어느 쪽에서 얼마만큼의 빛이 나오는지 분리해서
            기록합니다.
          </p>
        </details>
      </Section>
      <Section id="finish" n="11 / 11" title="어디까지 성공했는지 남겨 두세요">
        <Grid
          heads={["말할 수 있는 결과", "필요한 증거", "다음 확인"]}
          rows={[
            ["평면판 판독","17°에서 18/20 이상, 같은 글자의 반복 오독 없음","위치 단서를 뺀 종이 대조와 실제 조립 시간"],
            ["반사형 장식 효과","목표 거리에서 움직이는 반사광이 보이고 같은 크기의 방울에서 반복","흐름의 연속성, 누설과 다시 작동시키는 방법"],
            ["합금이 유리에 남긴 전하","비접촉 대조·전하 수지·노출 면적·감쇠 시각·오차","기체 쪽 분포와 독립된 광검출"],
            ["24 V 주입식의 가능성","전극간 전압, 주입원 전력, 10개 숫자의 실제 빛과 오독률","부품 수, 수명과 열화까지 포함한 비용 비교"],
            [
              "기존 필름과 보드의 비교 시험",
              "필름 판독과 USB 반전 각각 18/20 이상, 대조 오인 1/20 이하",
              "날짜·관찰자가 달라도 같은지 반복",
            ],
            [
              "적층형 관 양단 점화 개선",
              "미점화·오점등 없이 R2의 최악값 15% 이상 감소, 판독률 유지",
              "120 V 이하 목표와 승압 없는 24 V 직접 점화를 각각 기록",
            ],
            [
              "기체 섬광 확인",
              "시편별 횟수, 두 방향 위치, 기체 분광선 일치, 외부 방전 배제",
              "1 m 관찰과 보정된 광량 측정",
            ],
            [
              "장식등 시제품 후보",
              "반전 뒤 0.5초 평균 광속 0.1 lm 목표와 눈으로 보이는 시간을 함께 확인",
              "장기 마모·누설·파손·감전 및 소비자 안전 검토",
            ],
          ]}
        />
        <p>
          광속은 사람이 볼 수 있는 빛의 총량을 눈의 파장별 감도에 맞춰 나타낸 값이며 단위는 lm입니다. 카메라
          영상의 픽셀 값은 이 단위로 바로 바꿀 수 없습니다. 측정실에 보정된 광속의 시간 기록을 요청합니다.
        </p>
        <p>
          닉시관은 최초, 24시간, 100시간 뒤 같은 전류에서 사진과 점화·유지 전압을 비교합니다. 판독률 저하,
          국소 발광, 흑화나 누설이 생기면 원인을 해결하기 전까지 실사용을 보류합니다. 조명은 시험실이 검토한
          하중 범위에서 최초, 100회, 1,000회 작동 뒤 각각 20회 다시 비교합니다. 관벽 상태와 발광 지연도
          기록합니다. 이 선별 시험으로 제품 수명이나 가정용 안전 적합성은 확정할 수 없습니다.
        </p>
        <p>
          원본은 <b>날짜 / 구조 / 시편 번호 / 회차</b> 순서로 보관하세요. 같은 폴더에 사용한 도면 버전,
          기체·노출·측정기 설정, 실패 기록, 원본 영상과 파형을 둡니다. 도면이나 시험 조건이 바뀌면 별도
          묶음으로 시작합니다.
        </p>
        <div className="actions">
          <Link className="btn primary" href="/lab#log">
            비교용 필름과 보드 기록 <Icon name="arrow" />
          </Link>
          <Link className="btn" href="/library#files">
            도면과 연구 자료
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
