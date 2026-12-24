import Link from "next/link";
import { Grid } from "../../../lab/ui";
import { Chapter, Next, Note, Compare } from "../Family";
import { base, Download } from "../../../lab/ui";
import { refs } from "../../bowl/Family";
import DataBrowser from "../DataBrowser";
export const metadata = { title: "계산을 재현하고 틀린 지점 찾기 · 갈륨 합금과 유리" };
export default function Page() {
  return (
    <Chapter
      here="audit"
      intro="갈륨계 액체금속과 유리의 측정 기록, 그 기록에서 빌린 물성, 새로 계산한 결과를 나누어 놓았습니다. 수치를 먼저 확인하려면 아래 표에서 원하는 조건을 고르세요."
      parts={[
        [
          "data",
          "계산한 조건을 원래 자릿수로 찾기",
          <>
            <DataBrowser />
            <p>
              예시 조건은 전하 비 −0.45에서 결과가 뒤집힌 경우입니다. 표면 차수를 36에서 72까지 올리면 k400
              열이 음수에서 양수로 바뀝니다. 표의 숫자와 <Next to="wall">기준을 정한 이유</Next>를 함께
              봅니다. ‘처음 실패한 조건’ 표에는 해를 구하지 못한 경로도 남겨 두었습니다.
            </p>
            <Note>
              자료실 44개 표의 55,973행은 모두 계산 자료입니다. 같은 조건을 파장과 격자별로 나눈 행도
              있습니다. 실제 금속의 움직임은 <Link href="/gallium/bowl/motion">논문 부록의 영상 여섯 편</Link>
              에서, 접촉 대전은 <Link href="/gallium/glass">재료와 측정 방법별 자료</Link>에서 확인할 수
              있습니다.
            </Note>
          </>,
        ],
        [
          "sources",
          "방울이 잘 흐르는 조건과 전하가 남는 조건",
          <>
            <p>
              <a href="https://www.nature.com/articles/34617">수은과 유리의 접촉선에 관한 연구</a>는
              달라붙었다 미끄러지는 운동과 짧은 방전을 함께 관찰했습니다.{" "}
              <a href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1612s">비교 영상의 26분 52초</a>,{" "}
              <a href="https://hackaday.com/2026/07/16/a-sloshing-mercury-powered-neon-light/">
                제작자 커뮤니티의 해설
              </a>
              , <a href={refs.bell}>Steven Bell의 유체 디스플레이 기록</a>은 어떤 모습과 고장을 확인할지
              정하는 데 썼습니다. 영상의 밝기로 갈륨의 전하량을 정하지 않았습니다.
            </p>
            <Grid
              heads={["실제로 비교한 것", "자료가 말해 주는 범위", "여전히 필요한 측정"]}
              rows={[
                [
                  <a href="https://binn.cas.cn/book/202106/P020240920685831077463.pdf#page=3">
                    Tang 등 · Kapton
                  </a>,
                  "폴리이미드에 대한 순수 갈륨의 회로 전하가 수은의 약 20%",
                  "같은 유리와 같은 갈륨 합금에서 분리 뒤의 전하",
                ],
                [
                  <a href="https://www.nature.com/articles/ncomms9376#Fig4">Zi 등 · FEP</a>,
                  "매우 건조한 아르곤 속 갈린스탄과 불소수지에서 133.24 µC/m²",
                  "실내 습도에서 유리 표면의 전하와 시간 변화",
                ],
                [
                  <a href="https://www.sciencedirect.com/science/article/abs/pii/S0169433226011566">
                    Ren 등 · 2026년 PTFE
                  </a>,
                  "구르는 갈륨·인듐 방울과 불소수지 뒤 전극의 신호",
                  "유리에서 방울과 표면의 전하를 각각 측정",
                ],
                [
                  <a href={refs.glass}>Li 등 · 표면 상태를 바꾼 유리</a>,
                  "거칠기와 코팅에 따른 갈륨계 방울의 거동",
                  "거동이 비슷해도 자국에 어떤 전하가 남는지",
                ],
                [
                  <a href="https://www.nature.com/articles/s41598-022-19926-7">
                    Merkfree · 유리관과 갈린스탄
                  </a>,
                  "산화층을 제거하는 강알칼리 용액의 얇은 액면을 이용해 부착을 완화",
                  "용액이 없는 마른 유리 위에서의 반복성",
                ],
                [
                  <a href="https://advanced.onlinelibrary.wiley.com/doi/full/10.1002/apxr.202500160">
                    Li 등 · 2026년 석영과 전기 구동
                  </a>,
                  "알칼리 용액 속에서 외부 전기장에 의한 계면장력 차이로 움직임",
                  "마른 유리에서 외부 전원 없이 남는 전하",
                ],
              ]}
            />
            <p>
              유리관에서 잘 흐르는 사례가 있어도 용액이 있으면 산화막과 계면의 전기적 경로까지 달라집니다.{" "}
              <a href="https://pubmed.ncbi.nlm.nih.gov/31407902/">산화층의 점탄성을 직접 비교한 연구</a>는
              작은 변형에서 탄성으로 버티다가 일정한 힘을 넘으면 흐르기 시작하는 거동을 확인했습니다. 따라서
              이 장의 매끈한 자유 표면은 우선 비교할 기준입니다. 실제 흐름의 모양과 전하 흔적이 함께
              필요합니다.
            </p>
            <p>
              수은을 쓰지 않는다는 것만으로 인체 안전을 보장할 수 없습니다.{" "}
              <a href={refs.sds}>갈린스탄 안전자료</a>에서 눈과 피부 노출을,{" "}
              <a href={refs.properties}>공급사 설명</a>에서 알루미늄 접촉과 부식 문제를 확인합니다. 강알칼리로
              표면을 처리하는 일과 저압 방전 시편의 제작은 가정용 시험에서 제외했습니다. 집에서는{" "}
              <Next to="card">A4 비교판</Next>이나{" "}
              <Link href="/gallium/bowl/bench">거울과 종이로 보는 오브제</Link>를 쓸 수 있습니다.
            </p>
          </>,
        ],
        [
          "values",
          "계산에 쓰인 크기와 물성",
          <>
            <Grid
              heads={["항목", "쓴 값", "어디서 왔나"]}
              rows={[
                [
                  "방울 부피",
                  "5.217872 µL, 반지름 약 1.076 mm",
                  <Link href="/gallium/bowl/motion">실루엣에서 추정한 특정 방울 크기를 이어 쓴 설계값</Link>,
                ],
                ["밀도", "6,400 kg/m³", <a href={refs.properties}>갈린스탄 제품 자료</a>],
                [
                  "표면장력",
                  "0.5346 N/m",
                  <a href="https://escholarship.org/uc/item/1657f1dp">28 °C, 질소 속 액적을 측정한 Liu 등</a>,
                ],
                [
                  "점도",
                  "0.0024 Pa·s",
                  <a href="https://onlinelibrary.wiley.com/doi/10.1007/s12598-025-03466-w">
                    갈륨계 전극 리뷰의 갈린스탄 비교값
                  </a>,
                ],
                [
                  "진동 감쇠",
                  "액체 점성에서 출발해 손실을 1·4·16배로 비교",
                  <a href="https://link.springer.com/article/10.1007/s10765-020-2608-z">
                    진동 방울의 점도와 감쇠
                  </a>,
                ],
                [
                  "유리",
                  "상대 유전율 4.6·6.7, 광학 굴절률 1.497·1.523",
                  <Next to="cover">전기 물성의 근거와 광학 가정 구분</Next>,
                ],
                [
                  "전극·배선",
                  "0.05 pF 및 100 GΩ 회로 검산, 400 fF 등 별도 비교",
                  <Next to="leads">데이터시트와 연결 형태에 따른 차이</Next>,
                ],
                ["전하", "0부터 단계별로 부여", <Next to="math">표면이 힘을 받는 경계 문제의 입력값</Next>],
              ]}
            />
            <p>
              산소와 수분이 0.5 ppm 미만인 조건에서 측정한 표면장력을 공기에 노출한 산화막에도 그대로 적용할
              수 없습니다. 온도와 합금 조성에 따라 밀도와 점도도 달라집니다. 서로 다른 자료에서 뽑은 수치가 한
              시편에서 모두 측정됐다는 뜻은 아닙니다.
            </p>
          </>,
        ],
        [
          "model",
          "가공 기준과 화면에서 본 모양의 차이",
          <>
            <Compare
              a={["reverse", "유리 아래를 본 두 전극"]}
              b={["apart", "기준 평판과 방울을 벌린 모습"]}
            />
            <p>
              치수 확인용 STEP은 mm 단위의 유리 한 개, 두께 6 µm인 두 원판, 초기 틈을 확인하는 구 한 개입니다.
              각 파일을 다시 열어 이 네 물체의 부피와 사이 거리를 검사했습니다. GLB에는 기준 구 대신 전기장과
              표면장력의 평형에서 구한 방울을 넣었습니다. GLB의 좌표 숫자도 mm로 읽습니다. STEP을 봉입
              도면으로 사용하려면 지지점, 밀봉, 파손 방호와 허용 하중부터 설계해야 합니다.
            </p>
            <Grid
              heads={["설계", "치수 기준", "변형된 모양"]}
              rows={(
                [
                  ["point", "곡면 300 µm"],
                  ["wide", "곡면 50 µm"],
                  ["sheet", "평판 145 µm"],
                  ["early", "평판 50 µm"],
                ] as const
              ).map(([k, title]) => [
                title,
                <Download file={"metal-shell-" + k + ".step"}>STEP</Download>,
                <a className="btn" download href={base + "/optics/shell-" + k + ".glb"}>
                  GLB
                </a>,
              ])}
            />
            <p>
              전기장은 곡면에서는 온전한 구 껍질을, 평판에서는 끝이 없는 판을 풀었습니다. 모형에서는 안을
              보이게 곡면의 위쪽을 잘랐고 평판은 6.65 × 6 mm입니다. 전기장에 쓰인 원판은 두께가 0인 도체
              표면입니다. 광선 추적에서는 면이 포개져 생기는 오류를 막기 위해 곡면 전극을 약 0.4 µm, 평판
              전극을 0.5 µm 띄웠습니다.
            </p>
            <p>
              유리의 반사와 굴절은 Blender Cycles에서 광선을 따라 계산했습니다. 금속은{" "}
              <a href="https://doi.org/10.1515/nanoph-2019-0411">갈륨·인듐 광학 자료</a>로 파장별 반사율을
              근사했습니다. 표면 거칠기와 조명, 막 두께는 가정입니다. <Next to="">두 방향의 3D 보기</Next>에서
              각도별로 불러오는 81장씩과 별도 정지 장면 14장은 이 광학 모형에서 나옵니다. 방울에 자체 광원을
              넣지 않았습니다. 압력 지도는 수치해의 전기장으로 만들고, 틈의 밝기는{" "}
              <Next to="gap">별도의 파동식</Next>으로 계산합니다.
            </p>
            <div className="actions">
              <Download file="metal-shell-map.bin">압력과 반지름 배열</Download>
              {["bowl", "sheet"].map((t) => (
                <a key={t} className="btn" href={base + "/optics/shell-" + t + ".bin"} download>
                  {t === "bowl" ? "곡면" : "평판"} 81장 묶음
                </a>
              ))}
            </div>
            <p>
              각도 파일은 WebP를 순서대로 묶은 NBL1입니다.{" "}
              <a href="https://github.com/Wongyu-Shin/neo-nixietube/blob/main/web/app/gallium/bowl/frames.ts">
                프레임 읽기 코드
              </a>
              와{" "}
              <a href="https://github.com/Wongyu-Shin/neo-nixietube/blob/main/web/app/gallium/shell/surface.ts">
                표면 배열을 읽는 코드
              </a>
              에서 형식을 확인합니다.
            </p>
          </>,
        ],
        [
          "repeat",
          "전체 계산과 작은 검산을 나눠서 실행하기",
          <>
            <div className="actions">
              <Download file="research.zip">코드와 계산 자료 ZIP</Download>
              <a className="btn" href="https://github.com/Wongyu-Shin/neo-nixietube/blob/main/REPRODUCE.md">
                실행 환경과 순서
              </a>
            </div>
            <p>
              원본을 보존하려면 별도 폴더에 압축을 풉니다. 연구 자료 묶음에는 수치 코드와 결과가 들어
              있습니다. 화면까지 바꾸려면{" "}
              <a href="https://github.com/Wongyu-Shin/neo-nixietube">전체 저장소</a>를 사용합니다. 먼저
              REPRODUCE.md의 Python 환경과 ngspice를 준비합니다. 계산 명령은 폴더 안의 JSON과 CSV, 도면 등을
              다시 씁니다.
            </p>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              <code>{`python3 -m pytest tests/sim/test_shell.py -q
python3 scripts/rebuild.py trials shell --jobs 2 --preview
python3 scripts/rebuild.py trials shell --jobs 2 --spice "$(command -v ngspice)"`}</code>
            </pre>
            <p>
              첫 줄은 짧은 검사입니다. 둘째 줄은 실행할 명령만 보여 줍니다. 마지막 줄은 전기장, 표면 변형,
              주파수 응답, 전선, 광학 계산, 3D 도면과 인쇄 검사를 다시 실행합니다. 렌더링에는 Blender와 별도
              광원 자료가 필요합니다. 실행 시간과 메모리를 줄이려면 필요한 표의 모듈만 실행합니다.
            </p>
            <Grid
              heads={["목표", "명령 또는 입력", "맞춰 볼 지점"]}
              rows={[
                [
                  "전하 비 경계",
                  "python3 -m sim.shell_guard",
                  "반대 전하 45%에서 36차와 72차의 부호가 달라짐",
                ],
                ["전선 경계", "python3 -m sim.shell_leads", "L=2, D=2.13, a=0.05이면 약 18.72~19.86 fF"],
                ["광학 판정", "python3 -m sim.shell_contrast", "round.json, cuts.json이 필요하며 단위는 µm"],
                ["전극과 표면", "python3 -m cad.shell_pack", "shapes.json에서 STEP 및 GLB 각각 4개를 생성"],
                [
                  "웹 계산",
                  "web 폴더에서 npx vitest run shell.test",
                  "각 CSV의 열과 웹에 표시되는 단위, 판정 경계를 확인",
                ],
              ]}
            />
            <p>
              표에서 ok가 거짓이면 지정한 시작점과 방법으로 평형을 얻지 못한 것입니다. 표에 없는 값과 빈칸을
              0으로 채우지 않습니다. 수치 오차가 작아도 산화막, 접촉, 건조한 유리의 실제 전하, 조명의 안전성과
              수명은 다른 검사가 필요합니다. 다음 실험의 순서는 <Link href="/action-plan">실행 계획</Link>에서
              확인합니다.
            </p>
          </>,
        ],
      ]}
    />
  );
}
