import Link from "next/link";
import { Paper, Section, Grid, Download, Figure } from "../../../lab/ui";
import s from "../../../study/study.module.css";
import { fmt, pct, range } from "../model";
import { Transition, Temperature, Spring, Imbalance } from "./Heat";
import { Oscilloscope, Network } from "./Circuit";
import h from "../../comb-heat.json";
import c from "../../comb-circuit.json";
export const metadata = { title: "숫자를 바꾸는 시간과 열선의 전력" };
const toc = [
  ["timing", "전압과 시간"],
  ["thermal", "열과 전자"],
  ["transient", "전환과 잔상"],
  ["unequal", "두 선의 차이"],
  ["support", "열팽창"],
  ["wire", "회로 부하"],
  ["check", "재계산"],
];
export default function Page() {
  const { base: r } = h;
  return (
    <Paper
      title="열선을 끈 사이에 읽습니다"
      index="01 E.2   /   FILAMENT & DRIVER"
      sections={toc}
      summary="네온 속의 가느다란 금속선을 데우고, 전압을 양끝에서 내리고, 선이 식기 전에 숫자판을 켭니다. 가열과 표시를 번갈아 하는 40 µs와 숫자를 바꾸는 7 ms는 서로 다른 시간입니다."
    >
      <Section n="01 / 07" id="timing" title="열은 남고 양끝의 전압차는 사라지는 순간">
        <p>
          <Link href="/planar/comb">두 행 표시판</Link>에서 전자를 꺼내려면 먼저 열선을 데워야 합니다. 가열 중에는 한
          끝이 약 11 V, 반대쪽은 거의 0 V입니다. 같은 24 V 판을 바라봐도 출발점에 따라 전자가 얻는 에너지가 크게
          달라집니다. 그림의 윗부분이 어두워질 수 있습니다.
        </p>
        <p>
          금속이 식는 데 걸리는 시간보다 훨씬 먼저 전기를 끌 수 있습니다. 그래서 달구는 동안에는 양쪽 숫자판을 3.8 V에
          두고, 표시할 때는 열선의 양끝을 같은 기준 전위 근처에 묶습니다.{" "}
          <a href="https://patents.google.com/patent/US4791337">형광 표시관에서 가열과 표시 시각을 나눈 사례</a>를
          네온에 적용한 설계입니다.
        </p>
        <Grid
          heads={["한 주기의 구간", "열선 쪽", "선택한 숫자판 쪽"]}
          rows={[
            ["0~20 µs", "약 11 V로 가열", "3.8 V 대기"],
            ["20~21 µs", "0 V 쪽으로 전환", "3.8 V 대기"],
            ["21~39 µs", "양끝을 낮게 유지", "24 V로 표시"],
            ["39~40 µs", "다음 가열 대기", "3.8 V로 복귀"],
          ]}
        />
        <p>
          회로 계산에는 배선과 저항, 전자가 도착하면서 흘리는 전류도 넣었습니다. 전압이 바뀌는 데 걸리는 150 ns를
          기준으로 했습니다. 아래에서 공백을 없애고 20 µs 근처를 확대해 보세요.
        </p>
        <Oscilloscope />
        <p>
          40 µs에 한 번, 1초에 25,000번 반복합니다. 표시판에 전압을 거는 시간은 전체의 45%입니다. 표의 경계는 전압이
          변하는 구간의 가운데입니다. 실제 에너지를 계산할 때는 켜고 끄는 구간의 기울기도 포함했습니다.
        </p>
        <div className={s.rel}>
          <Link href="/planar/comb/clock">11 V 전원 하나와 타이머로 가열하기 →</Link>
          <a href="#wire">회로와 부하 바꾸기</a>
        </div>
      </Section>
      <Section n="02 / 07" id="thermal" title="왜 두 가닥에 약 1 W가 필요할까">
        <p>
          10 µm 굵기의 텅스텐 심선 둘레에 전자가 빠져나오기 쉬운 산화물 막을 1 µm 두른다고 가정합니다. 바깥 지름은 12
          µm입니다. 전류를 흘리면 44 mm 길이의 금속이 가열됩니다. 양끝은 지지대에 붙어 있어 중앙보다 차갑습니다.
        </p>
        <p>
          각 구간에서 전류의 제곱에 저항을 곱한 열이 생깁니다. 네온이 가져가는 열, 빛으로 내보내는 열, 양옆으로 흐르는
          열을 빼고 남는 만큼 온도가 올라갑니다. 중앙을 645 °C로 유지하도록 전류를 거꾸로 찾았습니다.
        </p>
        <Temperature />
        <p>
          기준 조건에서 금속 두 가닥은 {fmt(r.net, 3)} W, 접합부와 공통선까지 합치면 {fmt(r.total, 3)} W를 씁니다. 이
          가운데 심선에서 네온으로 가는 열의 비중은 {pct(r.gas / r.input)}입니다. 진공 형광 표시관에 알맞은 전류를
          그대로 적용하기 어려운 이유입니다.
        </p>
        <h3>1 mA를 실제로 내줄 수 있을까</h3>
        <p>
          열을 받아 전자가 표면을 빠져나오는 것을 열전자 방출이라고 합니다. 절대온도를 T로 두고 단위 면적에서 나오는
          전류를 A·T²·exp(−φ/kT)로 놓습니다. φ는 온도가 바뀔 때 얼마나 민감하게 달라지는지 나타내는 에너지, k는 볼츠만
          상수입니다. A는 재료와 표면 상태에 따라 달라집니다.
        </p>
        <p>
          각 위치의 방출량을 중앙에 대한 비율로 바꿔 표면적에 곱해 더하면 두 가닥을 합쳐 {fmt(r.area, 3)} mm²입니다.
          전체를 중앙과 같은 온도로 놓았을 때 같은 양의 전자를 내줄 면적입니다. 이 면적에서 1 mA를 내려면 중앙에서{" "}
          <b>{fmt(r.needed * 0.1)} mA/cm²</b>가 필요합니다.
        </p>
        <p>
          φ = 0.9 eV라면 필요한 A는 {fmt(r.coeff, 1)} A/(m²·K²)입니다. 이 조건을 확인하려면 실제 산화물과 봉입 기체로
          만든 시험편에서 방출 전류와 수명 변화를 재야 합니다. 숫자판에 읽히는 전류는 되돌아가는 전자만큼 작아져, 이것
          하나로는 판정할 수 없습니다.
        </p>
        <details>
          <summary>645 °C와 0.9 eV의 출처와 한계</summary>
          <p>
            <a href="https://patents.google.com/patent/US20030071561A1/en">산화물 열선 실험 99~100단락과 그림 9</a>의
            작동 온도와 <a href="https://patents.google.com/patent/GB2416073A/en">직열식 산화물 음극 특허</a>에 나오는
            세 성분 산화물의 예를 택했습니다. 네온에서 측정한 시료 상수는 아직 없습니다. 방출의 온도 의존성과{" "}
            <Link href="/planar/comb/field#contact">진공 준위 차이로 생기는 에너지 손실</Link>은 각각 보정합니다.
          </p>
          <p>
            시간이 지나면서 산화물 속 성분과 표면 상태가 변할 수 있습니다.{" "}
            <a href="https://www.sciencedirect.com/science/article/pii/S016943320500543X">
              산화물 음극의 수명 제한 기전
            </a>
            에서 다루는 진공관 사례를 이 구조의 수명으로 환산할 수 없습니다.{" "}
            <Link href="/planar/comb/bench">밀봉 시험편의 초기 전류와 반복 후 변화</Link>를 함께 요청합니다.
          </p>
        </details>
      </Section>
      <Section n="03 / 07" id="transient" title="6에서 7로 바꾸는 동안에는 잠깐 모두 끕니다">
        <p>
          숫자 6과 7은 같은 행에 있습니다. 6을 그리던 열이 아직 뜨거울 때 7을 켜면 둘 다 빛납니다. 6에서 1로 가는
          경우에는 같은 열선을 쓰므로 기다릴 대상이 다릅니다. 두 행이 잠깐 겹치는 것을 막고 이전 행에 남은 빛을 확인하면
          됩니다.
        </p>
        <p>
          여기서는 다른 열로 옮길 때 두 행의 표시를 정지합니다. 새 열을 얼마나 빨리 데우고 이전 열이 내보내는 전자가
          얼마나 줄어드는지 비교합니다. 화면의 잔상에는 기체가 빛을 내는 시간과 눈의 반응도 더해집니다.
        </p>
        <Transition />
        <p>
          처음에는 저항이 {fmt(r.coldPair)} Ω밖에 되지 않아 목표 전압을 연속으로 걸면 약 {fmt(r.rush, 3)} A가 흐릅니다.
          뜨거워지면 {fmt(r.pairR)} Ω이 됩니다. 이때는 한 주기의 절반만 가열하므로 같은 열을 내는 직류 전압인 실효값은
          약 {fmt(r.vrms, 3)} V입니다.
        </p>
        <p>
          계속 전류를 유지하는 방법은 센서가 0.1 Ω 높게 읽을 때 180 ms의 방출량이{" "}
          {pct(h.drive.find((v) => v.control === "current" && v.name === "rplus")!.output)}로 벗어납니다. 그래서 저항은
          예열 종료를 찾는 데만 쓰고 이후에는 목표 전압에 짧은 보정을 더합니다.
        </p>
        <details>
          <summary>전압 보정식과 수치 계산의 해상도</summary>
          <p>
            예열 때는 유지 실효 전압에 √2를 곱한 값을 연속으로 겁니다. 예열 종료 뒤 t초에서 실효 전압은 유지값의 1 +
            0.033·exp(−t/0.030)배입니다. 3.3%와 30 ms는 이 설계에 맞춘 값입니다. 충분히 식은 열을 기준으로 정했습니다.
          </p>
          <p>
            양끝 온도를 고정하고 220구간에서 엔탈피의 시간 변화를 다음 시점의 열 흐름으로 계산했습니다. 처음 15 ms는 40
            µs씩, 이후에는 200 µs씩 진행했습니다. 간격을 절반으로 줄인 경우도 같은 안정 시점을 얻었습니다. 한 주기만
            32조각으로 계산하면 온도 변동폭은 {fmt(h.ripple.ripple, 3)} K, 전자 방출의 최대와 최소 차이는 평균의{" "}
            {pct(h.ripple.variation, 2)}였습니다.
          </p>
          <p>
            여기서는 한 주기의 열을 평균했습니다. 다음 실험은 매 주기 켜고 끄는 시간을 따로 풀고 표시 중의 방출만
            적분했습니다.
          </p>
        </details>
        <div className={s.rel}>
          <Link href="/planar/comb/clock#memory">꺼진 지 8 ms 만에 같은 열을 다시 고르면 →</Link>
          <Download file="p10-comb-switch.csv">네 방식의 시간표 CSV</Download>
        </div>
      </Section>

      <Section n="04 / 07" id="unequal" title="한쪽이 더 밝아도 전류계 하나로는 놓칩니다">
        <p>
          병렬로 연결한 두 가닥은 같은 전압을 받습니다. 한쪽의 산화막 상태가 조금 달라지면 같은 온도에서도 전자가 더
          쉽게 빠져나옵니다. 발광하는 부분이 한쪽으로 쏠리면 전체 전류를 목표로 되돌려도 약해진 획이 남습니다.
        </p>
        <Imbalance />
        <p>
          645 °C에서 kT는 약 0.079 eV입니다. 두 방출 장벽이 0.02 eV 차이 나면 같은 온도에서 비율은 exp(0.02/0.079), 약
          1.29배입니다. 금속선 자체의 저항에는 이 차이가 거의 드러나지 않을 수 있습니다.
        </p>
        <p>
          좌우 두 부분을 나눠 보는 검사 패턴이 필요합니다. 반쪽씩 균일한 두 시험판에서 각 전류를 따로 읽거나, 완성한
          숫자를 촬영해 서로 반대쪽 획이 약해지는지 봅니다. 이 결과를 얻기 전에는 두 선을 한 조로 미리 고르는 비용도 알
          수 없습니다.
        </p>
        <Link href="/planar/comb/field#balance">좌우 방출량과 전기장을 함께 바꾼 45가지 계산 보기 →</Link>
      </Section>
      <Section n="05 / 07" id="support" title="늘어나는 0.12 mm를 어디서 받아줄까">
        <figure className={s.heroPic}>
          <Figure name="comb-spring" alt="아래쪽 공통선에서 가로로 뻗어 각 열선의 끝을 잡는 금속 판스프링" />
          <figcaption>
            아래쪽 공통 단자에서 한 가닥마다 판스프링을 하나씩 냅니다. 휘는 팔이 길수록 같은 힘에 많이 움직입니다.
          </figcaption>
        </figure>
        <p>
          금속선이 늘어나는 길이는 각 위치의 온도에 맞는 열팽창을 구해 전 구간에서 더했습니다. 차가울 때 판스프링을
          이보다 넉넉히 휘어 놓으면 가열 후에도 선을 당길 수 있습니다.
        </p>
        <Spring />
        <details>
          <summary>길이와 힘에서 처짐과 저항까지</summary>
          <p>
            폭 b = 0.4 mm, 길이 L = 8 mm, 두께 t인 판의 끝을 δ만큼 당깁니다.{" "}
            <a href="https://www.tokkin.com/search/stainless-steels/austenitic/301/">SUS301 재료표</a>에서 탄성계수 E =
            193 GPa, 전기 비저항 72 µΩ·cm를 썼습니다. 끝에서의 힘은 Ebt³δ/(4L³), 고정점의 굽힘 응력은 3Etδ/(2L²)입니다.
          </p>
          <p>
            열팽창량을 δ에서 뺀 후 같은 식으로 남은 힘 F를 구합니다. 가로로 눕혔을 때 선의 길이당 무게를 q, 양끝 사이를
            ℓ이라 하면 중앙 처짐은 qℓ²/(8F)입니다. 산화막 밀도는 5,500 kg/m³로 가정했습니다.
          </p>
          <p>
            두께 50 µm에서 한 팔의 저항은 {fmt(h.force.finger, 3)} Ω입니다. 공통 귀환선은 가장 긴 경로를 26.4 mm, 너비를
            2.5 mm로 두면 {fmt(h.force.bus, 3)} Ω입니다. 접점을 고려해 가지마다 0.4 Ω과 공통 0.16 Ω을 잡았습니다. 판
            두께를 바꾸는 위 조절기는 역학만 계산합니다.
          </p>
        </details>
      </Section>
      <Section n="06 / 07" id="wire" title="핀 앞에서 24 V여도 실제 전자는 얼마를 볼까">
        <p>
          전선을 잇는 순간부터 전극 사이에 전하가 저장됩니다. 저장하기 쉬운 정도인 정전용량은 pF 단위로, 급한 전류
          변화를 늦추는 인덕턴스는 nH 단위로 나타냅니다. 저항이 전압을 떨어뜨리는 동안 두 효과가 겹쳐 목표 전압을 잠깐
          넘을 수도 있습니다.
        </p>
        <Network />
        <p>
          기준 부하는 0.48 mA입니다. 150 Ω 저항에 약 72 mV가 걸립니다. 열선 중앙에 생기는 전압까지 포함한 두 전극 차이는
          약 {fmt(c.runs[0].vRow, 3)} V입니다. <Link href="/planar/comb/field">가스 계산</Link>에서는 이를 23.92 V로
          잡았습니다. 열 숫자의 수집 전류를 회로에 되넣은 결과는{" "}
          {range(
            c.loaded.map((x) => x.v),
            3,
          )}{" "}
          V였습니다.
        </p>
        <p>
          당장 점검할 것은 과전류와 단선입니다. 차가운 가닥에서는 큰 전류가 흐르고 한쪽이 끊어지면 합산 전류가 거의
          절반으로 줄어듭니다. 제어기가 이를 예열 부족으로 오인해 나머지 선에 계속 큰 전압을 거는 고장을 막아야 합니다.
          시험용 전원에서 독립된 전류 제한과 예열 시간 차단을 확인해야 합니다.
        </p>
        <details>
          <summary>13개 전극 구역과 바깥 회로를 어떻게 이었나</summary>
          <p>
            가림판·창·뒷판 G를 기준으로 두 행, 다섯 열선 쌍의 윗부분과 중간 부분, 아래 공통 귀환부를 잡았습니다. 한
            구역씩 1 V, 나머지를 0 V로 둔 3차원 정전기 문제에서 각 전극이 가진 전하를 구했습니다. 두 구역을 바꿔도 같은
            정전용량이 되는지 확인했습니다. 격자 간격을 0.125에서 0.1 mm로 줄이자 행렬 원소의 최대 차이는{" "}
            {fmt(c.error, 3)} pF였습니다.
          </p>
          <p>
            길이 44 mm를 따라 변하는 전압은 저항 둘과 그 사이의 중간점으로 근사했습니다. ngspice에서 판과 중간점 사이에
            표시 중만 흐르는 전류원을 뒀습니다. 표본 간격 상한을 2 ns에서 1 ns로 줄였을 때 최고 판 전압 차이는{" "}
            {fmt(Math.abs(c.half.maxA - c.runs[0].maxA) * 1e6, 1)} µV입니다. 전류원은 한 주기 동안의 가스 부하를
            지정하는 요소입니다. 실제 표면에서 시간에 따라 달라지는 방출은 시험편에서 파형과 함께 기록해야 합니다.
          </p>
        </details>
        <div className={s.rel}>
          <Download file="p10-comb.cir">ngspice 회로</Download>
          <Download file="p10-comb-wave.csv">한 주기 파형 CSV</Download>
        </div>
      </Section>
      <Section n="07 / 07" id="check" title="전력을 외장 온도로 바꿔 보기">
        <p>
          방 온도 298 K, 외장 전체가 같은 온도이고 표면 복사율은 0.8이라고 두었습니다. 열선과 배선의 {fmt(r.total, 2)}{" "}
          W가 전부 외장으로 전달되어 대류와 복사로 빠져나가는 상태입니다. 뒷면이 막혀 있거나 작은 금속 부품으로 열이
          몰리면 실제 국소 온도는 더 높을 수 있습니다.
        </p>
        <Grid
          heads={["공기에 노출된 넓이", "자연 대류 가정", "계산한 외장 온도"]}
          rows={h.enclosure.map((v) => [
            fmt(v.area * 10000, 0) + " cm²",
            v.h + " W/(m²·K)",
            fmt(v.t - 273.15, 1) + " °C",
          ])}
        />
        <p>
          가스에 공급한 전력, 제어 회로, 인접한 다른 자리에서 나오는 열은 별도로 더해야 합니다. 이 표로 손을 대도
          안전하다고 판정할 수 없습니다. 전원 차단과 외장 온도 시험은 <Link href="/planar/comb/bench">시험편 검수</Link>
          에 포함했습니다.
        </p>
        <details>
          <summary>텅스텐과 네온의 물성, 재현용 파일</summary>
          <p>
            <a href="https://arxiv.org/pdf/1703.06302">Tolias의 텅스텐 물성식 II B~E</a>에서 전기
            저항률·열전도율·열용량·열팽창을 가져왔습니다. 산화물의 체적 열용량은 1.8 MJ/(m³·K)로 놓았습니다. 심선과 같은
            온도로 보고 막을 통한 축 방향 열전도는 작다고 가정했습니다.
          </p>
          <p>
            <a href="https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=924444#page=4">NIST의 네온 열전도율 표</a>
            에서 열선과 벽의 평균 온도에 해당하는 값을 보간했습니다.{" "}
            <a href="https://www.researchgate.net/publication/249509685_On_the_gas_species_dependence_of_Pirani_vacuum_gauges">
              가열선식 압력계
            </a>
            에서 착안해 기체 분자가 표면에서 열을 받는 과정과 주위로 열을 전하는 과정의 열저항을 직렬로 합쳤습니다. 벽의
            효과를 원통으로 바꾼 등가 반지름은 {fmt(r.radius, 3)} mm이고, 분자가 열선의 온도에 얼마나 가까워지는지를
            나타내는 계수 0.4는 시험할 값입니다.
          </p>
          <p>
            재현 코드의 sim/filament.py는 정상 상태, filament_time.py는 시간에 따른 변화, wire_drive.py는 두 가닥의
            제어, wire_heat.py는 열과 밝기의 오차, wire_circuit.py는 전극 사이의 정전용량과 외부 구동을 계산합니다.{" "}
            <a href="https://www.noritake-itron.jp/eng/cs/appnote_vfd/18">Noritake의 형광 표시관 구동 자료</a>는
            주파수와 표시 불균일을 검토할 때 참고했습니다.
          </p>
        </details>
        <div className={s.rel}>
          <Link href="/planar/comb">두 행 표시판</Link>
          <Link href="/planar/comb/clock">11 V 디지털 제어</Link>
          <Link href="/planar/comb/optics">실내에서 얼마나 잘 보일까 →</Link>
        </div>
      </Section>
    </Paper>
  );
}
