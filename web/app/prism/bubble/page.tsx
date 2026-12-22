import Link from "next/link";
import { Download, Figure, Grid, Paper, Section, base } from "../../lab/ui";
import Assembly from "../../study/Assembly";
import s from "../../study/study.module.css";
import data from "../bubble.json";
import { Light, Moving, Timer } from "./Air";

export const metadata = { title: "기포가 만드는 은빛 거울" };
const toc = [
  ["start", "거울이 되는 공기"],
  ["build", "A4 한 장으로 준비"],
  ["move", "기포를 따라가기"],
  ["light", "금속 표면과 비교"],
  ["design", "밝은 띠의 설계"],
  ["time", "속도는 어떻게 정했나"],
  ["model", "3D로 펼쳐 보기"],
  ["judge", "실물에서 볼 세 가지"],
];
const pc = (a: number) => (100 * a).toFixed(1) + "%";
const fixed = (a: number) => a.toFixed(4);
export default function Page() {
  return (
    <Paper
      index="02 P0  /  TOTAL INTERNAL REFLECTION"
      title="기포가 만드는 은빛 거울"
      summary="사각 병에 담은 글리세린 속으로 작은 공기 방울이 떠오릅니다. 검은 종이를 접어 양쪽에 좁은 빛을 남기면 기포 가장자리가 휘어진 거울처럼 빛납니다."
      sections={toc}
    >
      <Section id="start" n="01 / 08" title="움직이는 은빛을 먼저 시험하기">
        <figure className={s.heroPic}>
          <Figure name="bubble-macro" alt="투명한 중심과 그 양옆으로 휜 두 가닥의 은빛 반사광" />
          <figcaption>
            지름 3.3 mm인 공기 방울을 정면에서 확대했습니다. 양쪽 무늬 뒤에 확산광이 충분한 조건입니다. 반사와
            굴절에 따라 밝은 띠가 맺히며, 기포 안에는 광원이 없습니다.
          </figcaption>
        </figure>
        <p>
          액체 금속의 매력을 세 가지로 나눠 봅니다. 하나는 둥글게 움직이는 경계, 둘째는 그 위를 따라 휘는
          눈부신 빛, 셋째는 방울이 갈라지고 다시 합쳐지는 모습입니다.{" "}
          <b>처음 두 가지를 집에서 얼마나 닮게 만들 수 있을까요?</b> 검은 바탕과 밝은 면만 바꿔 비교합니다.
          금속의 무게와 아래로 흐르는 움직임, 어둠에서의 섬광은 각각 별도 과제입니다.
        </p>
        <p>
          빛이 글리세린에서 공기로 비스듬하게 향할 때, 표면에 수직인 선과 이루는 각이 42.7°를 넘으면 전부
          반사됩니다. 이를 <b>전반사</b>라 합니다. 구 중심을 곧장 향하는 빛은 대부분 통과합니다. 볼록한
          가장자리만 거울이 되므로 뒤를 어둡게 해 투명한 가운데가 보이는 정도를 줄입니다.
        </p>
        <p>
          기포 반지름을 r, 빛이 기포 중심에서 벗어난 거리를 b라고 쓰면 입사각의 사인은 b/r입니다. 굴절률
          1.4746에서 b가 r의 약 67.8%를 넘으면 전반사가 일어납니다. 따라서 정면 원판에서 거울이 되는 넓이는 1
          − (1/1.4746)², 약 <b>{pc(data.ideal)}</b>입니다. 이것은 밝기나 금속과 닮은 비율을 뜻하지 않습니다.{" "}
          <a href="https://www.rit.edu/kgcoe/microsystems/lithography/research/immersion/5377_44paper.pdf#page=3">
            기포의 광학 경계
          </a>
        </p>
        <div className="actions">
          <Download file="prism-bubble.svg">A4 가림판 두 개</Download>
          <a className="btn" href="#move">
            광선 추적 영상
          </a>
          <a className="btn" href="#light">
            직접 조명 바꾸기
          </a>
          <Link href="/gallium" className="btn">
            실제 액체 금속
          </Link>
        </div>
      </Section>
      <Section id="build" n="02 / 08" title="같은 병에 종이만 바꿔 끼우기">
        <figure className={s.paper}>
          <div className="pair">
            <Figure name="bubble-open" alt="반사띠가 보이도록 양쪽 종이를 벌린 모습" />
            <Figure name="bubble-front" alt="앞에 24 mm의 틈을 남긴 완성 배치" />
          </div>
          <figcaption>
            왼쪽은 접힌 면을 떼어 보여 줍니다. 실제로는 같은 종이를 네 번 접습니다. 오른쪽 작은 점이 관찰
            대상입니다. 뒷면과 앞날개 사이에 병이 들어갑니다.
          </figcaption>
        </figure>
        <Grid
          heads={["물품", "산정 근거", "비용"]}
          rows={[
            [
              <a key="p" href="https://www.haranbottle.com/goods/goods_view.php?goodsNo=1000053992">
                하란보틀 사각 PET 110 mL
              </a>,
              "투명·뚜껑 없음. 폭 35 mm, 높이 126 mm, 입구 20 규격",
              "520원 + 배송 3,000원",
            ],
            [
              <a key="g" href="https://www.serimfood.kr/goods/goods_view.php?goodsNo=1000000350">
                세림식품 글리세린 200 g
              </a>,
              "정제 글리세린 99.5% 이상. 향료·착색제·펄이 없는 것",
              "4,400원 + 배송 3,500원",
            ],
            [
              "A4 흑백, 끝이 무딘 플라스틱 스포이트",
              "자·테이프·가위·받침·확산광은 보유 가정",
              "2,000원 가정",
            ],
            ["합계", "13,420원에 15% 여유 포함", "15,433원"],
          ]}
        />
        <p>
          표시가와 옵션은 달라질 수 있습니다. 맞는 병을 갖고 있다면 배송비까지 빠져 11,385원으로 내려갑니다.{" "}
          <b>먼저 빈 병 뒤로 모눈종이를 보세요.</b> 평평해야 할 한가운데에서 선이 두 겹으로 보이거나 심하게
          휘면 병을 돌려 다른 면을 고릅니다. 렌더링에서는 몸통 바깥을 35 mm 정사각형, 벽을 0.75 mm로
          가정했습니다. 판매 규격으로 안쪽 모양과 두께까지 알 수는 없습니다.
        </p>
        <ol>
          <li>
            <b>종이를 준비합니다.</b>{" "}
            <a href={base + "/lab/prism-bubble.svg"} download>
              가림판 원본
            </a>
            을 A4에 100%로 출력합니다. 위 선이 50 mm여야 합니다. 검은 면 위아래의 짧은 선을 자로 연결해 접는
            자리를 먼저 잡고 검은 직사각형을 오립니다. 인쇄면이 안쪽으로 오도록 13, 50, 50, 50, 13 mm 폭으로
            접어 세웁니다.
          </li>
          <li>
            <b>병을 세웁니다.</b> 마른 쟁반 위에 병을 세우고 바닥에서 약 80 mm까지 글리세린을 천천히 붓습니다.
            90 mL 안팎이므로 처음부터 전량을 붓지 않습니다. 작은 기포가 사라질 때까지 기다립니다. 병 뒤에 막힌
            검은 면, 양옆에 무늬, 앞에 폭 24 mm의 틈이 옵니다.
          </li>
          <li>
            <b>빛의 방향을 맞춥니다.</b> 직사광선을 피하고 양옆의 무늬로 부드러운 빛이 들어오게 합니다. 종이
            안쪽이 어두우면 한쪽을 밝은 창 쪽으로 돌리고 반대쪽 바깥에 흰 종이를 세웁니다. 뒤판이 비치면 검은
            종이 한 장을 덧댑니다. 화면이나 조명 기구는 쟁반에서 멀리 둡니다.
          </li>
          <li>
            <b>공기를 조금만 내보냅니다.</b> 입구보다 가는 플라스틱 스포이트에 공기를 둔 채 끝을 액면 아래로
            내립니다. 비스듬히 두고 조금 눌러 한 방울이 떨어지면 빼냅니다. 액체를 빨아들이거나 병을 누를
            필요가 없습니다. 처음에는 방울 크기가 제각각입니다. 눈금을 옆에 놓고 비슷한 크기끼리 비교합니다.
          </li>
          <li>
            <b>A와 B를 바꿉니다.</b> A는 회색 농도를 조절했고 B는 두 줄을 흰색으로 남겼습니다. 병과 관찰자의
            위치는 고정합니다. 종이 가장자리에 표시한 20과 60 mm 위치를 앞날개 겉으로 옮겨 두면 촬영 시 이동
            시간을 잴 수 있습니다.
          </li>
        </ol>
        <p className="hint">
          입으로 불지 않습니다. 무딘 도구를 쓰고 병은 열어 둡니다. 가열·가압하지 않습니다. 음식과 분리해
          표시하고 어린이와 반려동물이 닿지 않는 곳에서 지켜보며 시험합니다. 바닥에 흘리면 미끄럽습니다.
          곧바로 닦고 손과 도구를 씻습니다. 끝나면 실험용 액체를 따로 회수합니다.{" "}
          <a href="https://www.itwreagents.com/download_file/sds/A2926/gb/sds_A2926_en.pdf">
            글리세린 취급 자료 6~8절
          </a>
        </p>
      </Section>
      <Section id="move" n="03 / 08" title="기포가 올라가면 무엇이 움직일까">
        <Moving />
        <p>
          카메라가 기포를 따라 올라가므로 구가 제자리에 있습니다. 양옆의 사선 띠가 보이는 위치와 위쪽 액면에
          반사된 밝기가 바뀝니다. <b>안쪽의 빛이 얼마나 움직이는지</b>를 보세요. 높이 20~60 mm 사이를 91개
          위치에서 다시 추적했습니다. 기포 반지름은 1.65 mm, 영상은 초당 12장이고, 40 mm 이동 시간은 계산상
          7.54초, 재생 시 첫 장부터 마지막 장까지 7.50초입니다.
        </p>
        <figure className={s.paper}>
          <div className="pair">
            <Figure name="bubble-reflect" alt="위쪽 광원이 두드러지고 옆의 띠는 희미한 반사식" />
            <Figure name="bubble-macro" alt="무늬 뒤에서 양옆을 밝힌 확산광 조건" />
          </div>
          <figcaption>
            첫 장면은 종이가 받는 빛을 반사합니다. 다음은 양옆에 밝은 확산면을 가정했습니다. 실제 용지의
            투과율과 광원은 측정해야 합니다. 둘은 조명 조건도 다르므로 가림판 성능을 정량 비교할 때는 아래
            계산을 씁니다.
          </figcaption>
        </figure>
        <p>
          첫 장면처럼 꼭대기만 눈부시면 주변 조명을 더 세게 켜기 전에 옆 무늬가 안에서 얼마나 밝은지 봅니다.
          양옆을 따로 비추기 어렵다면 뒤에서 밝게 비치는 장소에서 A와 B를 각각 들어 보고 인쇄된 검은 면과 흰
          면이 확실히 구분되는 쪽부터 씁니다.
        </p>
      </Section>
      <Section id="light" n="04 / 08" title="금속이라면 어디가 다르게 빛날까">
        <figure className={s.paper}>
          <div className="pair">
            <Figure name="bubble-metal" alt="빛을 통과시키지 않는 금속 기준구" />
            <Figure name="bubble-bands" alt="같은 밝은 두 줄을 비춘 기포" />
          </div>
          <figcaption>
            같은 흰 띠 B를 비춘 가상의 금속구와 기포. 금속은 가운데에도 관찰자 쪽이 비칩니다. 기포의
            가운데에는 반대편 풍경과 굴절된 빛이 들어옵니다. 실제 합금을 병에 넣는 비교는 하지 않습니다.
          </figcaption>
        </figure>
        <p>
          금속 비교용으로 같은 자리에 같은 크기의 구를 고정합니다. 금속은{" "}
          <Link href="/gallium/optics">갈륨·인듐의 반사 물성</Link>을 빌리고 빛은 두 줄 B를 기준으로 합니다.
          기포의 A와 B를 바꾸면서 어느 쪽이 금속의 반사 무늬를 더 잘 따라 하는지 봅니다. 이 비교는 정해진
          시야에서의 명암을 다룹니다. 물질이 같다고 착각하는지는 사람에게 물어야 합니다.
        </p>
        <Light />
        <details>
          <summary>명암과 오차의 정의</summary>
          <p>
            물체가 있을 때의 선형 밝기에서 아무것도 없을 때의 밝기를 뺍니다. 목표 T는 B를 쓴 금속구의 차이
            영상, 예측 P는 선택한 종이에 대한 기포의 차이 영상입니다. 성분을 각각 세 번 평균하지 않고 한 파장
            부근에서 밝기 하나를 계산합니다. 금속구가 차지하는 픽셀에서 (P − T)²의 평균에 제곱근을 씌우면 밝기
            오차입니다. 이를 T 자체의 제곱평균제곱근으로 나눈 값이 기준 대비 오차입니다. 기포의 명암은 P의
            제곱평균제곱근입니다.
          </p>
          <p>
            시야 흐림은 물체 위치에서 표준편차 0.145 mm의 가우스 함수로 근사합니다. 화면에는 비교용 검정
            0.035를 더하고 sRGB로 변환했습니다. 선형 밝기의 단위는 가정한 흰 면을 0.92로 두는 상대 척도입니다.
            확대 장면에는 실제 입체 형상과 색, 병목과 모서리가 있고 이 계산은 평행한 벽과 위아래의 균일한
            주변광을 가정합니다. 두 결과가 완전히 일치할 이유는 없습니다.
          </p>
        </details>
      </Section>
      <Section id="design" n="05 / 08" title="50칸을 어떻게 정했나">
        <p>
          빛이 온 길을 눈에서 거꾸로 따라갑니다. 사각 병을 만나면 일부는 튕기고 일부는 꺾여 들어갑니다.
          물체에서 다시 갈라진 빛이 어느 종이 조각에 닿는지 세면 해당 칸을 밝게 했을 때 화면 어디가 밝아질지
          알 수 있습니다. <b>원하는 금속 영상을 먼저 정하고 이 관계를 거꾸로 풀어</b> 왼쪽 25칸, 오른쪽 25칸의
          밝기를 구했습니다.
        </p>
        <figure className={s.paper}>
          <a href={base + "/lab/prism-bubble.svg"} download>
            <img
              loading="lazy"
              alt="A와 B의 인쇄용 50 mm 폭 띠와 5 mm 간격 눈금"
              src={base + "/lab/prism-bubble.svg"}
              width="630"
              height="891"
              style={{ maxHeight: 500, objectFit: "contain" }}
            />
          </a>
          <figcaption>
            접기 전의 종이입니다. 양쪽 모두 앞에서 뒤로 갈수록 좌표 y가 늘어납니다. 높이 z에 따라 y + 0.30(z −
            40)이 일정한 선을 2 mm 간격으로 그립니다. 기포가 40 mm 올라가면 같은 띠가 병 앞쪽으로 12 mm 움직여
            보입니다.
          </figcaption>
        </figure>
        <p>
          설계에 쓴 27조건과 별개로 크기, 납작한 정도, 위치, 보는 방향, 벽 두께와 광량 등을 달리해{" "}
          {data.count}가지 조합을 계산했습니다. A가 B보다 오차가 작았던 조합은 {data.stats.fit.winner}
          가지였습니다. 기준 대비 오차의 중앙값은 {pc(data.stats.bands.normalized)}에서{" "}
          {pc(data.stats.fit.normalized)}로 낮아졌습니다. <b>같은 금속 목표의 명암을 얼마나 재현했는지</b>를
          뜻합니다. 실물의 성공 확률은 아닙니다.
        </p>
        <Grid
          heads={[
            "기포에 쓴 종이",
            "밝기 오차 중앙값",
            "기준 대비 중앙값",
            "기준 대비 상위 10% 경계",
            "가장 큰 오차율",
          ]}
          rows={(
            [
              ["fit", "농도 조절 A"],
              ["bands", "흰 두 줄 B"],
              ["reverse", "B의 앞뒤를 반대로"],
              ["white", "양쪽 모두 흰색"],
              ["dark", "양쪽 모두 검정"],
            ] as const
          ).map(([k, name]) => {
            const x = data.stats[k];
            return [name, fixed(x.median), pc(x.normalized), pc(x.p90), pc(x.max)];
          })}
        />
        <p>
          위 표는 목표를 고정했습니다. 기포와 금속에 <b>같은 종이를 씌우는 질문</b>으로 바꾸면 A의 오차
          중앙값은 {fixed(data.stats.fit.same)}, B는 {fixed(data.stats.bands.same)}입니다. 양쪽 모두 검정이면{" "}
          {fixed(data.stats.dark.same)}까지 줄지만 밝은 띠 자체가 약해집니다. 어둡게 만들어 차이만 줄이는
          결과는 피하려고 밝기가 있는 금속구를 목표로 정했습니다.
        </p>
        <details>
          <summary>설계점, 각도 선택과 독립 비교</summary>
          <p>
            기포는 중심 높이 20, 40, 60 mm, 가로 위치 −2, 0, +2 mm, 시야각 −8°, 0°, 8°로 움직입니다. 각
            조건에서 밝기 차이를 56 × 56칸에 놓고 오차 제곱의 평균을 줄입니다. 농도 계수는 0부터 1로
            제한합니다. 이웃한 띠의 차이 제곱 평균에 0.001을 곱해 더했습니다. 좌우 경계끼리는 연결하지
            않습니다.
          </p>
          <p>
            기울기마다 무늬를 다시 맞춘 다음 정면 세 높이에서 112 × 112칸 전체를 비교합니다. 기준 대비 오차
            32% 이하, 세 높이 중 가장 작은 기포 명암 0.06 초과를 설계 조건으로 정했습니다. 통과한 것 중 처음과
            끝의 명암 지도가 가장 많이 변하는 것을 골랐습니다. 기준은 미감을 위한 선택이며 사람의 시각 한계는
            아닙니다.
          </p>
          <Grid
            heads={["기울기", "기준 대비 오차", "명암 최솟값", "이동 중 변화"]}
            rows={data.choices.map((x) => [x.tilt.toFixed(2), pc(x.error), fixed(x.signal), fixed(x.change)])}
          />
          <p>
            별도 128조건은 라틴 하이퍼큐브 방식으로 각 변수의 구간을 겹치지 않게 나눠 조합했습니다. 반지름
            1~2.3 mm, 가로/세로 비 1~1.18, 중심 좌우와 앞뒤 ±3 mm, 높이 18~62 mm, 가로 시야 ±10°, 세로 ±6°,
            액체 굴절률 1.46~1.475, PET 1.55~1.60, 두께 0.4~1.1 mm입니다. 검정 0.025~0.08, 흰색 0.78~0.95,
            주변 0.04~0.32, 흐림 0.105~0.175 mm를 함께 바꿨습니다. 같은 개별 조건에서 금속과 기포를
            비교합니다.
          </p>
        </details>
        <details>
          <summary>빛이 남거나 사라진 곳과 수치 오차</summary>
          <p>
            광선은 지름의 1.25배인 정사각형 안에 배치합니다. 병 앞면의 공통 투과율을 나눠 없애고 벽 안쪽부터
            계산합니다. 각 경계에서 두 편광의 반사와 투과를 계산한 후 평균을 다음 경로에 보냅니다. 편광의
            이력은 저장하지 않습니다. 벽 내부 다중반사는 세기를 합치고 벽을 통과한 위치는 첫 경로로
            근사합니다.{" "}
            <a href="https://refractiveindex.info/?book=polyethylene_terephthalate&page=Zhang&shelf=organic">
              PET 굴절률 자료
            </a>
            와{" "}
            <a href="https://www.unige.ch/sciences/chifi/publis/refs_pdf/ref01505.pdf#page=5">
              글리세린 대표값
            </a>
            에서 반올림했습니다. 금속은 633 nm 근방의 복소 굴절률 1.60 + 6.19i를 대용합니다.
          </p>
          <p>
            휘어진 경계에는 반사·굴절을 모두 적용합니다. 위아래로 나가거나 앞의 틈으로 빠지면 주변 밝기를,
            금속에 흡수되면 0을 부여합니다. 정해진 충돌 횟수나 세기 10⁻⁸에서 멈추고 모서리 밖으로 벗어난
            성분도 따로 기록합니다. 이 미결 비중은 검증 장면별 기포 안 평균에서 최대 {pc(data.unresolved)}
            입니다. 이 비중까지 합친 광선 세기의 최대 수지 오차는 {data.error.toExponential(1)}입니다. 수지를
            맞췄다고 실제 재료의 광택까지 검증되지는 않습니다.
          </p>
          <Grid
            heads={["가로 칸", "최대 경계 횟수", "전반사 면적", "미결 비중", "밝기 오차"]}
            rows={data.verify.map((x) => [x.n, x.visits, pc(x.ring), pc(x.unresolved), x.error.toFixed(5)])}
          />
          <Grid
            heads={["옆의 조건만 변경", "기준 대비 오차"]}
            rows={data.stress.map((x, i) => [
              [
                "기본",
                "가로 16°",
                "가로 5 mm",
                "주변 0.60",
                "검정 0.15 · 흰색 0.50",
                "흐림 0.29 mm",
                "가로/세로 1.30",
                "물의 굴절률 1.333",
              ][i],
              pc(x.result.fit.fraction),
            ])}
          />
        </details>
        <div className="actions">
          <Download file="prism-bubble.csv">조건별 광선 계산 CSV</Download>
          <Download file="prism-bubble.svg">접기 원본 SVG</Download>
        </div>
      </Section>
      <Section id="time" n="06 / 08" title="천천히 오르는 기포의 크기">
        <p>
          물체를 위로 미는 힘은 밀어낸 액체의 무게입니다. 천천히 움직일 때 액체의 점성이 만드는 저항이 이 힘과
          같아지면 속도가 일정해집니다. 기포의 겉면에서 액체가 자유롭게 움직이면 저항이 작고, 미량의 오염
          등으로 표면의 흐름이 억제되면 저항이 커집니다. 두 조건을 모두 계산합니다.
        </p>
        <Timer />
        <p>
          지름 3.3 mm가 되려면 공기는 약 19 µL입니다.{" "}
          <a href="https://www.sciencedirect.com/science/article/pii/S0301932220305164">
            위쪽을 향한 작은 구멍에서 천천히 분리하는 실험
          </a>
          을 단순화하면 주변 길이 × 표면장력과 부력을 같게 놓을 수 있습니다. 이때 필요한 구멍의 지름은 약 1.17
          mm입니다. 아래로 넣은 스포이트는 기울기, 젖음, 누르는 속도가 달라 이 숫자로 방울 크기를 정할 수
          없습니다. <b>처음에는 실제 지름을 재고 그 값을 계산기에 넣습니다.</b>
        </p>
        <details>
          <summary>두 속도와 적용 범위</summary>
          <p>
            반지름 r, 점도 μ, 밀도 차 Δρ일 때 X = Δρ g r² / μ라 둡니다. 표면에서 흐름이 억제된 스토크스 속도는
            2X/9입니다. 내부 기체 점도가 매우 작은 깨끗한 기포에서는 아다마르–립친스키 식의 X/3입니다.{" "}
            <a href="https://www.sciencedirect.com/science/article/pii/S0021979708001793">
              이론식과 작은 기포 실험
            </a>
            에서 식을 가져왔으며 물속 미세기포의 실험 속도를 그대로 옮기지 않았습니다.
          </p>
          <p>
            20°C 부근에서{" "}
            <a href="https://www.univarsolutions.com/glycerine-99-5-3404000">
              밀도 1,260 kg/m³와 점도 1.41 Pa·s
            </a>
            ,{" "}
            <a href="https://www.cleaninginstitute.org/sites/default/files/research-pdfs/Physical_properties_of_glycerine_and_its_solutions.pdf#page=23">
              표면장력 63.4 mN/m
            </a>
            를 썼습니다. 공기 밀도는 생략했습니다. 레이놀즈수는 ρu(2r)/μ로 관성과 점성의 비율, 본드수는 Δρ
            g(2r)²/γ로 부력과 표면장력의 비율입니다. 기준의 본드수는 약 2.1입니다. 둥근 모양이 유지되는지는
            확인해야 합니다.{" "}
            <a href="https://www.sciencedirect.com/science/article/abs/pii/S089417771630156X">
              글리세린 수용액의 크기별 상승 실험
            </a>
            과 <a href="https://www.nature.com/articles/s41467-026-70921-2">벽 근처에서의 운동 연구</a>도
            참고할 수 있습니다.
          </p>
          <p>
            벽이 가깝거나, 남아 있는 흐름이 있거나, 공기 중 수분을 먹어 점도가 달라지면 두 속도 밖으로도
            나갑니다. 촬영에서 같은 크기의 기포가 40 mm를 오르는 시간이 다르면 먼저 실온, 액체의 보관 상태,
            벽과의 거리, 직전 기포가 지나간 시간을 기록합니다.
          </p>
        </details>
      </Section>
      <Section id="model" n="07 / 08" title="양옆과 뒤에 무엇이 있는가">
        <Assembly kind="bubble" />
        <p>
          전체 보기에서 층을 분리하면 인쇄면이 보입니다. 정면으로 돌리고 기포 따라가기를 누르면 높이를
          바꾸면서 안쪽을 살필 수 있습니다. 광선 추적에서는 관찰 방향을 약 6.5° 옮긴 사선 장면에서 두 번째
          희미한 상이 생기는지도 비교합니다. 실제 액체에는 방울이 하나뿐이어도 병 표면에서 여러 번 반사되면
          잔상이 나타날 수 있습니다.
        </p>
      </Section>
      <Section id="judge" n="08 / 08" title="실물에서 무엇을 남길 것인가">
        <figure className={s.heroPic}>
          <Figure name="bubble-room" alt="나무 책상 위의 작은 사각 병과 흑백 가림판, 받침" />
          <figcaption>
            실제 크기의 비율입니다. 멀리서 점 하나만 보인다면 확대 장면의 인상과 구분해 기록합니다.
          </figcaption>
        </figure>
        <ol>
          <li>
            <b>보이는 거리.</b> 30 cm와 1 m에서 맨눈으로 봅니다. 확대해 찍을 때만 근사하면 작은 탁상 장식으로
            한정합니다. 같은 자리에서 밝은 줄을 구별할 수 있는지 기록합니다.
          </li>
          <li>
            <b>자연스러운 움직임.</b> 비슷한 크기 5개를 한 번에 하나씩 관찰합니다. 20~60 mm 사이에서 벽에 붙는
            횟수와 통과 시간을 적습니다. 넓은 면에 붙으면 병의 위치를 탓하기 전에 중앙에서 놓았는지부터
            확인합니다.
          </li>
          <li>
            <b>금속 느낌.</b> A와 B의 순서를 섞고 촬영 노출을 고정합니다. 가운데 검정, 가장자리의 휜 선, 상승
            중의 변화 중 어느 것이 더 좋은지 기록합니다. 기준 사진을 먼저 보여 주지 않습니다. 결과가 비슷하면
            만들기 단순한 B를 씁니다.
          </li>
        </ol>
        <p>
          다시 공기를 넣어야 움직이므로 계속 켜는 완성 조명에는 아직 부족합니다. 위아래를 뒤집어 반복하는
          구조는 밀폐와 누출 시험이 먼저입니다. <Link href="/prism/lens">물방울에 비친 섬세한 띠</Link>가
          중요한지, <Link href="/prism">갈라지고 합쳐지는 흐름</Link>이 더 중요한지,{" "}
          <Link href="/gallium">금속의 거울면 자체</Link>가 꼭 필요한지 이 시험을 기준으로 선택합니다.
        </p>
        <div className="actions">
          <Link className="btn primary" href="/action-plan#start">
            비용과 시험 순서
          </Link>
          <Link className="btn" href="/viewer?model=bubble">
            독립 3D 보기
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
