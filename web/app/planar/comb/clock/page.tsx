import Link from "next/link";
import { Grid, Paper, Section, Download } from "../../../lab/ui";
import clock from "../../comb-clock.json";
import history from "../../comb-repeat.json";
import s from "../../../study/study.module.css";
import { fmt, pct } from "../model";
import { sequence, trials } from "./logic";
import { Changed, Timer, Switches } from "./Replay";
export const metadata = { title: "11 V 고정 전원으로 열선을 전환하기" };
const toc = [
  ["memory", "다시 켜는 순간"],
  ["state", "두 번 이상 바꿀 때"],
  ["pulse", "타이머 만들기"],
  ["error", "전원과 오차"],
  ["verify", "결과 검증"],
];
const get = (name: string) => trials.get(name)!;
export default function Page() {
  const simple = sequence(10, "time").rows[2],
    stored = sequence(10, "stored").rows[2];
  return (
    <Paper
      title="꺼지기 직전의 저항을 기억합니다"
      index="01 E.2b   /   SWITCHING HISTORY"
      sections={toc}
      summary="6, 7, 6, 7을 번갈아 켜면 세 번째부터 처음과 다른 문제가 생깁니다. 열마다 시각 하나와 저항 하나를 남겨 두면 단일 가열 전원에서도 예열 길이를 조절할 수 있습니다."
    >
      <Section n="01 / 05" id="memory" title="같은 8 ms를 쉬어도 선의 가운데와 끝은 다르게 식습니다">
        <p>
          <Link href="/planar/comb/drive#transient">이전 계산</Link>은 완전히 식은 열을 처음부터 달궜습니다. 이때는
          바깥에서 저항을 재다가 달아오른 값보다 3.3% 높아지면 연속 가열을 끝내고 유지 전압을 걸었습니다.
        </p>
        <p>
          이제 열선 전원은 11 V에 고정하고 한 번에 켜 두는 시간을 바꿉니다. 24 V 숫자판과 3.8 V 가림판 전원은 그대로
          필요합니다. 11 V는 열선 구동부에 공급하는 전압입니다.
        </p>
        <Changed />
        <p>
          한 가닥 전체의 저항은 길이를 따라 각 구간의 저항을 더한 값입니다. 중앙부가 뜨겁고 양끝이 차가운 선과, 양끝까지
          덜 차갑고 가운데도 덜 뜨거운 선이 같은 값을 보일 수 있습니다. 전자 방출은 온도에 훨씬 민감해 두 경우의 빛이
          달라집니다.
        </p>
        <p>
          계속 켜 둔 열을 잠시 끄고 예열을 다시 시작하는 상황을 계산했습니다. 중앙 부근의 방출이 목표에 도달할 때 저항이
          얼마인지 보관합니다. 꺼진 시간이 표에 없으면 앞뒤 두 값 사이를 직선으로 잇습니다.
        </p>
        <details>
          <summary>표를 만들 때 쓰지 않은 대기 시간으로 확인</summary>
          <Grid
            heads={["꺼진 시간", "예열 종료 저항", "안정까지", "8~108 ms 방출 범위"]}
            rows={[8, 12, 20, 30, 40, 60].map((t) => {
              const a = get("memory" + t);
              return [
                t + " ms",
                fmt(a.threshold, 3) + " Ω",
                fmt(a.ready!) + " ms",
                pct(a.low, 2) + "~" + pct(a.high, 2),
              ];
            })}
          />
          <p>
            대기 시간 표에는 0, 5, 10, 15, 25, 35, 50, 70, 100, 200 ms만 사용했습니다. 위의 여섯 시험값은 모두 표의 점들
            사이에 있습니다. 안정 시점은 108 ms까지 목표의 ±5% 이내이면서 이전 열이 새 열의 1% 이내인 첫 표시 구간의
            가운데입니다.
          </p>
        </details>
      </Section>
      <Section n="02 / 05" id="state" title="세 번째 숫자가 유난히 약해지는 이유">
        <p>
          앞의 표는 해당 열을 오래 켜 둔 뒤 쉬게 한 경우입니다. 첫 번째 7을 잠깐 보여 준 후 6으로 바꾸고 다시 7로
          돌아가면, 7은 처음에 충분히 오래 켜져 있지 않았습니다. 꺼진 시간만 기억하면 이 차이를 놓칩니다.
        </p>
        <p>
          10 ms 간격에서 아래의 세 번째 숫자를 고르세요. 꺼진 시간만 쓸 때 표시 구간의 최소 방출량은 목표의{" "}
          {pct(simple.lo, 2)}입니다. 끄기 직전의 저항까지 쓰면 {pct(stored.lo, 2)}가 됩니다.
        </p>
        <Switches />
        <p>
          처음 6은 오래 켜져 있었고 7은 완전히 차가웠습니다. 7로 바꾸는 순간을 1회로 셌습니다. 판은 첫 8 ms 동안 끄고,
          이후 40 µs마다 표시 구간의 시작·중간·끝에서 구한 방출량을 1 대 4 대 1로 평균했습니다. 이전 열은 같은 구간
          중간의 값으로 비교했습니다.
        </p>
        <Grid
          heads={["숫자 한 개당", "고정 기준", "시간만", "시간과 저항", "밝기 유지"]}
          rows={[10, 16, 20, 40].map((ms) => {
            const a = sequence(ms, "stored");
            return [
              ms + " ms",
              sequence(ms, "plain").count + "/12",
              sequence(ms, "time").count + "/12",
              a.count + "/12",
              pct(a.lit, 0),
            ];
          })}
        />
        <p>
          횟수는 방출량과 잔류 방출 기준을 모두 통과한 전환입니다. 1초마다 마지막 자리를 바꾸는 시계라면 이 8 ms
          공백으로 잃는 시간은 0.8%입니다. 10 ms마다 바꾸는 표시는 공백만 80%여서 밝기 면에서 불리합니다. 한 자리에서
          여러 숫자를 빠르게 번갈아 그려서 동시에 보이게 하는 방식에는 맞지 않습니다.
        </p>
      </Section>
      <Section n="03 / 05" id="pulse" title="열마다 두 수를 저장해 타이머 값으로 바꾸기">
        <p>
          먼저 오래 켠 상태와 예열 직후 상태로 표를 두 개 만듭니다. 직전 저항이 두 기준 사이의 어디에 있는지 구해 그
          비율로 두 표를 섞습니다. 예열 종료 저항과 그 뒤에 더 줄 전압이 함께 달라집니다.
        </p>
        <Timer />
        <details>
          <summary>꺼진 뒤의 시간을 따라가는 두 표</summary>
          <Grid
            heads={["경과 시간", "오래 켰을 때 더할 비율", "예열 직후 더할 비율"]}
            rows={clock.lookup.map((row, i) => [row[0] + " ms", pct(row[3], 3), pct(history.early[i][3], 3)])}
          />
          <p>
            0 ms와 200 ms의 값을 범위 밖의 경계로 고정합니다. 저항이 표를 벗어나면 가까운 쪽의 값을 쓰는 계산입니다.
            실제 이상 저항이나 단선에서는 전원을 차단하는 별도 검사가 우선합니다. 처음 켜는 열에는 3.3%를 사용했습니다.
          </p>
        </details>
        <h3>한 주기 안의 네 구간</h3>
        <p>
          연속 가열을 끊은 뒤 필요한 전압의 실효값은 7.763 V에 [1 + 추가 비율 × exp(−경과 시간 / 30 ms)]를 곱한
          값입니다. 여기서는 바깥 구동 저항과 꺼진 다른 열을 통해 돌아가는 경로까지 포함합니다. 그래서 단자에서 잰{" "}
          <Link href="/planar/comb/drive#transient">7.754 V</Link>와 조금 다릅니다.
        </p>
        <p>
          정해진 전력에 맞추려면 켠 시간의 비율을 (필요한 실효 전압 / 실제 공급 전압)²으로 두면 됩니다. 40,000 ns에 이
          비율을 곱하고, 전압이 150 ns 동안 직선으로 오르고 내릴 때 모자란 열을 보충하도록 50 ns를 더합니다. 표시 구간은
          18,000 ns로 고정하고 나머지 시간을 양쪽에 나눕니다.
        </p>
        <p>
          125 MHz 타이머의 한 칸은 8 ns입니다. 0에서 2,500까지 세고 다시 내려오면 40 µs가 됩니다. 비교값 한 칸을 바꾸면
          양쪽 경계가 8 ns씩 옮겨 가열 폭이 16 ns 바뀝니다. 이 계산에서는 폭을 21,488 ns까지 허용해 최소 256 ns를 양쪽에
          남깁니다.
        </p>
        <p>
          <a href="https://www.raspberrypi.com/documentation/pico-sdk/hardware.html#hardware_pwm">RP2040 PWM 설명서</a>
          의 올림·내림 계수와 비교값 갱신 시점을 참고한 시간 배치입니다. 새 비교값은 카운터가 0에 도달하는 시점에 맞춰
          적용하고, 가열 신호를 중심으로 보면 주기 경계에서 폭이 달라질 수 있습니다. 아래 검사는 같은 폭을 한 주기
          유지한 경우입니다. 실제 출력 핀과 구동기 지연은 계측해야 합니다.
        </p>
        <Grid
          heads={["검사한 가열 폭", "양쪽 공백 각각", "표시 중 판 전압", "발광 가능 시 양끝 차이 최대"]}
          rows={clock.check.map((x) => [
            fmt(x.span * 0.001, 3) + " µs",
            x.dead + " ns",
            fmt(x.vRow, 4) + " V",
            fmt(x.skew * 1000, 3) + " mV",
          ])}
        />
        <div className={s.rel}>
          <Download file="p10-comb-clock.cir">가장 긴 펄스의 ngspice 회로</Download>
          <Link href="/planar/comb/drive#timing">공백이 없을 때의 파형</Link>
        </div>
      </Section>

      <Section n="04 / 05" id="error" title="시간만 정확해도 전원 오차는 남습니다">
        <p>
          같은 폭에서 공급 전압이 1% 올라가면 전력은 약 2% 올라갑니다. 온도에 민감한 전자 방출은 더 크게 달라집니다. 이
          시험은 10 ms 간격과 두 값의 기억을 고정하고, 측정 오차를 하나씩 바꿉니다.
        </p>
        <Switches fault />
        <p>
          전원이 1% 높아진 사실을 모르면 {sequence(10, "stored", "vhi").count}회만 통과합니다. 각 주기에서 실제 전압을
          알고 시간을 계산하면 {sequence(10, "stored", "senseHi").count}회 통과합니다. 양끝이 320 K인 경우에는 출고할
          때처럼 온도가 낮다고 보고 예열을 계속하면 한 번도 통과하지 못했습니다.
        </p>
        <p>
          기체와 열을 주고받는 정도가 커지면 가열 폭에 여유가 필요합니다. 열교환 계수가 10% 높을 때는 일정한 전압으로
          오래 켜기에 필요한 값을 다시 구해도 12회 중 {sequence(10, "stored", "loss").count}회만 통과합니다. 이 차이는
          보정만으로 해결할 수 있는 범위와 구동부를 바꿔야 하는 범위를 가르는 시험 항목입니다.
        </p>
      </Section>
      <Section n="05 / 05" id="verify" title="계산을 재현하고 실물에서 틀릴 수 있는 곳을 찾기">
        <p>
          각 열선은 길이를 220등분했습니다. 전류가 온도에 따라 변하도록 매 구간에서 열용량, 금속 저항, 기체로 빠져나가는
          열을 다시 구했습니다. 번갈아 쓰는 두 열의 온도 이력을 보존합니다. 한 쌍의 두 선이 같은 성질이라는 조건이며,{" "}
          <Link href="/planar/comb/drive#unequal">좌우에 차이가 있을 때</Link>는 별도의 검사가 필요합니다.
        </p>
        <Grid
          heads={["검사 항목", "기본 계산", "길이와 시간 간격 절반"]}
          rows={[
            ["완전히 식었다가 전환", fmt(get("fixed").ready!) + " ms", fmt(get("fine").ready!) + " ms"],
            ["8 ms 쉬었다가 다시 전환", fmt(get("memory8").ready!) + " ms", fmt(get("memoryFine").ready!) + " ms"],
            ["10 ms 간격 12회 중 통과", sequence(10, "stored").count, sequence(10, "stored", "base", 2).count],
            [
              "그중 가장 낮은 방출량",
              pct(sequence(10, "stored").min, 2),
              pct(sequence(10, "stored", "base", 2).min, 2),
            ],
          ]}
        />
        <p>
          시간 간격을 줄인 시험에서는 가열과 표시 안의 열 계산을 둘로 쪼갰습니다. 제어 주기는 그대로입니다. 다른 열을
          쉬게 하는 동안의 냉각은 반 주기씩 계산했습니다. 전기 회로에 넣은 열선 저항은 해당 순간의 고정값으로 놓고, 열
          계산에서는 저항을 계속 갱신했습니다.
        </p>
        <p>
          아직 측정해야 할 값은 실제 구동기에서 저항을 읽는 정밀도, 두 가닥의 방출 차이, 여러 번 가열한 뒤의 발광과 냉각
          곡선입니다. 물리 시험 전에는 시간을 맞추는 프로그램의 가설로 사용합니다. 이상 전류 검출과 시간 초과 차단은
          소프트웨어가 멈춰 있어도 동작해야 합니다.
        </p>
        <details>
          <summary>CSV 열의 의미와 실행 순서</summary>
          <p>
            sim/wire_clock.py는 표 두 개에 쓰는 꺼진 시간별 기초 계산과 한 번의 전환을 다룹니다. read_mid_ms는 각 주기의
            가운데, allowed_source는 예열 중 0으로 표기한 새 열의 방출량입니다. previous_source는 이전 열의 방출,
            pulse_ns는 폭, driver_ohm은 회로 포함 시작 저항, endstep_K는 주기 끝의 최고 온도입니다.
          </p>
          <p>
            sim/wire_repeat.py는 12회씩 이어지는 입력을 풉니다. step이 순번, ms는 전환 간격, start는 시작 저항, hold는
            더할 비율, off는 예열 종료 시각, stable은 안정 시점입니다. 안정 구간이 없으면 빈칸입니다. lo와 hi는 8 ms
            이후의 최솟값과 최댓값, ghost는 이전 열의 가장 큰 상대 방출입니다. power는 가열 회로가 전원에서 가져간 평균
            전력입니다.
          </p>
        </details>
        <div className={s.rel}>
          <Download file="p10-comb-clock.csv">전환 22종 · 주기별 CSV</Download>
          <Download file="p10-comb-repeat.csv">연속 전환 {history.rows.length}회 CSV</Download>
          <Link href="/planar/comb">두 행 표시판</Link>
          <Link href="/planar/comb/bench">제작 전 확인할 값 →</Link>
        </div>
      </Section>
    </Paper>
  );
}
