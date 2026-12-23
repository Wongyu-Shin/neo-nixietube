import Link from "next/link";
import { Paper, Section, Download, Grid, Figure } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Draw, Layers } from "./Board";
import { Jump } from "./Bench";
import maps from "./maps.json";
import rings from "./ring.json";
import { bounds, exact, layers, small, z } from "./model";

export const metadata = { title: "유리에 남은 전하의 합이 0일 때 · 두 거리에서 힘 읽기" };
const sections = [
  ["question", "두 가지 0을 구별할 수 있을까"],
  ["read", "금속판이 받는 힘"],
  ["surface", "밀봉한 유리 바깥에서 읽기"],
  ["draw", "직접 그려 보는 전하"],
  ["limit", "한 부호의 최대 비율"],
  ["track", "4 mm 방울의 가느다란 자국"],
  ["other", "전하처럼 보이는 원인"],
  ["light", "발광 실험으로 넘길 조건"],
];
const cases = [
  ["wide", "1 mm 띠"],
  ["fine", "0.375 mm 띠"],
  ["halves", "좌우 두 덩어리"],
  ["single", "한 부호 원판"],
  ["speck", "가장자리 한 점"],
  ["rims", "두 부호 고리"],
  ["trail", "지나간 길 두 줄"],
];
const value = (mode: string, h: number) => maps.find((a) => a.cell === 2 && a.mode === mode && a.gap === h)!;
export default function Page() {
  return (
    <Paper
      index="03 / SURFACE CHARGE"
      title="전하의 합이 0인 유리가 금속을 당길 때"
      summary="갈륨 합금이 지나간 자리에 아무것도 남지 않았을까요. 같은 양의 양전하와 음전하가 남아도 계기는 0을 가리킵니다. 금속판이 받는 힘은 두 경우를 구별할 실마리입니다."
      sections={sections}
    >
      <Section id="question" n="01 / 08" title="방울이 떠난 뒤 유리에서 읽을 것">
        <figure className={s.heroPic}>
          <Figure name="gallium-close" alt="유리창 안의 은빛 방울과 그 아래에 놓인 전하 감지 전극" />
          <figcaption>
            앞서 설계한 <Link href="/gallium/sign">양쪽 전극</Link>은 전하가 어느 쪽으로 움직이는지 봅니다. 여기서는
            금속 방울이 완전히 물러난 자리에 남는 전기력을 추가합니다.
          </figcaption>
        </figure>
        <p>
          유리의 왼쪽에 +20 pC, 오른쪽에 −20 pC가 남았다고 해 봅시다. pC는 전하의 양을 세는 단위로, 1조분의 1
          쿨롬입니다. 둘을 더하면 0이고 부호를 지워 더하면 40 pC입니다. 하나의 넓은 전극은 두 신호를 더합니다. 유리 표면
          일부에 큰 전기장이 있어도 그 합은 작을 수 있습니다.
        </p>
        <div className="call">
          <p>
            <b>제안하는 시험은 두 가지입니다.</b> 같은 표면에서 금속판을 멀리 두었다가 가까이 옮겨 당기는 힘이 몇 배가
            되는지 봅니다. 전하를 읽을 회로가 있다면 가까운 위치에서 힘과 전하의 합을 동시에 봅니다.
          </p>
          <p>
            계산에 쓴 얇은 밀봉창에서 한 부호의 전하만으로는 판을 150 µm에서 50 µm까지 옮겨도 힘이 3.25배를 넘지
            못합니다. 같은 양의 양전하와 음전하를 1 mm 간격으로 반복하면 5.88배가 나옵니다. 아래에서 직접 무늬를 바꿀 수
            있습니다.
          </p>
        </div>
        <div className="picks">
          <Link className="btn" href="/gallium/tilt">빛으로 양·음 위치 구별하기</Link>
          <Link className="btn" href="/gallium/force/head">전기력 검출기 3D</Link>
          <a className="btn primary" href="#draw">
            직접 그리기
          </a>
          <Link className="btn" href="/gallium/force/meter">
            측정 기록 분석
          </Link>
          <Link className="btn" href="/gallium/force/proof">
            한계가 생기는 이유
          </Link>
        </div>
        <p>
          <a href="https://www.nature.com/articles/s41567-022-01714-9">접촉 후 여러 부호가 남는 현상</a>은 다른
          절연체에서 관찰됐고, 그중에는 분리 중 방전으로 부호가 뒤집힌 경우도 있습니다. 갈륨·인듐 공정합금(EGaIn)이
          유리를 지나갈 때 같은 일이 일어나는지는 열려 있습니다. 이 페이지의 수치는 그 가능성을 가려낼 계측법의
          예측입니다.
        </p>
        <Grid
          heads={["근거", "확인할 수 있는 범위"]}
          rows={[
            [
              "갈륨 합금과 유리",
              <span key="g">
                <a href="https://doi.org/10.1002/smll.74609">산소 노출을 달리한 관찰</a>에서 금속 자국이 달라집니다.
                남은 전하의 양은 별도 측정이 필요합니다.
              </span>,
            ],
            [
              "갈륨계 금속과 다른 고체",
              <span key="p">
                <a href="https://www.nature.com/articles/ncomms9376#Fig4">불소수지와 갈린스탄</a>에서 대전이
                확인됐습니다. 유리의 수치로 대입할 수 없습니다.
              </span>,
            ],
            [
              "힘을 이용하는 선례",
              <span key="m">
                <a href="https://journals.aps.org/pra/abstract/10.1103/PhysRevA.81.022505">
                  금속 표면의 국소 전위차 연구
                </a>
                는 전체 전압을 맞춰도 힘이 남을 수 있음을 다룹니다. 여기서는 평평한 유리 한 면에 남은 전하를 가정해 두
                거리의 한계를 유도했습니다.
              </span>,
            ],
          ]}
        />
        <p>
          <Link href="/gallium/glass#ledger">금속·유리·기체·측정량별 근거표</Link>에서는 어떤 실험이 실제로 이 조합의
          전하를 측정했는지 따로 거를 수 있습니다.
        </p>
      </Section>
      <Section id="read" n="02 / 08" title="먼저 더할까, 먼저 제곱할까">
        <p>
          유리의 양전하는 금속판 가까운 쪽에 전자를 끌어모읍니다. 음전하 근처에서는 전자가 멀어집니다. 판을 접지하면
          전선으로 전자가 드나들며 전위가 일정하게 유지됩니다. 두 경우 모두 판 가까운 쪽에는 유리와 반대인 부호가
          생기고, 판은 유리 쪽으로 당겨집니다.
        </p>
        <p>
          금속판이 마치 작은 칸으로 나뉘었다고 생각해 봅시다. b는 한 칸에서 읽은 유도 전하의 부호를 뒤집어 면적으로 나눈
          값입니다. 각 칸의 넓이가 a라면 아래처럼 계산합니다. 판을 실제로 쪼갤 필요는 없습니다.
        </p>
        <Grid
          heads={["얻을 값", "같은 넓이의 칸으로 계산", "두 칸에서 b가 +3, −3일 때"]}
          rows={[
            ["포착한 전하", "a × 합계(b)", "0"],
            ["힘에 비례하는 양", "a × 합계(b²)", "18a"],
            ["아무것도 없을 때", "b가 모든 칸에서 0", "둘 다 0"],
          ]}
        />
        <p>
          실제 힘은 두 번째 행을 2ε₀로 나눈 값입니다. ε₀는 진공의 유전율로, 얇은 기체 틈에서도 근사할 수 있습니다. 이는{" "}
          <a href="https://ocw.mit.edu/courses/6-013-electromagnetics-and-applications-spring-2009/MIT6_013S09_chap05.pdf#page=18">
            도체 표면의 전기 압력
          </a>
          을 판 전체에서 더한 결과입니다. 저울과 비교하기 쉽도록 9.80665 µN의 힘을 1 mg이라고 표시합니다. 시료 무게가
          변한다는 뜻은 아닙니다.
        </p>
        <p>
          <b>유리의 무늬를 곧바로 제곱하면 틀립니다.</b> 전기장은 옆으로 퍼집니다. 서로 다른 부호가 거의 붙어 있으면 두
          전기장이 판에 닿기 전에 서로 약해집니다. 먼저 금속판에 나타날 분포를 구한 뒤 제곱합니다.
        </p>
      </Section>
      <Section id="surface" n="03 / 08" title="얇은 유리창을 통과하는 전기장">
        <p>
          앞면을 직접 보면 유리 뒷면에 붙인 전극으로 전기장이 일부 빠집니다. 밀봉 셀에서는 합금이 지나간 유리의 반대편,
          즉 용기 밖에 감지판을 둡니다. 유리 너머로 신호가 퍼지는 대신 반대쪽 접지 전극까지 수 mm의 공간이 생깁니다.
        </p>
        <Layers />
        <p>
          띠의 주기는 양전하 한 줄에서 다음 양전하 한 줄까지의 거리입니다. 전하 밀도가 사인파로 변할 때, 각 위치의 값을
          제곱하고 평균한 뒤 제곱근을 취한 값이 제곱평균제곱근(RMS)입니다. 이 값을 10 µC/m²로 맞추면 최고점은 약 14.14
          µC/m²입니다.
        </p>
        <p>
          유리의 상대유전율은 6으로 놓았습니다. 같은 크기의 진공 틈에 비해 전기장에 얼마나 강하게 반응하는지를
          나타냅니다.{" "}
          <a href="https://www.schott.com/en-in/products/d-263-p1000318/technical-details">SCHOTT D 263의 자료</a>에
          있는 1 MHz 값과 저주파에서 직접 측정할 값은 구별해야 합니다. 100 µm 두께는 계측 후보이며 셀의 강도 시험을 거친
          두께가 아닙니다.
        </p>
      </Section>
      <Section id="draw" n="04 / 08" title="힘과 합이 서로 다른 정보를 주는 장면">
        <p>
          먼저 1 mm 띠를 보세요. 다음에 ‘왼쪽과 오른쪽’을 골라 두 비교 결과를 확인하세요. 이 무늬도 전하의 합은 0입니다.
          넓은 두 덩어리는 멀리서도 잘 보이기 때문에 판을 가까이 가져가도 힘이 급격히 늘지 않습니다.
        </p>
        <Draw />
        <p>
          기준값 10의 띠는 반지름 2.8 mm까지 같은 진폭으로 두고 3.6 mm에서 0이 되도록 코사인 곡선으로 줄였습니다. 고리는
          반경 0.925 mm를 중심으로 폭 방향 표준편차 0.12 mm인 종 모양입니다. ‘지나간 길’은 이 고리를 길이 3.6 mm만큼
          늘린 가상 자국입니다.
        </p>
        <div className="picks">
          <Download file="metal-force-maps.csv">무늬 9종 · 180개 계산</Download>
          <Download file="metal-force-check.csv">격자와 벽 검산</Download>
        </div>
      </Section>
      <Section id="limit" n="05 / 08" title="작은 점 하나보다 더 빨리 약해지는 힘">
        <p>
          전하가 한 점에 몰리면 판이 멀어질수록 유도 전하가 급격히 퍼집니다. 한 부호의 점을 더 놓으면 각각의 분포가
          겹치는 곳에서 서로 보강합니다. 점 하나의 힘으로 나눠 비교하면 먼 판에서 그 보강이 더 큽니다. 이 때문에 아무리
          복잡한 한 부호 무늬도 점 하나의 힘 비율에 판 가장자리 오차를 더한 한계 안에 들어갑니다.
        </p>
        <Grid
          heads={["감지 구조", "한 부호가 낼 수 있는 최대 배율의 상한"]}
          rows={layers.map((l, i) => {
            const a = bounds(exact(0.05, l)),
              b = bounds(exact(0.15, l));
            return [
              ["앞면 · 500 µm", "창 100 µm · 기체 4 mm", "창 100 µm · 기체 6 mm", "창 500 µm · 기체 6 mm"][i],
              z(Math.ceil((1000 * b.correction * a.ju) / b.jl) / 1000, 3) + "배",
            ];
          })}
        />
        <p>
          합금은 이미 측정 구역에서 물러났고 전하는 반경 4 mm 안에만 있다고 봅니다. 판은 반경 8 mm입니다. 그 바깥은 같은
          높이와 전위의 고정 금속으로 이어져 있어야 합니다. 아래는 내부 기체 6 mm, 유리 100 µm, 먼 판 150 µm와 가까운 판
          50 µm의 예측입니다.
        </p>
        <Grid
          heads={["가정한 무늬", "절댓값 합", "먼 판", "가까운 판", "힘 비율"]}
          rows={cases.map(([key, name]) => {
            const a = value(key, 50),
              b = value(key, 150);
            return [
              name,
              z(a.total, 2) + " pC",
              small(b.mg, 4) + " mg",
              small(a.mg, 4) + " mg",
              z(a.mg / b.mg, 2) + "배",
            ];
          })}
        />
        <p>
          0.375 mm 띠의 배율은 크지만 먼 쪽 힘은 약 0.0011 mg입니다. 먼 힘이 계기의 잡음 바닥보다 작다면 실측값을 그대로
          나눌 수 없습니다. <Link href="/gallium/force/meter#load">판정기</Link>는 가까운 값에서 오차를 빼고, 먼 값에
          오차를 더한 뒤 한계 배율을 곱해 비교합니다.
        </p>
        <p>
          <Link href="/gallium/force/proof#overlap">점에서 임의의 무늬로 확장하는 증명</Link>에는 유리 두께와 유전율,
          유한한 감지 면적까지 넣었습니다. 큰 배율은 조건이 충족됐을 때 두 부호가 필요하다는 증거입니다. 작은 배율로 한
          부호라고 결론내릴 수는 없습니다.
        </p>
      </Section>
      <Section id="track" n="06 / 08" title="실제 방울의 가장자리만 닿는다면">
        <p>
          앞의 무늬는 한 방울의 접촉부보다 훨씬 넓습니다. 지름 4 mm인 구와 같은 부피의 합금에서{" "}
          <Link href="/gallium/turn">방울이 움직인 뒤의 모양</Link>을 계산한 결과를 이용해 더 좁은 경우도 봅니다.
          여기서는 <Link href="/gallium/attraction#spread">세 가지 고리 폭</Link>을 반경 0.925 mm에 놓아 비교합니다.
        </p>
        <Grid
          heads={["고리 폭", "주어진 전하", "앞면에서의 힘", "밀봉창 밖의 힘"]}
          rows={rings
            .filter((r) => r.cell === 2 && r.gap === 50)
            .map((r) => {
              const a = rings.find((x) => x.cell === 0 && x.gap === 50 && x.width === r.width)!;
              return [z(r.width, 2) + " µm", z(r.signed, 4) + " pC", small(a.mg, 6) + " mg", small(r.mg, 6) + " mg"];
            })}
        />
        <p>
          양전하만 10 µC/m²로 놓고 50 µm에서 판 전체에 작용하는 힘을 계산했습니다. 고리의 안쪽과 바깥쪽을 각각 적분해
          62.5 µm인 그림판 한 칸보다 좁은 폭도 계산합니다. 밀봉창의 내부는 6 mm입니다. 오일은 없습니다.
        </p>
        <p>
          폭이 가장 넓어도 1 mg 눈금의 약 50분의 1입니다. 맨유리에서 작은 값이 나왔을 때 이 시험 하나로 대전이 안 됐다고
          말할 수 없는 이유입니다. 가느다란 고리만 남는 시료라면 <Link href="/gallium/current">전자 회로</Link>와{" "}
          <Link href="/gallium/rim">경계 전극</Link>을 먼저 검토합니다.
        </p>
        <Download file="metal-force-ring.csv">고리 폭별 60개 적분</Download>
      </Section>
      <Section id="other" n="07 / 08" title="반대 부호가 보이는 다른 원인">
        <p>
          산화막이 남거나 표면 분자가 한 방향으로 정렬되면 아주 짧은 거리 안에서 양전하와 음전하가 마주 보는 쌍극자 층이
          생길 수 있습니다. 이 층은 전체가 중성이어도 유리와 기체 양쪽의 전위를 다르게 만듭니다.{" "}
          <a href="https://advanced.onlinelibrary.wiley.com/doi/10.1002/admi.202500521">
            표면 전하와 일함수를 구별하기 어려운 이유
          </a>
          는 한쪽 전기장만 보는 힘 센서에도 적용됩니다.
        </p>
        <Jump />
        <p>
          실제 부호를 정할 때는 <Link href="/gallium/sign#pair">유리 양쪽에서 동시에 읽은 신호</Link>와{" "}
          <Link href="/gallium/rim">표면의 광학 자국</Link>을 대조합니다. 핀홀, 전도성 잔류물, 표면 전위차를 배제하지
          못하면 결론을 ‘표면에 전기장이 남았다’까지로 제한합니다. 방울과 시료대에 달린 전선이 당기는 힘은 이동하지 않은
          대조군에서 따로 봅니다.
        </p>
      </Section>
      <Section id="light" n="08 / 08" title="목표는 빛이 나는 은빛 흐름입니다">
        <Grid
          heads={["관측", "설계에서 바꾸는 것"]}
          rows={[
            [
              "한 부호 가설을 배제하고 양면 전극도 일치",
              "서로 다른 부호의 간격을 지도에서 재고 기체로 뻗는 전위차 계산에 넣습니다.",
            ],
            ["합이 작고 떨어진 직후에만 힘이 큼", "반대 부호가 섞였는지와 전하가 새는 시간을 각각 확인합니다."],
            [
              "장비가 분간하는 크기보다 신호가 작음",
              "고리 폭과 검출 하한부터 기록하고, 칩 근처에서 전류를 읽는 구조와 비교합니다.",
            ],
            [
              "금속 얼룩과 흐름 정지가 먼저 보임",
              "유리 세정 조건을 고정하고 새 시험편의 분리 면적과 반사 유지율을 비교합니다.",
            ],
          ]}
        />
        <p>
          상반된 전하가 아주 가까이 붙으면 금속판을 당겨도 기체 깊숙이 전기장이 닿기 어렵습니다.{" "}
          <Link href="/gallium/voltage">실제 전위차</Link>를 계산하고{" "}
          <Link href="/gallium/patch#travel">전자 증폭</Link>과 <Link href="/gallium/flash">관찰 가능한 광량</Link>을
          연결해야 직접 발광을 평가할 수 있습니다.
        </p>
        <p>
          이 진단은 밀봉된 기체 시험편을 다루는 연구용입니다. 가정에서 먼저 비교할 것은{" "}
          <Link href="/gallium/loupe/desk">반사의 크기와 초점</Link>입니다. 오일 속 금속을 쓰는{" "}
          <Link href="/gallium/loupe">확대경 조명</Link>에는 기체 틈의 식을 그대로 적용하지 않습니다. 유리 파손, 누출과
          재료 적합성은 <Link href="/gallium/loupe/seal">별도의 밀봉 검토</Link>가 필요합니다.
        </p>
        <div className="picks">
          <Link className="btn" href="/gallium/force/window">원형 시편과 지지벽</Link>
          <Link className="btn" href="/gallium/force/gauge">정수 네 개로 판정</Link>
          <Link className="btn primary" href="/gallium/force/meter">
            기록과 오차 판정
          </Link>
          <Link className="btn" href="/gallium/force/proof">
            식과 검산
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
