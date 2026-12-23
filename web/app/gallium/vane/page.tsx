import Link from "next/link";
import { Download, Figure, Grid, Paper, Section, Icon } from "../../lab/ui";
import Assembly from "../../study/Assembly";
import s from "../../study/study.module.css";
import { Switch, Meter, Probe, Surface, Ambiguity, Clock, Trials, Bending } from "./Bench";
import { study as D, mesh, fab, fine, dry, shutter, designs, names } from "./model";
import { F } from "../memory/model";

export const metadata = { title: "판을 열어 유리의 전하를 읽는 법 · 갈륨과 유리" };
const toc = [
  ["test", "안쪽과 바깥쪽"],
  ["case", "30 mm를 움직이는 판"],
  ["sensor", "원판과 두 고리"],
  ["meter", "두 선으로 전하 읽기"],
  ["surface", "셔터 표면의 영향"],
  ["shape", "방울 모양과 치수 오차"],
  ["dry", "구별 불가능한 두 상태"],
  ["rate", "시간을 더해 보기"],
  ["travel", "간격과 휨 검사"],
  ["files", "비용과 검증 자료"],
];
const test = shutter(2, 40, 1, 0, 0);
const data = D.main;
const fmt = (x: number) => F(x, 5);
const download = [
  ["metal-vane.step", "조립체 STEP"],
  ["metal-vane-parts.csv", "부품 31개"],
  ["metal-vane-fit.csv", "간섭 465쌍"],
  ["metal-vane-travel.csv", "이동 검사 58쌍"],
  ["metal-vane-fab.zip", "기판 Gerber · 드릴"],
  ["metal-vane-nets.csv", "단자와 구멍"],
  ["metal-orbit-shutter-screen.csv", "396개 설계"],
  ...[
    ["fine", "추가 11개"],
    ["mesh", "단면 간격"],
    ["slot", "옆 틈 경계"],
    ["3d", "공간 해석"],
    ["angles", "각도별 감도"],
    ["strips", "셔터의 위치별 영향"],
    ["pose", "방울 위치"],
    ["shift", "개별 변화"],
    ["inputs", "512개 조건"],
    ["trials", "세 부호의 판독값"],
    ["stats", "오차 분포"],
    ["gap", "거리 일곱 개"],
    ["alias", "바깥 전하 분포"],
    ["leak", "시간별 변화"],
  ].map(([n, t]) => ["metal-vane-" + n + ".csv", t]),
];

export default function Page() {
  return (
    <Paper
      index="03  /  ELECTROSTATIC SHUTTER"
      title="방울은 쉬고, 센서 앞의 판만 움직입니다"
      summary="유리 안쪽에 갈륨 방울이 남긴 전하를 읽고 싶습니다. 바깥에서 금속판으로 전기장을 가렸다 열면 손대지 않고 신호를 만들 수 있습니다. 판에 묻은 얼룩과 유리 바깥의 전하가 얼마나 큰 혼동을 낳는지도 살펴봅니다."
      sections={toc}
    >
      <Section id="test" n="01 / 10" title="갈륨이 남긴 1 pC를 찾아낼 수 있을까">
        <figure className={s.heroPic}>
          <Figure
            name="vane-bare-30"
            alt="덮개를 걷은 기판과 오른쪽으로 밀어 놓은 차폐판. 왼쪽에 세 겹의 감지 전극이 보임"
          />
          <figcaption>
            주황 손잡이를 왼쪽으로 밀면 얇은 금속판이 금색 전극을 덮습니다. 측정할 때는 전극 위에 밀봉
            유리조가 올라갑니다. 판은 유리에도 전극에도 닿지 않습니다.
          </figcaption>
        </figure>
        <p>
          전하가 있는 물체 근처에 금속판을 두면 그 안의 전자가 자리를 옮깁니다. 전선으로 판의 전위를 일정하게
          유지하면 이 과정에서 전하가 전선을 통과합니다. 그 양을 적산하는 계측기를 씁니다. 1 pC(피코쿨롬)는
          전자 약 624만 개에 해당하는 전하량입니다. 그 천분의 일이 1 fC입니다.
        </p>
        <p>
          <Link href="/gallium/pass">방울이 지나가는 동안 읽는 방법</Link>은 방울 자체가 신호를 바꿉니다.
          중심이 언제 어디를 지났는지까지 알아야 합니다. 여기서는 방울이 반대쪽 벽에 다다른 뒤 시료와 전선을
          고정하고, 그 사이의 전기장만 차단했다 풀어 봅니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>시험 문제</b>는 방울에 −40~+40 pC가 있어도 가까운 유리의 −1, 0, +1 pC를 구별하는 것입니다. 세
            값의 중간까지 거리가 0.5 pC이므로 절대 오차가 0.5 pC 미만인지를 봅니다. 이 크기들은 판독기의 시험
            입력입니다.
          </p>
          <p>
            <b>판정의 함정</b>이 있습니다. 안쪽에 1 pC가 있는 것처럼 보이는 신호를 바깥에만 {F(dry.total, 4)}{" "}
            pC가 있는 경우에도 만들 수 있습니다. 방울과 유리가 전하를 주고받았다는 결론에는 별도의 대조군이
            필요합니다.
          </p>
        </div>
        <div className="actions">
          <Link className="btn primary" href="#dry">
            두 상태를 바꿔 보기 <Icon name="arrow" />
          </Link>
          <Link className="btn" href="/gallium/relax">
            시간을 써서 구별하기
          </Link>
        </div>
      </Section>
      <Section id="case" n="02 / 10" title="기상 관측기의 원리를 유리 아래로">
        <p>
          대기 전기장을 재는 필드 밀은 접지한 날개가 센서를 번갈아 가리고 드러내는 장치입니다.{" "}
          <a href="https://arcattack.com/uncategorized/make-a-field-mill-to-detect-static-electricity/">
            ArcAttack의 제작 기록
          </a>
          과{" "}
          <a href="https://www.picotech.com/library/articles/case-studies/a-field-mill-for-measuring-atmospheric-electricity">
            Pico의 대기 전기 측정 사례
          </a>
          에서 이 방식을 볼 수 있습니다. 이 설계에서는 날개를 왕복판 한 장으로 바꾸고, 어느 위치의 전하에
          민감할지를 기판 모양으로 정합니다.
        </p>
        <Assembly kind="vane" />
        <p>
          조립 상태에서 기판 앞면을 높이 0으로 둡니다. 셔터는 0.45~0.55 mm, 유리의 바깥면은 1.00 mm, 안쪽은
          2.00 mm입니다. 내경 20 mm, 안쪽 높이 9 mm인 유리조에 오일과 지름 4 mm 상당의 갈륨·인듐 방울이
          있습니다. 반대편 유리는 2 mm이고 원통의 옆면과 뚜껑 바깥은 접지합니다. 옆면은 두께 0.2 µm의 투명
          전도막을 가정했습니다.
        </p>
        <figure className={s.heroPic}>
          <Figure name="vane-macro-0" alt="유리조의 구리색 뚜껑 쪽에 자리한 은빛 금속 방울의 옆모습" />
          <figcaption>
            센서가 아래로 오게 도면을 돌려 보였습니다. 측정 자세에서는 중력이 구리색 뚜껑을 향합니다. 방울을
            움직인 다음 <Link href="/gallium/park">오일이 빠지기 시작한 단면</Link>을 뒤집어 광선을
            추적했습니다. 정밀 영상에서는 옆면 전도막의 흡수와 접착 경계를 생략했습니다.
          </figcaption>
        </figure>
        <p>
          안쪽의 시험 전하는 중심에서 0.886~0.963 mm 떨어진 고리에 놓습니다. 이전에 방울이 이 면에서 8시간
          머물렀다면 오일이 1 µm 이하로 얇아지는 자리입니다.{" "}
          <Link href="/gallium/halo">오일이 얇아진 자리</Link>가 실제 접촉 또는 대전된 자리인지는
          미지수입니다. 고리의 폭은 시험 전하를 정의하기 위해 빌렸습니다.
        </p>
      </Section>
      <Section id="sensor" n="03 / 10" title="금색은 네 구역인데 왜 전선은 두 개일까">
        <p>
          가운데 원판 R과 중간 고리 Q가 신호를 읽습니다. 가장자리의 가느다란 고리를 R에 이어 같은 선으로
          읽습니다. 맨 바깥의 넓은 G는 전위가 0인 차폐용입니다. R은 가까운 중앙에 있는 전하를 잘 읽고, Q는 더
          먼 곳까지 넓게 봅니다. 셔터가 판 전체에 만드는 신호도 두 선에 섞입니다.
        </p>
        <Switch />
        <p>
          얇은 바깥 고리에는 두 번째 임무가 있습니다. 멀리 있는 방울이 만드는 R과 Q의 비율에, 셔터 전체의
          전위가 조금 변할 때 생기는 신호의 비율을 맞춥니다. 이렇게 하면 두 신호를 빼서 방울을 지울 때 셔터의
          영향도 함께 줄어듭니다. 가운데 전극의 반지름만 키우면 보고 싶은 고리의 감도까지 달라집니다.
        </p>
        <Grid
          heads={["전극 배치", "판 0.1 V", "이득 오차", "읽기 오차", "합계 fC"]}
          rows={designs.map((p, i) => [
            names[i],
            ...[p.voltage, p.gain, p.noise, p.total].map((v) => F(1000 * v, 2)),
          ])}
        />
        <p>
          합계는 불리한 부호가 함께 겹친다고 본 점수입니다. 축대칭 단면에서 바깥 치수 4개, 중심 반지름 11개,
          보조 고리 폭 9개로 총 {D.grid.count}개를 비교했습니다. 가장 작았던 3.10 mm 전후를 0.01 mm씩 더 살펴
          3.08 mm를 골랐습니다. 바깥 반지름 9.50 mm는 탐색 구간의 가장 큰 값이고 폭 0.70 mm도 가장 좁은
          값입니다. 폭을 더 줄이면 뒷면과 잇는 지름 0.30 mm 구멍 주변의 구리가 0.20 mm보다 얇아집니다.
        </p>
        <figure className={s.heroPic}>
          <Figure
            name="vane-rear-0"
            alt="녹색 기판 뒷면에서 R의 직선 배선 중간에도 작은 구리 접점이 있는 모습"
          />
          <figcaption>
            뒤집어 보면 오른쪽 단자 R에서 가운데 원판까지 이어지는 선이 보입니다. 직선 중간의 구멍이 좁은 바깥
            고리를 함께 읽습니다. 양쪽 G 단자가 계측기의 기준 전위로 이어집니다.
          </figcaption>
        </figure>
      </Section>
      <Section id="meter" n="04 / 10" title="두 값에 계수를 곱하고 더하는 이유">
        <p>
          판을 닫고 한 번, 열고 한 번, 다시 닫고 한 번 누적 전하를 읽습니다. 시간 간격이 같으면 열린 값에서 두
          닫힌 값의 평균을 뺍니다. 영점이 일정한 속도로 변해도 양 끝의 평균은 가운데 시각의 영점입니다. 시각이
          고르지 않으면 실제 시각으로 직선 보간합니다.
        </p>
        <p>
          이렇게 얻은 두 숫자를 Y라고 부릅니다. 방울 전하를 M, 유리 고리 전하를 q, 접지한 금속에도 표면 상태에
          따라 남는 유효 전위 차를 V라고 쓰면 <b>Y = mM + rq + CV</b>입니다. m, r은 각각 1 pC에 대한 두 선의
          반응이고 C는 셔터 전위가 1 V 달라질 때의 반응입니다. 전기장이 약하고 재료와 모양이 그대로일 때 각
          원인의 반응을 더할 수 있습니다.
        </p>
        <Grid
          heads={["전선", "방울 1 pC", "고리 1 pC", "셔터 1 V", "40 + 1 pC 예시"]}
          rows={["R", "Q"].map((n, j) => [
            n,
            ...[
              j ? data.metalB : data.metalA,
              j ? data.ringB : data.ringA,
              j ? data.capB : data.capA,
              test.lead[j],
            ].map(fmt),
          ])}
        />
        <p>
          방울 항은 합이 0이 되고 고리 항은 1이 되는 두 계수 k를 풉니다. 수식으로는 k·m = 0, k·r = 1입니다. 이
          예에서는 R에 {fmt(data.a)}, Q에 +{fmt(data.b)}를 곱해 더합니다. 두 선이 각각 {fmt(test.lead[0])},{" "}
          {fmt(test.lead[1])} pC를 읽어도 결과는 +1 pC입니다. 두 반응의 비율이 같아지면 이런 조합을 구할 수
          없습니다.
        </p>
        <Meter />
        <p>
          각 시각, 각 채널에서 2 fC씩 틀리면 가운데 값과 평균의 차이는 최대 4 fC 틀립니다. 이 값에 두 계수의
          절댓값 합을 곱하면 {F(data.noise * 1000, 2)} fC입니다. 앞 표의 이득 오차는 각 채널의 배율이 ±0.5%
          변할 때 방울 40 pC, 고리 1 pC, 공통 0.1 V가 주는 각 반응의 절댓값을 더해 구했습니다.
        </p>
      </Section>

      <Section id="surface" n="05 / 10" title="왜 접지만으로 얼룩을 지울 수 없을까">
        <p>
          전선을 이어 금속 내부의 전위를 같게 해도, 전자가 금속 표면을 벗어날 때 필요한 에너지와 표면에 붙은
          물질은 위치마다 다를 수 있습니다.{" "}
          <a href="https://citeseerx.ist.psu.edu/document?doi=f07ff443a53cba40f53ff682ada2f0c931c52ac8&amp;repid=rep1&amp;type=pdf#page=7">
            필드 밀의 접촉 전위와 표면 전하 연구
          </a>
          가 다루는 가짜 신호입니다. 전기장에 미치는 효과를 셔터 바로 바깥의 전위 차로 바꿔 모의했습니다.
        </p>
        <p>
          원판 하나와 두 고리에 지름 0.30 mm의 구멍을 내고, 유리섬유 기판과 구리 배선까지 넣어 공간을 작은
          사면체로 나눴습니다. 방울은 100 µm 오일 막에서 시작하는 반대편 단면입니다. 앞에서 탐색한 8시간 뒤
          모양은 1 µm 미만 틈이 있어 이 공간 계산에 섞지 않았습니다.
        </p>
        <Surface />
        <Grid
          heads={["사면체 · 열린 쪽", "공통 100 mV", "국소 ±10 mV", "고리 1 pC 범위"]}
          rows={mesh.cases
            .slice(0, 3)
            .map((a) => [
              a.openTets.toLocaleString("ko-KR"),
              F(100 * a.offset, 2) + " fC",
              F(10 * a.pattern, 2) + " fC",
              fmt(a.low) + "~" + fmt(a.high),
            ])}
        />
        <p>
          방울을 비롯한 도체 내부는 전위가 같습니다. 한 채널만 1 V로 놓고 다른 모든 외부 금속을 접지한 가상
          상태를 풉니다. 자유롭게 떠 있는 방울은 총전하를 0으로 고정합니다. 이렇게 얻은 임의 위치의 전위에
          −1을 곱하면 바로 그곳의 단위 전하가 채널에 유도할 값입니다. 두 원인이 자리를 바꿔도 상호 작용 계수가
          같은 <b>상호성</b>을 이용한 것입니다. 셔터 쪽의 전하는 닫힌 값을 빼기 때문에 부호가 한 번 더
          바뀝니다.
        </p>
        <p>
          배선의 중심선을 지나는 대칭면을 두고 반쪽만 풀었습니다. 열린 면에서 고리 반지름 10점과 반원
          720방향을 적분했습니다. 표의 마지막 열은 방향별로 전하가 한쪽에만 몰리는 극단을 봅니다.{" "}
          {fine.openTets.toLocaleString("ko-KR")}개 요소에서는 모든 단자에 유도된 전하의 합이 1 V당{" "}
          {fine.balance.toExponential(2)} pC 이내였습니다. 이는 방정식의 수치 잔차입니다. 첫 단계와 마지막
          단계에서 R 자체 용량은 {F(mesh.cases[0].openR, 2)} pF에서 {F(fine.openR, 2)} pF로도 달라집니다. 실제
          계측 증폭기를 고를 때는 배선까지 연결해 다시 측정해야 합니다.
        </p>
        <details>
          <summary>독립 단면 계산과 어디까지 일치했나</summary>
          <p>
            같은 초기 모양의 단면 계수를 공간 해석에 적용하면, 고리 1 pC만 있을 때 {F(fine.axis1, 5)} pC, 방울
            40 pC만 있을 때 {F(fine.axis40, 5)} pC를 읽습니다. 구멍과 뒷면 선을 모두 뺀 경우, 선만 넣은 경우,
            둘 다 넣은 경우를 중간 격자에서 비교했습니다.
          </p>
          <Grid
            heads={["기판", "셔터–R pF", "셔터–Q pF", "R–Q 결합 절댓값 pF"]}
            rows={[mesh.cases[3], mesh.cases[4], mesh.cases[1]].map((d, i) => [
              ["연속 접지면", "배선", "배선과 구멍"][i],
              F(d.capR, 4),
              F(d.capQ, 4),
              F(-d.openCross, 4),
            ])}
          />
          <p>
            기판 유전율은 4.3, 뒷면 구리 사이를 채우는 막은 3.5로 놓았습니다. 구리 두께 35 µm, 도금 20 µm를
            반영했습니다. 후면 바깥은 전기장이 통과하지 않는 경계로 닫았고, 실제 사각 기판은 반지름 14 mm에서
            잘랐습니다. 단면 해석에서는 금속 바깥의 0.20 mm 틈에 수직으로 흐르는 전기장을 0으로 놓습니다.
          </p>
          <p>
            옆으로 열린 공기 틈을 무한히 좁다고 가정하면 안 됩니다. 가상 상태에서 잘린 입구가 가질 수 있는
            전위는 0과 1 사이입니다. 옆 틈에 1을 주고 금속과 고리에 미치는 영향을 절댓값으로 합했습니다. 실제
            접지 덮개가 유리에서 반지름 방향으로 2 mm 더 뻗고, 열린 위치에서 움직이는 판이 반지름 14 mm
            바깥으로 물러나야 하는 이유입니다. 아래 수치는 옆 입구로 새는 부분만 다룬 단면 모형의
            한계값입니다.
          </p>
          <Grid
            heads={["덮개 여분", "열림 fC", "닫힘 fC", "합계 fC"]}
            rows={D.edge
              .filter((x) => x.refine === 3)
              .map((x) => [
                x.guard + " mm",
                F(1000 * x.openBound, 6),
                F(1000 * x.closedBound, 6),
                F(1000 * x.total, 6),
              ])}
          />
        </details>
      </Section>

      <Section id="shape" n="06 / 10" title="처음 주문한 치수로만 읽으면">
        <p>
          보정에는 반대쪽 벽에 방울이 도착한 뒤 8시간 지난 모양을 썼습니다. 실제로 금속이 유리 중앙에 떠
          있다면 이 가정이 깨집니다. 아래에서 구의 중심 높이 4.5 mm를 고르고 다시 8시간을 골라 보세요.
        </p>
        <Probe />
        <p>
          중심 높이 6.5 mm인 구가 옆으로 밀리는 경우도 별도 공간 해석으로 검산했습니다. 중심에 맞춘 계수로 +40
          pC의 방울을 읽을 때 옆으로 0.50 mm 움직이면 {F(mesh.cases[7].center40, 3)} pC, 양쪽으로 1 mm
          움직이면 {F(mesh.cases[8].center40, 3)}와 {F(mesh.cases[9].center40, 3)} pC가 섞였습니다. 구가
          변형되거나 수직으로 움직이는 영향은 이 값에 포함되지 않습니다.
        </p>
        <Grid
          heads={["한 가지만 바꿈", "40 pC 방울의 잔여분", "1 pC 고리의 판독값"]}
          rows={[
            ["원판 +0.05 mm", 1],
            ["중간 고리 바깥 +0.05 mm", 3],
            ["보조 고리 바깥 +0.05 mm", 5],
            ["공기층 +0.05 mm", 7],
            ["유리 +0.05 mm", 11],
            ["내부 높이 +0.10 mm", 19],
          ].map(([n, i]) => [n, F(D.shifts[+i].metal40, 4), F(D.shifts[+i].ring, 4)])}
        />
        <p>
          치수가 바뀌면 m과 r도 바뀝니다. 특히 R의 반지름과 고리 경계를 실제 크기로 재야 합니다. 아래는 범위
          안에서 여러 입력이 고르게 섞이도록 만든 소볼 점 512개입니다. 같은 점에서 고리 전하 −1, 0, +1 pC를
          각각 시험했습니다. 실물의 불량률은 이 표로 계산할 수 없습니다.
        </p>
        <Trials />
        <details>
          <summary>어떤 조합을 바꿨나</summary>
          <p>
            중심 원판과 두 고리의 바깥 경계를 각각 ±50 µm 옮기고 다음 전극과의 틈은 200 µm를 유지합니다.
            유리와 전체 공기층의 두께는 각각 ±50 µm, 셔터 높이는 중간에서 ±25 µm, 유리와 오일의 비유전율은 4.6
            ±0.1, 2.76 ±0.06입니다. 반대편 방울 모양은 0·1·10·60·600·28,800초 중 하나이고 방울 전하는 ±40
            pC입니다.
          </p>
          <p>
            배율 ±0.5%, 차분 읽기 ±4 fC, 셔터 공통 ±0.1 V에 채널별 ±10 mV, 바깥 유리의 중심에 ±0.05 pC를
            추가합니다. 각각의 18개 축 안에서 점을 뽑았습니다. 불규칙한 전하의 모든 분포를 훑은 결과는
            아닙니다. 단면 격자 간격 기준은 0.25 mm입니다. 설계값 대조군도 같은 기준으로 다시 계산했습니다.
          </p>
        </details>
      </Section>

      <Section id="dry" n="07 / 10" title="눈앞의 1 pC가 유리 안쪽에 없을 수도 있습니다">
        <p>
          가장 까다로운 가짜 신호는 셔터가 아니라 유리 자체에서 나옵니다. 바깥의 마른 면도 닦거나 만지면
          대전됩니다. 내부의 방울과 유리 모양을 고정하면 안쪽 전하의 영향을 똑같이 만드는 외부 전하 분포를
          계산할 수 있습니다. 거리 슬라이더를 바꾼 뒤 두 버튼을 번갈아 눌러 보세요.
        </p>
        <Ambiguity />
        <p>
          바깥의 전하가 우연히 이 분포로 놓인다고 예측하는 실험은 아닙니다.{" "}
          <b>두 경우를 가려낼 정보가 신호에 빠져 있음</b>을 반례 하나로 보였습니다. 유리 바깥을 두 번 만지지
          않아도 표면의 전하가 시간이 지나며 옮겨갈 수 있습니다. 비어 있는 시료, 오일만 든 시료, 금속이 들어
          있으나 가까운 면까지 가지 않는 시료를 같은 절차로 읽어야 합니다.
        </p>
        <details>
          <summary>위치를 일곱 번 바꿔도 신호가 같은 이유</summary>
          <p>
            유리 안쪽의 미지 전위를 φ, 유리의 마른 바깥면 전위를 ψ라고 합시다. 기하와 유전율이 고정되면 각
            면의 전하는 두 전위의 가중합입니다. H, L, D는 내부에서 온 계수이고 A는 전극 위치가 바뀔 때
            달라지는 바깥 공기층 계수입니다.
          </p>
          <p>
            안쪽 식은 Hφ + Lψ = qᵢ, 바깥 식은 Lᵀφ + (D + A)ψ = qₒ입니다. H를 이용해 첫 식에서 φ를 풀고 둘째
            식에 넣으면 <b>(D − LᵀH⁻¹L + A)ψ = qₒ − LᵀH⁻¹qᵢ</b>가 됩니다.
          </p>
          <p>
            오른쪽에 A는 없습니다. 안쪽에만 qᵢ가 있는 상태를 지우고 바깥에 −LᵀH⁻¹qᵢ를 놓으면 거리와 무관하게
            같은 ψ와 외부 전기장을 만듭니다. 실제로 안과 밖을 나누기 전의 연립식을 각각 풀어 보았습니다. 두 선
            중 더 큰 차이도 {Math.max(...dry.readings.map((q) => q.residual)).toExponential(2)} pC입니다. 계산
            중 방울이 움직이거나 전하가 새면 동일한 식이 계속 유지된다는 보장이 사라집니다.
          </p>
          <Grid
            heads={["거리 mm", "안에만 있음", "밖에만 있음", "선별 차이 pC"]}
            rows={dry.readings.map((d) => [d.gap, fmt(d.inner), fmt(d.outer), d.residual.toExponential(2)])}
          />
        </details>
        <p>
          반대로 바깥 전하의 절댓값 총합이 0.05 pC 아래라고 독립적으로 확인된다면, 현재 단면 격자에서 잘못
          더해지는 양은 {F(dry.gain, 3)} × 0.05 = {F(dry.gain * 0.05, 4)} pC 이내입니다. 양전하와 음전하가
          섞인 면에서는 총합이 0이어도 절댓값의 합이 클 수 있습니다. 단순히 하나의 전위계로 0을 본 것만으로 이
          조건을 충족할 수는 없습니다.
        </p>
      </Section>
      <Section id="rate" n="08 / 10" title="오일과 유리가 다르게 새는 동안">
        <p>
          안쪽과 바깥쪽 전하가 같아 보이던 상태에서 시작합니다. 오일과 유리가 전하를 전달하는 속도가 다르면,
          다음 순간에 두 분포가 다른 방향으로 바뀔 수 있습니다. 처음의 양이 약 37%까지 줄어드는 시간을 완화
          시간이라고 합니다.
        </p>
        <Clock />
        <p>
          오일의 완화 시간이 24.44초, 유리의 완화 시간이 그 100배라면 60초 뒤 각각 0.3534와 0.7323 pC로
          갈라집니다. 그러나 처음에 방울이 +40 pC였으면 두 값에 −0.2350 pC가 섞입니다. 두 시간이 같으면 이
          반례의 두 신호가 같이 감소합니다.
        </p>
        <p>
          유리 위에 바로 전극을 붙인 <Link href="/gallium/memory">세 전극의 경우</Link>와 달리 여기서는 공기
          틈이 있어 바깥 전하도 상태로 보관합니다. 외부 전극으로 넘어가는 전도 전류는 0으로 둡니다. 닫으면 판
          자체가 유리 근처의 전기장을 바꿉니다. 깊이가 일정한 두 상태를 시간의 절반씩 쓰고, 전환은
          순간적이라고 가정했습니다. 이동 도중과 마찰로 새 전하가 생기는 경우는 별도 대조가 필요합니다.
        </p>
        <div className="actions">
          <Link href="/gallium/relax" className="btn primary">
            셔터를 빼고 24번 읽기 <Icon name="arrow" />
          </Link>
        </div>
      </Section>
      <Section id="travel" n="09 / 10" title="판과 유리 사이에 남는 0.45 mm">
        <figure className={s.heroPic}>
          <Figure
            name="vane-open-0"
            alt="아래부터 받침, 기판, 손잡이가 붙은 셔터, 덮개와 유리조, 뚜껑 순서로 벌린 모습"
          />
          <figcaption>
            판의 두께는 0.10 mm입니다. 폭 35.2 mm인 판의 양쪽을 받침에 걸치고 손잡이를 폭 32.8 mm로 만들었습니다. 판 가장자리를 위아래 턱 사이에 넣어 뒤집어도 빠지지 않게 했습니다.
          </figcaption>
        </figure>
        <p>
          닫힌 위치부터 열린 위치까지 30 mm를 움직이는 동안 판과 손잡이가 차지하는 전체 공간을 각각 하나의
          직육면체로 만들었습니다. 허용된 옆 이동 ±0.30 mm와 높이 변화 0.05 mm를 모두 포함했습니다. 나머지 29개 부품과 교차하는 부피는 모든 쌍에서 0입니다. 가이드와 양 끝
          스토퍼는 닿도록 설계했습니다. 옆으로 끝까지 밀려도 좁은 쪽에 판과 윗턱이 0.45 mm 겹치고 손잡이와 턱 사이에 0.15 mm가 남습니다. 측정 자세에서 판이 윗턱에 닿으면 위아래 간격이 각각 0.45 mm이고 반대로 놓으면 기판과 0.40 mm까지 가까워집니다. 회전이나 비틀림은 이 검사에 들어 있지 않습니다.
        </p>
        <Bending />
        <p>
          양 끝에 걸친 폭 1 mm의 가는 보를 생각합니다. 두께 t, 폭 b, 받침 간 거리 L, 탄성계수 E라면 휨에 대한
          단면의 저항은 I = bt³/12입니다.{" "}
          <a href="https://faculty.eng.fau.edu/suh/files/2015/08/FE_REFERENCE_9_3_WEB.pdf#page=90">
            단순 지지 보의 가운데 처짐
          </a>
          은 길이당 하중 w에서 5wL⁴/(384EI), 중앙에 집중된 힘 P에서 PL³/(48EI)입니다. L은 아랫받침에서 30.5 mm, 측정할 때 맞닿는 위턱에서 33.7 mm입니다.
        </p>
        <p>
          <a href="https://www.workstationindustries.com/wp-content/uploads/documents/304-Stainless-Steel-Data-Sheet.pdf#page=2">
            304강의 193 GPa와 8.03 g/cm³
          </a>
          를 쓰면 두 자세의 자중 처짐은 각각 {F(D.beam.sag * 1000, 2)} µm와 {F(D.handle.tray.sag * 1000, 2)} µm입니다. 손잡이는{" "}
          <a href="https://www.mcam.com/en/products/pom">아세탈의 밀도 1.41 g/cm³</a>를 적용하면 무게가 {F(D.handle.load*1000,2)} mN입니다. 손잡이의 강성을 무시하고 폭 8 mm인 금속판의 가운데 32.8 mm 구간에 이 하중을 고르게 올리면 {F(D.handle.distributed*1000,1)} µm 더 처집니다. 전부 한가운데에 실으면 {F(D.handle.middle*1000,1)} µm입니다. 손잡이 아래의 처짐은 실제로 유리조와 수평으로 6 mm 이상 떨어져 있어 덮개와 먼저 간섭할 수 있습니다.
        </p>
        <p>
          이동 간섭 검사는 휨, 절단면 돌기, 접지선의 반력, 가이드 마찰, 조립 접착층을 보증하지 않습니다.
          실험용 고정부에는 날 보호와 턱의 강도 확인, 셔터의 연속 접지와 유리조의 2차 수납이
          필요합니다. 계측기와 고정구 없이 원판만 주문할 단계가 아닙니다.
        </p>
      </Section>
      <Section id="files" n="10 / 10" title="직접 만들기 전에 의뢰서에서 확인할 것">
        <p>
          국내 검색에서{" "}
          <a href="https://www.gmarket.co.kr/n/search?k=0&amp;keep-ssid=y&amp;keyword=%EC%8A%A4%ED%85%90%ED%8C%90%EC%9E%AC&amp;p=4&amp;s=8">
            0.1T 304 판재
          </a>
          는 약 1만 원이었습니다. <a href="https://doillabs.com/service/pcb">국내 소량 기판 제작</a> 범위에
          2층·0.8 mm가 들어갑니다. 가공 정밀도, 금 도금과 절연 누설은 별도 견적과 검사가 필요합니다.{" "}
          <a href="https://www.digikey.kr/ko/products/detail/analog-devices-inc/ADA4530-1ARZ/5726586">
            ADA4530-1ARZ 낱개 표시가
          </a>
          로 두 채널의 증폭기만 61,118원 × 2 = 122,236원입니다. 기판, 시료, 보호 구조, 케이블, 전원과 적산기는
          빠져 있습니다. 가격은 조회 시점의 비교용입니다.
        </p>
        <p>
          <b>집에서는</b> 기판·액체금속·정밀 계측기 구매를 미룹니다.{" "}
          <Link href="/prism/bubble">안전한 재료로 흐름이 만드는 반사</Link>를 먼저 골라 보세요. 이 계측은{" "}
          <a href="https://www.sigmaaldrich.com/US/en/product/aldrich/495425">합금 안전자료</a>를 확인하고
          누출 대응과 정전기 계측이 가능한 시설에서 수행할 범위입니다.
        </p>
        <ol>
          <li>
            금속 없이 조립한 상태에서 접지와 외관을 검사합니다. 전체 이동 중 양쪽 틈과 복귀 위치를 재고,
            닿거나 들리는 판은 탈락시킵니다. 전선은 움직이지 않게 고정합니다.
          </li>
          <li>
            시료가 없는 상태에서 계측기 입력에 교정된 양과 음의 전하를 줍니다. 판독기 자체의 2 fC, 배율 0.5%
            목표를 확인하고 셔터만 반복했을 때의 신호와 비교합니다. 이 시험은 공간 감도 교정까지 해주지
            않습니다.
          </li>
          <li>
            치수를 잰 모사 용기에 위치와 전하가 알려진 절연 전극 모형을 넣습니다. 중심과 반대편에서 각각 R·Q로
            전달되는 양을 확인합니다. 시료 자체와 다른 금속막이 전기장을 바꾸는 부분도 계산에 넣어야 합니다.
          </li>
          <li>
            바깥면을 건드리지 않은 채 금속을 움직이기 전후에 같은 자세와 시각으로 되돌려 비교합니다. 오일만
            있을 때와 금속이 가까운 면에 오지 않을 때도 같은 횟수로 반복합니다. 이 차이의 불확도가 0.5 pC보다
            크면 부호 판정을 보류합니다.
          </li>
          <li>
            검출량과 방울 이동, 잔류 자국, 접촉 면적, 외부 불빛을 끈 상태의 광 검출을 따로 기록합니다. 유리조
            안의 기름에서 얻은 값은 <Link href="/gallium/glass">기체 속 맨유리의 대전량</Link>과 구분합니다.
          </li>
        </ol>
        <p>
          기판 도면의 앞면 최소 틈 {fab.front_gap} mm, 뒷면 최소 틈 {fab.rear_gap} mm, 도금 구멍 둘레{" "}
          {fab.annular} mm입니다. 제조 파일을 다시 읽어서 도금 구멍 {fab.through.length}개, 비도금 구멍{" "}
          {fab.holes}개와 세 전기 연결을 검사했습니다. 제조사별 가공 여유는 다시 검토해야 합니다.
        </p>
        <div className="actions"><Link className="btn primary" href="/gallium/relax">판을 빼고 시간에 따라 읽기 <Icon name="arrow" /></Link></div>
        <div className="actions">
          {download.map(([name, title]) => (
            <Download key={name} file={name}>
              {title}
            </Download>
          ))}
          <Download file="research.zip">재계산 코드</Download>
        </div>
      </Section>
    </Paper>
  );
}
