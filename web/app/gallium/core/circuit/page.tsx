import Link from "next/link";
import { Paper, Section, Grid, Download } from "../../../lab/ui";
import { Path, Files } from "../Common";
import { Limits, Trace } from "../Circuit";
import s from "../slate.module.css";
import spice from "../spice.json";
import { f } from "../../tilt/Chart";

export const metadata = { title: "저가 전하 증폭기로 두 부호 복원하기" };
function Diagram() {
  return (
    <figure>
      <svg
        role="img"
        viewBox="0 0 660 335"
        aria-label="각 전극을 반전 입력에 연결하고 출력에서 저항과 축전기를 병렬로 되돌리는 한 채널 등가회로"
      >
        <rect width="660" height="335" rx="12" fill="#0a131c" />
        <g fill="none" stroke="#7adccb" strokeWidth={2.5} strokeLinejoin="round">
          <path d="M47 160h243M142 160V48h146m12 0h152v145h157M142 100h98l9 -9 14 18 14 -18 14 18 14 -18 14 18 14 -18 9 9h110M288 30v36M300 30v36M290 125v135l120 -67Z M410 193h42 M290 224h-60v53M211 277h38m-31 7h24m-17 7h10" />
          <path d="M142 160v64m-20 0h40m-40 10h40m-20 0v43m-19 0h38m-31 7h24m-17 7h10" />
          <path stroke="#ffa864" d="M60 147h53l-12 -9m12 9l-12 9" />
        </g>
        <g fill="#7adccb">
          {[
            [142, 160],
            [142, 100],
            [452, 100],
            [452, 193],
          ].map(([x, y]) => (
            <circle key={x + "." + y} cx={x} cy={y} r={4.8} />
          ))}
        </g>
        <g fontSize="18" fill="#dae7eb">
          <text x={25} y={114}>
            C 또는 R
          </text>
          <text x={34} y={185} fill="#ffa864">
            dY/dt
          </text>
          <text x={310} y={40}>
            47 pF
          </text>
          <text x={350} y={92}>
            1 GΩ
          </text>
          <text x={301} y={167} fontSize="24">
            −
          </text>
          <text x={301} y={234} fontSize="24">
            +
          </text>
          <text x={473} y={181}>
            출력 → ADC
          </text>
          <text x={18} y={215}>
            입력 용량
          </text>
          <text x={177} y={315}>
            공통 기준
          </text>
          <text x={358} y={276} fill="#94afbf">
            두 채널의 상호 용량은
          </text>
          <text x={358} y={300} fill="#94afbf">
            아래 K 행렬에 포함
          </text>
        </g>
      </svg>
      <figcaption className={s.small}>
        전하 증폭기 한 채널의 계산 회로입니다. 삼각형은 두 입력의 전위 차를 증폭합니다. 모든 기준 기호는 같은
        전위를 뜻합니다. 전원, 보호 회로와 배선용 핀은 생략했습니다.
      </figcaption>
    </figure>
  );
}
export default function Page() {
  return (
    <Paper
      index="03 / GLASS · 10"
      title="전압을 한 번 읽으면 부호가 뒤집힐 수 있다"
      summary="방울이 지나간 동안 저항을 통해 되돌아간 전하도 세어야 합니다. 두 채널의 전기장, 증폭기 응답과 순차 변환기를 연결해 저가 부품으로 가능한 판독 범위를 계산합니다."
      sections={[
        ["sign", "전압과 누적 전하"],
        ["matrix", "전극끼리의 영향"],
        ["sample", "판독 오차 바꾸기"],
        ["cost", "저가형에서 필요한 시험"],
        ["parts", "표시가와 수급"],
        ["repeat", "별도 회로 검산"],
      ]}
    >
      <Section id="sign" n="01 / 06" title="0.37초에 계기가 본 두 가지 값">
        <p>
          <Link href="/gallium/core/polarity#test">두 부호 예시</Link>의 가운데 전극 C는 방울이 +7 mm를 지날
          때 −0.6892 pC를 나타내야 합니다. 이때 피드백 축전기에 대응하는 전하만 계산하면 +0.4187 pC입니다.
          같은 방향으로 흐르던 전류가 중간에 반대로 바뀌었고, 저항을 통해서도 전하가 옮겨 갔습니다.
        </p>
        <Trace />
        <p>
          전극은 전하를 받더라도 기준 전위에 가깝게 유지해야 합니다. 반전 입력의 전위가 올라가면 증폭기 출력은
          낮아지고, 그 차이만큼 출력에서 다시 입력으로 이어지는 축전기와 저항이 작용합니다. 이를 음의
          피드백이라고 합니다.
        </p>
        <Diagram />
        <p>
          Y는 전극 자유전하 변화의 부호를 뒤집은 값입니다. 실제 출력은 기준에서 뺀 뒤 부호를 바꿔 z로 씁니다.
          순간 전압이 0으로 돌아오고 있어도 이미 저항을 거친 전하가 남아 있습니다. 이상적인 경우 Y = C
          <sub>f</sub> z + ∫ z/R<sub>f</sub> dt입니다. 단위를 pC, pF, V, GΩ, 초로 쓰면 적분 항에 1000을
          곱합니다.
        </p>
        <div className="actions">
          <Link className="btn" href="/gallium/core/meter#convert">
            같은 원시 전압을 복원하기
          </Link>
        </div>
        <Files
          rows={[
            ["response", "위치별 전압과 복원"],
            ["raw-pair", "두 부호 전압"],
            ["raw-uniform", "고른 전압"],
          ]}
        />
      </Section>
      <Section id="matrix" n="02 / 06" title="관 속의 두 선은 서로에게도 축전기다">
        <p>
          한 전극의 전압이 변하면 다른 전극에도 전하가 움직입니다. 한 가지 예로 방울이 +7 mm 위치에 있을 때,
          방울의 총전하는 고정하고 한 전극에만 가상의 1 V 변화를 줍니다. C와 R에 유도된 전하를 순서대로 읽은
          값이 아래 행렬 K의 한 열입니다.
        </p>
        <div className={s.rule}>K [pF] = [ 13.53948　−6.48596 ]{"\n"}　　　　 [ −6.48596　 8.73650 ]</div>
        <p>
          대각선은 자기 전극의 용량입니다. 음수 항은 서로 사이에 걸린 용량을 보여 줍니다. 왼쪽 관과 외곽 막은
          기준 전위입니다. 금속 방울은 전기적으로 떠 있어 전위가 변할 수 있습니다. 긴 관에서는 입구 1.1 mm를
          삼차원으로 해석하고 그 너머는 동축 원통으로 잇습니다.
        </p>
        <p>
          동축 원통 하나의 용량은 2π ε₀ L / ln(b/a)입니다. 중심선 반지름 a는 0.15 mm, 바깥 도체의 안쪽 반지름
          b는 0.30 mm입니다. 같은 쪽의 관이 두 개이므로 두 배입니다. 외부로 나온 부분과 배선·기판·증폭기
          입력을 합쳐 채널당 55 pF를 더했습니다. 이는 바꿔서 검산할 가정입니다.
        </p>
        <details>
          <summary>유한 대역폭과 움직이는 방울을 동시에 계산한 식</summary>
          <p>
            u는 기준 전위에 대한 반전 입력 전압, z는 출력 전압에 음수를 곱한 값입니다. I는 단위행렬이고 q는
            입력 쪽 용량들과 피드백 축전기가 나눠 가진 전하입니다. 소문자 변수는 C와 R 두 값의 묶음입니다.
          </p>
          <div className={s.rule}>
            q = [K(x) + (55 + C<sub>f</sub>) I] u + C<sub>f</sub> z{"\n"}dq/dt = dY/dt + i<sub>잔류</sub> −
            (1000/R<sub>f</sub>)(u + z){"\n"}dz/dt = 2π × 1.4 MHz × (u − z/10⁶)
          </div>
          <p>
            전하 보존식에서 K가 바뀌어도 q를 그대로 다음 구간에 넘깁니다. x가 1 mm 증가하는 동안 K는 양끝
            평균, Y는 두 끝을 이은 직선으로 둡니다. 구간마다 미분방정식의 계수가 일정하므로 행렬 지수로
            진행하고 구간 안을 32번 읽습니다. 일정한 개방 이득 10⁶과 한 개의 극점을 쓴 소신호 시험입니다.
            마찰로 생긴 날카로운 개별 펄스와 포화 후 회복은 실제 입력 파형과 부품 응답을 받아 다시 검증해야
            합니다.
          </p>
        </details>
        <Files rows={[["coupling", "61개 위치의 용량 행렬"]]} />
      </Section>
      <Section id="sample" n="03 / 06" title="두 채널을 한 변환기로 번갈아 읽는 비용">
        <p>
          아날로그 전압을 숫자로 바꾸는 변환기(ADC) 하나를 두 채널이 공유합니다. 두 출력을 같은 시각에
          읽었다고 가정하면 빠르게 움직이는 방울의 전하가 완전히 상쇄되지 않습니다. 각 채널을 제 시각에 먼저
          복원한 뒤 원하는 위치의 시각으로 보간합니다.
        </p>
        <Limits />
        <p>
          <a href="https://www.ti.com/lit/ds/symlink/ads1115.pdf">ADS1115 자료표</a>의 16비트, ±2.048 V 범위와
          최대 초당 860회 변환을 기준으로 삼았습니다. 전압 한 칸은 62.5 µV입니다. 초당 650회는 통신 시간을
          포함해 가정한 실효 속도이며 채널당 325회입니다. 초당 860회는 쉬는 시간이 없는 비교용 상한입니다.
        </p>
        <p>
          변환 때의 시간 평균은 1/860초의 직사각형 창에 등간격으로 넣은 32점의 평균으로 근사했습니다. 실제
          칩의 디지털 필터·클록 오차·채널 전환과 기판 잡음은 같은 신호를 넣어 기준 계기와 비교해야 합니다. 각
          조건에서 변환을 시작하는 시점은 한 채널 주기를 16등분해 바꿉니다. 그 사이 모든 시각에 대한 보장은
          없습니다.
        </p>
        <p>
          상대 오차 δ는 교정에 사용한 용량과 전도도(저항의 역수)에 따로 적용합니다. 각 표본에서 δ × (|축전기
          항| + |적분 항|)을 오차에 더합니다. 기준 기록의 잡음·시간 동기·기계적 흔들림도 따로 측정해 합칩니다.
        </p>
        <Files
          rows={[
            ["amplifier", "회로 조건 400개"],
            ["stability", "잔류 전류와 교정 조건 600개"],
          ]}
        />
      </Section>
      <Section id="cost" n="04 / 06" title="칩의 대표값이 작은 것만으로는 부족하다">
        <p>
          <a href="https://www.ti.com/lit/ds/symlink/lmc662.pdf#page=6">TI LMC662</a>의 입력 바이어스 전류는
          25°C 대표 크기 2 fA, C 등급의 0~70°C 한도는 2 pA입니다. 바이어스는 증폭기 자체의 입력으로 흐르는
          작은 전류입니다. 일정하다면 시작 전 기준을 빼서 줄일 수 있습니다. 보정한 뒤 2 pA가 여전히 남으면
          0.60초에 1.20 pC가 더해집니다.
        </p>
        <Grid
          heads={["보정 뒤 가정", "세 판독의 최대 오차", "다음 확인"]}
          rows={[
            [
              "두 부호 · 2 fA",
              "0.0203 pC",
              "0.10 pC 중 나머지는 접촉, 진동과 변환기 잡음에 배정할 수 있습니다.",
            ],
            [
              "같은 조건 · 판독 1 ms 늦음",
              "0.0982 pC",
              "100 mm/s에서 0.10 mm입니다. 시간 보정부터 해야 합니다.",
            ],
            ["같은 조건 · 2 pA", "1.2028 pC", "보정 뒤 전류가 이만큼이면 목표를 넘습니다."],
            [
              "한 부호 · 2 fA",
              "0.3765 pC",
              "입력 파형도 중요합니다. 큰 신호를 같은 절대 오차로 복원하는 일은 더 어렵습니다.",
            ],
          ]}
        />
        <p>
          기준은 100 mm/s, 두 채널 합 초당 650회, 1 GΩ, 47 pF, 교정 오차 0.1%입니다. 바꾼 조건 이외에는 첫
          줄과 같습니다. 위 표는 칩 보증치에 따른 구매 합격표가 아닙니다. 실제로 필요한 값은 조립한 두 채널의{" "}
          <b>정지 전과 움직이는 중의 잔류 전류 차이</b>입니다.
        </p>
        <p>
          <a href="https://robruark.com/projects/picoammeter/picoammeter.html">Ruark의 피코암미터</a>와{" "}
          <a href="https://btbm.ch/building-a-gyro-picoamperometer/">Gyro 피코암미터 제작 기록</a>에는 입력
          누설, 기준 저항과 입력을 덮은 대조 측정 사례가 있습니다. 외부 배선을 고정하고 누설 전류가 흐를 곳을
          입력과 같은 전위의 도체로 감싼 뒤{" "}
          <Link href="/gallium/core/meter#controls">마른 모형에서 같은 동작을 반복</Link>합니다. 특히 통전
          전에 밀폐 셀을 분리하고 교정용 입력에서 포화·보호·복귀 여부를 확인합니다.
        </p>
      </Section>
      <Section id="parts" n="05 / 06" title="한국에서 구할 수 있는 부품을 세 품목까지만 합하면">
        <Grid
          heads={["부품", "한 개 표시가", "두 채널에 필요한 금액"]}
          rows={[
            [
              <a
                key="chip"
                href="https://www.digikey.kr/ko/products/detail/texas-instruments/LMC662CMX-NOPB/334865"
              >
                LMC662CMX/NOPB
              </a>,
              "2,621원",
              "두 채널 한 개 · 2,621원",
            ],
            [
              <a
                key="r"
                href="https://www.digikey.kr/ko/products/detail/vishay-techno/CRHV2512AF1G00FKEF/22256164"
              >
                Vishay 1 GΩ 저항
              </a>,
              "3,721원",
              "두 개 · 7,442원",
            ],
            [
              <a key="adc" href="https://www.devicemart.co.kr/goods/view?no=1327550">
                ADS1115 모듈
              </a>,
              "9,900원 (부가세 포함)",
              "한 개 · 9,900원",
            ],
            ["비교용 소계", "세 품목", "19,963원"],
          ]}
        />
        <p>
          판매처별 표시가를 더했습니다. 세금과 배송 조건이 같지 않으며 실제 결제 금액은 달라질 수 있습니다.
          정밀 축전기, 기판, 차폐, 커넥터, 공통 기준과 저잡음 전원, 제어기, 보호 회로와 교정 장비는 아직 빠져
          있습니다. 1% 저항을 사더라도 실제 전도도를 0.1% 이내로 아는 데는 별도의 교정이 필요합니다.
        </p>
        <p>
          비교용으로{" "}
          <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/ada4530-1.pdf">
            ADA4530-1
          </a>
          의 25°C 입력 전류 한도는 20 fA입니다.{" "}
          <a href="https://www.digikey.kr/ko/products/detail/analog-devices-inc/ADA4530-1ARZ/5726586">
            국내 표시가
          </a>
          는 단채널 한 개 61,118원으로 두 개만 122,236원입니다. 위의 20 fA 설정은 전류만 바꾼 비교입니다. 다른
          칩의 대역폭과 회로까지 반영하려면 다시 계산해야 합니다.
        </p>
        <p>
          먼저 교정 장비가 있는 기관에서 같은 기판의 정지 기록과 움직이는 기록을 비교하는 편이 타당합니다.
          예를 들어{" "}
          <a href="https://www.tek.com/sites/tek.com/files/media/document/resources/SPEC-6517B_B_Jan2016.pdf#page=2">
            Keithley 6517B의 계기 사양
          </a>
          에는 2 nC 범위에서 10 fC 분해능이 있지만, 정확도와 필터를 적용한 시간 조건은 따로 봐야 합니다.
          분해능만으로 이 파형을 검증할 수 없습니다.
        </p>
      </Section>
      <Section id="repeat" n="06 / 06" title="다른 회로 해석기와 비교하기">
        <p>
          ngspice에서는 방울 위치에 따라 바뀌는 전기용량을 +7 mm 값에 고정합니다. Python에서도 이 검사에 한해
          같은 값으로 둡니다. 두 회로에 똑같은 60구간의 입력을 넣고 61개 위치의 출력 전압을 비교합니다. 회로
          파일에 기록되는 전압은 실제 출력 부호입니다.
        </p>
        <Grid
          heads={["입력", "시간 표본 수", "해석기 사이 최대 차이", "전압으로 복원한 최대 오차"]}
          rows={spice.map((d) => [
            d.pattern === "pair" ? "두 부호" : "한 부호",
            d.points,
            f(d.volts * 1e6, 4) + " µV",
            f(d.pC, 7) + " pC",
          ])}
        />
        <p>
          이 검사는 회로의 부호·단위·적분을 검증합니다. 회로 파일의 증폭기는 일반적인 한 극점 모형입니다. 실제
          제작 시에는 LMC662 전원 범위, 신호와 공통 전위, 변환기 입력 범위, 초과 전압 보호와 안정성 조건을
          부품별로 맞추고 측정해야 합니다.
        </p>
        <div className="actions">
          <Download file="metal-core-pair.cir">두 부호 ngspice</Download>
          <Download file="metal-core-uniform.cir">한 부호 ngspice</Download>
        </div>
        <Files rows={[["spice", "두 해석기 대조"]]} />
        <Path here="circuit" />
      </Section>
    </Paper>
  );
}
