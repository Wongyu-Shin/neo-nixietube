import Link from "next/link";
import { Paper, Grid, Figure, Download, Section } from "../../../lab/ui";
import s from "../../../study/study.module.css";
import { Evolution, Energy, Charge, Lowest, Limits, Uneven } from "./Field";
import { pct, fmt, range, run, crosses, radiance } from "../model";
import { First, Confidence } from "./Checks";
import verify from "../../comb-gas-verify.json";
import gas from "../../comb-gas.json";
import stress from "../../comb-gas-stress.json";
import balance from "../../comb-gas-balance.json";
export const metadata = { title: "네온 속 전자와 숫자 1이 끊기는 이유" };
const toc = [
  ["layout", "칸막이의 효과"],
  ["contact", "표면의 일함수"],
  ["charge", "공간전하"],
  ["balance", "좌우 두 가닥"],
  ["voltage", "전압의 하한"],
  ["confidence", "공차와 오차"],
  ["path", "계산 순서"],
];
const count = (v: number) => v.toLocaleString("ko-KR");
export default function Page() {
  const last = run("cross-6");
  return (
    <Paper
      index="01 E.1   /   ELECTRON TRANSPORT"
      title="숫자 1의 가운데가 사라진 이유"
      summary="전원에서 읽은 0 V가 가스 속에서도 0 V일까요? 가림판, 투명한 창, 열선 표면을 바꿔 가며 어느 지점에서 빛이 끊기는지 봅니다."
      sections={toc}
    >
      <Section id="layout" n="01 / 07" title="숫자를 이은 금속 띠도 전자를 받습니다">
        <figure className={s.heroPic}>
          <Figure name="comb-detail" alt="숫자 7과 9 사이에서 네온 8이 빛나고 앞쪽에 가는 열선 두 가닥이 보인다" />
          <figcaption>
            가로로 이어진 숫자 다섯 개의 전압은 같습니다. 세로 열선이 가장 가까운 숫자 쪽에 전자를 보내도록 전극 사이의
            공간을 조절합니다.
          </figcaption>
        </figure>
        <p>
          <Link href="/planar/comb">두 행 표시판</Link>은 한 줄의 다섯 숫자를 한 조각으로 자릅니다. 숫자를 이어 주는
          가로 띠까지 전압이 같아 연결부도 빛납니다. 띠를 바깥에서 가리면 정면에서는 보이지 않아도 옆에서 볼 때 빛이
          다시 나타날 수 있습니다.
        </p>
        <p>
          금속판과 열선 사이에 낮은 전압의 금속 틀을 넣고 한 칸씩 나눴습니다. 이 틀은 전자의 경로를 바꾸고 빛이 바깥으로
          나오는 길도 가립니다. 같은 숫자 아래에서 앞뒤 두께와 칸막이를 따로 바꿔 봅니다.
        </p>
        <First />
        <Evolution />
        <p>
          숫자 1은 칸 밖으로 나가는 비율이 {pct(run("progression-open-1").spill, 2)}에서{" "}
          {pct(run("progression-close-1").spill, 2)}로 줄었습니다. 그 대신 원하는 획의 빛도 약해졌습니다. 열선 세 가닥을
          두 가닥으로 줄이면 전력과 열선 끝 접합부도 줄지만 간격에 따라 가운데 획이 빈다는 문제가 생깁니다.
        </p>
        <Grid
          heads={["열선 사이 간격", "숫자 1의 획 충족률", "숫자 4", "숫자 6"]}
          rows={[32, 36, 40].map((v) => [
            fmt(v / 10, 1) + " mm",
            ...[1, 4, 6].map((d) => pct(run("widths-8-" + v + "-" + d).coverage, 2)),
          ])}
        />
        <p>
          표는 가림판과 쉬는 행에 3.8 V를 걸고 판에서 열선까지 0.8 mm, 숫자 간격 9.6 mm로 맞춘 계산입니다. 세 숫자의
          가장 약한 획이 고르게 남는 3.6 mm로 정했습니다.
        </p>
      </Section>
      <Section id="contact" n="02 / 07" title="단자를 묶어도 두 표면에서 전자가 느끼는 높이는 다릅니다">
        <p>
          전극과 열선 사이를 전압계로 잴 때는 금속 안에 있는 전자의 에너지를 비교합니다. 그런데 전자가 기체로 나올 때는
          표면 밖으로 나가는 데 필요한 에너지, 즉 <b>일함수</b>가 더 들어갑니다. 전극마다 이 값이 다르면 같은 0 V 단자에
          묶어도 바로 바깥의 전기적 위치 에너지는 서로 다릅니다.
        </p>
        <p>
          전자 한 개가 전위차 1 V에서 얻는 에너지가 1 eV입니다. 열선에 대한 판의 전압을 V, 두 일함수를 각각 W판과
          W열선이라고 하면, 전자가 충돌로 에너지를 잃지 않고 판까지 가면서 얻는 양은 eV 단위로 <b>V − (W판 − W열선)</b>
          입니다. 이 차이를 접촉전위 보정이라고 합니다.
        </p>
        <p>
          이전 계산에서 숫자판의 효율을 높이기 위해 나머지 전극을 0 V로 묶었습니다. 판의 일함수가 3.2 eV 더 크다고
          넣으면 쉬는 금속 표면은 열선에 대해 −3.2 V가 됩니다. 열선에서 막 나온 전자가 지나려던 공간의 상당 부분에서
          되밀립니다. 중앙 세로획이 양쪽 열선에서 떨어진 숫자 1이 특히 취약합니다.
        </p>
        <Energy />
        <details>
          <summary>표면마다 어떤 값을 확인해야 할까</summary>
          <p>
            <a href="https://www.physics.rutgers.edu/~eandrei/389/Franck-Hertz.pdf#page=8">
              Franck–Hertz 실험에서 전극 재료가 다른 경우
            </a>
            처럼 표면 사이의 에너지를 비교했습니다.{" "}
            <a href="https://www.researchgate.net/publication/368766824_Electronics_with_stainless_steel_The_work_functions">
              스테인리스강 시료
            </a>
            에서는 종류에 따라 4.08~4.19 eV가 보고됐습니다.{" "}
            <a href="https://www.researchgate.net/publication/234990358_Work_function_of_indium_tin_oxide_transparent_conductor_measured_by_photoelectron_spectroscopy">
              투명한 인듐 주석 산화물 전극
            </a>
            은 4.4~4.5 eV 부근인 예가 있고,{" "}
            <a href="https://sutir.sut.ac.th/jspui/bitstream/123456789/7024/2/Fulltext.pdf#page=43">표면 처리</a>에 따라
            값이 달라집니다.
          </p>
          <p>
            이 수치들로 실제 합성 음극, 금속판, 창의 차이를 확정할 수 없습니다.{" "}
            <a href="https://www.worldradiohistory.com/Archive-Company-Publications/Philips-Technical-Review/60s/Philips-Technical-Review-1961.pdf#page=22">
              Philips의 산화물 음극 연구
            </a>
            는 전류에서 추정한 일함수가 추정법에 따라 달라지는 이유를 다룹니다. 방출 온도 의존성을 정한 0.9 eV와
            독립적으로 금속에 3.2 eV, 창에 추가로 0.3 eV를 놓은 이유입니다.
          </p>
          <p>
            밀봉한 시험편에서 저전류로 시작해 판의 전압에 따른 여러 파장의 출현과 수집 전류를 함께 기록합니다. 전압에
            따른 변화가 하나의 에너지 이동으로 설명되는지, G를 바꾸면 전자 수집률 차이로도 설명할 수 있는지 비교해야
            합니다. 한 점의 밝기만으로 일함수를 역산하기 어렵습니다.
          </p>
        </details>
      </Section>
      <Section id="charge" n="03 / 07" title="기체에 남은 전자가 다음 전자를 밀어냅니다">
        <p>
          열선이 1 mA를 내보내면 1 ns 동안 약 624만 개의 전자가 나옵니다. 평균 6 ns 동안 머물면 관 안에 약 6 pC의
          음전하가 떠 있습니다. 그 전자가 만드는 전기장이 뒤따르는 전자의 방향과 속도를 바꿉니다. 양이온은 반대 방향으로
          영향을 줍니다.
        </p>
        <p>
          어디에 전하가 얼마나 있는지를 알려면 먼저 전기장을 알아야 하고, 전기장을 구하려면 전하가 어디에 있는지 알아야
          합니다. 우선 빈 공간의 전위에서 전자를 쏩니다. 어느 위치에서 얼마만큼 오래 머물렀는지를 더해 전하 분포를
          만들고 전위를 갱신합니다. 이 과정을 반복합니다.
        </p>
        <Charge />
        <p>
          여기서 12회는 시간을 앞으로 12단계 흐르게 했다는 뜻이 아닙니다. 같은 표시 구간을 설명하는 전하와 전기장을 서로
          맞추는 과정입니다. 시간에 따라 가열이 바뀌는 과정은 <Link href="/planar/comb/drive">열과 구동 회로</Link>에서
          따로 풉니다.
        </p>
        <Grid
          heads={["숫자", "기체에 머무는 시간", "판으로 간 전류", "전위 하강 최대", "휘도 ± 표준오차"]}
          rows={[1, 2, 4, 6].map((d) => {
            const a = run("cross-" + d);
            return [
              d,
              fmt(a.ne) + " ns",
              fmt(a.ma * 1000, 1) + " µA",
              fmt(-a.mn, 3) + " V",
              fmt(radiance(a.cd), 3) + " ± " + fmt(radiance(a.cdSE), 3) + " cd/m²",
            ];
          })}
        />
        <p>
          1 mA 기준이라 전하량의 pC 단위 숫자와 시간의 ns 단위 숫자가 같습니다. 숫자 6에서 판으로 들어가는 몫은{" "}
          {pct(last.hits[0])}입니다. 나머지 전자가 움직인 경로와 머문 시간도 전기장에 영향을 줍니다.
        </p>
        <details>
          <summary>이온이 생겼을 때와 생기지 않았을 때</summary>
          <p>
            기준 설계는 20.72 eV의 가속에 처음 열에너지가 더해집니다. 열에너지가 큰 전자를 추적하는 범위에서는 이온화
            에너지를 간신히 넘길 수 있습니다. 열 숫자의 마지막 계산 {count(crosses.reduce((a, x) => a + x.n, 0))}개에서
            실제로 뽑힌 이온화 사건은 {crosses.reduce((a, x) => a + x.born, 0)}건입니다. 낮은 확률을 곧바로 0으로
            단정하지 않기 위해 충돌 직전의 이온화 확률도 따로 더했습니다.
          </p>
          <p>
            판의 전압을 높이면 이온이 늘어납니다. 충돌에서 전자가 하나 더 나오면 두 전자의 이동을 모두 추적합니다.
            이온은 전기장을 따라 이동하다 확산으로 흔들립니다. 선택한 관찰 시각은 표시가 시작된 지 10 µs 뒤입니다. 전자
            하나가 여러 번 이온화를 일으키는 높은 전압의 경우는 <Link href="/discharge">냉음극 방전</Link>에서
            이어집니다.
          </p>
        </details>
      </Section>

      <Section id="balance" n="04 / 07" title="양쪽을 더해 1 mA면 충분할까">
        <p>
          왼쪽 열선의 방출 장벽이 낮고 오른쪽이 높다면 한쪽에서 더 많은 전자가 나옵니다. 둘을 합친 전류만 보정하는
          방법으로는 이 차이를 놓칩니다. <Link href="/planar/comb/drive#unequal">열선의 불균형 계산</Link>은 같은 전기장
          위에서 두 가닥의 빛 비중만 바꿔 봤습니다. 여기서는 방출 위치, 온도, 두 열선 표면의 전위와 기체 속 전하까지
          함께 바꿨습니다.
        </p>
        <Uneven />
        <p>
          민감도를 보기 위해 방출량의 온도 의존성을 바꾸는 장벽이 표면 전위에도 같은 크기로 작용한다고 놓았습니다. 0.04
          eV 차이에서 숫자 2의 한 방향이 95% 선을 겨우 밑돕니다. 0.10 eV에서는 획이 눈에 띄게 약해집니다. 경계 근처의
          작은 차이로 재료 구매 규격을 확정하면 안 됩니다. 방출량과 전위를 따로 측정한 쌍으로 확인해야 합니다.
        </p>
        <div className={s.rel}>
          <Download file="p10-comb-cases-balance.csv">방출 차이 45조건 CSV</Download>
          <Download file="p10-comb-history-balance.csv">495회 반복 기록</Download>
        </div>
      </Section>
      <Section id="voltage" n="05 / 07" title="밝기를 유지하며 전압을 더 낮출 수 있을까">
        <p>
          네온 원자를 바닥 상태에서 직접 가시광을 내는 3p로 올리는 데 필요한 최소 에너지와, 사람이 볼 만큼 많은 광자가
          나오기 시작하는 지점은 다릅니다. 판 근처에서만 충분한 속도에 도달하면 적절한 충돌이 일어날 거리가 짧아집니다.
        </p>
        <Lowest />
        <p>
          위쪽은 전극 표면 차이를 생략했던 계산으로, 아래쪽은 그 차이를 넣고 전압을 올리면서 방출을 줄인 계산입니다. 두
          표는 마지막 3.6 mm 간격의 조립도와 전극 간격이 다릅니다. 높은 전압이 열선의 부담을 줄일 수 있어도 이온이
          음극에 돌아오면서 수명을 줄일 가능성이 있습니다.
        </p>
        <p>
          24 V보다 낮은 전원에 도전할 때 먼저 바꿀 후보는 일함수 차이와 전자가 획 근처에 머무는 길이입니다. 들뜬 원자에
          다시 충돌하는 경로를 이용하면 한 번에 건너야 할 에너지를 줄일 여지도 있습니다. 이 경로를 확인하려면 빛을 껐다
          켜는 간격에 따라 시간이 지난 뒤의 발광과 기체의 흡수가 함께 바뀌는지 재야 합니다. 그 효과를 이번 계산의 밝기에
          더하지 않았습니다.
        </p>
      </Section>
      <Section id="confidence" n="06 / 07" title="기준을 간신히 넘긴 숫자에는 여유가 얼마나 있을까">
        <p>
          조립 오차와 열선에서 실제로 나오는 전류를 바꿨습니다. 정면의 1, 4, 6을 고른 이유는 1과 6이 같은 열을 공유하며
          획의 모양이 다르고, 4는 외곽에 있으면서 가로세로 접합부가 복잡하기 때문입니다. 격자 간격은 가장 넓은 구간이 약
          0.16 mm입니다. 비교하는 두 설계 모두 같은 간격을 썼습니다.
        </p>
        <Limits />
        <p>
          금속의 일함수 차이를 2.7 eV로 내리면 표시판 쪽 가속 에너지는 늘지만 가림판도 전자를 끌어갑니다. 이때 G와 쉬는
          행을 3.3 V로 낮추면 원래 설계와 마찬가지로 유효 전위가 0.6 V가 됩니다. 위 메뉴에서 두 경우의 숫자 4를 비교해
          보세요.
        </p>
        <div className={s.rel}>
          <Download file="p10-comb-cases-stress.csv">99개 변경 조건</Download>
          <Download file="p10-comb-history-stress.csv">990회 반복 과정</Download>
        </div>
        <h3>밝기의 오차와 모양의 오차는 따로 봐야 합니다</h3>
        <p>
          마지막 기준 계산은 한 숫자당 전자 28만 개를 보냈습니다. 충돌에서 실제로 나온 빛만 세면 드문 사건이라 얼룩이
          생깁니다. 대신 충돌 후보마다 각 파장의 들뜸 확률을 더해 평균의 흔들림을 줄였습니다. 같은 전기장에서 각 전자의
          기여도 분산으로 구한 획 휘도의 표준오차는{" "}
          {range(
            crosses.map((a) => radiance(a.cdSE)),
            3,
          )}{" "}
          cd/m²입니다.
        </p>
        <p>
          이 오차에는 열선 표면의 차이와 기체 온도, 격자 크기, 밝기가 기준을 넘는 칸의 개수 변화가 들어 있지 않습니다.
          그래서 정면 한 방향에서 95.01%를 얻었다고 제작 공차를 통과한 것으로 보지 않습니다.
        </p>
        <Confidence />
      </Section>
      <Section id="path" n="07 / 07" title="한 전자를 빛으로 세기까지">
        <ol>
          <li>
            0.2 mm 금속 숫자판 두 장과 가림판, 열선, 창, 뒷판의 위치를 잡습니다. 계산의 간격은 열선 가까이서 좁아집니다.
            실제 둥근 열선은 여기서 폭과 깊이가 12 µm인 네모로 근사합니다. 방출 총량은 둥근 선을 기준으로 따로 정합니다.
          </li>
          <li>
            각 금속 표면이 목표 전위가 되도록 표면 전하를 구합니다. 창과 뒷면은 전위를 고정하고 나머지 바깥 옆면은 수직
            전기장이 없다고 가정합니다. 열선 위치별 온도로 출발 위치를 뽑고, 열에너지 분포에서 1 eV까지 뽑습니다. 출발
            각도는 표면에 수직인 쪽에 더 많이 나오는 코사인 분포입니다.
          </li>
          <li>
            격자 한 칸을 사면체 여섯 개로 나누고 전위를 선형으로 잇습니다. 한 조각에서 가속도가 일정해 전자는 포물선으로
            이동합니다. 다음 면과 만나는 시각, 금속 획에 닿는 시각, 다음 충돌 후보 중 가장 빠른 것을 택합니다.
          </li>
          <li>
            <Link href="/planar/electrons#collisions">네온 충돌 수치표</Link>에서 전자의 에너지에 따라 방향만 바뀌는
            충돌, 45개 들뜸 상태와 이온화를 고릅니다. 이 계산은 0.01 eV 간격의 표를 씁니다. 표시할 빛은 3p 열 개
            상태에서 기여하는 직접광입니다. 이외의 들뜸은 에너지와 전자의 다음 이동에는 반영합니다.
          </li>
          <li>
            다시 열선에 닿거나 금속판과 가림판에 흡수되거나 계산 영역을 나갈 때까지 진행합니다. 전자는 850 ns까지
            추적했습니다. 이온이 생기면 충돌의 이온화 확률에 24를 곱해 확률적으로 개수를 정하고 각 경로에 1/24의 무게를
            줍니다. 전체 평균을 유지하면서 드문 양전하의 영향을 더 많이 표본화합니다.
          </li>
          <li>
            각 사면체 안에 머문 시간을 네 꼭짓점에 나눕니다. 전자와 이온의 부호를 반대로 두고 푸아송 방정식으로 추가
            전위를 구합니다. 기준 설계는 한 번에 차이의 30%씩 반영합니다. 매번 모든 도체의 목표 전위와 총전하 보존을
            재확인합니다.
          </li>
          <li>
            시선이 열선, 가림판, 숫자판에 막힌 광원을 제외합니다. 광속을 모든 방향에 균일하게 나누고 획 면적으로
            나눕니다. 저장한 기준 휘도는 표시 시간이 절반인 경우이고 본문 표에는 18/20과 창 투과율을 곱합니다. 광원
            크기와 방출선별 투과는 <Link href="/planar/comb/optics#lines">스펙트럼 계산</Link>에서 이어집니다.
          </li>
        </ol>
        <details>
          <summary>어떤 오차가 계산 검증으로 줄고 무엇을 실물에서 확인할까</summary>
          <p>
            초기 전극 시험부터 최종 기준까지 {gas.check.groups}조건과, 공차 {stress.check.groups}조건, 열선 불균형{" "}
            {balance.check.groups}조건, 격자와 전압 확인 {verify.check.groups}조건에서 총{" "}
            {count(gas.check.n + stress.check.n + balance.check.n + verify.check.n)}개의 전자 출발을 추적했습니다.
            출발한 전자 수에 이온화로 새로 나온 수를 더한 값이 도착·이탈·시간 종료 수와 맞는지 확인했습니다. 기준
            276조건에서 경로별 에너지 차이의 최댓값은 {gas.check.energy.toExponential(2)} eV입니다. 이 값은 코드가
            주어진 에너지를 보존하는지에 대한 검사입니다.
          </p>
          <p>
            밀도는 293.15 K에 해당하는 일정한 값입니다. 열선 근처에서 기체 온도와 밀도가 달라질 수 있습니다. 이온의
            전기장에 따른 이동은{" "}
            <a href="https://pure.tue.nl/ws/portalfiles/portal/3386663/79393.pdf#page=111">
              Dielis의 이동도 자료 그림 5.3
            </a>
            를 이용한 근사입니다. 실제 혼합물, 봉입 후 생긴 불순물, 들뜬 원자의 재충돌과 표면에서 나오는 추가 전자는
            광량과 전류의 원인을 판별할 때 함께 확인해야 합니다.
          </p>
          <p>
            발광 스펙트럼에 네온의 여러 선이 있는지, 가열하고 표시를 끈 상태에서만 보이는 열복사와 구분되는지, 전압을 끈
            직후 빛의 감쇠가 계산한 열전자 공급 변화와 맞는지를 비교합니다. 표면의 차이와 광학 손실을 모두 휘도 하나의
            보정값에 넣으면 다음 판을 예측할 수 없습니다.
          </p>
        </details>
        <div className={s.rel}>
          <Download file="p10-comb-cases.csv">기준·형상 276조건</Download>
          <Download file="p10-comb-history.csv">전기장 반복 1,878회</Download>
          <Link href="/planar/comb">기준 표시판</Link>
          <Link href="/planar/comb/drive">열선과 회로 →</Link>
        </div>
      </Section>
    </Paper>
  );
}
