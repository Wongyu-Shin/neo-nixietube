import Link from "next/link";
import { Download, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import bench from "../split-meter.json";
import spice from "../split-spice.json";
import { states, type State } from "./model";
import { Meter } from "./Meter";
import { Circuit } from "./Circuit";

export const metadata = { title: "액체금속 방울은 언제 절연되는가 · 50 mV 전류 측정" };
const toc = [
  ["why", "눈으로 구별하기 어려운 세 상태"],
  ["circuit", "유리 밖에서 읽는 회로"],
  ["try", "시간과 위치에 따른 파형"],
  ["robust", "두 구간의 판별 한계"],
  ["cost", "국내 조달과 기준 시험"],
  ["open", "재계산 파일"],
];
export default function Page() {
  return (
    <Paper
      index="02  /  CHARGE READOUT"
      title="방울이 떨어져 보일 때 전기도 끊어질까"
      summary="갈륨 합금의 표면막은 두 방울 사이의 전류를 막을 수 있습니다. 반대로 투명해 보이는 지나간 자리에 가느다란 도전 경로가 남을 수도 있습니다. 같은 영상을 만들 수 있는 전기적 상태부터 나눕니다."
      sections={toc}
    >
      <Section id="why" n="01 / 06" title="발광을 기다리지 않고 실패 원인부터 좁히기">
        <p>
          유리와의 접촉으로 새로 생기는 전하를 일단 0으로 둡니다. 그 조건에서도{" "}
          <Link href="/gallium/split">연결된 금속을 외부 전기장으로 대전한 뒤 나누는 설계</Link>가 작동할
          여지가 있습니다. 첫 번째 과제는 방울 두 개가 붙어 있을 때는 전류가 잘 흐르고, 움직이기 시작하면
          전류가 끊어지는지 구별하는 일입니다.
        </p>
        <Grid
          heads={["눈에 보이는 것", "전기적 조건", "전극에서 기대하는 변화"]}
          rows={[
            ["출발점에서 닿음", "산화막 등으로 처음부터 절연", "중성인 두 금속의 위치 변화만 보임"],
            ["떨어져 움직임", "전도 경로가 계속 이어짐", "전하가 양쪽을 오가며 전위차를 없앰"],
            ["떨어져 움직임", "처음 통하고 제때 끊김", "방울이 전극을 지나쳐도 각자 전하를 운반"],
          ]}
        />
        <p>
          오른쪽 위아래 전극을 묶고 왼쪽도 같은 방법으로 연결합니다. 두 쪽의 전압 차를 <b>50 mV</b>로 계속
          유지하면서 방울을 14 mm 이동시킵니다. 출발 전에 회로가 안정될 때까지 기다립니다. 정지해 있는 전하를
          읽기 어려워도, 움직임에 맞춰 금속 주변의 전기장이 바뀌면 전극에 드나드는 전류는 측정할 수 있습니다.
        </p>
        <div className={s.subtle}>
          <p>
            이 시험에서는 외부 전압을 씁니다. <Link href="/gallium/glass">유리 자체의 접촉대전</Link>을 재려면
            외부 전압을 없앤 조건이 따로 필요합니다. <Link href="/gallium/twins">방전 계산</Link>은 두 전극군
            사이에 처음 5 V를 주고 분리 직후에 없앱니다. 전압 크기와 시점 모두 다릅니다.
          </p>
        </div>
      </Section>
      <Section id="circuit" n="02 / 06" title="전극을 일정한 전압에 잡아 두는 비용">
        <Circuit />
        <p>
          삼각형은 두 입력의 전압 차를 크게 증폭하는 연산 증폭기입니다. 출력과 음의 입력 x를 저항 Rf와 축전기
          Cf로 연결하면 증폭기는 <b>x가 양의 입력 전압 v에 가깝도록</b> y를 움직입니다. 전극에 전하를 공급해야
          하는 양만큼 y가 바뀝니다. 이 변화를 읽습니다.
        </p>
        <p>
          예를 들어 5 V 단일 전원의 두 채널이 1.600 V를 가운데로 삼는다면 오른쪽 기준은 1.625 V, 왼쪽은 1.575
          V입니다. 정지한 뒤 자기 채널의 출력에서 시작값을 뺍니다. 오른쪽 전극이 초당 1 pC를 더 받아야 한다면
          1 GΩ 저항에 의한 느린 응답은 +1 mV입니다. 빠른 변화는 축전기로도 흐릅니다.
        </p>
        <h3>금속의 전하와 전극의 전하</h3>
        <p>
          오른쪽 방울의 전하를 −q, 전극 쌍의 전하를 Qₚ라고 씁니다. 가운데 전위 기준으로 오른쪽 전극에는 v,
          왼쪽에는 −v를 줍니다. Cₘ과 Cₚ는 각각 금속과 전극에 전하를 담는 정도이고 T는 두 쪽이 서로 영향을 주는
          정도입니다. 세 값은 <Link href="/gallium/split">전기장 계산</Link>에서 위치마다 얻습니다.
        </p>
        <p className={s.mono}>Qₚ = v (Cₚ − T² / Cₘ) + q T / Cₘ</p>
        <p>
          첫 항은 두 금속이 중성이어도 움직임이 바꾸는 양입니다. 두 번째 항은 방울이 가진 전하가 전극에
          드러나는 몫입니다. 두 방울이 도선으로 이어져 있으면 q = Tv가 되어 합계는 Cₚv입니다. 절연이 계속되면
          q가 고정됩니다. 연결 저항이 R인 중간 상태는 다음 식을 따릅니다.
        </p>
        <p className={s.mono}>dq/dt = 2 (Tv − q) / (RCₘ)</p>
        <p>
          전체 1 g, 간격 1 mm, 창 두께 100 µm인 기준 형상에서 처음 T는 약 86.11 pF입니다. 따라서 제때 끊긴
          한쪽이 가져가는 양은 86.11 pF × 0.025 V ≈ 2.153 pC입니다. 전하 1 pC는 10⁻¹² C입니다.
        </p>
      </Section>
      <Section id="try" n="03 / 06" title="큰 파형이 나왔는데 끝에서는 거의 비었다">
        <p>
          먼저 세 기준의 봉우리가 나타나는 위치를 비교해 보세요. 그다음 ‘누설 반례 재현’을 누르면 출발할 때
          절반만 충전하고 10 GΩ 경로가 남은 경우를 불러옵니다. 밝은 선의 높이와 마지막 전하량이 서로 다른
          이유를 확인할 수 있습니다.
        </p>
        <Meter />
        <p>
          처음의 충전율은 같은 위치의 평형 전하에 곱합니다. 늦게 떨어지는 조건에서는 그때까지 완전히 통하게
          둡니다. 누설 경로는 두 금속만 잇는 선형 저항입니다. 금속에서 유리나 공기로 새는 전하, 마찰로 생기는
          전하, 전극 외부의 정전기는 포함하지 않았습니다.
        </p>
      </Section>
      <Section id="robust" n="04 / 06" title="어느 위치를 읽으면 구별하기 쉬울까">
        <p>
          거리가 1.5 mm 늘어나는 구간마다 출력 전압을 평균냅니다. 앞 구간의 중심을 2~7 mm, 뒤는 8.5~12 mm
          안에서 각각 0.25 mm씩 옮겨 총 315쌍을 비교했습니다. 영상과 전기 기록이 어긋나는 오차는 ±0.5 mm
          안에서 아홉 위치로 옮겼습니다.
        </p>
        <p>
          Rf 두 종류, 속도 다섯 가지 각각에서 부품 오차를 바꿨습니다. Rf의 양 끝 값, Cf ±5%, 입력 용량 20 또는
          220 pF, 증폭기 이득 대역폭 0.7 또는 2.1 MHz의 16개 조합입니다. 각 상태에서 나온 앞뒤 평균을 좌표로
          찍고 모두 포함하는 직사각형을 그립니다. 모든 변을 같은 거리만큼 늘려 두 상태가 처음 겹칠 때까지가
          표의 여유입니다.
        </p>
        <Grid
          heads={["속도 mm/s", "100 MΩ · mV", "1 GΩ · mV"]}
          rows={bench.summary
            .filter((v) => v.rf === 0.1)
            .map((v) => [
              v.speed,
              v.limit.toFixed(3),
              bench.summary.find((z) => z.speed === v.speed && z.rf === 1)!.limit.toFixed(3),
            ])}
        />
        <p>
          5.5~7 mm와 10~11.5 mm를 공통으로 쓰면 조건별 최선의 여유 대비 최소 {(100 * bench.ratio).toFixed(1)}
          %를 얻습니다. 이것은 시험한 조건에서의 분리 폭입니다. 사이값이나 실제 환경의 분포까지 보장하지
          않습니다.
        </p>
        <p>
          <b>판별의 한계</b>가 더 중요합니다. 100 mm/s와 100 MΩ, 평균 하나당 ±1 mV를 줄 때 혼합 149건 중
          41건이 전하를 운반하는 기준 한 가지와만 겹칩니다. 그중 마지막 전하가 최소인 경우는 처음 기준의
          0.123%입니다. 누설 전류가 흐르는 동안에도 큰 신호가 생깁니다.{" "}
          <Link href="/gallium/loop">전압을 다시 원래대로 돌려 전하를 합산하는 시험</Link>을 함께 쓰는
          이유입니다.
        </p>
      </Section>
      <Section id="cost" n="05 / 06" title="부품 가격과 측정 가능성은 따로 본다">
        <p>
          국내 배송이 가능한 DigiKey 한국 페이지에서 확인한 낱개 표시가입니다. 저항은 두 가지 중 하나를
          선택합니다. 각 두 개에 소량 단가를 그대로 적용했습니다.
        </p>
        <Grid
          heads={["주요 부품", "수량", "개당 원", "적용 범위"]}
          rows={[
            [
              <a
                key="a"
                href="https://www.digikey.kr/ko/products/detail/texas-instruments/LMC662CN-NOPB/148218"
              >
                LMC662CN
              </a>,
              "1",
              "5,235",
              "두 채널",
            ],
            [
              <a
                key="b"
                href="https://www.digikey.kr/ko/products/detail/stackpole-electronics-inc/HMC1206JT100M/1742855"
              >
                HMC1206JT100M
              </a>,
              "2",
              "780",
              "100 MΩ ±5%",
            ],
            [
              <a
                key="c"
                href="https://www.digikey.kr/ko/products/detail/te-connectivity-passive-product/RH73W2A1GNTN/2366070"
              >
                RH73W2A1GNTN
              </a>,
              "2",
              "5,108",
              "1 GΩ ±30%",
            ],
            [
              <a key="d" href="https://www.digikey.kr/ko/products/detail/kemet/C0805C100J1GACTU/411384">
                C0805C100J1GACTU
              </a>,
              "2",
              "321",
              "10 pF ±5%",
            ],
          ]}
        />
        <p>
          위 부품 소계는 7,437원 또는 16,093원입니다. 공급 전원, 기준 전압 발생기, 주입용 표준 소자,
          인쇄회로기판, 차폐, 기록기, 부품 배송료와 별도 세금, 셀과 장비 비용은 빠져 있습니다. 가격과 재고는
          바뀔 수 있습니다. 실제 기록기를 포함한 총액이 가정용 예산에 맞는지는 미정입니다.
        </p>
        <h3>셀보다 먼저 확인할 것</h3>
        <p>
          <a href="https://www.ti.com/lit/ds/symlink/lmc662.pdf#page=6">LMC662 자료</a>의 이득 대역폭 1.4
          MHz와 입력 바이어스 전류 2 fA는 대표값입니다. 1 kHz에서의 잡음 수치로 수십 ms에 걸친 영점 변화를
          정할 수 없습니다. 기판의 습기, 움직이는 선, 전원과 기준의 흔들림, 채널 간 결합이 먼저 신호를 덮을 수
          있습니다.
        </p>
        <ol>
          <li>
            실제 셀과 분리한 저전압 모의 입력에 고정된 축전기를 두고{" "}
            <Link href="/gallium/loop">빈 주기와 기준 주입</Link>을 반복합니다. 정지했을 때와 배선을 움직였을
            때를 나눕니다.
          </li>
          <li>
            두 입력의 실제 전압과 출력을 같은 시각에 기록합니다. 기준을 바꾸는 순간의 포화, 최저·최고값에 붙은
            표본, 잔진동이 보이면 전하를 추정하지 않습니다. 시간 지연과 부호도 이때 확인합니다.
          </li>
          <li>
            액체를 넣지 않은 금속 모형으로 처음부터 절연과 계속 연결된 상태를 대조합니다. 양 채널을 따로 본 뒤
            극성을 반대로 해도 같은 크기로 뒤집히는지 봅니다. 위치를 영상으로 독립 확인합니다.
          </li>
        </ol>
        <p>
          입력 주위의 도체 전위를 입력에 맞춰 기판 누설을 줄이는 방법은{" "}
          <a href="https://www.analog.com/en/resources/app-notes/an-1373.html">Analog Devices의 가드 설명</a>
          을, 전하 증폭기의 원리는{" "}
          <a href="https://www.ti.com/lit/an/sloa033a/sloa033a.pdf#page=4">TI의 회로 해설</a>을 참고하세요. 이
          회로안에는 높은 전압이나 방전에 대한 입력 보호가 없습니다. 방전 장치에 연결하지 않습니다.
        </p>
      </Section>
      <Section id="open" n="06 / 06" title="회로 계산을 다른 해석기로 다시 풀기">
        <p>
          0.5 mm 간격 29개 위치에서 얻은 C와 T를 선형 보간해 896개 구간으로 자릅니다. 한 구간의 입력 전류는 Qₚ
          변화량을 걸린 시간으로 나눈 값입니다. x와 y를 정지점으로부터의 변화량으로 쓰면 다음과 같습니다.
        </p>
        <p className={s.mono}>
          (Cin + Cf) dx/dt − Cf dy/dt + (x − y)/Rf = −dQₚ/dt
          <br />
          dy/dt = −2π fₜ (x + y/A₀)
        </p>
        <p>
          Cin 기본값은 60 pF, A₀는 100,000, fₜ는 1.4 MHz입니다. 입력 전류는 이상적으로 고정된 전극 전위로 먼저
          계산합니다. 회로가 전극 전위를 바꿔 금속에 다시 미치는 영향은 이 단계에서 생략합니다. 위치에 따라
          달라지는 실제 입력 용량도 한 값으로 근사했습니다.
        </p>
        <Grid
          heads={["조건 · 100 mm/s", "Rf", "최저 mV", "최대 차이 µV"]}
          rows={spice.map((v) => {
            const a = bench.examples[v.index];
            return [
              <Download key={v.index} file={v.file}>
                {states[a.kind as State]} · CIR
              </Download>,
              a.rf === 1 ? "1 GΩ" : "100 MΩ",
              a.peak.toFixed(3),
              (1000 * v.error_mV).toFixed(4),
            ];
          })}
        />
        <p>
          각 CIR을 <a href="https://ngspice.sourceforge.io/">ngspice 47</a>에서 독립된 빈 폴더로 실행하면
          trace.dat가 생깁니다. 같은 식을 푼 두 계산의 897개 시점 차이입니다. 부품 제조사 모형이나 실측 오차를
          뜻하지 않습니다.
        </p>
        <div className={s.rel}>
          {Object.entries({
            probe: "12개 파형 요약",
            waves: "시간별 원자료",
            select: "315개 후보",
            bands: "오차 범위",
            mixed: "1,490개 혼합 조건",
            spice: "회로 해석 대조",
          }).map(([k, v]) => (
            <Download key={k} file={"metal-split-" + k + ".csv"}>
              {v}
            </Download>
          ))}
          <Link href="/gallium/loop">주기 끝의 전하량 읽기</Link>
        </div>
      </Section>
    </Paper>
  );
}
