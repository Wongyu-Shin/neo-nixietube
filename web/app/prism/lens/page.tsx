import Link from "next/link";
import { Paper, Section, Download, Figure, Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import Assembly from "../../study/Assembly";
import { Lens, Footprint } from "./Lens";
import data from "../single.json";
import pattern from "../stripe.json";

export const metadata = { title: "물 한 방울에 비친 은빛 줄무늬" };
const toc = [
  ["start", "만칠천 원대 첫 실험"],
  ["setup", "프리즘의 방향"],
  ["glint", "줄무늬와 흰 종이"],
  ["hold", "경사면의 물방울"],
  ["print", "무늬를 고른 원리"],
  ["judge", "무엇을 확인할까"],
];
const example = data.checks.at(-1)!;
const good = data.table.filter((r) => r.low >= 66 && r.high <= 87);
export default function Page() {
  return (
    <Paper
      index="02 P1  /  WATER LENS"
      title="물 한 방울에 비친 은빛"
      summary="프리즘 뒤에 줄무늬 종이를 세웁니다. 관찰자가 조금만 움직여도 굽은 밝은 띠가 물방울 위를 지나갑니다. 금속처럼 보이는 흐름에서 빛의 역할을 따로 확인하는 첫 실험입니다."
      sections={toc}
    >
      <Section id="start" n="01 / 06" title="물방울에 색을 넣지 않고 빛을 휘기">
        <figure className={s.heroPic}>
          <Figure name="single-macro-6" alt="접촉 지름 2.8 mm인 물방울에 굽은 흰 띠가 지나가는 확대 장면" />
          <figcaption>
            1개짜리 프리즘 · 눈높이 +6° · 물 4 µL. 아크릴과 물, 공기, 인쇄면을 지나는 빛을 추적했습니다.
            물에는 투명한 유전체의 굴절률만 썼습니다.
          </figcaption>
        </figure>
        <p>
          수은처럼 보이는 장면에는 크게 두 요소가 있습니다. 하나는 나뉘고 합쳐지는 흐름이고, 다른 하나는
          표면을 따라 휘는 반사광입니다. 여기서는{" "}
          <b>실제로 작은 물방울이 줄무늬를 어떻게 바꿔 보이게 하는지</b>부터 시험합니다. 손을 대지 않아도
          눈높이만 바꿔 밝은 띠를 움직일 수 있습니다.
        </p>
        <p>
          <a href="https://roroworld.kr/product/투명-아크릴-프리즘-직각-프리즘-50mm/16961/">
            직각 아크릴 프리즘 50 mm 1개
          </a>
          의 판매 표시가 8,400원, 기본 배송 4,400원, 출력물과 작은 점적 도구에 2,000원을 가정하면
          14,800원입니다. 여기에 15%를 남긴 금액은 <b>17,020원</b>입니다. 집에 물, 받침 쟁반과 자가 있다고
          가정했습니다. 결제 전 크기, 재질, 배송비와 최소 수량을 확인하세요.
        </p>
        <div className="actions">
          <Download file="prism-print.svg">비교 카드 A4</Download>
          <a className="btn" href="#glint">
            먼저 눈높이 바꾸기
          </a>
          <Link className="btn" href="/prism">
            흐르는 두 장짜리 모형
          </Link>
          <Link href="/prism/bubble" className="btn">
            병 속에서 오르는 기포
          </Link>
        </div>
      </Section>
      <Section id="setup" n="02 / 06" title="어느 면에 물을 놓고 어디에서 볼까">
        <figure className={s.heroPic}>
          <Figure name="single-side" alt="받침에 직각 프리즘을 두고 경사면 뒤에 세로로 세운 줄무늬 종이" />
          <figcaption>
            가까운 수직면으로 봅니다. 빗면이 위를 보고 오른쪽 뒤로 낮아집니다. 검은 면은 바닥에, 무늬는 프리즘
            쪽으로 둡니다.
          </figcaption>
        </figure>
        <ol>
          <li>
            <b>종이를 준비합니다.</b> A4를 배율 100%로 출력하고 위쪽 50 mm 기준선을 자로 확인합니다. A는
            줄무늬, B는 흰색 대조, C는 검은 받침입니다. D는 실제 접촉 지름과 비교할 눈금입니다. E는 옆에서 본
            배치입니다.
          </li>
          <li>
            <b>마른 상태에서 맞춥니다.</b> 직사광선이 들지 않는 밝은 곳에서 물을 받을 쟁반에 C를 깔고 프리즘을
            올립니다. 서로 직각인 두 면 중 하나는 바닥, 다른 하나는 관찰자 쪽입니다. A의 밑단을 뒤로 접어
            세우고, 빗면 중앙에서 뒤쪽으로 수평 30 mm 떨어뜨립니다. 바닥 끝에서 약 5 mm 뒤입니다. 넘어지지
            않게 종이 뒤를 받칩니다.
          </li>
          <li>
            <b>빈 상태부터 봅니다.</b> 수직면 중앙과 눈을 비슷한 높이에 두고 약 50 cm 뒤에서 봅니다. 빗면의
            중앙이 어둡고 종이가 보이지 않아야 합니다. 빗면 전체가 밝으면 아래의 흰 바탕과 틈새 반사, 눈높이,
            정면 조명을 먼저 확인합니다.
          </li>
          <li>
            <b>깨끗한 물만 사용합니다.</b> 젖은 물방울 도구 끝을 중앙 빗면에 가볍게 대었다가 떼어 작은 점
            하나를 남겨 봅니다. 가압하거나 날카로운 바늘을 쓰지 않습니다. 표시한 4 µL는 계산값입니다. 눈금 D에
            가까운 크기를 옆에서 비교하고 실제 부피를 모르면 ‘미측정’으로 남깁니다.
          </li>
          <li>
            <b>두 종이를 바꿔 봅니다.</b> 물방울과 프리즘은 그대로 두고 A와 B를 교체합니다. 약간 위에서 보도록
            눈을 올려 봅니다. 50 cm 떨어진 곳에서 3° 차이는 높이 약 26 mm입니다. 유리처럼 깨진 제품, 쟁반
            밖으로 물이 흐르는 배치, 물 근처에 전기기기가 있는 배치에서는 중단합니다.
          </li>
        </ol>
        <Assembly kind="single" />
        <p>
          실제 지름은 아주 작습니다. ‘방울만’과 ‘근접 보기’를 함께 켜면 경사면에 붙은 표면을 확대할 수
          있습니다. 광선 추적 보기의 ‘정면’에서 전체 크기와 비교하세요. 삼각기둥의 직각을 이루는 두 변과
          길이가 각각 50 mm여야 이 도안에 맞습니다.
        </p>
      </Section>
      <Section id="glint" n="03 / 06" title="마른 면은 어둡고 젖은 점만 빛나는 이유">
        <p>
          빛이 아크릴처럼 굴절률이 높은 물체 안에서 공기로 나가려면 표면의 수직선과 이루는 각도가 일정 값보다
          작아야 합니다. 그 선을 넘으면 안쪽으로 모두 반사됩니다. 이것이{" "}
          <a href="https://openstax.org/books/college-physics/pages/25-4-total-internal-reflection">전반사</a>
          입니다. 산업용{" "}
          <a href="https://www.questtecsolutions.com/wp-content/uploads/2016/02/110-00-Training-Guide-Rev-1.pdf#page=5">
            반사식 액면계
          </a>
          도 마른 곳과 젖은 곳에서 빛이 다르게 가는 원리를 씁니다.
        </p>
        <p>
          정면에서 바라본 마른 빗면의 입사각 45°는 임계각 42.16°보다 커서 검은 바닥이 보입니다. 물이 붙은 곳은
          임계각이 약 63.5°로 변해 광선이 물 안으로 들어갑니다.{" "}
          <b>물 윗면까지 평행한 평판이면 다시 전반사될 수 있습니다.</b> 이때 유용한 것이 휘어진 자유
          표면입니다. 한쪽에서 굴절된 광선만 줄무늬 종이에 닿고, 물방울의 어느 부분에서 나왔느냐에 따라 그
          위치가 달라집니다.
        </p>
        <Lens />
        <p>
          <a href="https://faculty.sites.iastate.edu/tec/files/inline-files/L3%20-%20Index%20of%20Refraction%2C%20Snell%E2%80%99s%20Law%2C%20Dispersion%2C%20Polarization%2C%20Lenses.pdf#page=6">
            589 nm에서 아크릴 1.49, 물 1.333
          </a>
          과 공기 1을 사용했습니다. 광선이 경계를 한 번 지날 때마다{" "}
          <a href="https://www.cmu.edu/biolphys/smsl/teaching/IntermedOptics/IntOptics_data/lab%20manuals/Lab1%20-%20Fresnel.pdf">
            프레넬 식
          </a>
          의 두 편광 투과율을 평균한 근사값을 곱합니다. 한 번씩만 통과한 계산과 내부의 여러 반사까지 그리는
          광선 추적 장면은 구분해서 읽습니다.
        </p>
      </Section>
      <Section id="hold" n="04 / 06" title="45° 경사에서 작은 점이 버티는 조건">
        <p>
          방울과 판이 닿는 둘레를 접촉선이라고 합니다. 접촉선이 어느 한 곳에 고정돼 있으면 중력이 끌어내려도
          방울의 아래쪽만 더 불룩해질 수 있습니다. 가장자리가 앞으로 넓어지는 전진각과 뒤쪽이 물러나는
          후퇴각을 비교해 이 가정이 가능한지 점검합니다.
        </p>
        <p>
          <a href="https://iris.uniroma1.it/retrieve/e3835314-2da3-15e8-e053-a505fe0a3de9/Sartori_drop-motion_2015.pdf#page=5">
            Sartori 등, 표 1
          </a>
          은 아크릴 한 시편에서 물의 전진각 87 ± 2°, 후퇴각 66 ± 3°를 보고했습니다. 다른 판매품에서는 코팅,
          먼지, 표면 자국에 따라 달라질 수 있습니다. 물의 밀도는 997 kg/m³, 표면장력은 0.072 N/m로 놓았습니다.
        </p>
        <Footprint />
        <p>
          지름과 부피 40가지 중 {good.length}개가 참고 범위에 들어옵니다. {data.table.length - good.length}
          개는 적어도 한쪽이 범위를 벗어납니다. {data.omitted.length}개에서는 가장자리 경사가 너무 가팔라 한
          높이로 표면을 표현하는 계산을 중단했습니다. 접촉선이 다른 모양이나 크기로 변할 수도 있어 개수 비율을
          성공률로 쓰지 않습니다.
        </p>
        <details>
          <summary>면적과 중력 에너지, 옆으로 당기는 힘 검산</summary>
          <p>
            판에서 아래로 향하는 좌표를 s, 표면에서 수직으로 뜬 높이를 h라고 놓습니다. 각 삼각형의 실제 물
            표면적에 표면장력을 곱하고, 그 위 물기둥의 질량과 중심 높이로 중력 에너지를 더했습니다. 접촉
            면적은 고정이므로 바닥의 계면 에너지는 상수입니다. 전체 부피를 유지하는 조건에서 이 합이
            작아지도록 내부 꼭짓점의 높이를 조정했습니다.
          </p>
          <p>
            기준 방울의 평면 접촉 지름은 {example.diameter} mm이고 부피는 {example.volume} µL입니다. 45°를
            따라 끌어내리는 힘은 {example.slope_mN.toFixed(5)} mN입니다. 접촉선이 지탱하는 힘은 둘레의 접촉각
            분포로부터 독립적으로 복원해 비교했습니다.{" "}
            <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7735340/">
              경사면의 원형 접촉선에 대한 힘 평형
            </a>
          </p>
          <Grid
            heads={["꼭짓점 수", "높이 mm", "위쪽 각도", "아래쪽 각도", "복원력 mN"]}
            rows={data.checks.map((r) => [
              r.mesh,
              r.height.toFixed(4),
              r.uphill.toFixed(2) + "°",
              r.downhill.toFixed(2) + "°",
              r.rim_mN.toFixed(5),
            ])}
          />
          <p>
            표면이 고정된 동안의 모형입니다. 실제로 떨어지거나 빠르게 굴러간 방울의 움직임은 이 정적 계산으로
            설명하지 않습니다. 움직임을 더 길게 보고 싶을 때는{" "}
            <Link href="/prism#motion">두 판 사이의 점성 흐름</Link>이 다음 비교입니다.
          </p>
        </details>
      </Section>
      <Section id="print" n="05 / 06" title="다른 눈높이에서도 하이라이트가 움직이게">
        <p>
          광선을 눈에서 거꾸로 쏴서 종이의 어느 점을 볼 수 있는지 계산합니다. 다양한 간격, 기울기와 출발
          위치를 가진 줄무늬 {pattern.count.toLocaleString("ko-KR")}개를 만들고, 0~15°에서 3°씩 움직여
          보았습니다. 선택한 무늬는 세로 주기 {pattern.design.pitch} mm, 가로로 1 mm 갈 때{" "}
          {pattern.design.slope} mm 내려가는 선입니다.
        </p>
        <p>
          광학 설계에서 필요한 것은 눈이 움직일 때 밝고 어두운 무늬가 변하는 정도입니다. 같은 물방울 안에서
          방향을 3°씩 바꿀 때마다 각 위치의 밝기 변화량을 절댓값으로 평균합니다. 그중 가장 작은 값을 표에
          적었습니다. 0은 변화 없음, 1은 모든 지점이 검정과 흰색 사이를 완전히 오가는 경우입니다.
        </p>
        <Grid
          heads={["지름과 부피", "종이까지", "선택 무늬", "흰 종이", "단순 그라데이션"]}
          rows={pattern.confirm.map((r) => [
            r.diameter + " mm · " + r.volume + " µL",
            r.distance + " mm",
            ...r.metrics.map((t) => t.change.toFixed(4)),
          ])}
        />
        <p>
          새로 검산할 때는 탐색에서 쓰지 않은 1.5~16.5°에 같은 3° 간격을 적용하고 광선 수를 늘렸습니다. 같은
          조명과 종이에서 보이는 명암의 변화를 계산한 결과입니다. 사람이 금속처럼 느끼는지, 움직임이
          아름다운지는 다음 대조 시험으로 결정합니다.
        </p>
        <details>
          <summary>선택 기준과 광학 가정</summary>
          <p>
            후보마다 여섯 눈높이에서 방울 안 밝기의 표준편차와 3° 간격의 평균 절대 변화를 구합니다. 가장 낮은
            표준편차와 가장 낮은 변화량 중 작은 쪽을 쓰고, 0.55를 넘는 밝은 영역이 한 장이라도 12% 미만이면 그
            최소 면적을 12%로 나눈 값을 곱합니다. 숫자들은 밝은 띠가 보이기를 바라는 설계 선택입니다.
          </p>
          <p>
            무늬 반사율은 0.035~0.935 사이로 가정했고 가로·세로로 달라지는 투영과 50 cm에서 시각 1분의 폭을
            갖는 가우시안 흐림을 적용했습니다. 프린터의 회색 재현, 아크릴 흠집, 주변 반사광과 시력 차이는 실물
            비교에서 확인할 변수입니다.
          </p>
        </details>
        <div className="actions">
          <Download file="prism-patterns.csv">무늬 후보 전부</Download>
          <Download file="prism-lens.csv">수렴한 방울 조건</Download>
          <Download file="prism-rays.csv">시선별 광선</Download>
        </div>
      </Section>
      <Section id="judge" n="06 / 06" title="다음 제작비를 써도 될지 판단하기">
        <Grid
          heads={["관찰", "다음 행동"]}
          rows={[
            ["물이 없어도 무늬가 보임", "검은 바닥과 마른 빗면을 확인하고 눈높이를 조금 올립니다."],
            [
              "물이 닿자마자 흘러내림",
              "더 작은 점으로 한 번 비교합니다. 그대로면 정지형을 중지하고 흐름의 길이를 조절할 수 있는 두 판을 검토합니다.",
            ],
            [
              "흰 종이와 A가 똑같이 흐림",
              "뒷종이에 밝은 실내광이 도달하는지 보고, 눈높이·거리·앞면 반사를 한 번에 하나씩 바꿉니다.",
            ],
            [
              "줄무늬만 움직이고 은빛 느낌이 약함",
              "수은을 닮았다고 단정할 근거가 없습니다. 작은 효과가 충분한지 두 장짜리 비교 영상과 함께 평가합니다.",
            ],
            [
              "눈높이에 따라 보이는 밝은 띠가 좋음",
              "크기와 배경이 같은 두 판 모형에서 분리와 합류가 더해질 때에도 선호하는지 봅니다.",
            ],
          ]}
        />
        <p>
          이 첫 모형에는 금속과 전기회로가 들어가지 않습니다. 움직이는 액체 금속이 목적이면{" "}
          <Link href="/gallium#decision">전문 제작 밀폐품의 안전 조건</Link>을 유지합니다. 가정에서는 종이와
          물로 시각 효과를 선별한 뒤 정리합니다.
        </p>
        <div className="actions">
          <Download file="prism-print.svg">A4 도안</Download>
          <Link href="/prism" className="btn primary">
            흐름 시험으로
          </Link>
          <Link href="/gallium" className="btn">
            실제 금속 연구
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
