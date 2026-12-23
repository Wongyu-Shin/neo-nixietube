import Link from "next/link";
import { Paper, Section, Grid } from "../../../lab/ui";
import { Route, Plate, Eq, Files, refs } from "../Family";
import { Download } from "../../../lab/ui";
import s from "../cups.module.css";

export const metadata = { title: "근거를 찾고 계산을 다시 실행하기" };
export default function Page() {
  return (
    <Paper
      index="03 / TWO CUPS · REPRODUCE"
      title="근거를 찾고 계산을 다시 실행하기"
      summary="같은 표면을 실제로 관찰한 자료, 다른 재료에서 가져온 측정 원리, 이 장치를 위해 새로 계산한 값을 구별합니다. 전압 파일 하나부터 전체 모의시험까지 다시 확인할 수 있습니다."
      sections={[
        ["source", "원 자료"],
        ["papers", "관련 분야"],
        ["codes", "바로 대조할 자료"],
        ["rebuild", "처음부터 계산"],
        ["light", "렌더링"],
      ]}
    >
      <Section id="source" n="01 / 05" title="이 실험에서 직접 얻고 싶은 값은 아직 비어 있습니다">
        <Plate
          shot="centre"
          alt="박리 영상에서 잰 윤곽을 유리판 위에 놓고 실제 치수의 두 관 사이에서 본 모습"
        >
          방울과 유리의 간격은 공개 박리 영상 ②에서 얻은 값입니다. 두 관은 그 모양을 측정하기 위해 새로 설계한
          기구입니다.
        </Plate>
        <p>
          <a href={refs.peel}>Jung 등의 2025년 연구</a>에서 유리와 갈륨·인듐 합금의 산화막이 떨어지는 장면을
          확인할 수 있습니다. <Link href="/gallium/peel/audit">영상 파일과 눈금 검증</Link>을 거쳐 두 번째
          영상에서 276번 화면을 골랐습니다. 여기서 가져온 것은 폭, 높이, 간격입니다. 위와 아래의 전하량은
          이전과 이후를 따로 재야 합니다.
        </p>
        <p>
          갈륨 합금이 수은보다 유리에서 덜 대전되는지 비교하려면 같은 유리의 세척 상태, 기체, 습도, 온도와
          실제 분리 면적 및 경과 시간을 맞춘 자료가 필요합니다.{" "}
          <Link href="/gallium/glass">현재 비교 가능한 문헌과 제작자 사례</Link>에서는 이 조건이 모두 맞는
          전하량 쌍을 확인하지 못했습니다. 수은을 집에서 대조군으로 쓰지 않습니다.
        </p>
        <p>
          대신 한 합금 안에서 먼저 원인을 가릅니다. 금속이 묻은 채로 남았는지, 깨끗하게 분리됐는지, 분리된
          영역의 양전하와 음전하가 상쇄됐는지, 측정 전에 사라졌는지를 순서대로 검사합니다. 각 항목에 대한
          시험이 다릅니다.
        </p>
        <Route here="audit" />
      </Section>
      <Section id="papers" n="02 / 05" title="다른 분야에서 어떤 부분을 가져왔나">
        <Grid
          heads={["근거", "가져온 부분", "여기에 그대로 쓸 수 없는 값"]}
          rows={[
            [
              <a key="a" href={refs.faraday}>
                고체·액체의 패러데이 컵
              </a>,
              "통 안에 놓은 물체의 전하를 간접 계측하고 입구의 영향을 따로 계산",
              "다른 통의 누설률",
            ],
            [
              <a key="b" href={refs.reciprocity}>
                He의 Shockley–Ramo 정리 해설
              </a>,
              "특정 전극만 단위 전위에 놓고 유도 신호 계산",
              "절연체나 도체가 움직일 때 변하는 배치",
            ],
            [
              <a key="c" href={refs.beam}>
                입자 빔의 비접촉 검출
              </a>,
              "열린 전극을 지나가는 전하와 위치를 함께 분석",
              "빔의 속도와 대역폭",
            ],
            [
              <a key="d" href={refs.paired}>
                동일 재료끼리의 반복 접촉
              </a>,
              "접촉 순서와 전하 초기화가 영향을 주므로 개별 시편의 이력을 기록",
              "실리콘 고무의 대전 순서",
            ],
            [
              <a key="e" href={refs.collection}>
                입상 재료의 패러데이 컵 측정
              </a>,
              "시료 전체의 합과 구성 요소의 분포를 구분",
              "가루의 전하 분포",
            ],
            [
              <a key="f" href={refs.slide}>
                2026년 액체와 얼린 방울의 미끄럼
              </a>,
              "미끄러지는 접촉선에서 여러 전하 전달 경로를 나누어 검토",
              "물이나 다른 극성 액체의 기전을 금속에 대입",
            ],
            [
              <a key="g" href={refs.home}>
                Rob Ruark의 전류계 제작 기록
              </a>,
              "절연 표면과 실제 증폭기 취급",
              "이 장치 조립 후의 누설과 잡음",
            ],
          ]}
        />
        <p>
          여기에 추가한 제안은 양쪽 관을 대칭으로 쓰고, 접촉 전·분리 후에 역방향으로 시편을 옮기고, 서로 다른
          위치의 영향과 오염을 따로 계산하는 조합입니다. <Link href="/gallium/cups/guard">가중치 증명</Link>과{" "}
          <Link href="/gallium/cups/limits">전하가 가려지는 반례</Link>는 이 기구의 가정과 치수에서 얻은
          결과입니다. 같은 조합의 선행 특허 유무나 실물 재현성은 별개입니다.
        </p>
      </Section>
      <Section id="codes" n="03 / 05" title="파일을 받으면 어느 숫자부터 확인할까">
        <div className="actions">
          <Download file="research.zip">연구 코드와 계산표 ZIP</Download>
          <Link className="btn" href="/gallium/cups#rig">
            조립 입체와 절단 부품 GLB
          </Link>
        </div>
        <p>
          압축을 푼 폴더 안에서 <code>REPRODUCE.md</code>의 Python 환경을 준비합니다. 다음은 이미 계산된
          전기장 표를 읽는 명령입니다. <code>leg-out</code> 한 파일의 결과와, 두 파일의 정지 평균 합을 따로
          봅니다.
        </p>
        <Eq>python -m sim.cup_inverse web/public/lab/metal-cups-leg-out.csv --error-fc 17</Eq>
        <pre className={s.command}>{`from sim.cup_cycle import pair
from sim.cup_shape import LAB
files = [LAB / f"metal-cups-leg-{n}.csv" for n in ("in", "out")]
run = pair(files)
print(run["verdict"]["estimate"])
print(run["verdict"]["low"], run["verdict"]["high"])`}</pre>
        <p>
          정지 평균 합이 유리 +232.9 fC 부근, 금속 −232.4 fC 부근인지 확인합니다. 이것은 ±230 fC를 넣은 모의
          입력입니다. 같은 두 파일로 49곳의 파형에 맞는 배치까지 확인하려면 다음을 실행하세요.
        </p>
        <pre className={s.command}>{`from sim.cup_inverse import read, invert
for c in (0, 1):
    print(invert(read(c), run["delta"][:, c], 51, (800, 50, 200)))`}</pre>
        <p>
          계산표의 <code>required</code>는 주어진 배경 한도에서 자료를 설명하는 데 필요한 최소 오차입니다.{" "}
          <code>low, high</code>는 시편 전하의 양 끝, <code>pos, neg</code>는 시편과 막대 첫 5 mm 미만을 합친
          곳에 반드시 있어야 할 양전하와 음전하 크기의 하한입니다. 조건이 맞지 않으면 최소 오차만 반환합니다.
        </p>
        <Files
          rows={[
            ["leg-in", "첫 기록"],
            ["leg-out", "둘째 기록"],
            ["intervals", "최적화 기준값"],
            ["leg-moving", "홀더의 전압 변화"],
            ["leg-stained", "오염 변화"],
            ["leg-loss", "빠른 소실"],
          ]}
        />
      </Section>
      <Section id="rebuild" n="04 / 05" title="전기장과 회로를 처음부터 다시 만들기">
        <p>
          작업 중인 결과를 덮어쓰지 않도록 별도 복사본에서 실행합니다.{" "}
          <code>web/app/gallium/peel/shapes.json</code>에 저장한 윤곽을 이용합니다. 원영상을 다시 읽으려면
          먼저 <Link href="/gallium/peel/audit">박리 재현 절차</Link>를 따릅니다.
        </p>
        <Eq>
          python scripts/rebuild.py work cups --jobs 4<br />
          python -m pytest tests/sim/test_cups.py -q
        </Eq>
        <p>
          ngspice를 설치했다면 첫 줄에 <code>--spice /경로/ngspice</code>를 더합니다. 기본 2 × 878가지 단면을
          새로 만들고, 정지 위치의 추가 변화와 전기장 지도도 풉니다. <code>work/cups/socket</code>은 강철
          홀더를 둔 모형, <code>bare</code>는 절연 막대를 길게 둔 모형입니다. 계산 중간 파일이 남았다면 아래
          명령으로 보고서만 갱신할 수 있습니다.
        </p>
        <Eq>python -m sim.cup_report work/cups/socket work/cups/bare</Eq>
        <Grid
          heads={["검사할 것", "sim 폴더 안 모듈", "수치표"]}
          rows={[
            ["열린 끝과 막대의 영향", "cup_bound, cup_cycle", "proof, limit, cycle"],
            ["유도 전위와 형상 공차", "cup_shape, cup_field, cup_runs, cup_maps", "mesh, weights, map"],
            ["분포가 다른 전하의 상한", "cup_filter, cup_inverse", "hidden, filter, linear, intervals"],
            [
              "전압계와 시각으로 인한 오차",
              "cup_trace, cup_noise, cup_codes",
              "analog, stops, noise, stress, clock, codes",
            ],
            ["운동, 조립과 상호 간섭", "cup_motion, cad/cup_pack.py", "motion.json, parts, cell.step"],
          ]}
        />
        <p>
          파일 이름에는 <code>metal-cups-</code>가 붙습니다. 유리와 금속의 이진 표에는 각각 67개와 40개 시편
          후보에 막대 105개, 홀더 1개를 붙입니다. 한 형상당 세 가지 위치 오차, 모두 21개 조합입니다. 각 후보에
          대해 49개 값이 작은 바이트부터 기록한 32비트 실수로 이어집니다. <code>columns.json</code>이 순서를
          정합니다.
        </p>
        <p>
          브라우저는 같은 표로 별도 계산을 수행하고 해와 검산용 계수를 내보냅니다.{" "}
          <a href="https://github.com/Wongyu-Shin/neo-nixietube">전체 저장소</a>에서는 web 폴더에서{" "}
          <code>npx vitest run tests/web/cups.test.ts</code>로 Python 값과 비교합니다.
        </p>
        <Files
          rows={[
            ["mesh", "계산망"],
            ["hidden", "긴 막대 반례"],
            ["glass", "유리 계수", "bin"],
            ["metal", "금속 계수", "bin"],
            ["map", "전기장 지도", "bin"],
            ["reference", "회로", "cir"],
            ["cell", "조립", "step"],
          ]}
        />
      </Section>
      <Section id="light" n="05 / 05" title="한 윤곽에서 전기장과 반사를 각각 계산합니다">
        <Plate shot="halves" alt="차폐관과 측면 동축선까지 절단한 두 전극의 구조">
          대칭으로 계산하는 전기장 단면과 달리 입체에는 측면 전선과 고정 부품이 있습니다. 열린 단면은 내부를
          보기 위해 형상을 잘라 냈습니다.
        </Plate>
        <p>
          전기장은 각 높이에서 방울 중심을 축에 맞추고 해석합니다. 이 장치의 광학 계산도 같은 축에 맞춘 뒤
          표면의 픽셀 계단을 완화하고 회전체의 부피를 맞춥니다. 기계 구조에는 같은 치수의 STEP과 삼각형 망을
          사용합니다. 홀더 접합부의 확대 그림에서는 움직이는 조립체를 수평으로 9 mm, 깊이 방향으로 −5 mm 옮겨
          바깥에 꺼내 보입니다.
        </p>
        <p>
          정지 화면은 Blender Cycles에서 광선을 추적했습니다.{" "}
          <a href="https://doi.org/10.1515/nanoph-2019-0411">Krasavin 등의 드루드 근사</a>를 630, 550, 460
          nm에서 계산해 금속의 복소 굴절률을 정합니다. 석영의 굴절률 1.46, 산화막 두께 3 nm와 굴절률 1.82,
          거칠기와 작업실 조명은 광학 가정입니다. <Link href="/gallium/optics">박막 반사 계산</Link>에서 층의
          영향을 따로 봅니다.
        </p>
        <p>
          실시간 관찰 화면은 같은 부품의 삼각형 망과 조명 근사를 사용하며 시편을 직선으로 옮깁니다. 내부
          전기장은 별도의 <Link href="/gallium/cups/field#map">전위 지도</Link>로 읽습니다. 관 속에서 움직이는
          동안의 방울 변형과 막의 잔류물을 영상만으로 정할 수 없어 이동 중에는 분리된 형상을 유지합니다.
        </p>
        <Eq>python scripts/rebuild.py work sources render --models cups</Eq>
        <p>
          위 명령은 먼저 cups 단계를 실행하고 Blender와 환경광 파일을 준비한 경우에 씁니다. 구도·폭·샘플 수는{" "}
          <code>optics/views.txt</code>, 재료·절단면·광원은 <code>optics/cups.py</code>에 있습니다.
        </p>
        <Route here="audit" />
      </Section>
    </Paper>
  );
}
