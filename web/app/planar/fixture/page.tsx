import Link from "next/link";
import { Paper, Section, Download, Grid, Figure } from "../../lab/ui";
import s from "../../study/study.module.css";
import Assembly from "../../study/Assembly";
import { Curl, Steps, Witness } from "./Bench";
import { rows, sweep, best } from "./estimate";
import fit from "../fit.json";
import elastic from "../elastic.json";

export const metadata = { title: "P10의 무전원 조립과 금속판 휨" };
const toc = [
  ["order", "조립 여섯 장면"],
  ["seat", "망을 잡는 턱"],
  ["dry", "3D 실물 치수"],
  ["flat", "말림과 처짐"],
  ["witness", "같은 판의 시험편"],
  ["calculation", "계산과 도면"],
];
const screen = rows[10];
const um = (v: number) => (1000 * v).toFixed(2);
export default function Page() {
  return (
    <Paper
      index="01 C  /  INSPECTION"
      title="얇은 금속을 평평하게 잡는 법"
      summary="얇은 숫자를 한 장에서 떼어낸 직후부터 공통망을 올리기까지, 실제 부품이 무엇을 누르고 어디서 뜨는지 확인하는 무전원 검사구입니다."
      sections={toc}
    >
      <Section id="order" n="01 / 06" title="테두리가 필요 없어지는 순간">
        <p>
          종이 조립을 먼저 해 본 뒤, 가공사에 맡길 순서를 확인합니다. 목표는 망이 숫자보다 1.50 mm 앞에 놓이고
          열 개 모두 움직이지 않는 상태입니다. 가공사에서 절단면을 처리하고 파편과 날이 없는지 확인해야
          합니다. 집에서는 화면과 인쇄 모형으로 순서를 익힙니다.
        </p>
        <Steps />
        <p>
          모든 장면은 같은 STEP 부품을 차례로 배치해 광선을 추적했습니다. 책상과 가운데 검은 바탕은 관찰
          환경입니다. 체결구는 시편 가공사와 정할 항목이고 그림에는 넣지 않았습니다. 절단 공구가 들어갈 공간,
          고정력과 실제 오차는 조립 견적을 받을 때 확인합니다.
        </p>
        <div className="actions">
          <Download file="p10-print.svg">A4 종이 연습</Download>
          <Link href="/planar/bench" className="btn">
            50 cm 판독 시험
          </Link>
        </div>
      </Section>
      <Section id="seat" n="02 / 06" title="옆 받침의 두 높이가 하는 일">
        <figure className={s.heroPic}>
          <Figure name="fixture-macro" alt="왼쪽의 좁은 홈에 들어간 공통망 돌출부와 받침" />
          <figcaption>
            가운데 금속 혀는 양극망의 왼쪽 끝입니다. 돌출부만 지나가는 홈으로 좌우 방향을 확인합니다.
          </figcaption>
        </figure>
        <p>
          검은 뒤판의 윗면을 높이 0으로 잡습니다. 두께 0.20 mm의 숫자 윗면과 1.70 mm 턱 사이가 1.50 mm입니다.
          턱 위에 0.20 mm 망을 올리면 높이 1.90 mm가 됩니다. 옆 받침 끝과 덮개가 만나는 곳도 이 높이입니다.
        </p>
        <div className={s.plot}>
          <svg
            viewBox="0 0 640 318"
            role="img"
            aria-label="망의 아랫면 1.70 mm와 숫자 윗면 0.20 mm 사이의 간격 1.50 mm를 보여주는 단면"
          >
            <g fontSize="18">
              <rect x="32" y="244" width="190" height="47" fill="#424852" />
              <text x="46" y="274">
                뒤판
              </text>
              <rect x="32" y="137" width="109" height="107" fill="#955733" />
              <rect x="32" y="121" width="58" height="16" fill="#955733" />
              <path d="M92 121h125v16H92Zm182 0h26v16h-26Zm76 0h26v16h-26Z" fill="#8997a2" />
              <rect x="32" y="54" width="98" height="67" fill="#505764" />
              <path d="M248 228h52v16h-52Zm93 0h47v16h-47Z" fill="#c9ced6" />
              <text x="53" y="94">
                덮개
              </text>
              <text x="51" y="201">
                받침
              </text>
              <g stroke="#a1acb6" fill="none">
                <path d="M134 121l277 -48h20M377 137h54 M388 228h44M396 244l14 30h22M311 137v91m-6 -7l6 7 6 -7M305 144l6 -7 6 7" />
              </g>
              <text x="440" y="78">
                1.90 · 망 윗면
              </text>
              <text x="440" y="144">
                1.70 · 받침 턱
              </text>
              <text x="440" y="234">
                0.20 · 숫자 윗면
              </text>
              <text x="440" y="281">
                0.00 · 기준면
              </text>
              <text x="324" y="190" data-emphasis="true">
                1.50 mm
              </text>
              <text x="32" y="29">
                단면 · 높이 강조
              </text>
            </g>
          </svg>
        </div>
        <p>
          <b>치수가 같다는 것만으로는 고정력이 생기지 않습니다.</b> 얇게 나온 망은 덮개 아래에서 놀고,
          두꺼우면 가장자리가 휠 수 있습니다. 시편을 재고 턱 깊이를 맞추거나 가장자리에만 보정용 얇은 판을
          써야 합니다. 망 폭 64 mm에 비해 좌우 홈은 64.20 mm입니다. 중심에서 한쪽으로 0.10 mm의 여유만 있어
          가공사에서 고정구와 망의 누적 공차를 함께 확인합니다.
        </p>
        <p>
          가운데 체결 위치의 누름대 끝과 옆 받침의 겹치는 높이에서는 가로로 최소 0.30 mm를 비웠습니다. 볼트
          머리와 고정 핀, 공구 자체의 여유는 별도입니다. 체결구를 정하지 않은 상태에서는 고정력·반복 조립까지
          검증했다고 볼 수 없습니다.
        </p>
      </Section>
      <Section id="dry" n="03 / 06" title="부품 사이를 벌려 끼우는 순서 보기">
        <Assembly kind="fixture" />
        <p>
          내보낸 전체 STEP을 다시 읽어 부품 {fit.names.length}개의 조합 {fit.pairs}쌍을 검사했습니다. 독립된
          고체끼리 부피가 겹치는 쌍은 없고, 맞닿는 쌍은 {fit.contacts.length}개입니다. 숫자는 각자 뒤판과
          누름대에 닿고, 공통망은 양쪽 받침과 덮개에 닿습니다. 망과 열 숫자 사이의 최단거리는 각 1.50
          mm입니다.
        </p>
        <p>
          <Link href="/planar#model">빛을 보는 외관 모델</Link>에는 창과 받침이 있습니다. 이곳의 무전원
          검사구는 실제 조립 간격을 재기 위한 도구입니다. 조명, 진공 외벽과 전기 단자는 포함하지 않습니다.
        </p>
        <div className="actions">
          <Download file="p10-fit.step">전체 18부품 STEP</Download>
          <Download file="p10-rails.step">좌우 받침·덮개</Download>
          <Download file="p10-fit.csv">153쌍의 거리와 교차 부피</Download>
        </div>
      </Section>
      <Section id="flat" n="04 / 06" title="같은 강판을 돌려 자르면 얼마나 달라질까">
        <p>
          책상 위로 판을 눕힐 때와 똑바로 세울 때의 차이를 먼저 봅니다. 자체 무게 때문에 생기는 처짐과, 손을
          떼면 원래 말려 있던 방향으로 돌아가려는 힘은 다른 원인입니다. 평평하게 고정된 발에서 멀리 뻗어 나온
          숫자에는 두 번째 원인이 더 클 수 있습니다.
        </p>
        <p>
          반경 1 m로 아주 조금 말린 강판을 가정해 1°씩 180방향을 비교했습니다.{" "}
          <b>판의 왼쪽에서 오른쪽으로 따라갈 때 휘는 방향을 0°</b>로 두었습니다. 숫자와 망에서 각각 가장 많이
          벗어난 양을 더하면 세로는 {um(sweep[90])} µm, 가장 작은 {best}°는 {um(sweep[best])} µm입니다. 금속
          소재와 배치 면적을 유지해 볼 수 있는 개선입니다.
        </p>
        <Curl />
        <p>
          판의 가로와 세로를 바꾸면 숫자를 세로로 길게 잡는 발에서 수평으로 휠 수 있는 거리가 짧아집니다.
          이득은 말림이 한 축에 집중되었을 때 가장 큽니다. 판 전체가 사발처럼 휘거나 절단하고 나서 국소
          비틀림이 생기면 순위를 다시 매겨야 합니다. 압연 자국만 보고 휘는 방향을 결정하지 않습니다.
        </p>
      </Section>
      <Section id="witness" n="05 / 06" title="버릴 자리에 작은 시험편 두 개 넣기">
        <p>
          선택 도면은 바깥 크기를 그대로 두고 가로와 세로에 32 × 2.4 mm의 금속 띠를 하나씩 넣었습니다. 숫자
          사이에는 최소 1 mm, 세로 띠와 망 사이에는 2.6 mm가 남습니다. 기본 도면 67개 폐곡선에 두 개가
          늘어납니다. 원판 면적이 같아도 보존과 측정 비용은 늘 수 있습니다.
        </p>
        <Witness />
        <ol>
          <li>
            가공 업체가 X와 Y의 방향, 원래의 앞면과 위치를 구분해 회수합니다. 금속 제거 조각을 보존하지 않는
            공정이라면 먼저 가능 여부와 추가 비용을 묻습니다.
          </li>
          <li>
            각 끝에서 1 mm 안쪽 두 점을 이은 30 mm 선과 가운데 사이의 수직거리 h를 mm로 받습니다. 눌러 편
            상태를 피하고, 뒤집어 잰 값과 측정 불확도를 같이 받습니다. 같은 방향으로 두 번 재면 측정 반복성도
            알 수 있습니다.
          </li>
          <li>
            길이 L인 원호의 곡률은 8h/(L² + 4h²)입니다. mm 단위를 쓰면 1,000을 곱해 1/m로 바꿉니다. X와 Y의
            차이가 측정 오차보다 충분히 큰지 판단합니다. 두 방향의 측정만으로 대각 비틀림까지 결정할 수는
            없습니다.
          </li>
          <li>
            띠는 어느 방향을 추가 시험할지 알려줍니다. 최종 합격은 절단 후 실제 숫자와 망의 높이 지도, 발의
            고정 상태와 조립 간격을 보고 정합니다. 같은 판에서 두 방향으로 가공한 결과를 비교하면 배치 효과도
            확인할 수 있습니다.
          </li>
        </ol>
        <div className="actions">
          <Download file="p10-witness.dxf">시험편 포함 DXF</Download>
          <Download file="p10-cut.dxf">기본 DXF</Download>
          <Download file="p10-request.txt">비교 견적 요청안</Download>
        </div>
      </Section>
      <Section id="calculation" n="06 / 06" title="푸는 식과 실제 오차의 경계">
        <p>
          <a href="https://www.australwright.com.au/technical-data/alloys/stainless-steel/304-stainless-steel/">
            304 스테인리스 판의 대표 물성
          </a>
          으로 탄성계수 193 GPa, 푸아송비 0.30, 밀도 7,900 kg/m³를 썼습니다. 탄성계수는 늘어나는 데 대한 저항,
          푸아송비는 세로로 당길 때 가로 폭도 변하는 정도입니다. 박판의 실제 재질과 가공 상태는 공급자가
          확인합니다.
        </p>
        <Grid
          heads={["부품", "격자 mm", "자체 무게 µm", "가로 말림 µm", "세로 말림 µm"]}
          rows={rows.map((v) => [
            v.item === 10 ? "공통망" : "숫자 " + v.item,
            v.dx,
            um(v.weight_mm),
            um(v.curl_x_mm),
            um(v.curl_y_mm),
          ])}
        />
        <p>
          망을 양쪽 가장자리에서만 잡아도 자체 무게에 의한 최대 계산 변위는 {um(screen.weight_mm)} µm입니다.
          숫자와 망에 작용하는 중력 방향은 같지만 최악의 간격을 놓치지 않기 위해 크기를 더했습니다. 위
          계산기의 첫 층 높이 오차 30 µm와 발 기울기 0.05°는 민감도를 시험하기 위한 가정입니다.
        </p>
        <details>
          <summary>박판 모델을 재현하고 검토하는 방법</summary>
          <p>
            두께 0.20 mm, 탄성계수 E, 푸아송비 ν, 두께 t인 판의 굽힘 강성은 Et³/[12(1−ν²)]입니다. 전단 변형을
            함께 다루는 Reissner–Mindlin 판의 사각 요소를 사용했습니다. 각 꼭짓점의 수직 이동과 두 방향 회전을
            풀고, 전단은 변의 중점에서 구해 보간합니다.{" "}
            <a href="https://math.aalto.fi/~rstenber/Publications/RakMek.pdf#page=1">
              MITC4와 혼합 전단 보간
            </a>
          </p>
          <p>
            CAD 평면을 작은 정사각형으로 나눠 중심이 금속 안에 있으면 요소를 둡니다. 가운데를 (0,0)으로 놓고
            숫자는 |y| ≥ 18 mm, 망은 |x| ≥ 31 mm인 점을 완전 고정했습니다. 체결력이 모자라 접촉면에서 움직이면
            이 경계는 성립하지 않습니다.
          </p>
          <p>
            평면에 수직인 중력과 가로·세로·비틀림의 세 초기 곡률을 따로 풀었습니다. θ 방향 단일 말림에서는
            곡률 성분을 cos²θ, sin²θ, sin(2θ)로 합성합니다. 이렇게 합친 수직 변위의 최댓값을 각 부품에서
            찾습니다. 발이 기울어지는 효과는 16 mm의 지레 길이에 기울기의 탄젠트를 곱합니다.
          </p>
          <p>
            각 숫자 5개, 망 4개 해상도를 비교했습니다. 무게에 의한 공통망 처짐은 격자 0.125 mm에서{" "}
            {um(elastic.rows.find((r) => r.item === 10 && r.dx === 0.125)!.weight_mm)} µm, 0.10 mm에서{" "}
            {um(screen.weight_mm)} µm입니다. 0.30 mm 폭의 살은 마지막 격자에서도 약 세 칸이라 모서리 곡률과
            국소 응력은 판정하지 않습니다.
          </p>
          <p>
            직사각형 외팔보에서 옆으로 줄어드는 효과를 0으로 놓고 해석식과 대조했습니다. 끝 처짐 상대 차이는
            최대 {Math.max(...elastic.tests.map((t) => Math.abs(t.relative))).toExponential(2)}입니다. 이는
            직선 보의 검산입니다. 숫자 형상은 격자에 따라 계단처럼 바뀌므로 CSV에서 면적 오차와 해상도별
            결과도 확인합니다.
          </p>
        </details>
        <div className="actions">
          <Download file="p10-stiffness.csv">54회 격자와 변위</Download>
          <Download file="p10-orientation.csv">180개 각도</Download>
          <Link href="/planar#cost" className="btn">
            가공 견적 계산
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
