import Link from "next/link";
import { Paper, Section, Download, Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import Fields from "./Fields";
import Grain from "./Grain";
import { display } from "./model";
import data from "../layer.json";

export const metadata = { title: "금속 방울 밑에서 빛을 꺼내는 얇은 막" };
const toc = [
  ["idea", "빛을 보는 방향"],
  ["evidence", "입증된 범위"],
  ["map", "전기장 계산기"],
  ["scale", "두께를 정하는 근거"],
  ["test", "가설을 버릴 조건"],
  ["methods", "식과 수치 검증"],
];

export default function Page() {
  return (
    <Paper
      index="02 C  /  NEAR FIELD"
      title="전하가 서로 지워져도 빛이 날까"
      summary="은빛 금속의 가장자리가 물러나는 순간을 아래에서 봅니다. 유리에 붙인 전극이 놓치는 작은 전하 무늬가 바로 밑의 형광 입자에는 영향을 줄 수 있는지 계산합니다."
      sections={toc}
    >
      <Section id="idea" n="01 / 06" title="불투명한 금속의 뒷면을 이용한다">
        <p>
          길 위에 +1과 −1이 번갈아 남으면 넓은 센서는 합계 0을 읽을 수 있습니다. 아주 가까이 가면 이야기가
          달라집니다. 양전하 옆의 작은 입자와 음전하 옆의 입자는 서로 반대 방향의 전기장을 받습니다. 두 입자가
          각각 빛을 낸다면 관찰자가 보는 광량은 합쳐집니다. <b>실제 합금이 이런 무늬를 남기는가</b>와{" "}
          <b>그 전기장으로 입자가 빛나는가</b>를 두 개의 독립된 질문으로 둡니다.
        </p>
        <div className={s.plot}>
          <svg
            viewBox="0 0 680 310"
            role="img"
            aria-label="금속이 지나간 면은 얇은 FEP 필름으로 덮고 그 아래의 형광층과 투명 창을 통해 관찰합니다."
          >
            <defs>
              <linearGradient id="silver-layer" x1="0" y1="0" x2="0.8" y2="0.35">
                <stop stopColor="#5a6573" />
                <stop offset=".3" stopColor="#f5f8fa" />
                <stop offset=".51" stopColor="#9ba9b7" />
                <stop offset=".8" stopColor="#47505a" />
                <stop offset="1" stopColor="#202c38" />
              </linearGradient>
              <linearGradient id="light-layer" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#8af8ef" stopOpacity=".7" />
                <stop offset="1" stopColor="#8af8ef" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M325 124C252 98 313 32 393 32S519 99 457 124Z" fill="url(#silver-layer)" />
            <path d="M451 20h65l-11 -7m11 7-11 7" stroke="#bfc9d3" strokeWidth="2" fill="none" />
            <g fontSize="18">
              <text x="18" y="48">
                금속이 물러나는 쪽
              </text>
              <text x="18" y="78">
                전하가 남은 자리
              </text>
              <text x="516" y="81">
                금속 방울
              </text>
              <rect x="15" y="124" width="474" height="14" fill="#9dbcd5" />
              <rect x="15" y="138" width="474" height="46" fill="#2b353e" />
              <rect x="15" y="184" width="474" height="43" fill="#223649" />
              {Array.from({ length: 11 }, (_, i) => (
                <g key={i}>
                  <circle
                    cx={42 + i * 42}
                    cy={161}
                    r={17}
                    stroke="#c5d8d9"
                    fill={i === 6 ? "#a7eee5" : "none"}
                  />
                  {i < 7 && (
                    <text
                      x={42 + i * 42}
                      y="116"
                      textAnchor="middle"
                      data-emphasis={i % 2 ? undefined : "true"}
                      fontSize="23"
                    >
                      {i % 2 ? "−" : "+"}
                    </text>
                  )}
                </g>
              ))}
              <path d="M278 167L210 283H378L310 167Z" fill="url(#light-layer)" />
              <text x="509" y="139">
                매끈한 덮개
              </text>
              <text x="509" y="170">
                형광 입자
              </text>
              <text x="509" y="210">
                투명 창
              </text>
              <text x="18" y="264">
                검출기
              </text>
              <path d="M94 258H250m0 0 -10 -6m10 6 -10 6" stroke="#acb8c4" fill="none" strokeWidth={2} />
              <path d="M276 253h36v12h-36ZM261 265h66v28h-66Z" fill="#515c67" stroke="#d0dae2" />
              <text x="355" y="264">
                빛이 나오는지 측정
              </text>
            </g>
          </svg>
          <p className={s.quiet}>
            단면 개념도입니다. 작은 녹색 원과 빛의 경로는 검출하려는 위치를 표시합니다. 방울 위쪽과 옆쪽은
            은색 반사를 보는 창으로 비워 둡니다.
          </p>
        </div>
        <p>
          전기장이 바뀔 때 빛을 내는 황화아연 입자를 바닥에만 넣습니다. 형광 입자가 튀어나오면 방울 표면에
          걸리거나 입자가 이탈할 수 있어, 합금이 닿는 쪽은 매끈한 불소수지 필름인 FEP로 덮는 안입니다. 시야를
          가리지 않도록 한쪽 가장자리만 형광층으로 만든 시편과 전체에 넣은 시편을 비교할 수 있습니다. 원래의
          기압계 발광은 희박한 기체가 빛납니다. 여기서는 고체 발광을 시험하므로 기체 감압 공정을 줄일 여지가
          있습니다.
        </p>
        <div className={s.rel}>
          <Link href="/gallium#fusion">합금 표면의 움직임</Link>
          <Link href="/gallium#wake">네온 방전과 비교</Link>
          <Link href="/gallium/decay">분리 도중의 누설</Link>
          <Link href="/gallium/measure">순전하 측정</Link>
          <Link href="/gallium/sign">양쪽 부호가 섞인 자국</Link>
          <Link href="/gallium/pressure">아랫면에 전하를 만드는 구조</Link>
        </div>
      </Section>
      <Section id="evidence" n="02 / 06" title="물방울, 고체 필름과 액체 금속의 차이">
        <Grid
          heads={["선행 연구", "실제 관찰", "옮겨올 수 있는 부분"]}
          rows={[
            [
              <a key="1" href="https://pubmed.ncbi.nlm.nih.gov/21700838/">
                Baytekin 등 · 2011
              </a>,
              "접촉한 절연체에서 서로 반대 부호의 국소 전하 분포 관찰",
              "순전하와 국소 분포를 구별합니다. 갈륨과 유리에서의 무늬 크기는 미측정입니다.",
            ],
            [
              <a key="2" href="https://doi.org/10.1016/j.nanoen.2020.104823">
                Zhao 등 · 2020
              </a>,
              "물방울의 충돌·퍼짐이 전기장 변화를 일으키며 발광",
              "속도와 전기장 변화의 시간 기록을 맞춥니다.",
            ],
            [
              <a key="3" href="https://pubmed.ncbi.nlm.nih.gov/35020344/">
                Li 등 · 2022
              </a>,
              "황화아연 입자를 섞은 실리콘 고무와 PTFE 또는 FEP를 수평으로 미끄러뜨려 빛 관찰",
              "기계적으로 누르는 효과와 마찰 대전 효과를 분리할 대조군입니다.",
            ],
            [
              <a key="4" href="https://pubmed.ncbi.nlm.nih.gov/39177144/">
                액체 금속 구슬 배열 · 2024
              </a>,
              "외부 전압에 의해 구슬 사이 방전 경로와 발광이 변함",
              "불투명한 금속 사이의 광학 경로는 참고할 수 있습니다. 자체 대전으로 켜졌다는 근거로 쓸 수 없습니다.",
            ],
            [
              <a key="6" href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12631868/">
                다색 금속 구슬 · 2025
              </a>,
              "금속의 산화막에 형광 입자를 붙이고 외부 전압으로 발광. 연구진은 전원을 약 18 kV로 추정",
              "형광체를 방울 겉면에 붙이는 선례입니다. 거울면이 가려지고 전원이 필요해 이 연구에서는 입자를 바닥으로 옮깁니다.",
            ],
            [
              <a key="5" href="https://doi.org/10.1016/j.nanoen.2025.111282">
                Zhu 등 · 2025
              </a>,
              "평균 지름 약 25 µm의 알루미나 피복 ZnS:Cu 입자를 FEP에 일부 묻고 물방울로 낮에도 보이는 빛 관찰",
              "입자가 일부 드러난 구조와 덮개를 씌운 구조의 대조가 핵심입니다. 액체 금속에서 같은 밝기를 가정할 수 없습니다.",
            ],
          ]}
        />
        <p>
          ZnS:Cu는 구리가 소량 들어간 황화아연입니다. 발광 여부에는 입자 내부의 결함, 표면 피복, 전기장 방향과
          변화 속도가 영향을 줍니다. 수평으로 천천히 떨어지는 합금과 충돌하는 물방울은 이 조건이 다릅니다.{" "}
          <b>필름을 사이에 둔 채 합금이 지나가도 빛이 나는지</b>가 이번 설계가 새로 입증해야 할 부분입니다.
        </p>
      </Section>
      <Section id="map" n="03 / 06" title="같은 전하를 가까이서 보고 멀리서 보기">
        <p>
          한 주기는 양전하가 가장 많은 곳부터 그다음 양전하 봉우리까지의 거리입니다. 절반 지점에 음전하가 같은
          크기로 남습니다. 예제로 지정한 200 µm와 100 µC/m²는 크기를 비교하는 가정입니다. 먼저 금속과 바닥
          사이의 틈을 벌리고, 그다음 덮개를 두껍게 바꿔 보세요.
        </p>
        <Fields />
      </Section>
      <Section id="scale" n="04 / 06" title="첫 시편에서 두께를 세 가지로 나누는 이유">
        <Grid
          heads={["접촉면", "표면 전위", "입자 수직장", "두께 12.5 µm 대비"]}
          rows={data.ref.map((r) => [
            r.cover_um === 0 ? "덮개 생략 한계" : (r.epsilon === 2 ? "FEP " : "유리 ") + r.cover_um + " µm",
            display(r.surface, 2) + " V",
            display(r.grain, 4) + " MV/m",
            display(r.grain / data.ref[1].grain) + "배",
          ])}
        />
        <p>
          같은 전하 무늬와 500 µm 틈에서{" "}
          <b>
            12.5 µm 덮개는 100 µm 덮개보다 입자 쪽 전기장이 약{" "}
            {(data.ref[1].grain / data.ref[4].grain).toFixed(1)}배
          </b>
          입니다. 두꺼운 필름에서 표면 전위는 오히려 커집니다. 전압계 하나로 입자 발광에 좋은 조건을 고르면
          순서가 뒤집힐 수 있습니다. 시험 후보는 12.5, 25, 100 µm입니다. 두께를 바꿨을 때 실제로 남는 전하까지
          같다고 가정하는 실험은 피합니다.
        </p>
        <p>
          가장 얇은 덮개에서도 이 예의 입자 수직장은 1 MV/m에 미치지 못합니다.{" "}
          <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5513471/">분말형 교류 전계발광 연구</a>에 나오는
          통상적인 전기장 규모는 약 10 MV/m입니다. 여기서 계산한 값은 입자 내부의 특정 성분이고, 문헌의 값은
          교류로 구동하는 층의 규모입니다. 두 값의 차이를 곧바로 발광 임계치의 부족분으로 볼 수 없습니다. 실제
          입자의 짧은 펄스 응답이 관건입니다.
        </p>
        <h3>입자 하나를 통째로 풀어 보면</h3>
        <p>
          위의 계산은 입자를 고르게 섞인 하나의 층으로 봤습니다. 그런데 두께가 입자 한 개와 같습니다. 그래서
          지름 25 µm인 구를 가로세로 40.45 µm마다 한 개씩 직접 배치했습니다. 구가 층 부피의 20%를 차지하고
          표면 전하의 양의 봉우리 바로 아래에 구 중심이 있는 경우입니다.
        </p>
        <Grain />
        <p>
          주기 200 µm에서 12.5 µm 덮개는 0.939 MV/m, 100 µm 덮개는 0.062 MV/m입니다. 같은 조건에서 균일층
          근사는 각각 0.844, 0.056 MV/m로 작게 나왔습니다. 두께 순위와 약 15배의 차이는 유지됩니다. 실제 구가
          무작위로 놓이면 전하 봉우리와 어긋납니다. 이 비교는 봉우리에 정렬했을 때의 한 입자에 해당합니다.
        </p>
        <details>
          <summary>3차원 입자 계산의 경계와 검산</summary>
          <p>
            전하가 cos(kx)로 달라질 때 이웃한 격자에 같은 크기와 위상 차이 k × 40.45 µm를 부여합니다. 그러면
            무한한 배열의 한 칸만 풀어도 됩니다. 세로로는 금속까지의 틈·덮개와 깊은 유리를 가로 방향 파동별로
            풀어, 경계 전위와 전기 변위 사이의 관계로 바꿨습니다.
          </p>
          <p>
            입자와 수지가 섞인 층에서만 3차원 격자로 나눕니다. 이웃 사이의 유전율은 조화평균으로 놓고 각 점에
            들어오고 나가는 전기 변위를 맞춥니다. 같은 계산에서 모든 칸을 동일한 유전율로 채우면 입자가 없는
            층의 해석식과 대조할 수 있습니다. 구의 실제 피복과 불규칙한 모양, 전하의 이동은 이 시험에서도 별도
            변수입니다.
          </p>
          <Download file="metal-grains.csv">입자 단위 52개 계산</Download>
        </details>
        <p>
          한 주기보다 훨씬 두꺼운 유리 뒤 센서는 부호가 바뀌는 무늬를 거의 볼 수 없습니다. 반대로 앞쪽에서
          전하 무늬를 보려면 한 주기의 약 11% 이내 높이에 있어야 전위 진폭의 절반을 보존할 수 있습니다. 주기
          200 µm면 약 22 µm입니다. 실제 탐침은 면적이 있고 표면 전위를 교란하므로 이것은 가장 유리한 점 측정의
          기준입니다.
        </p>
      </Section>
      <Section id="test" n="05 / 06" title="어떤 관측이면 이 안을 접을까">
        <p>
          분말과 액체 금속은 전문 기관에서 밀봉된 시험편으로만 비교합니다. 우선{" "}
          <Link href="/gallium#measure">기본 유리와 평탄한 FEP의 반복 이동</Link>부터 확인합니다. 표면에 연속
          자국이 쌓이면 아래 시험에 들어가지 않습니다.
        </p>
        <ol>
          <li>
            <b>전하 지도부터 봅니다.</b> 같은 각도·속도에서 금속이 지나기 전과 후의 높이와 전위를 함께
            기록합니다. 작은 영역은{" "}
            <a href="https://www.nature.com/articles/s41467-026-74054-4">
              켈빈 탐침 힘 현미경을 이용한 대전 연구
            </a>
            처럼 확인할 수 있습니다. 표면에 남은 물질 자체의 전위 차이는{" "}
            <a href="https://doi.org/10.1002/admi.202500521">
              얇은 절연층에서 전하와 일함수 변화의 응답이 같아질 수 있어
            </a>{" "}
            측정 높이만 바꿔 구별하기 어렵습니다. 일함수는 표면에서 전자 하나를 떼어내는 데 필요한
            에너지입니다. 대전 전 지도, 독립적인 전하 수지와 잔류물 분석도 필요합니다. 시료를 옮기고 측정할
            때까지의 지연보다 빨리 사라지는 무늬라면 정지 지도로 배제할 수 없습니다.
          </li>
          <li>
            <b>관측 장치가 빛을 볼 수 있는지 확인합니다.</b> 빛을 완전히 가린 상태에서 검출기의 암계수와
            미약한 기준광에 대한 응답을 잽니다. 검증한 물방울용 발광 시편도 따로 측정합니다. 같은 검출
            설정에서 기준 시편이 안 보이면 금속에 대한 실패 판정을 유보합니다.
          </li>
          <li>
            <b>기계적 빛과 전기적 빛을 가릅니다.</b> 입자를 뺀 필름, 같은 입자층을 눌렀다 떼는 시편, 대전 면과
            입자 사이에 전기장을 가리는 투명 전극을 넣은 시편을 비교합니다. 차폐층만의 투과율·강성·표면 전하
            변화도 측정합니다. 차폐와 무관하게 같은 빛이 난다면 전기장 때문이라는 해석을 거둡니다.
          </li>
          <li>
            <b>최종 판단은 두 갈래입니다.</b> 지도상 전기장이 충분히 변해도 교정된 암조건에서 입자의
            스펙트럼과 이동 궤적이 일치하지 않으면 직접 발광을 보류합니다. 전하가 작아도 반사가 매번 깨끗하면
            외부 저전압 조명으로 흐름을 살립니다. 광자 검출에 성공한 뒤에도 방 조명 아래에서 보이는지는 따로
            평가합니다.
          </li>
        </ol>
        <div className="actions">
          <Download file="metal-protocol.txt">기관 의뢰서와 대조군</Download>
          <Link href="/prism/lens" className="btn">
            집에서 반사와 흐름 비교
          </Link>
        </div>
      </Section>
      <Section id="methods" n="06 / 06" title="계산을 다시 해 보는 법">
        <p>
          표면 전하를 σ₀ cos(kx), k = 2π/λ로 둡니다. x는 이동 방향, λ는 한 주기입니다. 전하가 없는 층에서는
          전위 진폭 φ가 깊이 z에 따라 φ″ = k²φ를 만족합니다. 금속은 하나의 등전위면이고 지지체는 충분히
          두껍다고 둡니다. 반대 부호가 섞여 평균이 0인 무늬만의 응답이라 금속의 공통 전위는 사라집니다. 방울
          끝의 유한 크기, 한쪽 부호가 더 많은 경우와 기체 방전은{" "}
          <Link href="/gallium#wake">3차원 자국 계산</Link>에서 비교합니다.
        </p>
        <details>
          <summary>층을 하나씩 더하는 식</summary>
          <p>
            상대유전율 ε, 두께 d인 층에 대해 Y = Dₙ/(ε₀ k φ)를 정의합니다. Dₙ은 아래쪽 전기 변위입니다.
            아래층의 값을 B, t = tanh(kd)라 쓰면 위에서 본 Y는 ε(B + εt)/(ε + Bt)입니다. 아래와 위 전위의 비는
            sech(kd)/(1 + Bt/ε)입니다. 지지체의 B = 4.6에서 출발해 형광층 절반씩 두 번, 덮개를 한 번 더합니다.
          </p>
          <p>
            금속까지 빈틈 g가 있을 때 표면 전위 진폭은 σ₀ / [ε₀ k (coth(kg) + Y)]입니다. 한 주기 평균 저장
            에너지는 단위 넓이당 σ₀φ/4입니다. 새로운 전하 생성과 누설이 없는 가상의 분리 과정이라 기계적으로
            공급된 일과 실제 방출 광에너지를 따로 재야 합니다.
          </p>
          <p>
            형광층 두께는 25 µm, 입자 부피비 f = 0.2입니다. 구형 입자를 균일하게 섞은 Maxwell–Garnett 근사로
            유효 유전율 {data.mix.toFixed(3)}을 얻었습니다. 입자 내부 장의 근사 계수는 3εₘ/[2εₘ + εₚ − f(εₚ −
            εₘ)] = {data.local.toFixed(3)}입니다. εₘ = 2는{" "}
            <a href="https://www.chemours.com/en/-/media/files/teflon/teflon-fep-film-properties-bulletin.pdf?rev=d11172398fc84dbbaee6f6bbba7383a6#page=3">
              FEP의 대표값
            </a>
            , εₚ = 8.5는{" "}
            <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5513471/">2 MHz에서의 황화아연 예시</a>입니다.
            실제 펄스의 유전 분산, 얇은 입자 피복과 접착층은 따로 측정해야 합니다. 입자 한 층 두께에서는 개별
            입자 위치도 중요해집니다.
          </p>
          <p>
            뒤쪽 읽기 계산은 상부가 열려 있고 아래쪽 접지판이 무한히 넓은 별도 구조입니다. 두께 d인 유리의
            상대유전율을 ε라 놓으면 유도 전하 진폭 비는 ε/[ε cosh(kd) + sinh(kd)]입니다. 폭 w에 대한 평균은
            여기에 |sin(πw/λ)/(πw/λ)|를 곱합니다. 앞쪽 공기 중의 이상적인 점 측정은 표면 전위의 exp(−kz)만큼
            읽습니다. 유한한 두 판의 감도는 <Link href="/gallium/measure#geometry">별도 계산</Link>을 씁니다.
          </p>
        </details>
        <p>
          해석식으로 {data.rows}개 조건을 계산했습니다. 이 중 {data.verification}개는 층을 작은 구간으로 나눈
          유한요소법으로 다시 풀었습니다. 격자를 1배, 4배, 12배로 늘리면 입자 수직장 최대 상대 차이는{" "}
          {data.check.map((x) => (x * 100).toFixed(3) + "%").join(" → ")}입니다. 이 검사는 같은 연속체 가정을
          두 방식으로 풀었을 때의 일치도입니다. 실제 입자의 검증은 위 실험에 달려 있습니다.
        </p>
        <div className="actions">
          <Download file="metal-modes.csv">전기장 288개 조건</Download>
          <Download file="metal-layer-check.csv">계산법 비교 27개</Download>
          <Link href="/gallium" className="btn">
            액체 금속 연구로
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
