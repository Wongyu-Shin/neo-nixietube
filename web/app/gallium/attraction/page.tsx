import Link from "next/link";
import { Download, Figure, Grid, Paper, Section, Icon } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Coupled, Fringe, Metal } from "./Compare";
import { gravity, initial, info, summary, uniform, widths, compareGap } from "./model";
import { F } from "../memory/model";
export const metadata = { title: "유리 위 전하가 방울을 붙드는 조건" };
const nav = [
  ["question", "힘이 커지는 두 경우"],
  ["spread", "고리 폭과 전하량"],
  ["object", "중성 금속의 반응"],
  ["time", "오일과 전기장을 함께 풀기"],
  ["survival", "전하가 살아남을까"],
  ["test", "두 가설을 가르는 실험"],
  ["calculation", "세 계산과 검산"],
  ["files", "다시 계산하기"],
];
const control = summary(2, 40, false).row;
const wide = summary(0, 40, false).row;
const small = summary(2, 1, false).row;
const weak = uniform(40, widths[2], compareGap, true);
const tests = info.data.filter((t) => t.scale > 0);
const unit = info.planes.filter((r) => r.um === compareGap);
const notation = ["76.64", "17.22", "3.65"];
const mic = (x: number) => F(x / 1000, 4) + " mN";
const dim = initial.filter((t) => t.charge === 40);
export default function Page() {
  return (
    <Paper
      index="03  /  ELECTROSTATICS"
      title="같은 전하가 한 줄에 몰린다면"
      summary="유리 위에 남은 전하가 금속을 다시 끌어당길 수 있습니다. 자국을 좁히면 더 잘 떨어질지, 더 강하게 붙들릴지 결정하는 것은 전하가 생기는 방식입니다."
      sections={nav}
    >
      <Section id="question" n="01 / 08" title="전체 양과 면적당 양을 먼저 구별합니다">
        <figure className={s.heroPic}>
          <Figure name="turn-face-5000" alt="유리 가까이에서 은빛 방울의 끝이 가늘어지며 아래가 불룩해진 모습" />
          <figcaption>
            <Link href="/gallium/turn#time">대전시키지 않은 기준 장면</Link>의 5초입니다. 유리를 향한 뾰족한 끝은 오일
            흐름만으로도 생깁니다. 전기가 작용했는지는 같은 모양에 전하를 바꿔 비교해야 합니다.
          </figcaption>
        </figure>
        <p>
          수은을 갈륨 합금으로 바꿨을 때 전하가 부족한지 알아보려면 방울이 떠난 다음의 유리를 봐야 합니다. 그 전에
          생기는 문제가 있습니다. 전하가 남아 있으면 금속 표면의 전자가 재배치되고, 유리와 가까운 쪽으로 힘이 생깁니다.
          이 힘은 금속이 유리에서 멀어지는 과정도 바꿉니다.
        </p>
        <p>
          여기서 살펴보는 물질은 갈륨·인듐 공정합금(EGaIn), 유리와 실리콘 오일입니다. 실온에서 지름 4 mm인 구와 같은
          부피의 방울이 8시간 쉬고 난 뒤, 평평한 유리가 위로 왔다고 둡니다. 유리의 전하를 입력으로 주고 남은 오일과
          금속의 반응을 묻습니다. <b>전하가 어디서 왔고 얼마나 생겼는지는 이 계산의 출력에 들어 있지 않습니다.</b>
        </p>
        <div className="call">
          <p>
            유리와 평평한 금속을 0.561 µm 띄웠다고 해 보세요. 폭 76.64 µm인 고리에 40 pC가 있으면 힘은 약 68.3 µN입니다.
            폭을 3.65 µm로 좁혔을 때 두 예측은 정반대입니다.
          </p>
          <ul>
            <li>
              <b>전하 40 pC를 그대로 옮기면</b> 약 734 µN으로 커집니다.
            </li>
            <li>
              <b>같은 면적에서 같은 양이 생긴다면</b> 총량이 {F(weak.q, 2)} pC가 되어 힘은 약 {F(weak.force, 2)} µN으로
              줄어듭니다.
            </li>
          </ul>
        </div>
        <p>
          1 pC는 1조 분의 1쿨롬, 1 µN은 100만 분의 1뉴턴입니다. 이 방울을 오일 속에서 아래로 당기는 힘은 부력을 빼고{" "}
          {F(gravity, 0)} µN입니다. 수치를 비교할 때 유리에서 실제로 전하를 얻은 면적과 광학적으로 보이는 면적을
          구분해야 합니다.
        </p>
        <div className="actions">
          <Link href="#spread" className="btn primary">
            두 가정 바꾸기 <Icon name="arrow" />
          </Link>
          <Link href="#time" className="btn">
            떨어지는 시간 보기
          </Link>
          <Link href="/gallium/glass" className="btn">
            실제로 측정된 재료 조합
          </Link>
        </div>
      </Section>
      <Section id="spread" n="02 / 08" title="얇은 선에서 벗어나는 전기장">
        <p>
          총전하 Q를 면적 A에 고르게 나누면 면적당 전하 σ는 Q/A입니다. 1 pC/mm²는 1 µC/m²와 같습니다. 마주 보는 두 면이
          충분히 넓다면 금속 쪽 전기장 E는 σ/ε에 가깝고 금속을 당기는{" "}
          <a href="https://ocw.mit.edu/courses/6-013-electromagnetics-and-applications-spring-2009/MIT6_013S09_chap05.pdf#page=18">
            전기 압력
          </a>
          은 εE²/2입니다. ε은 오일의 유전율입니다. 이 식에 면적을 곱하면 Q²/(2εA)가 됩니다.
        </p>
        <p>
          그러나 선이 가늘면 옆으로 퍼지는 전기장이 커집니다. 금속에서 더 넓은 곳으로 전하가 나뉘면 각각을 제곱해 더한
          값도 줄어듭니다. 아래 계산은 둥근 고리를 짧게 잘라 펼친 긴 직선으로 근사합니다. 반경은 0.9245 mm, 유리와
          오일의 비유전율은 각각 4.6과 2.76입니다.
        </p>
        <Fringe />
        <p>
          정확히 둥근 평면 고리, 그리고 처음부터 곡면인 방울에서도 검산합니다. 표는 유리에 −40 pC, 금속에 +40 pC가 있는
          경우입니다. 평평한 두 계산의 틈은 0.56059 µm로 일정합니다. 마지막 열은{" "}
          <Link href="/gallium/park#film">오일 배수로 얻은 곡면</Link> 전체를 사용합니다.
        </p>
        <Grid
          heads={["폭 µm", "단순 평행판 µN", "평면 고리 µN", "곡면 방울 µN"]}
          rows={unit.map((r, i) => [notation[i], F(r.sheet), F(r.annulus), F(dim[i].force)])}
        />
        <p>
          넓은 고리는 정지 계산에서 1 µm 이내인 영역을 따랐습니다. 중간은 면적 0.1 mm²인 비교점입니다. 좁은 고리의
          0.02118 mm²는 <Link href="/gallium/halo#area">광학 시험 예시의 면적 상한</Link>을 빌렸습니다. 전하가 실제로 그
          고리 위에 분포한다는 관측은 없습니다. 세 폭 모두 같은 중심 반경에 놓아 폭의 영향만 비교합니다.
        </p>
      </Section>
      <Section id="object" n="03 / 08" title="금속 방울을 중성으로 만들면 해결될까">
        <p>
          도체는 전자가 움직일 수 있는 물질입니다. 유리에 음전하가 있으면 금속의 전자는 조금 더 먼 표면으로 밀려납니다.
          가까운 표면에서는 전자가 부족해져 양전하가 나타납니다. 순전하는 금속 전체에서 양과 음을 더한 값이라서 두
          표면의 차이가 감춰질 수 있습니다.
        </p>
        <Metal />
        <p>
          이 계산에서 방울은 외부 전선이 없는 하나의 금속이고, 표면
          어디서나 전위가 같도록 전하를 재배치합니다. 전위를 표시할 때에는 멀리 떨어진 곳을 0 V로 뒀습니다. 전하를 주는
          외부 전극이나 용기의 뒷면 전극은 없습니다.
        </p>
        <p>
          이 결과는 전하가 많이 생긴 흔적을 찾을 때도 유용합니다. 중성 방울이 머뭇거려도 유리에 전하가 있었을 수
          있습니다. 반대로 붙들리는 장면만 보고 전기력이라고 결론 내리면 산화막이 붙는 현상과 오일의 저항을 놓칩니다.
        </p>
      </Section>
      <Section id="time" n="04 / 08" title="무게보다 작은 힘으로도 한곳이 더 얇아집니다">
        <p>
          이제 방울이 움직입니다. 유리와 금속에 크기가 같고 부호가 반대인 전하가 처음에 있다고 둡니다. 전하를 주기
          직전의 모양은 모두 같습니다. 시간이 흐를 때마다 금속 표면의 전하를 다시 배치하고, 그 힘을{" "}
          <Link href="/gallium/turn#balance">오일막 압력과 방울 모양 계산</Link>에 넣습니다. 다음 단계의 전기장은 바뀐
          모양으로 계산합니다.
        </p>
        <Coupled />
        <p>
          40 pC가 계속 남는 경우를 비교해 봅니다. 넓은 고리에서 힘은 시작할 때 무게의 {F(wide.initial * 100, 1)}%입니다.
          좁은 고리에서는 {F(control.initial * 100, 1)}%이고 계산 중 가장 클 때에도 {F(control.peak * 100, 1)}%입니다.
          그런데 후자에서는 <b>{F(control.stop!, 3)}초</b> 부근에 국소적인 틈이 0.1 µm에 도달합니다. 무게보다 큰 힘이
          있어야 고착 조짐이 나타난다는 단순 비교로는 이 차이를 놓칩니다.
        </p>
        <p>
          0.1 µm는 계산 중지선입니다. 그 아래에서는 표면 요철, 산화물, 오일막이 터지는 과정과 분자 사이 힘을 확인해야
          합니다. 이 선을 넘은 경우의 탈출 시간은 빈칸으로 뒀습니다. 1 pC일 때는 좁은 고리에서도 약 {F(small.h100!, 3)}
          초에 전체 틈이 100 µm 이상 열립니다.
        </p>
      </Section>

      <Section id="survival" n="05 / 08" title="이만큼의 전하가 실제로 남을 수 있을까">
        <h3>먼저 필요한 밀도를 봅니다</h3>
        <p>
          폭 3.65 µm의 고리에 40 pC를 모으려면 시작부터 {F(control.density, 0)} µC/m²가 필요합니다.{" "}
          <a href="https://www.nature.com/articles/ncomms9376#Fig4">Zi 등 그림 4</a>의 건조 아르곤 속 갈린스탄과
          불소수지 FEP 조합에서 보고한 크기는 133.24 µC/m²입니다. 좁은 고리의 가정은 이 값의 약{" "}
          {F(control.density / 133.24, 1)}배입니다. 비교 재료도, 오일의 유무도 다릅니다. 이 문헌값을 유리에서의 상한으로
          정할 근거는 없습니다.
        </p>
        <h3>그다음에는 전기장이 얼마나 강한지 봅니다</h3>
        <p>
          <a href="https://www.shinetsusilicone-global.com/catalog/pdf/kf96_e.pdf#page=3">
            KF-96H-10,000cs 기술자료 표 1
          </a>
          에는 절연 파괴 강도가 2.5 mm 간격에서 50 kV 이상으로 실려 있습니다. 단순히 나누면 20 MV/m입니다. 제조사가
          명시한 표의 성격은 참고값입니다. <b>우리 조건의 파괴 한계로 사용할 수 없습니다.</b> 틈이 약 4,500배 얇고
          전기장도 한곳에 몰려 있습니다.{" "}
          <a href="https://www.silicone.jp/catalog/pdf/kf96_j.pdf#page=21">같은 계열의 수분 영향 시험</a>도 보세요.
        </p>
        <Grid
          heads={["40 pC 유지", "처음 최대 장", "계산 중 최대 장", "최종 상태"]}
          rows={[0, 1, 2].map((i) => {
            const x = summary(i, 40, false).row;
            return [
              notation[i] + " µm",
              F(x.field0, 2) + " MV/m",
              F(x.field, 2) + " MV/m",
              x.stop ? "0.1 µm에서 중지" : F(x.h100!, 3) + "초에 분리",
            ];
          })}
        />
        <h3>마지막으로 8시간의 이력을 봅니다</h3>
        <p>
          시간 상수가 24.44초라면 8시간은 약 1,178배입니다. 밤에 남긴 전하가 그 속도로 계속 줄어든다면 아침의 잔류량은
          사실상 0입니다. 처음부터 40 pC가 있는 계산은 <b>하중을 뒤집을 때 새로 전하가 있다면</b> 어떤 일이 일어나는지
          묻는 민감도 시험입니다. 실제로 전하를 공급하는 장치는 포함하지 않았습니다.
        </p>
        <p>
          24.44초는 저항률 1 TΩ·m와 비유전율 2.76에서 구한 오일의 완화 시간으로, 표에 적힌 저항률 하한을 사용했습니다.
          여기서는 유리도 같은 시간 상수를 가진 경우에 한해 전하를 똑같이 줄였습니다. 두 재료가 다르면 경계에 전하가
          다시 쌓일 수 있습니다. <Link href="/gallium/relax">두 시간 상수로 유리 안팎을 판별하는 계산</Link>에서는 이
          차이를 이용합니다.
        </p>
      </Section>
      <Section id="test" n="06 / 08" title="설계를 바꿀 첫 측정">
        <p>
          <b>목표가 은빛 흐름이라면</b> 금속이 유리를 깨끗하게 떠나는 조건을 먼저 찾습니다. 유리 위의 먼지와 산화막은
          유체가 빠지는 고리 한쪽부터 붙잡을 수 있습니다. 전하를 더 잘 만들려고 접촉 면적을 늘리면 거울처럼 보이는
          면적과 반복 수명이 줄어들 수도 있습니다.
        </p>
        <ol>
          <li>
            <b>눈으로 보는 자국과 전하 자국을 나눕니다.</b> 같은 유리와 오일로 빈 셀, 오일만 움직인 셀, 방울이 멀리 있는
            셀의 기준선을 얻습니다. 반사광으로 얻은 근접 면적과 분리 뒤의 광학 잔류막 면적을 각각 기록합니다.{" "}
            <Link href="/gallium/halo">두 면의 틈이 얇아지면 생기는 어두운 고리</Link>는 전하의 분포를 직접 보여 주지
            않습니다.
          </li>
          <li>
            <b>전하가 넓어지는지 측정합니다.</b> 고리 폭을 구분하려면 가장 좁은 3.65 µm 선을 분해할 수 있는 교정 시편과
            같은 환경의 전위 지도가 필요합니다. <Link href="/gallium/current">두 전극의 전압 기록</Link>은 넓은 면을
            한꺼번에 읽기 때문에 그 두 숫자만으로 이 폭을 복원할 수 없습니다. 해상도가 부족하면 가능한 여러 폭을 그대로
            남깁니다.
          </li>
          <li>
            <b>폭과 총량의 관계를 확인합니다.</b> 유리의 종류, 습도, 온도, 이동 속도와 산소 노출 순서를 고정하고 분리
            방식에 따라 면적을 바꿉니다. 누설 시간을 맞춘 뒤 Q 대 면적을 그립니다. 원점을 지나는 직선에 가까우면 고정
            밀도, 수평선에 가까우면 고정 총량과 맞습니다. 둘 다 맞지 않으면 국소 결함과 가장자리 길이도 기록합니다.
          </li>
          <li>
            <b>다른 원인을 빼 봅니다.</b> 전하량이 측정 한계 안인데도 멈춘다면{" "}
            <Link href="/gallium/oxide">산화막 잔류</Link>와 정지 시간, 오일 속 기포를 먼저 봅니다. 반대로 전하 밀도가
            커질 때에만 한 부분이 얇아지면 비접촉 전하 측정과 유막 측정의 시각을 맞춥니다. 대전을 직접 비교할 건조
            시편은 <Link href="/gallium/sign">양면 비교 실험</Link>으로 분리합니다.
          </li>
        </ol>
        <p>
          가정에서 40 pC를 강제로 넣거나 유리를 열어 확인할 필요는 없습니다. 실제 합금과 미세 전기장 검증은{" "}
          <Link href="/action-plan">전문 제작·측정 항목</Link>입니다. 오브제를 먼저 보고 싶다면{" "}
          <Link href="/gallium/turn#time">입체 장면</Link>과{" "}
          <Link href="/prism/bubble">사각 병 속 기포에 빛을 반사하는 방법</Link>으로 움직임을 평가할 수 있습니다.
        </p>
      </Section>
      <Section id="calculation" n="07 / 08" title="세 가지 방법으로 힘을 계산합니다">
        <p>
          한 방법으로 얻은 숫자가 맞는지 보려면 모양이 간단한 경우를 먼저 풀고, 실물에 가까워질수록 어떤 가정이 사라지고
          남는지 확인해야 합니다. 아래 세 계산은 모두 유리에 균일한 원형 전하 자국을 놓습니다.
        </p>
        <details>
          <summary>1. 평평한 금속과 긴 전하 띠</summary>
          <p>
            금속에서의 수직 전기변위 D는 유전율과 전기장의 곱입니다. 띠 중심선에서의 가로 거리 x, 폭 w, 틈 h에 대해
            유리와 오일의 유전율 차이를 나타내는 ν = (4.6 − 2.76)/(4.6 + 2.76) = 0.25를 둡니다. 금속면 전하와 원래 띠
            밀도의 크기 비 D/σ를 얻는 식은 다음과 같습니다.
          </p>
          <p className={s.mono}>D/σ = (1−ν)/π × Σ νⁿ [atan((x+w/2)/aₙ) − atan((x−w/2)/aₙ)]</p>
          <p>
            aₙ = (2n+1)h입니다. 유리와 오일의 경계에서 되비치는 전기장의 효과가 νⁿ으로 작아지는 항들입니다. 그림은 n =
            0부터 15까지 합쳤습니다. 압력 D²/(2ε)을 적분한 값에 고리 둘레를 곱합니다. 같은 총량 Q를 폭 0에 가깝게 모으면
            직선 띠에서 Q²(1−ν)/(8π²εRh)에 접근합니다. R은 고리 반경입니다. h가 고정된 긴 띠에서만 쓰는 극한입니다.
          </p>
        </details>
        <details>
          <summary>2. 고리의 둥근 모양을 유지한 평면 해</summary>
          <p>
            반경 방향으로 잔물결이 촘촘할수록 금속이 멀어질 때 더 빨리 가려집니다. 물결의 공간 각주파수를 k라고 하면
            경계에서 전위가 이어지고 전기변위가 주어진 표면 전하만큼 달라져야 합니다. 유리를 충분히 두껍게 둔 해에서
            파형별 전달률은 다음과 같습니다.
          </p>
          <p className={s.mono}>A(k) = (1−ν) exp(−kh) / [1−ν exp(−2kh)]</p>
          <p>
            안쪽 반경 a와 바깥 반경 b 사이에 균일한 밀도를 둡니다. 중심 대칭인 함수를 반경별로 변환하는 한켈 변환으로
            모양 계수 B = 2[bJ₁(kb) − aJ₁(ka)] / [(b²−a²)k]를 얻습니다. J₁은 1차 베셀 함수입니다. 힘은 Q²/(4πε)에
            k[A(k)B(k)]²을 k = 0에서 무한대까지 적분한 값을 곱합니다. 계산에서는 16/h까지 두 간격으로 적분한 뒤 간격을
            0으로 줄인 값에 외삽했습니다.
          </p>
          <p>
            두께 2 mm인 유리 뒷면을 0 V로 고정하면 A는 1/[cosh(kh) + (4.6/2.76)coth(2 mm × k)sinh(kh)]가 됩니다. 틈
            0.56059 µm에서 좁은 고리의 힘은 {F(unit[2].annulus, 4)}에서 {F(unit[2].shorted, 4)} µN으로 바뀝니다. 이
            검산은 평평한 도체에서만 했습니다.
          </p>
        </details>

        <details>
          <summary>3. 변형된 금속의 표면 전체에서 다시 계산</summary>
          <p>
            방울을 가는 원뿔대 여러 개로 나눕니다. 다른 면의 전하가 각 면 중앙에서 만드는 전위는{" "}
            <a href="https://www.sciencedirect.com/science/article/pii/S030438862500097X">고리 전위</a>를 적분합니다.{" "}
            <a href="https://farside.ph.utexas.edu/teaching/em/lectures/node71.html">두 유전체의 거울전하 해</a>에 따라
            유리 아래에는 금속 전하의 −ν배짜리 허상을 두고 유리의 실제 자국은 1−ν배로 읽습니다. 유리와 오일은 각각
            경계에서 무한히 이어진다고 둡니다.
          </p>
          <p>
            표면 전위가 같고 금속 전체의 전하 합이 지정한 값과 같도록 연립방정식을 풉니다. 자기 자신이 만드는 전위는
            가운데에서 급하게 변하므로 그 자리에서 면을 둘로 나누고 가운데에 적분점을 모았습니다. 전기력은 두 방법으로
            확인합니다. 표면 압력에 수직 방향으로 투영한 넓이를 곱해 더하고, 고리와 허상 사이의 전기 에너지를 수직
            위치로 미분한 결과와 비교합니다.
          </p>
          <Grid
            heads={["40 pC, 3.65 µm", "표면 적분", "에너지 미분", "최대 장"]}
            rows={info.static
              .filter((x) => x.ring === 2 && x.charge === 40)
              .map((x) => [x.panels + "개 면", mic(x.force), mic(x.energyForce), F(x.maxField, 2) + " MV/m"])}
          />
          <p>
            움직일 때는 먼저 같은 넓이에 걸린 힘을 합쳐 오일막 격자로 옮깁니다. 다음 시각의 압력은 직전 두 상태에서
            선형으로 예측합니다. 방울 모양이 바뀌면 표면 전기장을 다시 풀어 예측 오차를 구합니다. 38개 곡면 계산에서
            가장 큰 오차를 부력을 뺀 무게에 대한 비율로 나타내면 다음과 같습니다.
          </p>
          <Grid
            heads={["확인한 차이", "무게 대비"]}
            rows={(
              [
                ["앞쪽 격자에 옮긴 힘과 전체 수직력", "lost"],
                ["표면 압력과 에너지 미분", "check"],
                ["직전 단계에서 예측한 힘과 다시 계산한 힘의 국소 차이 합", "split"],
              ] as const
            ).map(([label, key]) => [label, F(100 * Math.max(...tests.map((x) => x[key] ?? 0)), 5) + "%"])}
          />
          <p>
            고리 폭 3.65 µm에 40 pC를 유지할 때 격자 수, 표면 분할 밀도, 시간 간격을 바꾼 일곱 조건에서 계산 중지선에
            도달한 시각은 {F(Math.min(...tests.filter((x) => x.name.startsWith("check40")).map((x) => x.stop!)), 3)}~
            {F(Math.max(...tests.filter((x) => x.name.startsWith("check40")).map((x) => x.stop!)), 3)}초입니다. 각
            위치에서 평평한 띠 식만 쓴 경우에는 {F(info.data.find((d) => d.name === "local40-2")!.stop!, 3)}초입니다.
            모양이 변하면 이웃한 면에 생기는 전하도 달라지는 점이 중요합니다.
          </p>
        </details>
        <p>
          <a href="https://ris.utwente.nl/ws/portalfiles/portal/76582718/Gao2018contact.pdf#page=4">
            두 액체 사이의 전기 젖음 실험
          </a>
          과 <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC4441711/">전기로 방울을 옮길 때의 오일막 변화</a>는
          전기장과 유막을 함께 살펴야 하는 선례입니다. 이 연구들의 외부 전압을 여기의 고정 전하와 바꿔 쓸 수는 없습니다.
          <Link href="/gallium/oxygen#field">전기력이 산소의 공급에 미치는 영향</Link>에서는 같은 압력 계산으로 산화막이 새로 생길 수 있는 양을 비교합니다.
        </p>
      </Section>
      <Section id="files" n="08 / 08" title="다시 계산하고 검토하기">
        <p>
          재현 묶음에서 <code>attraction</code> 단계를 실행합니다. 24개 비교, 14개 수치 검사, 직선 띠를 국소적으로 쓴
          9개 대조군입니다. 전기장 세기 단위는 MV/m입니다. 정지 계산의 힘은 µN, 시간표의 힘은 부력을 뺀 무게에 대한
          비율입니다.
        </p>
        <div className="actions">
          {[
            ["infinite", "평평한 고리 30조건"],
            ["static", "정지 곡면 36조건"],
            ["density", "곡면별 압력"],
            ["electric", "47개 조건 비교"],
            ["charged-trace", "전체 시간표"],
          ].map(([key, t]) => (
            <Download key={key} file={"metal-turn-" + key + ".csv"}>
              {t} CSV
            </Download>
          ))}
          <Download file="research.zip">코드와 재현 절차</Download>
        </div>
        <div className="actions">
          <Link href="/gallium/turn" className="btn">
            전하 없는 분리 장면
          </Link>
          <Link href="/gallium/glass" className="btn primary">
            갈륨과 유리의 실험 증거 <Icon name="arrow" />
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
