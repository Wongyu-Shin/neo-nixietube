import Link from "next/link";
import { Download, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Pupil, Spectrum } from "./Pupil";
import { table, cases, probes, images } from "./model";
import spots from "../flash-spot.json";
export const metadata = { title: "한 섬광에서 눈까지 · 네온의 파장과 동공에 들어오는 광자 수" };
const sections = [
  ["camera", "보고 있는 방향"],
  ["scale", "작은 원 안에서 비교"],
  ["cone", "더 작은 시야"],
  ["sources", "다른 경로와 비교"],
  ["lines", "네온의 색과 파장"],
  ["audit", "광학 검산과 자료"],
];
const f = (x: number, n = 2) => (x !== 0 && Math.abs(x) < 0.001 ? x.toExponential(2) : x.toFixed(n));
const top = table.filter((t) => t.angle === 90 && t.glass === 1 && t.distance === 300);
export default function Page() {
  return (
    <Paper
      index="02 V  /  LIGHT AT THE EYE"
      title="4천만 개의 광자 중 얼마나 눈에 들어올까"
      summary="네온이 주황빛을 내도 그 빛이 한곳에 모이지 않으면 알아보기 어렵습니다. 방울이 가리는 빛과 반사하는 빛을 각각 계산하고, 관찰 방향과 거리를 바꿔 봅니다."
      sections={sections}
    >
      <Section n="01 / 06" id="camera" title="방울 뒤에 생긴 빛을 찾아보세요">
        <p>
          <Link href="/gallium/pulse">전자 하나에서 시작해 320 µs 동안 자란 경로</Link>를 골랐습니다. 이때
          네온의 3p 준위가 직접 들뜬 횟수는 43,272,281번입니다. 매번 빛 한 알이 나왔다고 두고, 방출 위치마다
          관찰자 쪽으로 가는 양을 계산합니다. 아래 그림에서 밝기는 눈에 들어오는 양을 구별하기 위해
          키웠습니다.
        </p>
        <Pupil />
        <p>
          30 cm에서 바로 내려다보고 지름 7 mm를 열면 전체 약 1,545개 중 288개는 금속에 한 번 반사됩니다. 관찰
          각도를 20°로 낮추고 옆에서 보면 19개 정도만 남습니다. 위쪽 창의 테두리가 시야를 가리기 때문입니다.
          창이 없을 때와 비교해 보세요.
        </p>
      </Section>
      <Section n="02 / 06" id="scale" title="빛을 받은 총량과 한 점의 밝기는 다릅니다">
        <p>
          각도 1도를 60등분한 단위가 1분각입니다. 지름 10분각은 30 cm 앞에서 약 0.87 mm입니다. 물체가
          가까울수록 받아들이는 빛은 늘지만 같은 각도 안에 들어오는 면적은 줄어듭니다.
        </p>
        <Grid
          heads={["위에서 본 거리", "모든 광자", "510 nm 환산 전체", "가장 밝은 10분각"]}
          rows={table
            .filter((z) => z.name === "pulse-one0" && z.angle === 90 && z.glass)
            .map((z) => [z.distance / 10 + " cm", f(z.photons, 0), f(z.rod), f(z.best_rod)])}
        />
        <p>
          사람 눈의 간상세포는 매우 어두운 환경에서 특히 중요한 역할을 합니다. 주황과 빨강에는 상대적으로 덜
          민감합니다.{" "}
          <a href="https://cie.co.at/datatable/cie-spectral-luminous-efficiency-scotopic-vision">
            CIE 암소시 감도 곡선
          </a>
          으로 파장마다 에너지에 가중치를 주고, 510 nm 빛 한 알의 가중 에너지로 나눴습니다. 실제 도착한 광자
          수와 이 환산값은 단위의 기준이 다릅니다.
        </p>
        <p>
          <a href="https://pubmed.ncbi.nlm.nih.gov/19873316/">Hecht 등의 실험</a>에서 어둠에 적응한 관찰자의
          눈 앞에 도달한 빛은 검출 한계에서 54~148개였습니다.{" "}
          <a href="https://www.cns.nyu.edu/~tony/vns/readings/hecht-shlaer-pirenne-1942.pdf#page=9">
            510 nm, 1 ms, 지름 10분각, 중심에서 벗어난 시야
          </a>
          처럼 잘 보이게 골라 놓은 조건입니다. 우리 기준 경로는 30 cm에서 가장 밝은 10분각도 4.33개
          상당입니다.
        </p>
        <p className={s.status}>
          54개를 희망적인 비교선으로 써도 약 12.5배가 더 필요합니다. 적응 상태와 시야, 파장 분포, 발광 시간
          모두 달라 보일 확률을 이 수로 정할 수 없습니다. 주변 조명이 있는 실내의 검증 기준은 더 따로 정해야
          합니다.
        </p>
      </Section>
      <Section n="03 / 06" id="cone" title="한 점을 정면으로 볼 때는 얼마나 모일까">
        <p>
          <a href="https://pubmed.ncbi.nlm.nih.gov/21270115/">Koenig와 Hofer의 원추세포 실험</a>은 어둠에
          적응한 5명을 대상으로 시야 중심에 550 nm 빛을 34 ms 동안 비췄습니다. 중심 밝기의 절반이 되는 두 점
          사이가 1분각이었습니다. 보고된 각막 앞 검출 한계는 203 ± 38개입니다.
        </p>
        <p>
          다시 계산한 1분각은 30 cm 앞에서 0.087 mm입니다. 지름 1분각의 원 안에 들어온 양과, 중심 가중치가
          1이고 반치폭이 1분각인 가우스 함수로 더한 양을 비교합니다. 각각 가장 큰 위치를 따로 찾습니다. 장면의
          초점 번짐이나 실험에서 광자 수를 셌던 절차는 재현하지 않았습니다.
        </p>
        <Grid
          heads={["30 cm 위 · 7 mm", "10분각 원", "1분각 원", "가우스 가중합"]}
          rows={spots
            .filter((t) => t.aperture > 0)
            .map((z) => [
              cases[z.name],
              f(top.find((a) => a.name === z.name)!.best_cone, 2),
              f(z.disc, 3),
              f(z.gaussian, 3),
            ])}
        />
        <p>
          이 표는 모두 밝은 곳의 표준 시감도에 따라 550 nm로 환산한 값입니다. 첫 경로의 1분각 원에서는 한
          알에도 못 미칩니다. 분수는 같은 경로를 여러 번 보았을 때의 기댓값입니다. 0.2 mm 크기의 발광 격자를
          균일한 광원으로 둔 계산이므로 그 안에 더 작은 점이 있는지는 알 수 없습니다.
        </p>
      </Section>
      <Section n="04 / 06" id="sources" title="다른 출발에서도 같은가">
        <p>
          네온 압력과 대전량이 같아도 언제 어디서 첫 전자가 나오는지에 따라 차이가 납니다. 한 면에 많은 전자를
          준 두 비교군은 한 번에 전자 25,600개 상당을 넣었습니다. 양면 결과는{" "}
          <Link href="/gallium/relay">표면 전하의 부호를 반대로 놓은 가설</Link>입니다.
        </p>
        <Grid
          heads={["조건", "도착 광자", "금속 반사분", "최대 10분각 · 510 nm"]}
          rows={top.map((t) => [
            cases[t.name],
            f(t.photons, t.photons < 1 ? 4 : 1),
            f(t.mirror, t.mirror < 1 ? 4 : 1),
            f(t.best_rod, 3),
          ])}
        />
        <p>
          창이 있는 상태로 30 cm 위에서 같은 면적을 적용했습니다. 성공한 사례를 일부러 골랐으므로 실제로
          방울이 한 번 지날 때의 평균과 다릅니다. 직접 광량이 모자라는 상황에서{" "}
          <Link href="/gallium/uv">자외선으로 빠지는 에너지</Link>를 어디까지 되찾을 수 있는지 이어서
          계산합니다.
        </p>
      </Section>
      <Section n="05 / 06" id="lines" title="광자 수가 같아도 색에 따라 보이는 양이 다릅니다">
        <p>
          들뜬 네온이 이웃 원자와 충돌하면 에너지가 비슷한 다른 상태로 옮겨 간 다음 빛을 낼 수 있습니다.{" "}
          <a href="https://pure.tue.nl/ws/portalfiles/portal/3443946/55253.pdf#page=74">Coolen 표 5.1</a>에
          실린 저자의 방향별 충돌 계수 19개와{" "}
          <a href="https://www.nist.gov/pml/atomic-spectra-database">NIST의 중성 네온 방출선</a>을
          결합했습니다. 선을 눌러 한 파장씩 비교할 수 있습니다.
        </p>
        <Spectrum />
        <p>
          여기서 nlm·s는 시간에 걸쳐 더한 빛의 양으로, 10억분의 1 루멘·초입니다. 한 면 첫 경로의 3.78
          nlm·s짜리 섬광이 매초 10회 생겨도 시간 평균 광속은 37.8 nlm입니다. 이 반복 속도와 전하 보충은
          검증되지 않았습니다. 반짝임의 감지와 주변을 밝히는 능력은 따로 평가해야 합니다.
        </p>
        <details>
          <summary>전이 계산과 파장 범위</summary>
          <p>
            각 준위가 빛을 내며 내려가는 비율을 Aᵢ, 다른 준위로 가는 충돌률을 Kᵢⱼ로 둡니다. K는 전이 계수와
            293.15 K의 기체 수밀도를 곱한 값입니다. M = diag(Aᵢ + Σⱼ Kᵢⱼ) − K를 만들고 M B = diag(Aᵢ)를
            풀었습니다. B의 각 행은 처음 상태에서 최종 방출 상태로 갈 확률이고 행의 합은 1입니다. 주어진
            오차만큼 모든 계수를 함께 올리거나 내린 결과는 민감도 비교에 씁니다.
          </p>
          <p>
            파장 범위는 540.06~808.25 nm입니다. 광자 수와 방사에너지 합에는 근적외선 808.25 nm 한 선도
            들어갑니다. 기준 섬광에서 약 0.0035 pJ입니다. 들뜬 상태가 빛 없이 사라지는 과정과 높은 준위에서
            추가로 들어오는 빛, 기체 안에서 이 선들의 재흡수는 이 표에 포함하지 않았습니다.
          </p>
        </details>
      </Section>
      <Section n="06 / 06" id="audit" title="광선이 창과 방울을 통과하는 방법">
        <p>
          네온의 각 위치에서 빛이 모든 방향으로 균일하게 나간다고 가정했습니다. 관찰자에서 거꾸로 광선을 쏴
          선택한 방향으로 오는 빛을 더합니다. 굴절률 1.5255인 평행한 창의 두 면에서 굴절과 반사 손실을
          계산했습니다. 방울에는 3 nm 산화막을 둔 <Link href="/gallium/optics">금속 반사 모형</Link>을 한 번
          적용합니다. 창의 다중 반사와 아래쪽 벽에서 되돌아오는 빛은 제외했습니다.
        </p>
        <Grid
          heads={["계산 간격", "입구 표본", "광자 수", "가장 밝은 10분각 · 510 nm"]}
          rows={probes
            .filter((z) => z.angle === 90 && z.glass)
            .map((z) => [
              z.pitch + " mm",
              z.aperture ? "원판 7점" : "중심 1점",
              f(z.photons, 1),
              f(z.best_rod, 3),
            ])}
        />
        <p>
          입구 중심에서 받은 단위 면적당 양을 원판 전체에 곱한 뒤, 중심에 1/4, 반지름의 √(2/3) 지점 여섯 곳에
          각각 1/8을 준 결과와 비교했습니다. 창 없이 가려진 부분을 복원한 직접광과 모든 발광 격자를 점으로 본
          합의 차이는 최대 2.83%입니다. {images.length}장 지도의 밝기 압축으로 인한 화소별 절대 오차 합은 원래
          합의 최대 0.71%입니다.
        </p>
        <p>
          1분각은 전체 44 × 40 mm 영역을 0.02 mm 간격으로 먼저 조사하고 가장 밝은 위치 부근 4 × 4 mm를 0.01
          mm로 다시 쪼갰습니다. 같은 간격으로 화면을 나눠 계산한 값이 이어지는지도 검사했습니다.
        </p>
        <p>
          <Download file="metal-flash.csv">위치별 입사량 CSV</Download>
          {" · "}
          <Download file="metal-flash-control.csv">간격과 입구 검산 CSV</Download>
          {" · "}
          <Download file="metal-flash-spot.csv">1분각 검산 CSV</Download>
          {" · "}
          <Download file="metal-flash-lines.csv">파장별 세기 CSV</Download>
          {" · "}
          <Download file="metal-flash-light.csv">충돌 민감도 CSV</Download>
        </p>
      </Section>
    </Paper>
  );
}
