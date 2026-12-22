import Link from "next/link";
import { Download, Figure, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import Assembly from "../../study/Assembly";
import Profiles from "./Profiles";
import summary from "../bridge.json";

export const metadata = { title: "두 장의 유리로 만든 관찰창 · 액체 금속의 단면과 힘" };
const sections = [
  ["shutter", "첫 자리를 감추는 창"],
  ["viewer", "모양과 반사광 비교"],
  ["shape", "접촉 면적과 힘"],
  ["plan", "분해도와 인쇄 도안"],
  ["equation", "계산을 검산하는 법"],
  ["test", "이동 중 확인할 것"],
];
const files = [
  ["step", "조립 형상 STEP"],
  ["-parts.csv", "부품 치수"],
  ["-fit.csv", "겹침 검사"],
];
export default function Page() {
  return (
    <Paper
      index="02 N  /  LIQUID BRIDGE"
      title="유리 사이를 잇는 방울"
      summary="은빛 방울의 첫 자리는 가리고 가운데 길에서 움직임을 봅니다. 위아래 판을 모두 만지는 경우와 아래쪽만 만지는 경우를 같은 크기의 창에 놓습니다."
      sections={sections}
    >
      <Section id="shutter" n="01 / 06" title="경로가 깨끗할 때만 성립하는 설계">
        <figure className={s.heroPic}>
          <Figure name="bridge-front-3" alt="양끝을 가린 둥근 직사각 관찰창과 중앙 눈금, 방울 한 개" />
          <figcaption>
            가로 45 mm, 세로 35 mm의 관찰용 지그입니다. 검은 판을 들어내면 처음 놓인 곳과 멈춘 곳의 자국도 볼
            수 있습니다.
          </figcaption>
        </figure>
        <p>
          <Link href="/gallium/oxide#timing">두 유리 사이에서 진행한 2026년 실험</Link>에서는 처음 금속을 놓은
          자리에만 흔적이 남는 조건이 있었습니다. 이 관찰이 다른 합금에서도 반복된다면, 눈에 띄는 자리를
          물체의 양끝에 두고 중앙을 길게 보이게 할 수 있습니다. 왕복할수록 가운데가 더러워지면 이 설계는
          의미가 없습니다.
        </p>
        <p>
          여기서는 두 판을 잇는 액체 방울을 다룹니다. 이를 <b>액체 다리</b>라고 합니다. 위가 평평해지면 평면
          거울처럼 긴 조명이 비치고, 옆은 계속 휘어 있어 반사가 빨리 움직입니다. 가정용 외관을 고를 때는 방전
          여부와 분리해서 볼 수 있는 차이입니다.
        </p>
      </Section>
      <Section id="viewer" n="02 / 06" title="윗판을 들어 올리면 광택이 달라집니다">
        <Assembly kind="bridge" />
        <p>
          분해해 간격재와 창을 구별한 뒤 관찰창을 열고 방울을 양끝까지 이동해 보세요. 3D에서 위치는 손으로
          정합니다. 2.0~3.6 mm의 17개 정지 단면과 9 mm에서 떨어진 경우를 불러옵니다. 이동 속도와 막이 찢어지는
          과정은 계산에 없습니다.
        </p>
        <div className={s.panes}>
          <figure className={s.heroPic}>
            <Figure name="bridge-macro-3" alt="3 mm 간격에서 넓고 평평한 윗면" />
            <figcaption>3 mm · 위쪽 유리에 붙은 넓은 반사면</figcaption>
          </figure>
          <figure className={s.heroPic}>
            <Figure name="bridge-macro-9" alt="9 mm 간격에서 돔처럼 휘어진 꼭대기" />
            <figcaption>9 mm · 휘어진 표면 전체에 비친 주변</figcaption>
          </figure>
        </div>
        <p>
          같은 시점과 조명으로 광선을 추적했습니다. 유리의 굴절률은 1.5255, 계산한 액체 표면에{" "}
          <Link href="/gallium#model">갈륨·인듐 계열의 광학 물성</Link>을 대입했습니다. 금속이 유리에 바로
          닿는 평면에서는 빛이 공기를 거치지 않고 유리에서 금속으로 들어갑니다. 실제 합금의 색과 표면 거칠기를
          교정하려면 같은 조성과 산화 이력의 반사율이 필요합니다.
        </p>
      </Section>
      <Section id="shape" n="03 / 06" title="접촉면이 커져도 두 배가 되지는 않습니다">
        <p>
          같은 금속 0.50 g을 유리 한 장에 두면 바닥에 닿는 넓이가 약 20.95 mm²입니다. 중간 접촉각을 두 면에
          적용해 3 mm 간격으로 좁히면 아래 21.41, 위 16.30 mm²입니다. 중력이 방울을 아래로 당겨 두 면이
          다릅니다. 면적의 합만큼 전하가 생긴다고 가정하지 않습니다.
        </p>
        <Profiles />
        <p>
          접촉각은 유리와 액체 경계에서 액체 안쪽으로 재는 각입니다. 처음 닿을 때와 떨어질 때의 값 사이에서
          변할 수 있습니다.{" "}
          <a href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
            Liu·Sen·Kim의 갈린스탄 자료
          </a>
          에서 소다석회 유리의 전진·후퇴각은 146.8°와 121.5°, 비정질 불소수지 AF는 161.2°와 144.4°입니다.
          산소가 매우 적은 질소에서 얻은 값입니다. 중간각은 단순 평균이며 실제 평형각은 확인되지 않았습니다.
        </p>
      </Section>
      <Section id="plan" n="04 / 06" title="두께가 다른 간격재만 교체합니다">
        <figure className={s.heroPic}>
          <Figure name="bridge-open-3" alt="받침, 유리, 중앙 간격재, 윗판과 탈착식 가림판의 분해 배열" />
          <figcaption>
            유리 두 장의 외곽은 각각 39 × 29 mm, 두께 1 mm입니다. 액체를 담는 빈 곳은 약 35 × 25 mm입니다.
          </figcaption>
        </figure>
        <Grid
          heads={["관찰하려는 것", "치수와 배치", "쓰임"]}
          rows={[
            ["양끝", "방울 중심 x = −12와 +12 mm", "출발점과 도착점의 자국을 창 밖으로 보냄"],
            ["가운데 길", "16.4 × 10.4 mm, 모서리 반경 2.4 mm", "상단 가림판을 떼면 전체 경로를 촬영 가능"],
            [
              "숨길 수 있는 폭",
              "정면 기준 끝 중심에서 안쪽 3.8 mm",
              "반지름 약 3.07 mm인 3 mm 모델에서 여유 약 0.73 mm, 비스듬히 보면 달라짐",
            ],
            ["안쪽 표면", "3 mm와 9 mm 두 간격", "한쪽과 양쪽 접촉을 구별하고 자국 위치를 비교"],
          ]}
        />
        <p>
          집에서 확인할 부분은 크기와 시야입니다. <Link href="/gallium/oxide#measure">사진 비교 도구</Link>와
          함께 종이 도안을 100%로 출력해 얇은 투명판 바깥에 올리고, 반짝이는 필름 조각을 움직여 보세요.
          출력물의 눈금은 조립 공차까지 보증하지 않습니다.
        </p>
        <p>
          <Download file="metal-bridge.svg">A4 관찰창과 위치 기준</Download>
        </p>
        {[3, 9].map((gap) => (
          <div key={gap}>
            <h3>{gap} mm 간격 · 열 부품</h3>
            <div className={s.toolbar}>
              {files.map(([name, title]) => (
                <Download
                  key={name}
                  file={"metal-bridge" + (gap === 9 ? "-free" : "") + (name === "step" ? "." : "") + name}
                >
                  {title}
                </Download>
              ))}
            </div>
          </div>
        ))}
        <p>
          두 형상에서 STEP 파일을 다시 읽어 각 45개 부품 쌍의 체적 겹침을 확인했습니다. 평면이 맞닿는 이상적인
          치수입니다. 끼워 맞춤 여유, 고정구, 기밀 접합선, 누설과 내압을 설계하지 않은 관찰용 모델입니다. 낮은
          내부 압력을 버틸 수 있다는 뜻이 아니며 금속을 넣거나 감압하는 용도로 사용하지 않습니다.
        </p>
      </Section>
      <Section id="equation" n="05 / 06" title="두 가지 방법으로 같은 힘을 구합니다">
        <p>
          정지한 액체에서 표면장력과 안팎의 압력 차이가 만드는 곡률을 영·라플라스 식으로 풉니다. 수평한 두 판
          가운데에서 좌우 회전 대칭이라고 가정했습니다. 아래부터 높이 z에 있는 반경을 r, 옆면 접선이 수평선과
          이루는 각을 α라 합니다.
        </p>
        <details>
          <summary>경계조건과 힘의 단위 확인</summary>
          <p>
            dr/dz = cot α, dα/dz = (Δp₀ − ρgz) / (σ sin α) − 1/r, dV/dz = πr²입니다. 아래 α는 180°에서 아래
            접촉각을 뺀 값이고 위 α는 위 접촉각입니다. V가 질량을 밀도로 나눈 77.64 mm³가 되도록 바닥의 압력
            차이 Δp₀를 함께 풉니다. 표면장력 σ는 0.5346 N/m, 밀도 ρ는 6,440 kg/m³를 가정합니다.
          </p>
          <p>
            윗판에 가하는 힘은 압력차 × 접촉 넓이에서 σ × 접촉 둘레 × sin α를 뺀 값입니다. 따로 계산한 에너지
            U는 σ에 옆면 넓이에서 각 접촉면 넓이와 각도 코사인의 곱을 각각 뺀 값을 곱하고 무게중심의 중력
            위치에너지를 더합니다. 틈을 ±0.001 mm 바꿔 −dU/dh와 비교했습니다.
          </p>
          <p>
            8개 각도 조합과 17개 간격에서 힘 검산 차이는 최대 {summary.force_error.toExponential(2)} mN, 분할
            단면의 힘 평형 오차 {summary.load_error.toExponential(2)} mN, 부피 오차{" "}
            {summary.volume_error.toExponential(2)} mm³입니다. 같은 물리 가정을 공유한 계산이므로 실제
            합금과의 오차는 별도입니다.
          </p>
        </details>
        <p>
          <Download file="metal-bridge.csv">136개 형상과 힘 CSV</Download>
        </p>
        <p>
          <a href="https://gibbs.ccny.cuny.edu/publications/shattuck/pdf/Langmuir39%2813149%292023.pdf">
            접촉각 이력과 액체 다리 실험
          </a>
          처럼 두 판의 거리를 바꾸는 방향에 따라 힘이 달라질 수 있습니다.{" "}
          <a href="https://www.sciencedirect.com/science/article/pii/S0921883126000397">모세관력 모델 연구</a>
          도 참고할 수 있습니다. 이 계산은 옆면이 불룩한 해 한 종류만 따릅니다. 유리에 고정되는 경계, 고체
          같은 산화막, 분리와 파단, 기울인 상태, 그 해가 안정한지는 포함하지 않았습니다.
        </p>
      </Section>
      <Section id="test" n="06 / 06" title="정말로 한 방울이 두 면을 대전시킬까">
        <p>
          양면이라면 먼저 같은 경로에서 윗면에도 접촉이 있었는지 확인합니다. 같은 유리에 같은 부호가 남으면
          방울에는 합계의 반대 전하가 남습니다. 위아래에 반대 부호가 남으면 방울이 중성이어도 유리 사이에 강한
          전기장이 생길 수 있습니다. 서로 다른 표면을 고르는 일만으로 부호가 보장되지는 않습니다.
        </p>
        <p>
          <Link href="/gallium/facing">전하의 총량을 맞춘 채 배치만 바꾸는 비교</Link>에서 이 차이를 볼 수
          있습니다. 첫 이동 뒤 둘 중 하나라도 금속과 이어지거나 왕복 전에 방울이 멈춘다면, 그 계산의 입력
          조건은 아직 성립하지 않습니다.
        </p>
      </Section>
    </Paper>
  );
}
