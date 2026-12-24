import Link from "next/link";
import { Paper, Section, Grid } from "../../../lab/ui";
import { Route, Note, Plate, Eq, Files, refs } from "../Family";
import { base, Download } from "../../../lab/ui";
import originals from "../sources.json";
import b from "../bowl.module.css";
const files: Record<string, (typeof originals)[keyof typeof originals]> = originals;
const short: Record<string, string> = {
  "81": "J1",
  "82": "J2",
  "83": "J3",
  "91": "C1",
  "92": "C2",
  "93": "C3",
  "94": "C4",
};
const source: Record<string, string[]> = {
  "81": [
    "10.1021/acsami.8b13099.s001",
    "CC BY-NC 4.0",
    "https://acs.figshare.com/articles/media/Patterning_and_Reversible_Actuation_of_Liquid_Gallium_Alloys_by_Preventing_Adhesion_on_Rough_Surfaces/7449251",
  ],
  "82": [
    "10.1021/acsami.8b13099.s002",
    "CC BY-NC 4.0",
    "https://acs.figshare.com/articles/media/Patterning_and_Reversible_Actuation_of_Liquid_Gallium_Alloys_by_Preventing_Adhesion_on_Rough_Surfaces/7449248",
  ],
  "83": [
    "10.1021/acsami.8b13099.s003",
    "CC BY-NC 4.0",
    "https://acs.figshare.com/articles/journal_contribution/Patterning_and_Reversible_Actuation_of_Liquid_Gallium_Alloys_by_Preventing_Adhesion_on_Rough_Surfaces/7449245",
  ],
  "91": [
    "10.1021/acsami.9b12493.s001",
    "CC BY-NC 4.0",
    "https://acs.figshare.com/articles/media/Surface_Modification_with_Gallium_Coating_as_Nonwetting_Surfaces_for_Gallium-Based_Liquid_Metal_Droplet_Manipulation/9817172",
  ],
  "92": [
    "10.1021/acsami.9b12493.s002",
    "CC BY-NC 4.0",
    "https://acs.figshare.com/articles/media/Surface_Modification_with_Gallium_Coating_as_Nonwetting_Surfaces_for_Gallium-Based_Liquid_Metal_Droplet_Manipulation/9817175",
  ],
  "93": [
    "10.1021/acsami.9b12493.s003",
    "CC BY-NC 4.0",
    "https://acs.figshare.com/articles/media/Surface_Modification_with_Gallium_Coating_as_Nonwetting_Surfaces_for_Gallium-Based_Liquid_Metal_Droplet_Manipulation/9817178",
  ],
  "94": [
    "10.1021/acsami.9b12493.s004",
    "CC BY-NC 4.0",
    "https://acs.figshare.com/articles/media/Surface_Modification_with_Gallium_Coating_as_Nonwetting_Surfaces_for_Gallium-Based_Liquid_Metal_Droplet_Manipulation/9817181",
  ],
};
export const metadata = { title: "실제 기록과 다시 계산한 값" };
export default function Page() {
  return (
    <Paper
      index="02 / LIQUID MIRRORS · SOURCE NOTES"
      title="실제 기록과 다시 계산한 값"
      summary="금속이 어디에서 움직였고 무엇을 측정했는지부터 확인합니다. 같은 원자료로 영상을 읽고, 표시된 숫자와 도면, 장면을 확인하는 경로입니다."
      sections={[
        ["results", "어디까지 확인했나"],
        ["sources", "원본과 권리"],
        ["literature", "외부 연구와 제작 사례"],
        ["render", "렌더링과 3D"],
        ["repeat", "재현 순서"],
      ]}
    >
      <Section id="results" n="01 / 05" title="하나의 결과로 세 가지 질문에 답하지 않습니다">
        <Grid
          heads={["질문", "확인한 근거", "다음 판단에 필요한 것"]}
          rows={[
            [
              "어떤 표면에서 움직이나",
              "갈륨 증착면과 거친 발수 코팅에서 이동·후퇴를 촬영한 논문",
              "선택한 벽에서의 자국과 반복 복귀",
            ],
            [
              "맨유리에 전하가 적게 남나",
              "유리의 젖음과 고분자 위의 대전 자료는 조건이 다름",
              "같은 합금과 유리에서 분리 면적·부호·시간을 함께 측정",
            ],
            [
              "계면의 힘을 추정할 수 있나",
              "낙하 방향과 중심 위치의 오차를 제한할 때 추가 힘을 요구하는 되돌림",
              "수직 기준과 두 시점에서 본 중심, 전극 신호",
            ],
            [
              "한 방울로 여섯 상을 만들 수 있나",
              "유한한 두 반사면의 광선 추적과 입체 설계",
              "실물 평탄도와 조립 공차, 촬영 위치를 바꿔 확인",
            ],
            [
              "성공하면 무엇이 남나",
              "화면과 종이로 먼저 가려 볼 수 있는 반사형 조명 설계",
              "전문 밀봉 시편의 충격·누설·반복 수명과 실제 견적",
            ],
          ]}
        />
        <p>
          집에서 시작할 때는 <Link href="/gallium/bowl/paper">종이 한 장</Link>으로 색을 보고,{" "}
          <Link href="/gallium/bowl/bench">종이와 판 두 장</Link>으로 반사를 봅니다. 무수은 합금의 흐름과{" "}
          <Link href="/gallium/glass">어두운 곳에서의 직접 발광</Link>은 별도 질문입니다. 반사형에 유리한
          표면이 반드시 전하를 많이 남기는 것은 아닙니다.
        </p>
        <Route here="audit" />
      </Section>
      <Section id="sources" n="02 / 05" title="영상 여섯 편을 다시 찾는 법">
        <p>
          J는 Ishan D. Joshipura, Hudson R. Ayers, Gilbert A. Castillo, Collin Ladd, Christopher E. Tabor,
          Jacob J. Adams, Michael D. Dickey의{" "}
          <a href={refs.josh}>거친 표면을 이용한 액체금속의 가역 동작 연구</a>입니다. C는 Ziyu Chen과 Jeong
          Bong Lee의 <a href={refs.chen}>갈륨 증착 연구</a>입니다.
        </p>
        <p>
          각 제목을 누르면 ACS Figshare의 원본 기록을 볼 수 있습니다. 두 논문의 부록 일곱 건에 표시된 이용
          조건은 <a href="https://creativecommons.org/licenses/by-nc/4.0/">CC BY-NC 4.0</a>입니다. 원본 영상과
          보충 PDF는 저자와 출판사 페이지에서 받습니다. 이곳에서는 위치·윤곽·밝기 등의 수치와, 이 수치에서
          복원한 3D 표면 및 별도 광학 장면을 제공합니다. 처리 방법과 새로 둔 가정은{" "}
          <Link href="/gallium/bowl/motion">영상 분석</Link>에 있습니다.
        </p>
        {Object.entries(files).map(([k, file]) => (
          <details key={k}>
            <summary>
              {short[k]} · {file.name} · {file.dimensions ? file.dimensions[0] + "장" : "보충 설명 PDF"}
            </summary>
            <p>
              <a href={source[k][2]}>{source[k][0]} ↗</a>
            </p>
            <p className={b.credit}>SHA-256　{file.sha}</p>
            {file.dimensions && (
              <p>
                영상 크기 {file.dimensions[2]} × {file.dimensions[1]} px
              </p>
            )}
          </details>
        ))}
        <p>
          SHA-256은 내용이 바뀌었는지 비교하기 위한 파일 지문입니다. 값·해상도·매수가 다르면 다른 버전으로
          간주하고 먼저 차이를 확인합니다. 초고속 촬영 시각은 재생 속도와 구분합니다. C2의 195장과 C3의
          124장에서는 영상 위쪽에 표시된 카메라 번호를 각 자릿수의 첫 글자꼴과 비교했습니다. 한 자리라도 예상
          번호와 다르면 멈춥니다.
        </p>
      </Section>
      <Section id="literature" n="03 / 05" title="흐름과 대전을 구분하는 데 쓰인 근거">
        <ul>
          <li>
            <a href={refs.glass}>Li 등, 2020</a>은 갈륨·인듐·주석 방울이 거칠기와 코팅을 바꾼 유리에서
            움직이는 조건을 비교했습니다. 거칠기와 피막을 함께 적용한 경우 접촉각 최고 160.4°, 구르기 시작한
            각도 15°입니다. 이 합금은 논문의 표기에서 In 20.5와 Sn 13을 포함합니다. 앞에서 쓴 15° 모형의
            계수는 이 숫자를 가져와 맞춘 것이 아닙니다.
          </li>
          <li>
            <a href={refs.interface}>갈륨계 합금의 계면을 정리한 2024년 리뷰</a>와{" "}
            <a href={refs.base}>금속에 가려진 계면과 표면의 물을 다룬 후속 연구</a>는 공기에서 생긴 산화층과
            수분의 영향을 살펴볼 근거입니다. 내벽과 주위 기체를 함께 기록합니다.
          </li>
          <li>
            <a href="https://binn.cas.cn/book/202106/P020240920685831077463.pdf#page=3">
              Tang 등의 Kapton 대조
            </a>
            와 <a href="https://www.nature.com/articles/ncomms9376#Fig4">Zi 등의 불소수지 대조</a>에서 사용한
            금속과 고분자가 다릅니다.{" "}
            <a href="https://www.sciencedirect.com/science/article/abs/pii/S0169433226011566">
              Ren 등의 전극 가장자리 실험
            </a>
            은 구르는 방울에서 전극 배치가 신호 크기를 바꿀 수 있다는 예입니다. 셋을 한 재료의 수치로 섞지
            않습니다.
          </li>
          <li>
            <a href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1612s">무수은 대체 재료를 시도한 영상</a>과{" "}
            <a href={refs.bell}>Steven Bell의 유체 표시 실험</a>은 달라붙는 문제가 장식과 표시 기능에 미치는
            영향을 보여 줍니다. Bell의 회고에는 합금 종류에 대한 불확실성이 남습니다.
          </li>
          <li>
            <a href={refs.dahl}>마찰 모형</a>, <a href={refs.rc}>전기와 기계의 에너지 교환</a>,{" "}
            <a href={refs.momentum}>각운동량</a>을 바탕으로 새 시험 문제를 구성했습니다. 위치에서 전하를 바로
            계산할 수 없는 이유는{" "}
            <Link href="/gallium/bowl/switch#states">식 두 개가 같은 해를 갖는 경우</Link>로 확인합니다.
          </li>
        </ul>
        <Note>
          <a href={refs.properties}>갈린스탄 공급사</a>는 밀도를 약 6.4 g/cm³로 안내하고 알루미늄과의 부식
          문제를 설명합니다. <a href={refs.sds}>기존 물질안전보건자료</a>도 눈과 피부의 노출 방지 조치를
          다룹니다. 실제 제작처는 구입한 제품의 최신 자료로 적합성을 확인해야 합니다. 수은을 빼도 파손과 누출,
          재료 부식 문제가 남습니다. 원료를 가정에서 주입하거나 흘려 보는 단계는 없습니다.
        </Note>
      </Section>
      <Section id="render" n="04 / 05" title="거울 안의 빛이 어디서 오나">
        <Plate shot="entry" alt="탁상 관의 삼각형 개구를 통해 비치는 빛과 어두운 내벽">
          측면 조명은 따뜻한 색과 차가운 색으로 나누었습니다. 방울이 반사하는 면적과 방향이 계속 바뀝니다.
        </Plate>
        <p>
          <a href={refs.fold}>경첩 거울의 반사</a>를 60°로 제한하고 평판의 실제 길이와 폭을 반영합니다.{" "}
          <Link href="/gallium/bowl/gloss">검은 유광판</Link>에서는 첫 계면에서 되돌아가는 두 편광을 나누어
          계산합니다. 입체 장면은 전면 거울에 맞춘 별도 재질입니다.{" "}
          <Link href="/gallium/bowl/proof">사진 속 각도</Link>는 같은 평면에 인쇄한 교점을 추적합니다.
        </p>
        <p>
          Blender Cycles에서 외부 광원과 두께가 있는 창, 바닥과 회전부를 함께 계산했습니다. 창의 가시광
          굴절률은 1.49입니다. 금속은{" "}
          <a href="https://doi.org/10.1515/nanoph-2019-0411">갈륨·인듐 합금의 드루드 근사</a>를 630·550·460
          nm에서 계산했습니다. 전자기파에 대한 반응을 복소 굴절률로 바꿔 빛의 반사와 감쇠를 정합니다.
        </p>
        <Eq>
          광자 에너지 E = 1239.841984 / 파장(nm)　[eV]
          <br />
          복소 유전율 ε = 1.08 − 13.5² / [E(E + 1.05i)]
          <br />
          복소 굴절률 = √ε
        </Eq>
        <p>
          표면의 3 nm 산화층, 굴절률 1.82, 금속 거칠기 0.045와 미세한 요철은 외관을 검토하기 위한 입력입니다.
          실제 갈륨·인듐·주석 합금의 분광 측정과 창의 코팅, 광원의 절대 밝기는 시편에 맞춰야 합니다. 장면의
          색을 전하량이나 발광 세기로 바꿀 수 없습니다.
        </p>
        <p>
          WebGL에서는 조립체를 회전하고 분리할 수 있습니다. Cycles는 같은 설계의 관찰 방향을 정하고 매번
          광선을 다시 추적합니다. 회전 61장, 고속 영상의 윤곽 97장, 두 운동의 151장씩을 각각 독립된 WebP로
          보관합니다. 관측 사이의 형태를 늘여서 움직이지 않습니다.
        </p>
        <div className="actions">
          {[
            ["view.glb", "조립체 GLB"],
            ["roll.mp4", "고속 촬영의 운동 MP4"],
            ["drive.mp4", "회전 운동 두 가지 MP4"],
          ].map(([src, label]) => (
            <a className="btn" key={src} download href={base + "/optics/bowl-" + src}>
              {label}
            </a>
          ))}
        </div>
        <Files
          rows={[
            ["view", "단단한 부품 81개", "step"],
            ["parts", "부품별 재료와 부피"],
          ]}
        />
      </Section>
      <Section id="repeat" n="05 / 05" title="다른 컴퓨터에서 확인하기">
        <div className="actions">
          <Download file="research.zip">연구 소스 ZIP</Download>
          <a className="btn" href="https://github.com/Wongyu-Shin/neo-nixietube/blob/main/REPRODUCE.md">
            실행 환경과 버전 ↗
          </a>
        </div>
        <p>
          새 폴더에 압축을 풀고 REPRODUCE.md의 환경을 준비합니다. 먼저 논문 부록을 따로 받습니다. 다음 명령은
          원자료를 읽고 결과 표·조립체·인쇄물을 갱신합니다. 신호 계산에는 ngspice가 필요합니다.
        </p>
        <Eq>
          python scripts/rebuild.py work bowl-sources
          <br />
          python scripts/rebuild.py work bowl
          <br />
          BOWL_ORIGINALS=work/bowl python -m pytest tests/sim/test_bowl.py -q
        </Eq>
        <p>
          장면까지 계산할 때는 외부 재질을 준비한 뒤 Blender, pdftocairo, cwebp와 FFmpeg를 씁니다. 같은 결과를
          이미 가진 경우에는 앞 단계까지만 실행해도 됩니다.
        </p>
        <Eq>
          python scripts/rebuild.py work sources
          <br />
          python scripts/rebuild.py work render --models bowl
        </Eq>
        <Grid
          heads={["확인할 질문", "소스", "비교용 자료"]}
          rows={[
            ["장면 번호와 무게중심", "bowl_sources, bowl_trace, bowl_volume", "roll.csv"],
            ["가려진 두께와 되돌림", "bowl_turn, bowl_depth", "turn.csv, envelopes.csv"],
            ["마찰과 연결 전후", "bowl_energy, bowl_switch, bowl_net", "laws.csv, split.csv"],
            ["영상 구간과 회전", "bowl_forecast, bowl_drive", "forecast.csv, drive.csv"],
            ["판독의 오판", "bowl_reader, bowl_camera", "camera.csv, noise.csv"],
            [
              "유리창과 두 반사면",
              "bowl_aperture, bowl_chord, bowl_gloss, bowl_flex",
              "visibility.csv, reflect.csv",
            ],
            ["인쇄 오차", "bowl_spots, bowl_stress, bowl_pair", "margin.csv, double.csv"],
            ["사진과 기준점", "bowl_centres, bowl_clear, bowl_anchor, bowl_chart", "centres.csv, clear.csv"],
          ]}
        />
        <p>
          소스 이름의 앞뒤에 sim/과 .py를 붙입니다. 비교표는 <Link href="/library#files">자료실</Link>에서
          metal-bowl-로 시작합니다. 실물 크기의 시험지와 24배 색 표적은 서로 다른 크기입니다.
        </p>
        <Files
          rows={[
            ["card", "실물 크기 점", "pdf"],
            ["cradle", "종이 받침", "pdf"],
            ["cross", "사진 교점", "pdf"],
            ["shutter", "24배 원판", "pdf"],
          ]}
        />
        <Route here="audit" />
      </Section>
    </Paper>
  );
}
