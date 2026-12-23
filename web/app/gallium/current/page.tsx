import Link from "next/link";
import { Download, Figure, Grid, Paper, Section, Icon } from "../../lab/ui";

import s from "../../study/study.module.css";
import { Charge, SelectWindow, Record } from "./Bench";
import { circuit, fit, seconds } from "./model";
import corners from "../vane-corners.json";
import spice from "../vane-amp-check.json";
import revised from "../vane-window.json";
import { F } from "../memory/model";
export const metadata = { title: "1 pC를 찾는 동안 회로에 쌓인 31 pC · 갈륨과 유리" };
const toc = [
  ["aim", "먼저 볼 수치"],
  ["circuit", "기록을 복원하는 법"],
  ["wander", "작은 전류의 영향"],
  ["duration", "필요한 측정 시간"],
  ["stress", "동시에 한계까지 바꾸기"],
  ["budget", "전압 정밀도의 값"],
  ["volts", "전압 파일 분석"],
  ["material", "부품과 실험 순서"],
];
const rule = revised.tests.filter((x) => x.current === 0.02 && x.uv === 10);
const small = fit(0, 22, 0.02, 21),
  next = fit(0, 22, 0.02, 22);
const probe = corners.group.find((p) => p.n === 21 && p.c === 10 && p.tag === "old")!;
const orig = revised.early.find((p) => p.n === 22 && p.c === 22 && p.tag === "joint")!;
const maxerr = Math.max(...spice.rows.map((s) => s.error));
const files = [
  ["amp", "회로 90조건"],
  ["amp-check", "ngspice 비교"],
  ["volts", "전압과 누설"],
  ["current", "측정 시간 168조건"],
  ["current-fit", "시간별 계수"],
  ["current-hold", "128조건별 한계"],
  ["corners", "동시 변화"],
  ["corners-fit", "동시 변화 계수"],
  ["window-inputs", "최종 조건 좌표"],
  ["window-fit", "최종 계수"],
  ["window-hold", "추가 검증"],
];
export default function Page() {
  return (
    <Paper
      index="05  /  CHARGE AMPLIFIER"
      title="1 pC를 찾는 동안 회로에는 31 pC가 쌓입니다"
      summary="갈륨 방울이 떠난 유리에 남은 전하를 시간에 따라 읽습니다. 이때 증폭기가 스스로 흘리는 작은 전류가 얼마나 커질지, 어디까지 줄여야 구별이 가능할지 계산합니다."
      sections={toc}
    >
      <Section id="aim" n="01 / 08" title="나중에 빼도 되는 오차와 신호를 잃는 경우">
        <figure className={s.heroPic}>
          <Figure name="coin-copper-0" alt="금색 원판과 동심원 고리로 나뉜 구리 전극이 있는 녹색 기판" />
          <figcaption>
            가운데 금색 원판의 전위를 일정하게 유지하려면 뒤쪽 전선을 통해 전하가 드나듭니다. 앞면은{" "}
            <Link href="/gallium/relax#cell">한 채널 기판</Link>입니다. 두 채널 기판에서는 중간 고리의 전류도
            같은 회로 하나로 따로 읽습니다.
          </figcaption>
        </figure>
        <p>
          전류는 매초 이동하는 전하량입니다. 1 fA(펨토암페어)는 1초에 0.001 pC가 흐르는 전류입니다.{" "}
          <a href="https://www.analog.com/media/en/technical-documentation/data-sheets/ada4530-1.pdf#page=1">
            ADA4530-1의 25 °C 입력 바이어스 전류 규격
          </a>
          은 최대 절댓값 20 fA입니다. 양이나 음의 방향으로 줄곧 이만큼 흐르는 경우를 시험합니다.{" "}
          <Link href="/gallium/relax#try">24개 시각의 마지막</Link>인 {F(circuit.sec[23], 1)}초에는{" "}
          {F(circuit.sec[23] * 0.02, 2)} pC입니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>일정한 전류</b>가 만드는 직선은 나중에 지울 수 있습니다. 하지만 전하를 담는 10 pF 커패시터에
            31.28 pC가 쌓이면 3.13 V가 필요합니다. ±2 V에서 잘린 출력으로는 원래 모양을 복원할 수 없습니다.
          </p>
          <p>
            <b>천천히 변하는 전류</b>는 더 작아도 신호 모양을 바꿉니다. 기존 두 채널 계수에서는 0.1 fA의
            굴곡만으로도 목표 오차 0.5 pC를 넘을 수 있습니다.
          </p>
        </div>
        <div className="actions">
          <Link className="btn primary" href="#circuit">
            커패시터 바꿔 보기 <Icon name="arrow" />
          </Link>
          <Link className="btn" href="#volts">
            전압 파일로 시험
          </Link>
        </div>
      </Section>
      <Section id="circuit" n="02 / 08" title="두 경로로 나간 전하를 모두 더합니다">
        <p>
          전하를 담는 부품이 커패시터입니다. 정전용량 1 pF(피코패럿)는 전압이 1 V 바뀔 때 1 pC를 받습니다.
          실제로는 절연체와 기판을 통해서도 조금씩 샙니다. 그 경로를 병렬 저항 하나로 모아 R로 둡니다. 1
          TΩ(테라옴)은 1조 Ω입니다. 장치의 실제 누설을 측정해 정할 값입니다.
        </p>
        <p>
          증폭기는 두 입력의 전압 차이가 거의 0이 되도록 출력을 바꿉니다. 감지 전극이 공통 전위를 유지하면서
          흐르는 전류가 피드백 커패시터와 저항에 나뉩니다. 합산점에서 전극 방향으로 흐르는 전류를 양으로
          정의하고 모든 전압은 공통 전위에서 잽니다.
        </p>
        <Charge />
        <p>
          전류 I, 출력 V, 정전용량 C라 하면 I = C dV/dt + V/R입니다. 시작부터 t까지 더하면{" "}
          <strong>Q(t) = C[V(t) − V(0)] + ∫ V(s)/R ds</strong>입니다. 초, pF, TΩ과 V를 쓰면 Q는 pC로 바로
          나옵니다. 전압 두 점 사이를 직선으로 이어 사다리꼴 넓이를 더하면 오른쪽 적분을 근사할 수 있습니다.
        </p>
        <p>
          저항을 줄이면 출력은 잘리지 않습니다. 대신 두 번째 항의 비중이 커집니다. 예를 들어 1 V에서 1 TΩ으로
          흐르는 전류는 1 pA입니다. 0.5%만 잘못 복원해도 5 fA가 남습니다. 전극에서 생긴 작은 신호와 구별하기
          어려운 양입니다.
        </p>
        <details>
          <summary>6개 회로의 독립 계산과 단위 확인</summary>
          <p>
            전기장 계산이 준 24개 누적 전하 사이에서 평균 전류가 일정하게 흐르는 시험 파형을 썼습니다. 시간 h
            동안의 출력은 RI + (시작 전압 − RI) exp(−h/RC)입니다. 저항과 커패시터를 바꾼 90개 조합에는 이 식을
            적용했습니다. 전극과 방울에 새 전하를 만들어 내는 모델은 여기서 추가하지 않습니다.
          </p>
          <Grid
            heads={["채널", "pF", "TΩ", "전압 차이 µV", "역산 차이 fC"]}
            rows={spice.rows.map((s) => [
              s.key === "dual" ? "두 선" : "한 선",
              s.c,
              s.r,
              F(s.errorV * 1e6, 3),
              F(s.error * 1000, 5),
            ])}
          />
          <p>
            ngspice 47에는 입력 용량 30 pF, 직류 이득 100만, 이득이 1이 되는 주파수 2 MHz의 단일 극 증폭기를
            넣었습니다. 처음은 0 V, 전류 전환 시간은 1 µs, 최대 계산 간격은 20 ms입니다. 전압 차이는 24개
            시각에서의 최대값이고, 역산 차이는 안쪽 전하 한 개 값의 차이입니다. 최댓값은 {F(1000 * maxerr, 5)}{" "}
            fC입니다. 두 계산 모두 선형 범위를 연장했습니다. 2 V를 넘는 10 pF·1,000 TΩ 조합의 일치 여부로
            포화된 계측기 성능을 평가할 수 없습니다.
          </p>
          <p>
            실제 부품의 저주파 잡음, 보호 소자와 스위치의 누설, 직전에 담은 전하가 천천히 되돌아오는 유전체
            흡수는 별도로 측정합니다. 일정 전류로 근사한 시험 파형 사이에 더 빠른 사건이 있으면 표본 속도와
            보정식을 다시 검증해야 합니다.
          </p>
        </details>
      </Section>
      <Section id="wander" n="03 / 08" title="단 0.1 fA가 1 pC 가까운 차이를 만드는 이유">
        <p>
          전하를 모아서 읽기 때문에 10초에 들어온 오차는 그 뒤 모든 값에 남습니다. 어떤 구간의 전류가 최종
          결과에 주는 영향은 그 구간 <b>뒤에 쓰는 계수의 합</b>에 달려 있습니다. 각 구간에서 이 합의 부호와
          전류 오차의 부호가 맞으면 모두 같은 방향의 실수가 됩니다.
        </p>
        <Grid
          heads={["기존 24점 계수", "전류가 직선으로 0.1 fA 증가", "주기 변화 0.1 fA", "가장 민감한 주기"]}
          rows={circuit.lanes.map((a, i) => [
            ["두 선 · 0.30 mm", "두 선 · 1 mm", "한 선 · 0.30 mm"][i],
            F(0.1 * a.linear, 3) + " pC",
            F(0.1 * a.sine, 3) + " pC",
            F(a.peakSeconds / 60, 1) + "분",
          ])}
        />
        <p>
          두 선·0.30 mm의 원래 계수는 전류가 직선으로 변할 때까지 상쇄합니다. 0.2~20,000초의 주기 501개를 로그
          간격으로 조사하고 각 채널이 가장 불리한 위상에서 시작하도록 고르면{" "}
          {F(circuit.lanes[0].peakSeconds / 60, 1)}분 부근에서 {F(0.1 * circuit.lanes[0].sine, 3)} pC의 오차가
          생깁니다. 실제 증폭기가 이 주기로 진동한다고 가정할 이유는 없습니다. 목적은 빈 회로에서 어떤
          시간대의 흔들림을 살펴야 하는지 찾는 것입니다.
        </p>
        <details>
          <summary>주기 오차, 임의의 전류, 열잡음은 어떻게 구분했나</summary>
          <p>
            한 채널의 시각 tⱼ에 곱하는 계수를 kⱼ, 구간 i 뒤의 합을 bᵢ = Σⱼ₍ⱼ&gt;ᵢ₎ kⱼ라 둡니다. 주기 P에서 ω =
            2π/P입니다. 한 채널의 단위 전류 응답은 Σ kⱼ[exp(iωtⱼ) − 1]/(iω)의 절댓값입니다. 여기서 i는 허수
            단위입니다. 각 채널 위상을 따로 고를 수 있게 두 절댓값을 더했습니다.
          </p>
          <p>
            어느 순간에도 잔여 전류가 D fA 이내이면 <b>0.001 D Σ Δtᵢ |bᵢ|</b> pC가 상한입니다. 무엇이 원인인지
            모르는 느린 변화도 이 안에 넣을 수 있습니다. 이 양에 전압 오차 δV의 영향 C δV Σ|kⱼ|와 전기장 모형
            오차를 더해 작게 만드는 새 계수를 구했습니다. 누설 복원에서 오는 전류 오차도 D 안에 포함해야
            합니다.
          </p>
          <p>
            독립적인 백색 전류 잡음은 부호를 임의로 고르는 오차와 다릅니다.{" "}
            <a href="https://www.analog.com/media/en/training-seminars/tutorials/mt-047.pdf#page=2">
              저항의 열잡음 식
            </a>
            에서 한쪽 주파수에 대한 전류 잡음 밀도는 √(4kᴮT/R) A/√Hz입니다. 이를 √(Σ Δtᵢ bᵢ²/2)에 곱하고
            단위를 맞춰 표준편차를 계산했습니다. kᴮ는 볼츠만 상수, T는 절대온도입니다. 이 숫자를 모든 오차를
            포괄하는 최대값으로 쓸 수 없습니다.
          </p>
        </details>
      </Section>

      <Section id="duration" n="04 / 08" title="측정 시간을 절반으로 줄이면">
        <p>
          두 채널과 한 채널, 커패시터 두 크기, 잔여 전류 여섯 한계, 기록을 끝내는 시각 일곱 가지를
          조합했습니다. 앞의 <Link href="/gallium/relax#robust">210개 도착 조건</Link>에 대해 직선 영점
          변화까지 제거하는 계수를 다시 구했습니다. 각 전압 판독의 허용 오차는{" "}
          <a href="https://www.ti.com/lit/ds/symlink/ads1115.pdf#page=11">ADS1115의 ±2.048 V 범위</a> 한 칸인
          62.5 µV로 놓았습니다. 한 칸은 잡음이나 절대 정확도를 보증하는 값이 아닙니다.
        </p>
        <SelectWindow />
        <p>
          두 선·22 pF·0.02 fA를 보세요. {seconds(21)}에서 설계표의 한계 {F(small.bound, 3)} pC가 추가
          조건에서는 {F(small.maximum, 3)} pC로 커집니다. {seconds(22)}에서는 추가 조건의 최대가{" "}
          {F(next.maximum, 3)} pC입니다. 전하를 더 오래 모으면 두 재료가 다르게 변하는 구간을 더 볼 수
          있습니다. 누설과 전압 포화의 부담도 커집니다.
        </p>
        <details>
          <summary>어떤 변수가 결과를 바꿨나</summary>
          <p>
            번호 126은 9분에 가까운 두 채널 조건에서 가장 불리했습니다. 오일의 완화 시간이 약 4.55% 짧고 R
            채널 배율은 0.48% 높으며, 시간 0에서 잴 때보다 약 98 ms 더 눌린 형태에서 시작합니다. 10 pF의
            경우를 가져와 한 번에 하나씩만 변화 범위의 중앙으로 돌렸습니다. 표면 전도도는 범위의 절반, 시작
            지연은 50 ms가 중앙입니다.
          </p>
          <Grid
            heads={["중앙으로 돌린 값", "오차 한계 pC"]}
            rows={[
              ["그대로", F(probe.original, 4)],
              ...[
                "오일 완화 시간",
                "유리 완화 시간",
                "공기 틈",
                "R 배율",
                "Q 배율",
                "표면 전도도",
                "유리 두께",
                "오일 비유전율",
                "유리 비유전율",
                "R 안쪽 경계의 반지름",
                "Q 바깥 반지름",
                "R 보조 고리 바깥 반지름",
                "시작 때의 변형 경과 시간",
                "오일이 빠지는 시간",
              ].map((x, i) => [x, F(probe.minus[i], 4)]),
            ]}
          />
          <p>
            이 한 사례에서는 오일 완화 시간을 되돌릴 때 오차 감소가 가장 큽니다. 다른 치수에서도 순서가 같다고
            가정하지 않습니다.
          </p>
        </details>
      </Section>
      <Section id="stress" n="05 / 08" title="14개 변수가 동시에 불리해질 때">
        <p>
          128개 안에는 모든 제조 오차와 재료 변화가 끝까지 겹친 경우가 드뭅니다. 설계를 고르는 데 쓰지 않았던
          조합을 새로 만들었습니다. 예를 들어 유리는 얇고 오일은 빨리 새며, R은 작게 읽고 Q는 크게 읽는
          식입니다. 아래 오차 단위는 pC입니다.
        </p>
        <Grid
          heads={["회로", "계수", "확대한 설계표", "새 극단값 최대", "0.5 이상"]}
          rows={corners.group.map((d) => [
            (d.key === "coin" ? "한" : "두") + " 선 · " + d.c + " pF · " + d.n + "점",
            d.tag === "old" ? "앞의 식" : "재계산",
            F(d.fit, 3),
            F(d.max, 3),
            d.failed + " / " + d.size,
          ])}
        />
        <p>
          두 선·22 pF의 22점에서 설계표 오차를 줄였는데도 새로운 극단 조합의 최대값은 커졌습니다. 적은 수의
          시험에만 맞춘 식을 그대로 쓰기 어려운 이유입니다. 한 선·22 pF·24점도 여유가 없습니다.
        </p>
        <details>
          <summary>불리한 조합의 선택과 격자 영향</summary>
          <p>
            14개 좌표의 중심에서 한 좌표씩 양끝으로 보내 29개 응답을 계산했습니다. 이 차이로 전하 위치와
            부호에 따라 오차가 커질 방향을 찾았습니다. 소볼 수열을 부호로 바꾼 경우도 섞어 두 선에는 85개, 한
            선에는 75개를 더했습니다. 이 조합과 원래 210개로 다시 풀고, 다른 방향과 별도 수열을 사용해 앞
            조합과 겹치지 않는 경우를 구했습니다. 어느 방향이 불리할지 고를 때만 선형으로 근사하고, 표에는
            매번 전기장을 새로 계산한 값을 넣었습니다.
          </p>
          <p>
            가장 불리했던 두 선·22 pF·22점의 새 조합에서, 치수와 전하는 그대로 두고 삼각형의 크기와 방향만
            바꿨습니다. 아래 간격은 원통 단면의 기준 격자 간격입니다. 전극 틈과 방울 바닥에서는 더 좁게
            나눴습니다.
          </p>
          <Grid
            heads={["mm", "기본 방향 pC", "반대 방향 pC"]}
            rows={revised.grid.map((h, i) => [h, F(orig.mesh[2 * i], 5), F(orig.mesh[2 * i + 1], 5)])}
          />
          <p>
            더 촘촘하게 해도 약 0.56 pC가 남습니다. 이 사례의 실패는 삼각형 방향 하나로 설명되지 않습니다.
          </p>
        </details>
      </Section>
      <Section id="budget" n="06 / 08" title="전압 판독에 투자하면 얼마나 나아질까">
        <p>
          두 선·22 pF의 설계표를 {revised.train}개로 늘렸습니다. 기존 210개, 변수별 29개, 앞선 반례를 포함한
          동시 변화 207개입니다. 같은 표로 전압 오차와 잔여 전류에 따라 각각 다른 계수를 골랐습니다. 새 극단
          조합 {revised.outside}개와 범위 내부 {revised.inside}개에는 다시 고른 계수를 그대로 적용했습니다.
        </p>
        <Grid
          heads={["길이", "µV", "fA", "설계 최대", "극단 최대", "내부 최대", "요구 V"]}
          rows={revised.tests.map((x) => [
            seconds(x.n),
            x.uv,
            x.current,
            F(x.bound, 3),
            F(x.vertex, 3),
            F(x.inside, 3),
            F(x.peak, 2),
          ])}
        />
        <div className={s.subtle}>
          <p>
            <b>실험실에서 우선 확인할 조건</b>은 {seconds(22)} 동안 22개 시각, 두 채널, 22 pF, 전압 오차 10
            µV와 잔여 전류 0.02 fA입니다. 위 세 표의 최대는 {F(rule[1].vertex, 3)} pC, 요구 출력은{" "}
            {F(rule[1].peak, 3)} V입니다. 9분보다 오차 여유가 크고 26분보다 전압 여유가 큽니다.
          </p>
          <p>
            <b>남은 여유</b>는 약 {F(0.5 - rule[1].vertex, 3)} pC입니다. 검사한 조건에서의 차이입니다. 14개
            변화의 모든 조합과 그 사이를 빠짐없이 보장하지 않습니다. 공기 틈에서 이온이 흐르거나 방울이 축을
            벗어나면 다시 검사해야 합니다.
          </p>
        </div>
        <p>
          0.02 fA는 초당 전자 약 125개에 해당하는 전류입니다. 공통 전위에 대한 출력 2 V에서 1,000 TΩ의 누설
          전도도를 0.5% 잘못 알면 잔여 전류 0.01 fA로 예산의 절반을 씁니다. 실제로는 절연 저항이 시간에 따라
          변하고, 전압과 온도에 따라 달라집니다. 이 저항은 커패시터, 스위치와 기판의 누설을 합친 목표입니다.
        </p>
        <p>
          <a href="https://www.ti.com/lit/ds/symlink/ads1220.pdf#page=16">ADS1220 데이터시트 표 7-1</a>에는
          3.3 V 전원, 내부 기준 2.048 V, 초당 20개, 입력 증폭기 이득 1에서 잡음이 실효값 3.71 µV, 관찰된
          최대·최소 차이 13.67 µV로 나옵니다. 10 µV는 목표값입니다. 실제 신호의 공통 전압 범위, 필터 지연과
          바이어스, 누설 변화를 합쳐 같은 조건을 지키는지는 독립적으로 시험합니다. 두 채널을 한 변환기로
          번갈아 읽으면 속도가 부족할 수 있어 동시 기록을 가정했습니다.
        </p>
      </Section>
      <Section id="volts" n="07 / 08" title="전압 기록으로 처음의 신호를 복원합니다">
        <p>
          각 표본 사이의 전압을 직선으로 이어 누설로 빠진 양을 계산합니다. 정해진 시각의 전압을 보간해
          커패시터에 남은 양을 더합니다. 이 합에 최종 계수표를 곱합니다. 내려받은 예시를 그대로 열거나 −1, 0,
          +1 pC를 바꿔 보세요.
        </p>
        <Record rules={rule} />
        <p>
          실제 기록은 앞의 <Link href="/gallium/relax#record">누적값 24행 도구</Link>와 단위도 계수도
          다릅니다. 위 파일은 영점을 교정한 V 단위 전압입니다. 범위 검사로 표본 사이의 순간 포화나 보이지 않는
          전하를 배제할 수 없습니다. 시료·습도·위치와 빈 기록이 함께 있어야 해석할 수 있습니다.
        </p>
      </Section>
      <Section id="material" n="08 / 08" title="증폭기를 주문하기 전에">
        <ol>
          <li>
            빈 회로에서 시작합니다. 입력을 실제 전극과 같은 정전용량으로 종단하고 차폐합니다. 같은 온도와
            습도에서 영점, 누설과 복귀 직후의 잔류 변화를 잽니다.{" "}
            <a href="https://www.analog.com/en/resources/app-notes/an-1373.html">소전류 계측 지침</a>처럼 보드
            표면, 빛, 움직이는 전선과 주변 절연체를 관리해야 합니다.
          </li>
          <li>
            양·음의 알려진 전하를 번갈아 인가해 유효 정전용량과 누설 경로를 맞춥니다. 독립된 기록으로
            확인합니다. 비선형 복귀가 반복되거나 요구 전압 범위가 잘리면 시료 분석을 멈춥니다.
          </li>
          <li>
            방울 없이 22점 계수표에 빈 기록을 넣습니다. 커패시터에 저장된 전하가 지연되어 돌아올 때, 케이블을
            움직일 때, 온도가 변할 때의 차이를 분리합니다. 입력 전압의 변화·복원 오차와 잔여 전류가 각각 10
            µV, 0.02 fA를 만족하는지 확인합니다. 평균값만으로는 순간의 한계를 판정할 수 없습니다.
          </li>
          <li>
            전극 주변의 알려진 모사 전하로 거리를 바꿔 봅니다. 오일만 채운 용기와 밀봉 시료를 동일한 자세로
            비교합니다. 이 검사의 목적은 신호가 없었을 때 판독 장치의 한계와 실제 전하량을 구분하는 것입니다.
            발광 여부는 외부광을 끈 별도 시험에서 확인합니다.
          </li>
        </ol>
        <p>
          국내 낱개 표시가를 적용하면{" "}
          <a href="https://www.digikey.kr/ko/products/detail/analog-devices-inc/ADA4530-1ARZ/5726586">
            증폭기 61,118원
          </a>
          과{" "}
          <a href="https://www.digikey.kr/ko/products/detail/texas-instruments/ADS1220IPWR/4307638">
            변환기 13,338원
          </a>
          이 각각 두 개일 때 148,912원입니다. 센서, 전원, 차폐함, 케이블, 교정 장비, 배송은 빠져 있습니다.
          가정에서 흐르는 모양을 고르는 <Link href="/action-plan#budget">5만 원 예산</Link>에는 들어가지
          않습니다. 연구용 계측은 장비를 보유한 시설에서 먼저 검토합니다.
        </p>
        <div className="actions">
          <Link className="btn primary" href="/gallium/relax">
            전하의 위치와 시간비 <Icon name="arrow" />
          </Link>
          <Link className="btn" href="/gallium/glass">
            갈륨과 유리 문헌 비교
          </Link>
        </div>
        <div className="actions">
          {files.map(([k, x]) => (
            <Download key={k} file={"metal-vane-" + k + ".csv"}>
              {x}
            </Download>
          ))}
          {spice.rows.map((x) => (
            <Download key={x.name} file={x.name}>
              {x.key === "coin" ? "한 선" : "두 선"} · {x.c} pF · {x.r} TΩ
            </Download>
          ))}
          <Download file="research.zip">재현 묶음</Download>
        </div>
      </Section>
    </Paper>
  );
}
