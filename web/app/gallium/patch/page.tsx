import Link from "next/link";
import { Download, Figure, Grid, Paper, Section } from "../../lab/ui";
import Assembly from "../../study/Assembly";
import s from "../../study/study.module.css";
import { Contrast, Energy, Rate, Retention, Tour } from "./Explorer";
import gas from "../patch-gas.json";
import fields from "../patch-fields.json";
import light from "../patch-light.json";
import { shape, track } from "./model";

export const metadata = { title: "방울이 유리를 지나고 2 mm 더 가면" };
const sections = [
  ["idea", "전하가 남은 구역"],
  ["travel", "전위와 전자 증폭"],
  ["work", "힘과 에너지"],
  ["loss", "퍼짐과 되돌아감"],
  ["mix", "두 구역의 대전 비율"],
  ["pace", "느린 박리와 빠른 이동"],
  ["sign", "부호와 계산의 오차"],
  ["view", "빛의 위치를 입체로"],
  ["decision", "무엇을 먼저 측정할까"],
];
const num = (x: number, d = 2) => x.toFixed(d);
const get = (name: string, id: number) => gas.find((v) => v.group === name && v.id === id)!;
const ratio = (r: (typeof gas)[number]) => num(r.rho * 0.03, 3);
const band = (r: (typeof gas)[number]) =>
  r.low == null || r.high == null ? "—" : num(0.03 * r.low, 3) + "~" + num(0.03 * r.high, 3);
const cases = gas.filter((r) => r.group === "matched");
const start = track[0],
  finish = track[10];
const tests = [
  "먼 경계 확대",
  "격자 0.125 mm",
  "탄성 산란 대안",
  "좌우 반전",
  "금속 경계 위치 변경",
  "96구역",
  "구역 하나",
  "출발 에너지 척도 2 eV",
  "출발 에너지 척도 0.1 eV",
  "충돌 뒤 에너지 분배 변경",
  "다른 접촉각과 자국 위치",
];
const byLength = Object.entries(fields.tracks).map(([key, t]) => {
  const begin = t.find((p) => p.x === 0)!,
    end = t.find((p) => p.x === 2)!;
  const label: Record<string, string> = {
    base: "기준",
    fine: "격자 0.125 mm",
    finer: "격자 0.10 mm",
    near: "얇은 유리 · 틈 0.05 mm",
    far: "얇은 유리 · 틈 1.60 mm",
    large: "먼 경계 확대",
    short: "길이 2 mm",
    long: "길이 6 mm",
    af: "접촉각 152.8°",
  };
  return [label[key], num(begin.area, 0), num(begin.volts, 1), num(end.volts, 1), num(end.nJ - begin.nJ, 3)];
});
export default function Page() {
  return (
    <Paper
      index="02 K  /  FINITE TRAIL"
      title="방울이 2 mm 더 가면"
      summary="은빛 방울이 지나간 자리에 전하를 짧게 모아 둡니다. 방울이 그 자리를 떠난 뒤에도 더 구르면, 이미 분리된 전하로 네온을 들뜨게 할 수 있을까요?"
      sections={sections}
    >
      <Section id="idea" n="01 / 09" title="전하를 더 만들지 않고 빛을 바꿀 수 있을까">
        <figure className={s.heroPic}>
          <Figure
            name="patch-macro-6"
            alt="유리 뒷면의 네 귀퉁이 표시를 지나 오른쪽으로 이동한 은빛 금속 방울. 주황색 영역이 자국과 방울 사이에 분포합니다."
          />
          <figcaption>
            네 모서리 사이가 4×4 mm입니다. 20 Torr 네온에서 계산한 들뜸의 위치를 같은 노출로 비교합니다.
            방울에 비친 하얀 선은 외부 광원입니다.
          </figcaption>
        </figure>
        <p>
          <b>유리에서 전하가 적게 생긴다면, 그 적은 양을 어디에 남길지</b>가 다음 질문입니다. 방울이 유리에
          전하를 남기는 순간과 네온이 가장 많이 빛을 낼 수 있는 순간 사이에 얼마만큼의 거리가 있는지
          계산합니다.
        </p>
        <p>
          가로와 세로가 각각 4 mm인 구역을 0.50 g의 갈륨계 합금 방울이 지나갑니다. 유리의 이 구역에만 음전하가
          남고, 같은 크기의 양전하가 방울과 함께 간다고 가정합니다. 방울이 전부 지나간 시점을 0 mm로 두고, 그
          뒤에 방울 중심이 이동한 거리를 잽니다. 방울과 함께 움직이는 아래 전극이나 외부 전원은 없습니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>가능성이 보인 조건</b>은 네온 20 Torr, 95 pC가 정사각형에 고정된 경우입니다. 2 mm를 더 가면
            계산상 전자 한 세대의 배율이 약 0.81에서 1.44로 바뀝니다. 40 Torr에서는 같은 전하로 1에 못
            미칩니다.
          </p>
          <p>
            <b>실제로 어려운 부분</b>은 전하를 좁게 남기면서 방울이 경계에 붙지 않게 하는 일입니다. 같은 양이
            움직인 경로 전체로 퍼지거나, 경계가 너무 늦게 떨어지거나, 이온을 받아도 다음 전자가 나오지 않으면
            이 결과는 달라집니다.
          </p>
        </div>
        <p>
          pC는 1조분의 1 쿨롬으로 전하량을 나타냅니다. 95 pC를 16 mm²에 나누면 5.94 µC/m²입니다. 이 수는
          가설을 가르는 계산점입니다. <Link href="/gallium#evidence">검토한 실험</Link>에서 이
          합금·맨유리·수평 이동·네온 조합으로 직접 측정한 수치는 찾지 못했습니다. 접촉·분리 발전기의 전극에서
          측정한 전하와 벽에 남은 전하를 혼용하지 않습니다.
        </p>
        <figure className={s.paper}>
          <div className="pair">
            <Figure name="patch-front-0" alt="유리를 양 끝에서 받치고 눈금을 밑에 놓은 시험판" />
            <Figure name="patch-dark-0" alt="가스의 발광 성분을 끈 기준점의 방울과 유리 뒷면의 눈금" />
          </div>
          <figcaption>
            왼쪽은 위치를 확인하는 시험판 모형입니다. 오른쪽은 계산한 기체 발광을 끈 상태입니다. 모서리 표시는
            뒷면에 있어 방울과 닿지 않습니다. 시험판에는 기체를 담는 밀봉 구조가 없습니다.
          </figcaption>
        </figure>
        <p>
          형상을 정할 때는{" "}
          <a href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
            Liu 등의 저산소 조건 접촉각
          </a>
          과 <Link href="/gallium#wetting">표면장력과 중력을 함께 푼 방울 모형</Link>을 썼습니다. 바닥 접촉
          폭은 {num(shape.width)} mm, 위에서 본 최대 폭은 {num(shape.diameter)} mm입니다. 중심이 옆으로{" "}
          {num((shape.width - 4) / 2)} mm보다 크게 빗나가면 네모 한쪽 끝을 다 덮지 못합니다. 실제 산화막이
          있는 방울은 폭부터 다시 잽니다.
        </p>
        <div className={s.rel}>
          <a href="#mix">두 구간의 차이</a>
          <a href="#pace">속도와 막의 비교</a>
          <a href="#view">3D로 보기</a>
          <a href="#decision">시험 의뢰 범위</a>
        </div>
      </Section>
      <Section id="travel" n="02 / 09" title="가장 높은 전압과 가장 큰 증폭은 어디에 있을까">
        <p>
          주황색 선은 방울을 0 V로 보았을 때 전위가 같은 곳을 이은 선입니다. 전위는 단위 전하가 갖는 전기적
          위치 에너지입니다. 같은 50 V 차이가 더 짧은 거리에서 생기는 곳일수록 전기장이 강합니다. 방울이
          멀어지면 전체 전압과 전기장이 집중되는 위치가 함께 바뀝니다.
        </p>
        <p>
          기체에서 전자는 전기장에 의해 가속되고 네온 원자와 부딪힙니다. 충돌로 전자 하나가 더 나오면 양이온도
          생깁니다. 양이온이 음전하 쪽으로 돌아와 새 전자를 꺼낼 수 있습니다. 이 과정을 계속 잇는 데에는{" "}
          <b>어디에서 시작한 전자가 어디로 이온을 돌려보내는지</b>가 중요합니다.
        </p>
        <p>
          앞으로 전자가 다시 생길 수 있는 영역을 50칸으로 나누고, 출발 칸별로 각 도착 칸에 돌아온 양전하를
          셉니다. 이 표를 반복 적용할 때 한 세대당 장기적으로 몇 배가 되는지를 ρ로 표시합니다. 이온 한 전하
          단위가 전자를 내보낼 확률을 γ로 두면 다음 세대의 평균 증폭 배율은 γρ입니다.{" "}
          <Link href="/gallium/avalanche#maps">이온 귀환 지도와 계산법</Link>을 볼 수 있습니다.
        </p>
        <Tour />
        <p>
          20 Torr에서 가장 큰 배율은 2~3 mm 부근에 모입니다. 40 Torr에서는 약 1 mm에서 최대가 되고 8 mm까지
          떨어집니다. 두 경우 모두 전위차는 끝까지 커집니다. 원자가 빛을 낼 수 있는 3p 상태로 들뜨는 사건 수도
          전자 증폭 배율과 다른 위치에서 최대가 됩니다. 전자 한 개를 놓은 뒤 3p 사건이 여러 번 생겨도, 다음
          세대가 이어지려면 별도로 이온 귀환과 방출이 필요합니다.
        </p>
        <h3>출발 전자 수를 늘리고 더 오래 따라간 재검사</h3>
        <Grid
          heads={["Torr", "전하 pC", "거리 mm", "γρ", "95% 구간", "6세대 도달"]}
          rows={cases.map((r) => [r.p, r.q, r.x, ratio(r), band(r), num(r.six * 100, 2) + "%"])}
        />
        <p>
          위 표는 γ를 3%로 둡니다. 조건마다 난수열을 바꿔 8,000개 또는 12,800개 전자로 시작했고 전자를
          따라가는 제한 시간을 약 0.54 µs에서 1.35 µs로 늘렸습니다. 95 pC, 20 Torr에서 2 mm를 더 가면 배율이
          1을 넘어도 6세대까지 후손을 남긴 비율은 약 14%입니다. 이 값은{" "}
          <b>처음 전자가 이미 한 개 나왔을 때</b>의 조건부 비율입니다. 방울이 움직일 때 섬광이 보일 확률을
          뜻하지 않습니다.
        </p>
        <p>
          시작 전자 수의 효과도 큽니다. 같은 조건에서 서로 영향을 주지 않는 전자 다섯 개가 독립적으로
          출발한다면 적어도 하나의 계통이 6세대에 남을 계산값은 1 − (1 − p)⁵, 약{" "}
          {num(100 * (1 - (1 - get("matched", 1).six) ** 5), 1)}%입니다. 실제 섬광에서는 이동 전하가 전기장을
          스스로 바꾸므로 이 식은 초기 비교에만 씁니다.
        </p>
      </Section>
      <Section id="work" n="03 / 09" title="증폭에 필요한 에너지를 누가 공급하나">
        <p>
          반대 부호의 전하는 서로 당깁니다. 두 전하를 멀리 떼려면 일을 해야 합니다. 방울을 아래쪽으로 굴리면
          중력이 그 일의 일부를 할 수 있습니다. 100 pC를 고정한 계산에서는 2 mm를 더 가는 동안 전기장 에너지가{" "}
          {num(start.nJ)} nJ에서 {num(finish.nJ)} nJ로 올라갑니다. nJ는 10억분의 1 줄입니다.
        </p>
        <Energy />
        <Grid
          heads={["20 Torr 조건", "전하 pC", "최대 전위차 V", "에너지 nJ", "배율 γρ"]}
          rows={[
            ["출발", get("matched", 6)],
            ["2 mm · 같은 전하", get("matched", 7)],
            ["2 mm · 같은 전압", get("fair", 0)],
            ["2 mm · 같은 에너지", get("fair", 1)],
          ].map(([title, obj]) => {
            const r = obj as (typeof gas)[number],
              ref = r.x === 0 ? start : finish;
            return [
              String(title),
              num(r.q),
              num((ref.volts * r.q) / 100, 1),
              num(ref.nJ * (r.q / 100) ** 2),
              ratio(r),
            ];
          })}
        />
        <p>
          세 비교에서 이동 뒤 배율이 뚜렷이 높아진 쪽은 <b>같은 전하량을 유지한 경우</b>입니다. 최대 전위차를
          출발 때와 같게 맞추면 79.72 pC, 에너지를 같게 맞추면 85.23 pC를 놓게 됩니다. 이 두 계산에서 배율은
          출발 때보다 작아집니다. 2 mm에서 87.5 pC를 놓아도 배율은 {ratio(get("loss", 7))}에 그칩니다.
        </p>
        <p>
          물방울에서도 표면에 남은 전하와 방울 자체의 전하가 접촉선 양쪽에서 서로 다른 힘을 만들 수 있습니다.{" "}
          <a href="https://doi.org/10.1103/9mzt-v9cl">Hinduja 등, Physical Review Letters 2026</a>은 물의 뒤쪽
          경계에서 두 효과가 상쇄되는 사례를 관측했습니다. 갈륨 합금의 계수는 따로 필요합니다. 젖음각으로 얻은
          힘에는 이런 영향이 일부 들어갈 수 있어 계산한 전기력을 단순히 더하지 않았습니다.
        </p>
        <details>
          <summary>힘과 에너지의 단위와 경계 조건</summary>
          <p>
            전하를 고정하고 위치별 정전기 에너지 U를 구합니다. 진행을 방해하는 힘의 평균은 에너지 증가량을
            거리로 나눈 값입니다. 1 nJ/mm가 1 µN인 이유는 10⁻⁹ J를 10⁻³ m로 나누기 때문입니다. 전하 Q에 대해
            전위는 Q에, 장의 에너지는 Q²에 비례합니다. 유리에 전하가 새로 생기는 구간은 따로 일의 출처를
            알아야 하므로 이 힘 계산에서 제외합니다.
          </p>
          <p>
            표면에 남은 전하와 금속의 총전하가 반대가 되도록 금속 전위를 풉니다. 모든 격자에서 qV/2를 합한
            에너지와 이웃한 두 점을 잇는 전기용량 C에 C(ΔV)²/2를 곱해 합한 에너지를 비교했습니다. 기준판의
            저장 위치 8곳에서 잔차는 단위 밀도 1 µC/m²에서 최대{" "}
            {Math.max(...track.map((t) => t.balance ?? 0)).toExponential(2)} pJ입니다. 같은 격자의 두 계산이
            일치하는지 보는 검사입니다.
          </p>
        </details>
        <p>
          조명으로 쓸 수 있는지도 따져 보겠습니다. 2 mm에서 {num(finish.nJ)} nJ를 매초 한 번 모두 꺼내고 전부
          555 nm 근처의 빛으로 바꿔도{" "}
          <a href="https://www.nist.gov/si-redefinition/definitions-si-base-units">광효율 683 lm/W</a>를
          적용한 상한은 약 {num(finish.nJ * 0.683)} µlm입니다. 그래서 이 메커니즘은 짧은 빛의 효과를 노립니다.
          지속적으로 밝은 은빛 오브제의 조명에는 별도의 광원을 둡니다.
        </p>
      </Section>

      <Section id="loss" n="04 / 09" title="총량이 그대로여도 모양은 달라진다">
        <p>
          이제 방울이 구역에 들어오는 시점부터 계산합니다. 방울 뒤쪽이 유리를 떠날 때 조금씩 전하를 남깁니다.
          그 전하는 표면을 따라 옆으로 퍼질 수도 있고, 금속과 맞닿은 가장자리를 통해 돌아갈 수도 있습니다.
          앞쪽이 다시 덮으면 그 지점의 전하는 방울과 합칩니다.
        </p>
        <p>
          1 mm를 지나는 시간이 같아도 저항이 큰 유리에서는 전하가 더 천천히 이동합니다. 비교를 위해 실제 걸린
          시간에 10¹²을 곱하고 면저항의 수치로 나눈 값을 <b>환산 시간</b>으로 씁니다. 면저항은 정사각형의
          맞은편 두 변에서 잰 저항으로 단위는 Ω/□입니다. 방울 가장자리까지의 마지막 전기 접촉에도 저항이
          있으면, 같은 유리 띠를 몇 mm 더 지난 효과인지로 표시합니다.
        </p>
        <Retention />
        <p>
          속도 20 mm/s, 면저항 10¹³ Ω/□라면 환산 시간은 5 ms/mm입니다. 유리와 금속 사이에 0.5 mm의 유리 띠만큼
          접촉 저항이 더 있다고 둡니다. 2 mm를 더 갔을 때 100 pC 중 전체에 82.74 pC가 남지만 처음 네모 안에는
          62.26 pC만 남습니다. 같은 전하를 작은 네모에 모은 계산보다 전기장도 약합니다. 이 경우의 배율은 이동
          전 {ratio(get("leak", 10))}에서 {ratio(get("leak", 11))}로 내려갑니다.
        </p>
        <p>
          반면 면저항이 10¹⁴ Ω/□로 열 배가 되면 같은 속도에서 환산 시간은 0.5 ms/mm입니다. 이동 후 배율은{" "}
          {ratio(get("leak", 5))}입니다. 이 환산은 접촉 저항도 같은 비율로 바뀌고 유리 내부 누설이나 공기
          이온에 의한 중화가 작을 때 유효합니다.{" "}
          <Link href="/gallium/decay">분리 중 소실과 유리 안쪽 누설</Link>은 서로 다른 측정으로 구별합니다.
        </p>
        <details>
          <summary>계산판을 넓히거나 격자를 줄이면</summary>
          <p>
            기준은 0.20 mm 간격입니다. 유리 위 저항층은 진행 방향 −10~8 mm, 양옆 6 mm까지이고 가장자리가
            절연됩니다. 단면 위치마다 방울의 등전위 조건을 풀고, 전류가 흐르는 시간을 그 위치 전후의 반
            간격으로 나눕니다. 전위 지도를 전하로 바꾸는{" "}
            <Link href="/gallium/slide#model">행렬과 시간 적분법</Link>은 연속 자국과 같습니다.
          </p>
          <Grid
            heads={["조건", "누설 전 양 pC", "전체 pC", "최대 전위차 V"]}
            rows={(
              [
                ["기준", "moving"],
                ["넓은 판", "expanded"],
                ["0.125 mm", "refined"],
              ] as const
            ).map(([title, type]) => {
              const r = fields[type].find((t) => t.contact === 1 && t.t === 2 && t.x === 2)!;
              return [title, 100, num(r.Q[0]), num(r.peaks[2])];
            })}
          />
          <p>
            환산 시간 2 ms/mm에서 2 mm 더 갔을 때입니다. 넓은 판에서는 저항층에 사방 2 mm를 보태고 멀리 둔
            전기장의 기준 벽도 옮겼습니다. 정지 모형의 바깥 경계와 이 이동 모형의 경계는 다릅니다. 누설이 없는
            경우도 각 모형의 출발값으로 맞춰 비교합니다.
          </p>
        </details>
      </Section>
      <Section id="mix" n="05 / 09" title="나머지 유리도 전하를 만든다면">
        <p>
          네모를 벗어나자마자 대전이 멈추는 재료를 구할 수 있을까요. 우선 어떤 차이가 있어야 하는지 거꾸로
          구합니다. 앞의 네모와 같은 폭으로 2 mm 더 간 자리를 포함합니다. 방울 밑이 원형이라 모서리 쪽에서
          먼저 드러나는 부분까지 세면 뒤쪽 면적은 9.12 mm²입니다.
        </p>
        <p>
          이 비교에서는 앞과 뒤의 <b>생성 합계를 95 pC로 고정</b>하고, 방울이 지나간 전체 25.12 mm²에서 전자가
          출발하고 이온이 돌아올 수 있게 합니다. 맨 처음 비교에서는 네모 안에만 출발점이 있었습니다. 두 계산
          사이의 작은 차이에도 이유가 있습니다.
        </p>
        <Contrast />
        <p>
          뒤 구간과 첫 구간의 밀도 비를 f라고 합시다. 첫 구간 밀도는 95/(16 + 9.12f) µC/m²입니다. 누설이 없고
          γ가 3%일 때 비율이 10%이면 배율의 표본 구간은 {band(get("contrast", 2))}, 15%에서는{" "}
          {band(get("contrast", 3))}, 20%에서는 {band(get("contrast", 4))}입니다. 환산 1 ms/mm에서는{" "}
          <b>뒤쪽에서 전하가 아예 생기지 않아도</b> 구간 {band(get("contrast", 9))}이 1을 포함합니다.
        </p>
        <h3>처음 네모의 양을 고정하면 결론이 달라진다</h3>
        <Grid
          heads={["뒤 구간의 비율", "합계 pC", "출발 영역", "배율 γρ"]}
          rows={(
            [
              ["−20%", 1],
              ["＋20%", 3],
              ["＋20%", 5],
              ["＋20% · 합계 고정", 7],
              ["같은 밀도 · 합계 고정", 9],
            ] as const
          ).map(([title, id]) => {
            const r = get("runoff", id);
            return [title, num(r.total), r.whole ? "두 구역" : "첫 구역만", ratio(r)];
          })}
        />
        <p>
          누설이 없는 20 Torr에서 뒤쪽에 같은 부호의 전하가 더 생긴다면 합계가 늘 수 있습니다. 첫 구역의 95
          pC를 보존하고 뒤에 같은 부호로 20%를 더할 때와, 두 구역에 95 pC를 나눌 때의 순서가 뒤집힙니다. 반대
          부호의 뒤 구간에서는 전자를 내보내는 음극을 첫 구역으로 제한했습니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>먼저 균일한 판에서</b> 위치별 생성량과 이동 뒤 분포를 측정합니다. 뒤에 생기는 전하가 단순히
            더해진다면 대전이 약한 구간을 굳이 만들 이유가 줄어듭니다. 총량이 포화되고 전하가 긴 경로에
            분산되는 경우에만 짧은 구역을 우선 비교합니다. 10%는 이 가설의 시험점으로, 상용 코팅의 보증값이
            아닙니다.
          </p>
        </div>
      </Section>
      <Section id="pace" n="06 / 09" title="깨끗하게 떼려고 느리게 가면 전하를 잃을까">
        <p>
          <a href="https://www.nature.com/articles/s41467-025-66383-7#Fig3">
            Jung 등, Nature Communications 2025
          </a>
          은 초당 100 µm보다 천천히 당기는 조건에서 합금 산화막이 기판에서 떨어지는 각도의 영향을 조사했습니다.
          본문은 40°를 경계로 설명합니다. 영상에서 30°는 실패했고 50°는 성공했습니다. 한편{" "}
          <a href="https://www.nature.com/articles/s41467-025-66383-7#Fig7">그림 7과 측정표</a>에는
          아크릴 35°에서도 매끈한 굽힘 반경이 기록돼 있습니다.{" "}
          <Link href="/gallium/peel/mechanics#threshold">재료별 측정과 공개 심사 답변</Link>을 대조하고,
          <Link href="/gallium/peel/edge#pace">막대와 접촉선이 따로 움직이는 속도</Link>를 비교했습니다.
        </p>
        <p>
          이 시험에서 판을 잡아당기는 속도와 굴러가는 방울의 중심 속도는 다릅니다. 국소 산화막 각도도 위에서
          방울 형상을 정할 때 쓴 134.15°와 다릅니다. 따라서 논문의 경계를 합금이 따라야 할 속도 제한으로 쓰지
          않았습니다. 대신 중심 속도 0.08 mm/s와 20 mm/s를 두 가상 동작으로 택했습니다.
        </p>
        <p>
          <a href="https://onex-op-prod-cm.schott.biz/-/media/project/schott/shared/downloads/melting-and-hot-forming/390768-row-schott-technical-glasses-view-2020-04-14.pdf#page=21">
            SCHOTT 유리 기술 자료
          </a>
          에는 습도가 낮은 경우 10¹³~10¹⁵ Ω/□의 예가 있습니다.{" "}
          <a href="https://www.chemours.com/en/-/media/files/teflon/teflon-fep-film-properties-bulletin.pdf?rev=d11172398fc84dbbaee6f6bbba7383a6#page=3">
            Chemours의 25 µm FEP 필름 표
          </a>
          에는 면저항이 10¹⁶ Ω/□ 초과, 25 °C와 100 Hz~1 MHz에서 상대유전율이 2.0으로 나옵니다. 상대유전율은
          같은 전기장 아래 물질이 얼마나 전기적으로 분극되는지를 나타냅니다. 합금 자국이 묻은 뒤에는 값을 다시
          확인합니다.
        </p>
        <Rate />
        <p>
          10¹⁵ Ω/□인 유리에서 계속 0.08 mm/s로 이동하면 2 mm까지 25초가 걸립니다. 자국에서 떨어진 뒤 첫 0.2 mm
          동안 일정한 가속도로 속도를 20 mm/s까지 높이면 전체 2 mm에 약 0.110초가 걸립니다. 한 세대 배율은 약{" "}
          {ratio(get("pace", 1))}에서 {ratio(get("pace", 2))}로 커지지만 1에 못 미칩니다. 첫 단계에서 이미
          잃은 전하가 많기 때문입니다.
        </p>
        <p>
          면저항을 10¹⁶ Ω/□로 똑같이 놓으면 천천히 계속 가는 가상 유리와 상대유전율 2.1의 25 µm 막은 각각{" "}
          {ratio(get("pace", 9))}, {ratio(get("pace", 5))}입니다. 여기서 막으로 바꿨을 때 기대하는 주요 이점은
          표면 저항과 붙는 성질이 달라질 가능성입니다. 두 시편의 초기 생성량은 계산에서 같게 주었습니다.
        </p>
        <p>
          <b>제조사 표의 상대유전율 2.0을 쓴 경우</b>도 따로 계산했습니다. 면저항을 10¹⁶ Ω/□, 막 두께를 25
          µm로 두고 출발 조건과 이동 속도를 같게 맞췄습니다. 한 세대 배율은 양이온 하나가 다음 전자를 꺼내는
          평균 수를 양쪽 모두 0.03으로 가정한 값입니다. 부호가 바뀌면 전자가 나오는 재료도 바뀌므로 실제 두
          값이 같을 이유는 없습니다.
        </p>
        <Grid
          heads={["처음 → 이후 (mm/s)", "막이 음전하", "방울이 음전하"]}
          rows={["20 → 20", "0.08 → 0.08", "0.08 → 20", "20 → 0.08"].map((title, j) => [
            title,
            ...[28, 32].map((id) => {
              const v = get("pace", id + j);
              return ratio(v) + " (" + band(v) + ")";
            }),
          ])}
        />
        <p>
          괄호는 전자 출발 표본을 다시 뽑은 범위입니다. 천천히 떼고 속도를 올린 셋째 줄에서 막이 음전하면 구간
          전체가 1 위에 있지만, 극성을 바꾸면 1과 겹칩니다. 실제 막에서의 대전량과 부호를 함께 알아야 하는
          이유입니다.
        </p>
        <details>
          <summary>재료값과 동작을 바꾸는 방법</summary>
          <p>
            표에서 ‘유리 · 10¹⁶’은 저항 효과만 분리하려고 넣은 대조입니다. ‘막 25 µm · 10¹⁵’는 오염 등으로
            저항이 낮아진 상황을 가정합니다. 유리는 모두 1 mm이고 막은 접착제나 공극 없이 맞닿아 있다고
            놓았습니다. 막은 판 전체를 덮으며 네모만 대전된다는 가정을 별도로 줬습니다. 따라서 막 한 장을
            붙이면 네모가 저절로 생긴다고 해석할 수 없습니다.
          </p>
          <p>
            재료표의 2.0과 기본 감도 계산의 2.1을 모두 확인할 수 있습니다. 아주 느리게 출발하는 0.003 mm/s는
            논문의 한 가지 인장 속도를 중심 속도에 넣어 시간 규모를 비교한 경우입니다. 실물에서는 국소 분리
            접촉선의 속도와 경사, 앞뒤 각도, 산화막 파괴를 고속 영상으로 따로 측정합니다.
          </p>
        </details>
      </Section>

      <Section id="sign" n="07 / 09" title="마이너스가 방울에 붙어도 결과가 같을까">
        <p>
          <Link href="/gallium/sign#sign">액체 금속과 고분자의 부호를 조사한 실험</Link>을 보면 고체가
          양전하가 된 사례가 있습니다. 유리와 이 합금에서 부호를 미리 결정하지 않고 두 경우를 계산했습니다.
          유리가 양전하이면 전자는 음전하가 있는 방울의 곡면에서 나옵니다. 이온을 받는 표면의 면적, 법선
          방향과 가려지는 부분도 바뀝니다.
        </p>
        <Grid
          heads={["출발면", "압력 Torr", "거리 mm", "ρ", "배율 γρ", "95% 구간"]}
          rows={gas
            .filter((r) => r.group === "extended" && r.label === "base")
            .map((r) => [r.from_metal ? "방울" : "유리", r.p, r.x, num(r.rho), ratio(r), band(r)])}
        />
        <p>
          표는 95 pC, 50구역, 계산 시간 약 {num(get("extended", 0).ns / 1000)} µs로 맞췄습니다. 부호가
          뒤집혀도 비교를 위해 방출 확률 γ를 똑같이 3%로 뒀습니다. 금속 표면의 산화막과 유리에서 실제 확률이
          같다고 알려진 것은 아닙니다. 특히 출발점의 분포를 균일하게 둘지, 막이 끊긴 곳에 모을지도 실험으로
          확인해야 합니다.
        </p>
        <p>
          전자가 방울에서 나오는 조건은 구역 수에 민감합니다. 20 Torr, 2 mm에서 표면을 15구역으로 나누면 배율{" "}
          {ratio(get("opposite", 5))}, 50구역이면 {ratio(get("opposite", 1))}, 96구역이면{" "}
          {ratio(get("opposite", 9))}입니다. 이 값들로 점화 여부를 확정하지 않습니다. 긴 시간 계산은 같은 구역
          수 안에서만 검증합니다.
        </p>
        <details>
          <summary>전자 1개를 추적하는 방법과 판정이 바뀌는 조건</summary>
          <p>
            네온 원자의 수밀도는 압력과 293.15 K에서 계산합니다.{" "}
            <Link href="/gallium/avalanche#model">기체 충돌과 이온 귀환의 상세 모형</Link>에 새 전기장을 넣고,
            금속 경계와 전자의 포물선이 만나는 시각을 사면체 안에서 풉니다. 금속에서 출발하는 경우에는 등면의
            삼각형 면적에 따라 시작점을 정하며, 방울의 중심 위치를 기준으로 높이와 둘레 방향을 나눕니다.
          </p>
          <Grid
            heads={["20 Torr · 95 pC · 유리에서 출발", "0 mm 배율", "2 mm 배율"]}
            rows={tests.map((title, i) => [
              title,
              ratio(get("controls", 2 * i)),
              ratio(get("controls", 2 * i + 1)),
            ])}
          />
          <p>
            전체를 한 구역으로 두면 이온이 원래 돌아온 위치를 잊어버립니다. 2 mm에서 1을 넘는지 판단도
            달라집니다. 반면 50구역에서 96구역으로 늘렸을 때의 변화는 작습니다. 다른 접촉각은 저산소 Teflon
            AF의 두 각도 평균을 써서 형상과 자국 끝 위치를 바꾼 경우입니다. 실제 FEP에 이 접촉각을 적용하지
            않았습니다.
          </p>
          <p>
            재표집은 각 출발점을 한 번씩 포함하는 반복 묶음을 무작위로 다시 뽑아 512번 계산합니다. 그중 2.5%와
            97.5% 분위수가 표의 양 끝입니다. 96구역은 구간을 계산하지 않았습니다. 여러 조건을 동시에 비교할
            때의 오차나 부호 불확실성은 이 범위에서 빠집니다.
          </p>
        </details>
        <details>
          <summary>거리, 전기장과 계산 시간에 대한 오차</summary>
          <Grid heads={["판과 계산 조건", "면적 mm²", "처음 V", "2 mm V", "더한 일 nJ"]} rows={byLength} />
          <p>
            정지 모형의 기준 유리는 1 mm, 상대유전율 4.6입니다. 격자 0.20 mm에서 계산 창의 좌우와 앞뒤 경계는
            중심에서 약 18 mm와 12 mm, 상하 경계는 유리 표면에서 9 mm와 6 mm 떨어진 0 V입니다. 판을 늘릴 때는
            약 30, 18, 15, 10 mm로 잡습니다. 계산 공간이 넓어지면 전기장의 모양과 전자가 빠져나갈 경계도
            바뀝니다. 95 pC, 20 Torr, 2 mm에서 길게 추적한 기본판의 ρ는 {num(get("extended", 5).rho)}, 넓은
            공간은 {num(get("extended", 9).rho)}입니다.
          </p>
          <p>
            모든 행은 전하 100 pC를 고정합니다. 길이를 바꿀 때 면적당 전하와 총량을 동시에 고정할 수 없습니다.
            얇은 유리는 두께 0.15 mm로 그 뒤에 기체 틈과 0.85 mm 유리를 둔{" "}
            <Link href="/gallium/back">다른 받침</Link>입니다. 0.125 mm 격자는 네모의 끝이 −2.625 mm로 놓여
            기준 −2.600 mm에서 25 µm 다릅니다.
          </p>
          <p>
            거리 8점과 압력 2곳의 첫 계산에서 제한 시간 안에 끝나지 않은 전자는 조건별로 최대{" "}
            {num(100 * Math.max(...gas.filter((r) => r.group === "screen").map((r) => r.stuck)), 2)}%입니다.
            이 비율은 처음 전자와 충돌로 나온 모든 전자를 분모로 합니다. 시간 연장 대조 10건의 최대는{" "}
            {num(100 * Math.max(...gas.filter((r) => r.group === "extended").map((r) => r.stuck)), 3)}%입니다.
            시간 초과 전자가 가진 에너지는 CSV의 late 열에 조건별 최댓값을 eV로 기록했습니다. 영상을 보고
            곧바로 압력 최적값을 정하지 않습니다.
          </p>
        </details>
      </Section>
      <Section id="view" n="08 / 09" title="빛과 방울 사이를 옆에서 보기">
        <Assembly kind="patch" />
        <p>
          <b>자유 회전</b>에서 20 Torr를 고른 뒤 0, 2, 8 mm 순으로 이동해 보세요. 2 mm에서 압력을 40 Torr로
          올려 같은 자리를 비교합니다. <b>광선 추적</b>에서는 발광을 끈 방울부터 확인한 뒤 가장자리와 뒷면의
          반사광을 봅니다.
        </p>
        <figure className={s.paper}>
          <div className="pair">
            <Figure name="patch-macro-6" alt="20 Torr와 2 mm에서의 발광 분포" />
            <Figure name="patch-macro-7" alt="40 Torr와 2 mm에서의 발광 분포" />
          </div>
          <figcaption>
            왼쪽 20 Torr, 오른쪽 40 Torr. 전하 100 pC, 거리 2 mm와 표시 배율을 고정했습니다. 3p 들뜸은 출발
            전자 한 개당 각각 {num(get("screen", 6).events)}회와 {num(get("screen", 7).events)}회입니다.
          </figcaption>
        </figure>
        <p>
          전자의 충돌 지점을 3차원 격자에 기록하고 네온의 열 가지 3p 준위를 분리했습니다. 각 준위에서 내려오며
          나오는 빛에 <Link href="/planar/electrons#collisions">파장·전이 비율·사람 눈의 감도</Link>를
          반영합니다. 한 번 출발한 전자와 그 충돌 자손까지 포함합니다. 이온 귀환으로 새로운 세대를 시작하는
          효과는 이 장면에 더하지 않았습니다.
        </p>
        <p>
          3차원 웹 모형은 22×12×6 mm 범위를 확대합니다. 화면에 넣은 16개 조건에서 전체 3p 사건 중 최소{" "}
          {num(Math.min(...light.map((r) => r.inside / r.events)) * 100, 1)}%가 이 범위 안에 있습니다. 광선
          추적에는 유리 굴절률 1.5255와 합금의 근사 광학 상수, 3 nm 산화막 가정을 사용했습니다. 밝기 배율은
          위치 비교를 위해 맞췄습니다. 눈에 보이는 섬광의 밝기를 정하려면 최초 전자 공급과 방전 중 전기장
          변화, 노출 시간, 실제 광량 교정이 필요합니다.
        </p>
        <details>
          <summary>웹용 입체 자료와 원자료의 차이</summary>
          <p>
            한 지점에 사건이 적을 때 생기는 입자를 줄이기 위해 표준편차 수평 0.18 mm, 높이 0.115 mm인
            가우시안으로 평활했습니다. 광선 추적은 부동소수점 부피 자료를 사용하고, 웹은 색의 제곱근을 8비트로
            저장한 뒤 복원합니다. 원래 색의 총합 대비 절대 오차 합은 최대{" "}
            {num(100 * Math.max(...light.map((r) => r.error)), 2)}%입니다. 웹의 방울 뒤쪽에서 가려지는 빛은
            높이별 반지름 검사로 제거합니다. 광선 추적 장면에서만 유리 안의 다중 반사를 따라갑니다.
          </p>
        </details>
      </Section>
      <Section id="decision" n="09 / 09" title="무늬를 만들기 전에 확인할 세 가지">
        <p>
          <b>첫 선택은 같은 지지체의 균일한 유리와 균일한 FEP입니다.</b> 색이나 잉크로 그린 네모가 대전을
          정하지 않습니다. 전체를 같은 재료로 덮은 판에서 실제로 생기는 공간 분포를 먼저 구합니다. 열고 닫는
          접착제나 거친 단차는 산화막이 붙는 새 변수가 됩니다.
        </p>
        <Grid
          heads={["전문 기관에서 물을 것", "쓸 수 있는 관측", "진행을 멈출 이유"]}
          rows={[
            [
              "흐르는가",
              "접촉선의 국소 속도, 같은 길의 왕복, 잔류 면적과 전기 연결",
              "처음부터 고정되거나 금속 자국이 길게 이어지면 광학·젖음부터 수정",
            ],
            [
              "전하를 남기는가",
              "독립 시편에서 빈 셀·비접촉 이동을 빼고 첫 기록 시각, 부호와 위치별 전하, 판의 면저항을 비교",
              "처음부터 신호가 작다는 판정 전에 시간·위치 해상도를 확인",
            ],
            [
              "이동이 이득인가",
              "분리 직후와 2 mm 뒤에 전체와 네모 안의 전하를 각각 확인하고, 두 구간 속도를 교차",
              "누설과 접촉선 정체가 이득을 없애면 두 재질의 경계를 제작하지 않음",
            ],
          ]}
        />
        <p>
          접촉 흔적을 먼저 보고, 금속을 옮기는 동안 <Link href="/gallium/measure#protocol">유도 측정</Link>
          으로 시간 기록을, 별도 반복에서 <Link href="/gallium/sign#bench">위치별 양면 측정</Link>으로 전하
          지도를 확인합니다. 전극과 배선을 대면 전기장 자체가 달라집니다. 네모를 지나자마자 유도 전극 두 장의
          전압만 보고 16 mm² 안의 전하와 바깥 전하를 동시에 안다고 가정하지 않습니다.
        </p>
        <p>
          <Link href="/gallium/reader">세 판으로 자국 읽기</Link>에서는 유리 밑면과 구리판 사이 거리를 5
          mm에서 1 mm로 바꾸고, 출발 전의 전하를 알지 못해도 두 밀도를 가릴 수 있는지 비교합니다. 1 mm 지점의
          기록을 빼놓았다가 위치가 어긋나지 않았는지도 검사합니다.
        </p>
        <p>
          분포가 바뀌는지 확인한 뒤에만 경계의 효과를 시험합니다. 같은 판과 같은 높이의 두 구역을 한 쌍으로
          의뢰하되 전체가 같은 공정을 받은 대조판을 포함합니다. 먼저 이음부의 턱과 거칠기를 검사합니다. 부호가
          뒤집히거나 한쪽이 산화물로 덮이면 별도의 조건으로 남깁니다. 측정된 전하가 한 부호이고 위치별 분리가
          가능할 때만 위 비교값과 대조합니다.
        </p>
        <p>
          실제 발광은 외부 조명과 전기 구동을 차단하고{" "}
          <Link href="/action-plan#metal">정지 방울·빈 셀·차광 대조</Link>를 통과해야 합니다. 이 연구의 전압은
          내부의 계산값입니다. 합금 취급, 감압, 기체와 고전압 시험은 전문 시설에서 판단합니다. 집에서는{" "}
          <Link href="/prism/bubble">실온의 기포와 반사 무늬</Link>로 움직임을 평가합니다.
        </p>
        <p>
          수송 계산은 {gas.length}조건, 출발 전자 {gas.reduce((n, r) => n + r.n, 0).toLocaleString("ko-KR")}
          개입니다. 전자별 궤적 에너지 수지의 최대 잔차는{" "}
          {Math.max(...gas.map((r) => r.error)).toExponential(2)} eV입니다. 계산과 실물의 일치 정도는 시편이
          있어야 정할 수 있습니다.
        </p>
        <div className="actions">
          <Download file="metal-patch-work.csv">이동과 일</Download>
          <Download file="metal-patch-moving.csv">퍼짐과 누설</Download>
          <Download file="metal-patch-speed.csv">두 단계 속도</Download>
          <Download file="metal-patch-gas.csv">전자 수송 전체</Download>
          <Download file="metal-protocol.txt">기관 검토안</Download>
          <Download file="research.zip">재현 코드</Download>
        </div>
        <div className={s.rel}>
          <Link href="/gallium">갈륨 연구 개요</Link>
          <Link href="/gallium/timing">첫 계측 전의 소실</Link>
          <Link href="/gallium/streak">자국이 금속과 이어진 경우</Link>
          <Link href="/gallium/pulse">한 전자에서 시작한 320 µs</Link>
          <Link href="/gallium/pressure">방울의 무게로 마른 면 누르기</Link>
        </div>
      </Section>
    </Paper>
  );
}
