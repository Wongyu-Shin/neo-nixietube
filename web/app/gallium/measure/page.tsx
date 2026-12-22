import Link from "next/link";
import { Paper, Section, Grid, Figure, Download } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Analyzer, Robustness, Pads } from "./Analyzer";
import WindowTest from "./WindowTest";
import paired from "../paired.json";
import sample from "../pickup.json";
import { sensitivities } from "./estimate";

export const metadata = { title: "액체 금속의 전하 측정과 교란 분리" };
const toc = [
  ["signal", "센서가 보는 것"],
  ["analyzer", "기록 분석기"],
  ["geometry", "두 센서의 크기"],
  ["inverse", "세 가지 계산법"],
  ["verify", "다른 조건에서 검증"],
  ["window", "위치별 사각지대"],
  ["protocol", "실물 대조 시험"],
  ["files", "도면과 원자료"],
];
const held = sensitivities("held");
export default function Page() {
  return (
    <Paper
      index="02 B  /  MEASUREMENT"
      title="금속 방울이 새로 얻은 전하"
      summary="움직이기 전부터 전기를 띤 방울과 유리를 지나며 새로 대전된 방울은 둘 다 센서를 흔듭니다. 유리 밑에 붙인 구리판 두 장으로 두 원인을 어디까지 구분할 수 있는지 시험합니다."
      sections={toc}
    >
      <Section id="signal" n="01 / 08" title="같은 전하도 가까워지면 신호가 커진다">
        <figure className={s.heroPic}>
          <Figure name="gallium-macro" alt="왼쪽과 오른쪽 구리판의 경계 위에 걸친 은색 합금 방울" />
          <figcaption>
            금속은 유리 위, 두 구리판은 1 mm 유리 아래에 있습니다. 서로 닿지 않습니다. 반사광은 위치를 찾는 데
            씁니다.
          </figcaption>
        </figure>
        <p>
          양전하를 띤 방울이 왼쪽으로 오면 구리판 A에 전자가 더 모입니다. 오른쪽으로 옮기면 B의 반응이
          커집니다. 이를 <b>정전 유도</b>라고 합니다. 이때 방울이 전자를 단 하나도 더 잃지 않았을 수 있습니다.
          전류 봉우리만 크다고 접촉 대전이 좋다고 판정할 수 없는 이유입니다.
        </p>
        <p>
          <b>Q₀</b>는 출발점에서 방울이 가진 순전하입니다. <b>ΔQ</b>는 20 mm를 지나는 동안 접촉으로 방울 쪽에
          더해진 전하입니다. 부호가 음수이면 전자를 얻은 방향입니다. 단위 pC는 1조분의 1 쿨롬입니다. 전류를
          시간에 대해 더한 값이 전하이고, 전압은 측정계의 전기 저장 능력에도 좌우됩니다.
        </p>
        <p>
          센서의 금속면은 전하 증폭기로 일정한 전위에 가깝게 유지한다고 가정합니다. 매 위치에서 누적된 A와 B의
          전하를 읽고 각 채널 평균을 뺍니다. 처음부터 들어온 전하와 새 전하가 만드는 서로 다른 두 곡선을
          기준으로 삼습니다. 방울이 지나간 자리에 남는 반대 전하도 계산에 포함합니다.
        </p>
        <div className={s.rel}>
          <Link href="/gallium/reader">전극 세 개와 출발 전의 전하</Link>
          <Link href="/gallium#wake">기체 안에서 일어나는 일</Link>
          <Link href="/gallium/decay">유리 위 전하의 수명</Link>
          <Link href="/gallium/timing#clock">첫 측정까지의 허용 시간</Link>
          <Link href="/gallium/layer">센서가 놓치는 전하 무늬</Link>
          <Link href="/gallium/sign">양쪽 부호가 섞인 자국</Link>
          <Link href="/gallium#model">셀의 층을 벌려 보기</Link>
        </div>
      </Section>
      <Section id="analyzer" n="02 / 08" title="새 전하를 0으로 놓고 시작해 보세요">
        <p>
          첫 사례는 100 pC가 들어오고 더 생긴 전하는 0인 합성 시험입니다. 기준과 질량·꼬리·중심 위치가
          다릅니다. 기록을 잘 맞춘다는 이유만으로 대전을 검출했다고 결론 내리면 얼마나 틀리는지 확인할 수
          있습니다.
        </p>
        <Analyzer />
        <details>
          <summary>실제 CSV를 넣기 전 확인할 규격</summary>
          <p>
            의뢰 기관이 부호가 알려진 교정 전하로 두 채널을 맞춥니다. 양의 값은 해당 판의 양전하 증가로
            통일합니다. 증폭기가 반전 출력이면 교정 결과에 따라 부호를 바꿉니다. 전류만 있다면 암전류를 빼고
            시간 순서대로 적분한 뒤, 영상의 방울 중심 좌표로 보간합니다. 각 채널은 임의의 상수 오프셋을 가질
            수 있습니다.
          </p>
          <p>
            A는 왼쪽, B는 오른쪽입니다. 유리 밑면을 직접 촬영하면 좌우가 바뀔 수 있어 좌표 표식을 함께
            기록합니다. 중간에 멈추거나 역행하거나 프레임이 빠지면 구간을 나눕니다. 프로그램은 재현 가능한
            단일 전진 구간만 받습니다. 왕복 기록을 위치순으로 정렬하면 전하의 이력이 사라집니다.
          </p>
          <p>
            두 판의 크기가 4.5 × 6 mm, 간격 1 mm, 바닥 1 mm인 기준 계수입니다. 다른 치수, 비대칭 방울, 외부
            전극 전압, 포화, 접지 위치나 측정 부하가 유의하게 다르면 모형부터 갱신합니다. 임의의 전압 파형을
            pC 열에 넣지 마세요.
          </p>
        </details>
      </Section>
      <Section id="geometry" n="03 / 08" title="크게 읽는 센서와 원인을 가려내는 센서">
        <p>
          먼저 좌우에 13.5 × 12 mm 판을 놓습니다. 같은 +1 pC를 방울에, −1 pC를 지나는 길 뒤쪽 x = −16 mm에
          놓습니다. 방울을 −10에서 +10 mm까지 옮기며 두 판을 묶은 합과 두 신호 차이의 절반을 비교했습니다.
          숫자는 각 신호의 최댓값과 최솟값 차이입니다.
        </p>
        <Grid
          heads={["계산 조건", "차이의 절반", "합", "비"]}
          rows={Object.entries(sample).map(([k, r]) => [
            (
              {
                plain: "0.50 mm 격자",
                refined: "0.25 mm 격자¹",
                film: "절연층 0.10 mm",
                far: "먼 접지 경계¹",
              } as Record<string, string>
            )[k],
            r.metrics.differential.toFixed(4) + " pC",
            r.metrics.tied.toFixed(4) + " pC",
            (r.metrics.differential / r.metrics.tied).toFixed(1) + "배",
          ])}
        />
        <p className="hint">
          ¹ 세밀한 격자와 먼 경계는 2 mm 간격으로 평가했습니다. 나머지는 0.5 mm입니다. 합에서는 두 판 사이의
          이동 효과가 서로 지워집니다. <b>34.6배</b>는 이 특정 위치·전하·읽기 방식의 신호 폭 비입니다. 생성
          전하, 발전량 또는 빛이 34.6배로 늘어난다는 뜻이 아닙니다.
        </p>
        <p>
          두 원인을 분리하려면 크기뿐 아니라 곡선 모양도 달라야 합니다. 시험판의 폭, 양쪽 끝 좌표와 사이
          간격을 조합하고 너무 짧은 판을 제외했습니다. 각 위치에서 독립적으로 1 pC만큼 흔들린다고 놓고, Q₀와
          ΔQ 중 더 불안정한 추정값의 표준편차가 작아지는 순으로 정렬했습니다.
        </p>
        <Pads />
        <p>
          이 기준에서는 가운데로 모인 작은 두 장이 선택됐습니다. 제작 도면에 이를 반영하고 시간 대신 위치로
          41점을 취했습니다. 최종 계산에서는 방울 뒤 가장자리의 반원 모양을 따라 새로 드러난 격자점에 반대
          전하를 남깁니다. 0.5 mm 격자로는 20 mm 동안 총 {paired.area} mm²가 드러납니다. 실제 면적은 방울
          영상을 통해 다시 보정해야 합니다.
        </p>
        <details>
          <summary>3차원 계산을 재현하는 방법</summary>
          <p>
            판 A만 1 V, B와 외곽은 0 V로 놓고 유리·공기·절연층에서 ∇·(ε∇φ) = 0을 풉니다. 방울은 전체가 같은
            전위이고 가상 시험에서 순전하는 0입니다. 이번에는 A와 B를 바꿉니다. 이렇게 얻은 위치별 민감도 φ를
            가중 전위라고 합니다. 실제 전원으로 셀에 1 V를 인가한다는 뜻은 아닙니다.
          </p>
          <p>
            각 판에 유도되는 전하는 전하 하나마다 −qφ를 더한 값입니다. 예를 들어 방울에 +1 pC, 뒷면에 −1
            pC라면 그 판에서 φ(벽) − φ(방울) pC를 읽습니다. 이는 정전기 상호성에 따르며 움직이는 도체 때문에
            가중 전위 자체를 위치마다 다시 풀었습니다.{" "}
            <a href="https://cztlab.engin.umich.edu/wp-content/uploads/sites/187/2015/03/ShockleyRamo.pdf">
              Shockley–Ramo 원리와 가중 전위
            </a>
          </p>
          <p>
            기준 상대유전율은 바닥 4.6, 얇은 층은 비교용 가정으로 2.1입니다. Chemours가 25 °C, 100 Hz~1
            MHz에서 제시한 FEP 값은 2.0이며 <Link href="/gallium/layer">형광층 계산</Link>에서는 이 값을
            사용합니다. 젖음각을 잰 소다석회 유리와 이 값의 출처인 붕규산 유리는 따로 구분합니다. 옆 접지는
            대략 x = ±32, y = ±16 mm, 위 12, 아래 8 mm입니다. 층별 유전율을 반영한 차분식을 옆 방향 사인파로
            나누고, 높이 방향을 소거한 뒤 도체 표면에 남은 전하를 풉니다. 전극 상호 용량의 대칭과 방울의
            순전하를 검사합니다.
          </p>
          <p>
            <a href="https://www.schott.com/en-us/products/borofloat/technical-details">SCHOTT의 유리 자료</a>
            와{" "}
            <a href="https://www.chemours.com/en/-/media/files/teflon/teflon-fep-film-properties-bulletin.pdf?rev=d11172398fc84dbbaee6f6bbba7383a6#page=3">
              Chemours의 FEP 자료
            </a>
            는 계산의 출발점입니다. 실제 측정 주파수, 접착층과 공기 틈은 시편으로 교정합니다.
          </p>
        </details>
      </Section>
      <Section id="inverse" n="04 / 08" title="같은 82개 숫자를 읽는 세 가지 방법">
        <p>
          기준 셀에서 Q₀만 1 pC인 경우의 기록을 a, ΔQ만 1 pC인 경우를 b라고 부릅니다. 두 채널의 41점을 A부터
          이어 붙이면 각각 길이 82의 배열입니다. 정전기 근사에서는 두 신호를 더할 수 있습니다.
        </p>
        <div className="call">
          예측 기록 y = a × Q₀ + b × ΔQ
          <br />새 전하의 추정값 = 82개 측정값에 각각의 가중치를 곱한 뒤 더한 값
        </div>
        <p>
          <b>최소제곱법</b>은 예측과 관측의 차이를 제곱한 합이 가장 작은 Q₀와 ΔQ를 찾습니다. 독립 잡음이 작을
          때 기준입니다. 질량 차이나 남은 금속막의 효과를 두 전하에 떠넘길 수 있습니다.
        </p>
        <p>
          <b>좌우 대칭법</b>은 A(x)에서 B(−x)를 뺍니다. 좌우가 같은 모양으로 움직이는 도체에 계속 실려 있는
          전하의 영향이 사라집니다. 고정된 벽 전하의 영향은 대칭이 아니므로 그 성분은 별도로 맞춥니다.
          카메라의 중심과 전극의 중심이 다르면 이 장점이 약해집니다.
        </p>
        <p>
          <b>최대 오차 억제법</b>은 다른 조건에서 Q₀가 ΔQ로 잘못 읽히는 최대 비율을 줄입니다. 기준에서 가중치
          w가 a에는 0, b에는 1로 반응하게 고정합니다. 가중치 제곱합의 제곱근은 3 이하로 정했습니다. 표본마다
          독립적인 1 pC 잡음이 있을 때 최종 표준편차를 3 pC 이내로 두겠다는 설계 선택입니다.
        </p>
      </Section>
      <Section id="verify" n="05 / 08" title="계수를 정할 때 쓰지 않은 12개 조건">
        <p>
          기존 전하 혼입률은 Q₀만 100 pC 주었을 때 거짓으로 나온 ΔQ의 백분율입니다. 새 전하 배율은 ΔQ만 1 pC
          입력했을 때의 결과로, 1에 가까울수록 좋습니다. 검증은 같은 물리 모형에서 별도로 계산한 조건으로
          했습니다. 실험실 독립 검증은 다음 단계입니다.
        </p>
        <Grid
          heads={["추정법", "최대 혼입률", "새 전하 배율", "독립 잡음 증폭"]}
          rows={held.map((r, i) => [
            ["최소제곱", "좌우 대칭", "최대 오차 억제"][i],
            (r.leak * 100).toFixed(2) + "%",
            r.gainMin.toFixed(3) + " – " + r.gainMax.toFixed(3),
            paired.sd[i].toFixed(2),
          ])}
        />
        <Robustness />
        <details>
          <summary>조건표의 세부 정의와 반례</summary>
          <p>
            A는 0.75 g, 앞선 전하 −15 mm, 꼬리 0.5 mm, 위치 −0.5 mm입니다. B는 0.375 g, −18 mm, 0.1 mm
            절연층과 +0.5 mm 이동입니다. C는 AF 접촉각 모양, −14 mm, 1.5 mm 꼬리와 +0.5 mm 이동입니다. 꼬리는
            방울과 같은 전위로 움직이며 뒤쪽에서 새로 노출되는 면을 다시 계산합니다.
          </p>
          <p>
            검증 집합은 이동 거리에 비례하여 대전된다는 공통 가정을 유지했습니다. 이 가정이 틀리면 결과가
            달라집니다. 초반부터 5 mm마다 대전률이 1/e로 감소하면 최대 오차 억제법이 총량의{" "}
            {(100 * paired.cases.early[2][1]).toFixed(1)}%만 읽습니다. 8 mm마다 기존 전하와 새 전하가 1/e로
            줄어드는 경우에는 {(100 * paired.cases.leak[2][1]).toFixed(1)}%만 읽습니다. 누설 시험에서의 ΔQ는
            이완 전 생성량입니다.
          </p>
        </details>
      </Section>
      <Section id="window" n="06 / 08" title="어느 위치에서 대전됐는지가 중요하다">
        <WindowTest />
      </Section>
      <Section id="protocol" n="07 / 08" title="측정값을 믿기 위한 네 가지 대조 시험">
        <p>
          이 부분은 외부 분석 기관의 범위입니다. 집에서는 내려받은 기록을 검토하거나 같은 양식에 합성값을 넣어
          분석기만 시험합니다. 금속을 꺼내거나 미세 전류 측정 회로를 직접 연결할 필요가 없습니다.
        </p>
        <ol>
          <li>
            <b>먼저 계측기를 검증합니다.</b> 채널별 알려진 전하로 부호, 이득, 적분 드리프트를 기록합니다. 같은
            길이의 빈 셀 기록과 정지 방울 기록을 각각 20개 이상 확보합니다. 케이블이 움직이며 대전되는 효과와
            센서 조명 깜박임을 확인합니다.{" "}
            <a href="https://www.tek.com/en/documents/product-article/keithley-low-level-measurements-handbook---eighth-edition">
              Keithley 저전류 측정 지침
            </a>
          </li>
          <li>
            <b>이동과 접촉을 분리합니다.</b> 벽에 닿지 않는 대전 도체를 비슷한 경로로 옮긴 대조군과, 접촉하는
            방울을 같은 조명 아래 비교합니다. 영상에서 매번 바닥 접촉폭·높이·중심·연결된 꼬리 길이를
            기록합니다. 물체 형상과 간격이 다르면 그대로 빼지 말고 민감도를 다시 계산합니다.
          </li>
          <li>
            <b>재료와 이력을 분리합니다.</b> 독립 제작 셀 3개 이상, 셀별 새 경로의 첫 통과와 같은 경로 10회
            반복을 분리하는 예비안을 씁니다. 양방향 순서를 무작위로 바꾸고 시험 순서, 온도, 산소와 수분, 대기
            시간, 속도와 누설을 보존합니다. 같은 셀 30회를 독립 시편 30개로 세지 않습니다.
          </li>
          <li>
            <b>별도 측정으로 전하 수지를 닫습니다.</b> 기관이 분리형 시험편에서 통과 전후 방울의 순전하를
            차폐된 수집 전극으로 확인하고, 바닥에 남은 전하의 분포를 접촉 전후 비교합니다. 수집 과정 자체의
            대전은 바닥을 우회한 공시험으로 확인합니다. 수집기와 표면 전위계의 부호, 시간 감쇠, 경계조건을
            맞춥니다. 표면 전위만으로 총전하를 단정할 수 없습니다.{" "}
            <a href="https://pubs.rsc.org/en/content/articlehtml/2025/sm/d4sm01289e">
              미끄러지는 액체의 전하 측정법
            </a>
          </li>
        </ol>
        <p className="call">
          예비 판정은 빈 셀·정지·비접촉의 오차 범위를 벗어나고, 독립 측정에서 부호가 맞고, 연결막을 제거한
          별도 시편에서도 방향이 재현될 때만 진행합니다. 한 채널 포화, 전하 수지 불일치, 세 추정법의 순위
          역전이 있으면 결과를 보류합니다.
        </p>
        <p>
          유도 센서가 장착된 셀과 발광을 시험할 셀도 분리합니다. 바닥에 전극을 붙이면 전기장이 달라지기
          때문입니다. 발광 쪽은 외부 조명과 센서 전원을 물리적으로 차단하고, 같은 움직임의 빈 셀과 암영상을
          함께 기록합니다.
        </p>
      </Section>
      <Section id="files" n="08 / 08" title="수치와 도면을 직접 대조하려면">
        <div className="actions">
          <Download file="metal-cell.step">셀과 센서 STEP</Download>
          <Download file="flow-print.svg">실물 크기 위치표</Download>
          <Download file="metal-3d.csv">넓은 센서 3D</Download>
          <Download file="metal-field.csv">2D 비교</Download>
          <Download file="metal-design.csv">186개 전극</Download>
          <Download file="metal-response.csv">직선 자국</Download>
          <Download file="metal-crescent.csv">최종 계수</Download>
          <Download file="metal-ambiguity.csv">교란 조건</Download>
          <Download file="metal-protocol.txt">기관 의뢰서</Download>
        </div>
        <p>
          <Link href="/gallium">갈륨 합금과 발광 연구로 돌아가기</Link>
        </p>
      </Section>
    </Paper>
  );
}
