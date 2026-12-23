import Link from "next/link";
import { Paper, Section, Grid, Figure, Download, base } from "../../lab/ui";
import Assembly from "../../study/Assembly";
import { Address, Fate, Viewpoints } from "./Panel";
import { crosses, projections, radiance, range, pct } from "./model";
import s from "../../study/study.module.css";
import b from "./comb.module.css";

export const metadata = { title: "두 행과 다섯 열로 고르는 24 V 네온 표시판" };
const toc = [
  ["view", "완성 형태와 목표"],
  ["select", "숫자를 고르는 법"],
  ["guts", "한 층씩 분해"],
  ["energy", "24 V에서 빛이 나는 이유"],
  ["where", "사라진 전류"],
  ["ten", "열 숫자와 아홉 방향"],
  ["next", "설계·실험·제작 자료"],
];
const routes = [
  ["field", "01   전자와 전기장", "1의 세로획이 사라지는 이유", "가림판·유리·열선 간격을 바꾼 계산과 원자료"],
  ["drive", "02   열과 회로", "어느 순간에 전압을 바꿀까", "열선 두께·저항·잔광·스프링·배선 과도응답"],
  ["optics", "03   실내 조명", "창문 옆에서도 읽을 수 있을까", "네온 스펙트럼, 필터 여섯 종, 종이 차광판 세 크기"],
  ["bench", "04   실물 시험", "어디까지 집에서 확인할까", "종이 모형, 조립도, 비용, 견적 요청문, 실측 판정"],
];

export default function Page() {
  return (
    <Paper
      index="01 E   /   THERMIONIC NEON"
      title="열 숫자를 금속판 두 장에"
      summary="다섯 숫자를 한 줄로 이어 붙이고, 전자를 내보내는 위치를 바꿉니다. 네온이 빛을 내고 금속이 글씨의 윤곽을 잡습니다."
      sections={toc}
    >
      <Section id="view" n="01 / 07" title="먼저 숫자 6을 켜 봅니다">
        <figure className={s.heroPic}>
          <Figure name="comb-desk" alt="호두나무 받침 위 작은 두 줄 네온 계기. 아래 두 번째 열에서 6이 빛난다." />
          <figcaption>
            금속 획 높이 약 12.8 mm. 3차원 전자 이동 계산에서 얻은 발광 분포를 유리와 금속 사이에 놓고 빛의 반사와
            굴절을 추적했습니다. 외장과 받침은 크기를 가늠하기 위한 예입니다.
          </figcaption>
        </figure>
        <p>
          고전 닉시관은 모양이 다른 금속 숫자 열 개를 앞뒤로 쌓습니다. 뒤쪽 숫자를 가리지 않게 정렬하고 각 숫자에 전선을
          붙여야 합니다. 이 장치는 모든 숫자를 한 평면에 둡니다. 끊어야 할 금속과 밖으로 빼야 할 선이 줄어드는 대신
          숫자가 켜지는 위치는 달라집니다.
        </p>
        <p>
          <b>24 V 전원으로 빛을 내는 조건을 계산한 열음극 네온 표시기입니다.</b> 열음극은 달구면 전자가 나오는
          금속입니다. 열선에서 전자를 공급하는 동안만 네온이 빛납니다. 전압만으로 계속 방전하는{" "}
          <Link href="/planar">냉음극 P10</Link>의 점화 기록과 구분합니다.
        </p>
        <p>
          12 Torr에 해당하는 네온 밀도와 1 mA의 순간 전자 방출을 가정했습니다. 표시 시간 45%, 유리 투과율 75%를 곱한 획
          평균 휘도는 정면에서 <b>{range(crosses.map((r) => radiance(r.cd)))} cd/m²</b>입니다. 실제 열선이 네온 속에서
          이 전류를 오래 공급하는지가 첫 번째 실물 시험입니다.
        </p>
        <div className={s.rel}>
          <a href="#select">숫자 바꾸기</a>
          <a href="#guts">3D로 분해</a>
          <a href="#ten">계산 결과</a>
          <Link href="/planar/comb/bench">종이 실험부터 시작</Link>
        </div>
      </Section>
      <Section id="select" n="02 / 07" title="열선은 열을, 금속판은 행을 고릅니다">
        <p>
          배열의 인덱스로 읽어 봅시다. 숫자를 5로 나눈 몫이 행이고 나머지가 열입니다. 6은 아래 행의 두 번째 열, 1은 위
          행의 두 번째 열입니다. 둘은 같은 열선 두 가닥을 씁니다. 한 번에 숫자 하나를 보여 주는 구조입니다.
        </p>
        <Address />
        <p>
          두 가닥을 병렬로 잇습니다. 두 선의 위쪽은 H 단자 하나를, 아래쪽은 모든 열에 공통인 K 단자를 씁니다. 금속판 두
          장은 오른쪽으로 나갑니다. 마지막 단자 G를 왼쪽에 뒀습니다. 열선 옆에서 전자를 밀어내던 전기장을 이 단자로
          조정합니다.
        </p>
        <Grid
          heads={["구조", "밀봉부를 통과하는 전선", "손으로 정렬할 부분"]}
          rows={[
            ["앞뒤로 쌓은 방식", "숫자 10개와 공통 전극 1개", "열 숫자의 깊이와 수평 위치"],
            ["이전 평면 P10", "숫자 10개와 앞쪽 망 1개", "한 장의 외곽 고정틀과 망"],
            [
              "두 행과 다섯 열",
              "행 2 + 열 5 + 공통 1 + 전기장 조절 1 = 9개",
              "금속판 2장, 가림판, 열선 10개와 양끝 20곳",
            ],
          ]}
        />
        <p>
          두 단자를 줄이려고 20곳의 얇은 접합부를 감수하는 셈입니다. 가격은{" "}
          <b>열선을 미리 붙인 부품을 공급받을 수 있느냐</b>에 달려 있습니다. 집에서는{" "}
          <Link href="/planar/comb/bench#paper">종이 창 두 장</Link>으로 이 배열이 원하는 모양인지 먼저 확인할 수
          있습니다.
        </p>
      </Section>
      <Section id="guts" n="03 / 07" title="전자가 지나가는 0.8 mm">
        <Assembly kind="comb" digit={6} />
        <p>
          분해 막대를 움직인 뒤 숫자판만 남겨 보세요. 가로 띠가 다섯 숫자를 하나로 잇습니다. 조립 상태에서 숫자를 바꾸면
          해당 숫자의 전자 이동 계산으로 만든 빛의 부피를 불러옵니다. 부품을 떼면 전기장이 달라져 빛을 숨깁니다.
        </p>
        <figure className={s.paper}>
          <Figure
            name="comb-open"
            alt="유리, 세로 열선, 다섯 칸의 금속 가림판, 위아래 숫자판, 뒷판과 아래 스프링을 펼쳐 놓은 모습"
          />
          <figcaption>
            관찰자 쪽부터 안쪽에 전기가 통하는 막을 입힌 유리, 열선, 가림판, 금속 숫자판, 뒷판 순서입니다.
          </figcaption>
        </figure>
        <Grid
          heads={["층", "숫자 표면을 0으로 둔 위치", "전기와 빛의 이동"]}
          rows={[
            ["전도막", "앞 1.30 mm", "투명한 전도체로 전하가 쌓이는 면의 전위를 정합니다."],
            ["열선 두 가닥", "앞 0.800~0.812 mm", "축 사이 3.6 mm. 산화물 표면에서 전자가 나옵니다."],
            ["금속 가림판", "앞 0.30~0.40 mm", "숫자 바깥의 연결부를 덮고 옆 칸으로 향하는 전자를 줄입니다."],
            ["숫자 두 줄", "뒤 0.20 mm부터 앞면까지", "전자를 받아 획에 가까운 곳에 발광이 몰립니다."],
            ["뒷판", "뒤 0.60 mm", "숫자 사이로 넘어간 전자를 받습니다."],
          ]}
        />
        <div className={s.rel}>
          <Download file="p10-comb.step">45개 부품 STEP</Download>
          <a href={base + "/optics/comb.glb"} download>
            3D 형상 GLB
          </a>
          <Link href="/viewer?model=comb&digit=6">3D 관찰실</Link>
        </div>
      </Section>
      <Section id="energy" n="04 / 07" title="전원에 적힌 숫자에서 출발해 봅시다">
        <p>
          열선은 전자를 내놓고 양극인 숫자판은 끌어당깁니다. 전자가 1 V의 전위차를 이동할 때 얻는 에너지를 1
          전자볼트(eV)라고 합니다. 기체 중에서 네온 원자와 부딪혀 약 18.4 eV 이상을 전달하면 원자가 잠시 높은 에너지
          상태인 3p에 올랐다가 내려오면서 가시광선을 낼 수 있습니다.
        </p>
        <p>
          전류가 흐르는 동안 배선과 구동기에서 전압이 조금 줄어듭니다. 또 금속 종류와 표면 처리에 따라 전자를 표면
          밖으로 꺼내는 에너지인 <b>일함수</b>가 다릅니다. 양극 쪽 일함수가 크면 그 차이만큼 실제 가속에 쓸 수 있는
          에너지가 줄어듭니다.
        </p>
        <Grid
          heads={["한 전자의 에너지 장부", "기준 계산"]}
          rows={[
            ["구동기 전원", "24.00 V"],
            ["배선과 구동 저항을 거친 전위차", "부하를 크게 잡아 23.92 V"],
            ["숫자판과 열선의 일함수 차이", "3.20 eV로 가정"],
            ["충돌 전 최대 가속 에너지", "23.92 − 3.20 = 20.72 eV"],
            ["네온 3p 직접 들뜸", "약 18.38~18.97 eV"],
            ["전자 하나를 더 떼어 내는 이온화", "약 21.56 eV"],
          ]}
        />
        <p>
          처음부터 가지던 열에너지는 따로 더하고, 충돌에서 잃는 에너지도 따집니다. 기준 조합에서 주된 경로는 전자가
          네온을 한 번 들뜨게 한 뒤 전극에 닿는 것입니다. 전자를 차례로 늘리는 과정 없이도 숫자 앞의 네온이 빛날 수
          있습니다. <a href="https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable1.htm">NIST 네온 기준값</a>과{" "}
          <Link href="/planar/electrons#collisions">가시광선이 되는 충돌</Link>을 참고하세요.
        </p>
        <Link href="/planar/comb/field#contact">전극을 0 V에 묶으면 왜 숫자 1이 끊길까 →</Link>
      </Section>
      <Section id="where" n="05 / 07" title="1 mA를 넣고도 전류계가 작게 읽는 이유">
        <Fate />
        <p>
          두 열선에서 나오는 전자 수를 전체 방출 전류로 바꿉니다. 한편 기체에 남은 음전하는 뒤따르는 전자를 밀어냅니다.
          이때 이미 떠 있는 전하를 공간전하라고 합니다. 전류를 올리면 전기장도 달라지므로 낮은 전류의 밝기를 배수로
          늘려서 예측하기 어렵습니다.
        </p>
        <Link href="/planar/comb/field#charge">공간전하를 포함한 전위 단면과 반복 계산 보기 →</Link>
      </Section>
      <Section id="ten" n="06 / 07" title="밝기가 같아도 중간이 끊기면 실패">
        <p>
          각 숫자에서 금속 획 전체가 균일하게 빛나는 기준 그림을 만듭니다. 빛이 그 그림과 같은 곳에 모이는 정도를{" "}
          <b>모양 일치도</b>로, 일정한 밝기를 넘는 획의 비율을 <b>획 충족률</b>로 셉니다. 세 번째는 한 자리 영역 바깥에
          새는 빛입니다.
        </p>
        <Viewpoints />
        <p>
          열 숫자와 아홉 방향에서 최저 획 충족률 {pct(Math.min(...projections.map((p) => p.covered)), 2)}, 최저 일치도{" "}
          {pct(Math.min(...projections.map((p) => p.match)), 2)}, 최대 누출{" "}
          {pct(Math.max(...projections.map((p) => p.spill)), 3)}입니다. 임시 기준은 각각 95% 이상, 90% 이상, 1%
          이하입니다. 사람의 오독률은 따로 재야 합니다.
        </p>
        <details>
          <summary>계산한 그림과 눈금이 의미하는 것</summary>
          <p>
            빛을 숫자판에 투영합니다. 가림판과 열선에 막히면 제외합니다. 숫자 중심에서 폭 9.6 mm, 높이 14.4 mm의 영역을
            잘라 0.1 mm 간격으로 셉니다. 기준 그림과 관측 그림에 표준편차 0.25 mm의 같은 흐림을 줍니다. 작은 입자 수
            때문에 생기는 얼룩을 줄이기 위한 규칙입니다.
          </p>
          <p>
            기준 그림의 합을 1로 둡니다. 관측 그림은 영역 밖 빛까지 포함해 나눕니다. 두 그림의 같은 칸을 곱한 뒤
            제곱근을 취해 전부 더한 값의 제곱이 모양 일치도입니다. 관측 그림의 한 칸이 기준 그림의 균일한 획 밝기 20%를
            넘으면 그 부분이 켜졌다고 셉니다. 휘도는 흐림을 주기 전 실제 획에 겹친 직접광을 획 면적과 입체각으로 나눈
            값입니다.
          </p>
        </details>
        <div className={s.rel}>
          <Download file="p10-comb-angles.csv">두 설계의 180개 시점</Download>
          <Link href="/planar/comb/field#confidence">오차와 공차 검토</Link>
        </div>
      </Section>
      <Section id="next" n="07 / 07" title="다음 결정에 필요한 네 가지 실험">
        <div className={b.links}>
          {routes.map(([href, num, title, body]) => (
            <Link href={"/planar/comb/" + href} key={href}>
              <span className={b.micro}>{num}</span>
              <b>{title} ↗</b>
              <small>{body}</small>
            </Link>
          ))}
        </div>
        <p>
          열전자를 쓰는 발상에는 <a href="https://patents.google.com/patent/US4156164A/en">1979년 열음극 기체 표시기</a>
          라는 선례가 있습니다. 그 장치는 아르곤이 섞인 네온과 구멍·제어 격자를 씁니다. 이 설계가 시험하는 조합은 순수
          네온, 행으로 연결된 숫자판, 열선 쌍과 전위 조절이 되는 창입니다. 신규성과 수명은 별도의 검증 항목입니다.
        </p>
      </Section>
    </Paper>
  );
}
