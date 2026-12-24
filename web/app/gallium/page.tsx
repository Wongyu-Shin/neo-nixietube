import Link from "next/link";
import { Download, Figure, Paper, Section, Grid, Icon } from "../lab/ui";
import Assembly from "../study/Assembly";
import s from "../study/study.module.css";
import { Diagnosis } from "./Diagnosis";
import { Fusion, Shape, Ridges } from "./Drop";
import { Wake, SurfaceTest } from "./Wake";
import fusion from "./fusion.json";
import loft from "./loft.json";
import tracks from "./tracks.json";
import two from "./wake.json";
import three from "./wake3d.json";

export const metadata = { title: "갈륨 방울과 유리의 마찰전기" };
const toc = [
  ["question", "무엇이 빛을 막는가"],
  ["fusion", "은빛이 합쳐지는 순간"],
  ["evidence", "논문과 영상의 증거"],
  ["wetting", "젖음과 산화막"],
  ["texture", "접촉 면적 설계"],
  ["wake", "자국과 기체 방전"],
  ["measure", "대전량을 가려내는 법"],
  ["model", "셀의 안쪽과 바깥쪽"],
  ["decision", "조명까지 가는 조건"],
];
function at40(v: { rows: { torr: number; threshold: number; gamma: number }[] }) {
  return v.rows.find((t) => t.torr === 40 && t.gamma === 0.03)!.threshold.toFixed(2);
}
function EnergyTable() {
  const list: [string, typeof tracks.clear | typeof tracks.half][] = [
    ["깨끗한 표면", tracks.clear],
    ["절반이 대전되지 않음", tracks.dark],
    ["절연된 금속 조각", tracks.island],
    ["같은 조각을 방울과 연결", tracks.bridge],
    ["75% 연속막", tracks.heavy],
  ];
  return (
    <Grid
      heads={["남은 자국", "면적 mm²", "밀도 µC/m²", "총량 pC", "에너지 nJ"]}
      rows={list.map(([name, v]) => {
        const r = v.rows.find((x) => x.torr === 40)!;
        return [name, v.area.toFixed(1), r.threshold.toFixed(2), r.pC.toFixed(1), r.stored_nJ.toFixed(1)];
      })}
    />
  );
}
export default function Gallium() {
  return (
    <Paper
      index="02  /  LIQUID METAL"
      title="갈륨 방울이 지나간 자리"
      summary="은빛 표면이 휘고, 두 방울이 이어지며, 그 뒤로 짧게 빛이 남는 오브제. 수은을 빼면 어떤 부분이 사라지는지, 어디서부터 되살릴 수 있는지 살펴봅니다."
      sections={toc}
    >
      <Section id="question" n="01 / 09" title="유리에 전하가 적게 생겨서 안 켜지는 걸까">
        <figure className={s.heroPic}>
          <Figure name="gallium-room" alt="유리 바닥 위 갈륨 합금 방울과 양옆의 가늘고 긴 조명" />
          <figcaption>
            빛을 받는 금속 방울을 위에서 봅니다. 아래의 구리판 두 장은 전하를 읽는 시험 장치입니다. 이
            장면에서 주황색과 흰색은 외부 조명의 반사입니다.
          </figcaption>
        </figure>
        <p>
          <b>먼저 볼 것은 유리에 남는 자국입니다.</b> 방울이 떠나야 반대 부호의 전하가 공간적으로 갈라집니다.
          금속이 묻어 창을 가리거나 방울과 이어진 막이 자국을 덮으면 전하가 생겨도 쓸 수 있는 전기장이
          달라집니다. 유리와 합금 사이의 전하 이동량 자체가 작은 경우도 가능한데, 같은 조건으로 측정한 값이
          필요합니다.
        </p>
        <div className="actions">
          <Link className="btn" href="/gallium/shell#view">유리 너머에서 당기는 힘 · 3D 압력 지도</Link>
          <Link className="btn" href="/gallium/shell/wall">방울과 유리의 전하가 서로 다르면</Link>
          <Link className="btn" href="/gallium/bowl#view">방울 하나와 거울 두 장 · 3D</Link>
          <Link className="btn" href="/gallium/bowl/drive">방울이 돌아오지 않을 때의 무늬</Link>
          <Link className="btn" href="/gallium/bowl/switch">멈춘 원인이 전기력인지 구별하려면</Link>
          <Link className="btn" href="/gallium/cups#rig">유리와 방울을 각각 다른 관에 넣기 · 3D</Link>
          <Link className="btn" href="/gallium/cups/return#reader">앞뒤로 움직인 전압 기록과 오염 대조</Link>
          <Link className="btn" href="/gallium/peel">유리에서 실제로 떨어지는 방울 · 영상 6편과 3D</Link>
          <Link className="btn" href="/gallium/peel/read#reader">세 전극에서 전하가 0에 가깝게 보일 때</Link>
          <Link className="btn" href="/gallium/stagger">양·음 전하가 함께 남는지 3D로 보기</Link>
          <Link className="btn" href="/gallium/stagger/blind">신호 두 개가 모두 0이라면</Link>
          <Link className="btn" href="/gallium/core">유리관 속 전극 · 두 부호와 상쇄</Link>
          <Link className="btn" href="/gallium/core/work">대전량과 중력의 한계</Link>
          <Link className="btn" href="/gallium/rail">두 가닥 위의 금속 방울 · 영상과 3D</Link>
          <Link className="btn" href="/gallium/rail/water">집에서 물로 시험하기</Link>
          <Link className="btn" href="/gallium/season#film">4 mm 방울의 움직임 보기</Link>
          <Link className="btn primary" href="/gallium/glass">유리에서 정말 덜 대전될까 <Icon name="arrow" /></Link>
          <Link className="btn" href="/gallium/tilt">전하의 부호를 두 각도에서 읽기</Link>
          <Link className="btn" href="/gallium/tilt/skin">잔막을 전하로 잘못 읽는 경우</Link>
          <Link className="btn" href="/gallium/force/head">유리 밖 검출기 3D</Link>
          <Link className="btn" href="/gallium/force">두 부호가 섞인 표면 그리기</Link>
          <Link className="btn" href="/gallium/glass#ledger">재료별 근거 찾기</Link>
        </div>
        <p>
          <a href="https://doi.org/10.1002/smll.74609">2026년 Kim 등의 실험 §2.2와 보충 그림 S5</a>에 중요한
          단서가 있습니다. 공기 중에서 넣은 갈륨·인듐 방울을 산소가 극히 적은 질소에서 굴리면 처음 놓인 곳에만
          자국이 남았습니다. 반대로 질소에서 넣고 공기에서 굴리면 길에도 새 자국이 생겼습니다. 주석이 든
          합금의 마찰대전량을 측정한 결과는 아닙니다.{" "}
          <Link href="/gallium/oxide">산소 노출 순서와 자국을 비교하고 직접 면적 재기</Link>에서 둘을
          구별합니다.
        </p>
        <p>
          기압계 발광은 움직이는 수은과 유리 사이의 전기적 분리가 기체 속 섬광을 만드는 현상입니다. 그 효과를
          무수은으로 재현하려면 먼저 방울이 흘러야 하고, 금속과 벽에 전하가 분리된 채 남아야 하며, 기체에서
          전자가 충분히 늘어나고, 그 빛이 눈까지 도달해야 합니다. 앞의 어느 한 과정만 실패해도 어둡습니다.
        </p>
        <p>
          <a href="https://mitxela.com/projects/simsim">mitxela의 Simsim 펜던트 구상</a>은 움직이는 금속을
          둘째 전기 접점으로 삼아 위치별로 LED를 켜는 아이디어입니다. 제작자가 렌더링 단계라고 밝혔습니다.
          여기서는 접점이 달라붙어 항상 켜지거나 합금 자국이 늘어나는 문제를 피하려고 조명·관측부를 창 밖에
          둡니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>오브제의 합격 조건</b>은 흐름과 거울 같은 반사가 반복되며, 사용자에게 금속이 노출되지 않는
            것입니다. 직접 발광이 약해도 외부의 가는 광원으로 같은 방울의 표면을 비출 수 있습니다. 집에서는{" "}
            <Link href="/prism/bubble">공기 방울과 종이로 반사의 움직임</Link>을,{" "}
            <Link href="/prism">두 프리즘으로 갈라지는 흐름</Link>을 먼저 비교할 수 있습니다.
          </p>
          <p>
            <b>직접 발광 연구의 합격 조건</b>은 모든 외부 광원과 전원을 끈 상태에서 움직임과 일치하는 섬광이
            대조군보다 반복해서 많이 검출되는 것입니다. 아래 모형과 렌더링은 이 조건의 통과 증거로 세지
            않습니다.
          </p>
        </div>
        <p>
          동일한 필름에서 순수 갈륨의 전달 전하가 수은의 약 20%였던 실험과, 다른 필름에서 상온 합금으로 큰
          전하를 얻은 실험이 함께 있습니다. 핵심 비교값은{" "}
          <b>금속이 떠난 직후 유리의 전하, 그 위치와 첫 0.1 ms부터 수백 ms까지 사라진 양</b>입니다. 수은
          대비 몇 배인지 한 숫자로 정하면 바꿔야 할 부품을 놓칠 수 있습니다.
        </p>
        <p>
          <Link href="/gallium/ratio#record">두 전극에 0이 잡혔을 때의 상한 계산기</Link>에서 합금이 물러난 시점과 전하가
          사라지는 시간을 바꿔 보세요. 생성량이 작다는 해석을 언제 보류해야 할지 알 수 있습니다.
        </p>
        <p>
          <Link href="/gallium/turn#gap">밤새 멈춘 4 mm 방울을 뒤집으면</Link> 중심이 0.1 mm 내려온 뒤에도 약 5초 동안
          유리 가까이에 금속이 남는 계산이 나옵니다. <Link href="/gallium/attraction#spread">전하가 좁은 고리에 있을 때</Link>는
          총전하와 면적당 전하 중 어느 쪽이 일정한지에 따라 방울을 붙드는 힘이 다르게 바뀝니다.
          <Link href="/gallium/oxygen#film">오일에 녹은 산소가 들어오는 첫 2초</Link>도 살펴보세요. 같은 크기의 고리라도 주변 금속의 상태에 따라 산소 공급량이 달라집니다.
        </p>
        <p>
          오일로 감싼 방울에서는 또 다른 착시가 생깁니다. <Link href="/gallium/memory#pair">같은 양의 전하가 가까이 붙어 있을 때</Link>는
          신호가 천분의 일 가까이 줄고, <Link href="/gallium/vane#dry">전하가 유리 바깥에만 있어도</Link> 안쪽에 있는 것처럼 보일 수 있습니다.
          <Link href="/gallium/relax">방울이 반대편에 닿은 뒤 시간을 재는 방법</Link>과
          <Link href="/gallium/current">전압 파일을 이용한 판독</Link>에서 이 두 문제를 시험합니다.
        </p>
        <p>
          유리와의 마찰로 생기는 전하가 아예 0이라면 어떨까요. <Link href="/gallium/split">연결된 금속을 바깥 전극으로 대전한 뒤 나누는 설계</Link>에서는
          외부 전원이 전하의 이동을 유도합니다. 빛에 필요한 에너지 중 상당 부분은 두 방울을 움직이는 일에서 옵니다.{" "}
          <Link href="/gallium/loop">마지막에 전극에 남은 전하를 읽는 방법</Link>으로 이 가정을 검증할 수 있습니다.
          두 방법은 전원을 쓰는지부터 다르므로 별개로 평가합니다.
        </p>
        <Diagnosis />
        <details>
          <summary>연구 노트 전체를 주제별로 보기</summary>
          <h3>표면에서 일어나는 일</h3>
          <div className={s.rel}>
            <Link href="/gallium/glass">유리와 합금의 직접 비교</Link>
            <a href="#evidence">실제 문헌값</a>
            <Link href="/gallium/oxide">산화와 자국 면적</Link>
            <Link href="/gallium/streak">금속막이 이어졌을 때</Link>
            <Link href="/gallium/pressure">방울의 무게로 마른 두 면 맞대기</Link>
            <Link href="/gallium/sign">부호와 양면 판독 실험</Link>
            <a href="#wake">전하가 남는 조건 계산</a>
            <Link href="/gallium/optics">접촉 면적을 보는 광학계</Link>
            <Link href="/gallium/slide">움직일 때의 전하 지도</Link>
          </div>
          <h3>전하가 생기고 사라지는 과정</h3>
          <div className={s.rel}>
            <Link href="/gallium/measure">센서 기록 분석기</Link>
            <Link href="/gallium/rings">접촉선과 고리 전극</Link>
            <Link href="/gallium/release">분리 직후 0.1 ms의 전하</Link>
            <Link href="/gallium/rim">접촉선이 가린 첫 신호</Link>
            <Link href="/gallium/balance">여섯 전극이 구분하지 못하는 사례</Link>
            <Link href="/gallium/voltage">보이지 않는 전하와 네온의 에너지</Link>
            <Link href="/gallium/board">같은 기판 두 장으로 읽기</Link>
            <Link href="/gallium/edge">가려진 접촉선을 보는 광선</Link>
            <Link href="/gallium/ratio">고속 촬영 없이 읽는 이동과 무신호 상한</Link>
            <Link href="/gallium/focus">LED 광량과 전하의 판정</Link>
            <Link href="/gallium/timing">첫 측정 전의 전하 범위</Link>
            <Link href="/gallium/decay">분리 속도와 유리의 누설</Link>
            <Link href="/gallium/layer">필름 안에서 빛을 낸다면</Link>
            <Link href="/gallium/induction">섬광과 전류를 같은 시각에 읽기</Link>
            <Link href="/gallium/reader">세 판으로 자국 읽기</Link>
          </div>
          <h3>빛을 반사하는 방울을 움직이는 방법</h3>
          <div className={s.rel}>
            <Link href="/gallium/orbit">방울을 오른쪽에 머물게 하는 회전</Link>
            <Link href="/gallium/center">수압으로 휘어지는 두 막</Link>
            <Link href="/gallium/season">4 mm로 키워 18~30°C에서 비교</Link>
            <Link href="/gallium/park">유리와 방울 사이에 남는 오일막</Link>
            <Link href="/gallium/halo">오일 속 검은 고리와 전하의 상한</Link>
            <Link href="/gallium/turn">움직임과 실제로 떨어지는 순간</Link>
            <Link href="/gallium/loupe">은빛 방울을 키워 보는 조명과 3D 조립</Link>
            <Link href="/gallium/loupe/desk">종이로 확인하는 렌즈와 거울, 국내 부품비</Link>
            <Link href="/gallium/loupe/seal">막 뒤의 산소와 열팽창, 오일 통로 3D 도면</Link>
            <Link href="/gallium/transit">오일 속을 지나가는 방울과 두 표면</Link>
            <Link href="/gallium/transit/measure">실제 영상에서 3·6·7 mm를 지나는 시각</Link>
            <Link href="/gallium/attraction">유리 전하가 당기는 힘과 오일막</Link>
            <Link href="/gallium/oxygen">기포가 없어도 남는 산소와 전하의 영향</Link>
            <Link href="/gallium/memory">전하가 있는데도 보이지 않는 경우</Link>
            <Link href="/gallium/pass">방울이 지나갈 때 읽는 두 전극</Link>
            <Link href="/gallium/vane">판을 움직일 때 드러나는 안팎의 혼동</Link>
            <Link href="/gallium/relax">유리와 오일의 시간 차이로 분리하기</Link>
            <Link href="/gallium/current">26분 판독과 실제 회로의 한계</Link>
            <Link href="/gallium/track">영상 속 기포와 방울의 속도 측정</Link>
            <Link href="/viewer?model=oildrum">회전 원통 3D 관찰실</Link>
          </div>
          <h3>한 방울이 떨어진 뒤 전하와 빛을 검증하는 실험</h3>
          <div className={s.rel}>
            <Link href="/gallium/bounce">갈륨 방울의 충돌 전후 비교</Link>
            <Link href="/gallium/catch">파형에서 남은 전하 읽기</Link>
            <Link href="/gallium/sleeve">측정 전극이 바꾸는 전기장</Link>
            <Link href="/gallium/lift">방울과 유리 사이의 네온</Link>
            <Link href="/gallium/annular">세 신호가 같은 두 자국</Link>
          </div>
          <h3>접촉대전 없이 금속에 전하를 나누는 실험</h3>
          <div className={s.rel}>
            <Link href="/gallium/split">외부 전극과 두 방울</Link>
            <Link href="/gallium/posts">얇은 창과 받침의 위치</Link>
            <Link href="/gallium/ammeter">분리 중의 전류</Link>
            <Link href="/gallium/loop">끝점의 잔량 판독기</Link>
            <Link href="/gallium/twins">두 금속 사이 전자의 귀환</Link>
            <Link href="/viewer?model=split">관찰창 회전·분해</Link>
          </div>
          <h3>용기와 기체의 조건</h3>
          <div className={s.rel}>
            <Link href="/gallium/bridge">두 면을 잇는 금속 방울</Link>
            <Link href="/gallium/facing">두 면에 남은 전하</Link>
            <Link href="/gallium/liner">안판 앞뒤의 방전</Link>
            <Link href="/gallium/flex">휨과 실제 간격</Link>
            <Link href="/gallium/avalanche">전자와 이온이 돌아오는 곳</Link>
            <Link href="/gallium/patch">전하를 남기고 2 mm 더 가면</Link>
            <Link href="/gallium/back">유리 밑에 빈틈을 두는 실험</Link>
            <a href="#model">3D 관찰</a>
          </div>
          <h3>전자 하나에서 실내의 눈까지</h3>
          <div className={s.rel}>
            <Link href="/gallium/pulse">한 면의 320 µs</Link>
            <Link href="/gallium/relay">양면의 섬광과 소멸</Link>
            <Link href="/gallium/flash">파장과 입사량 지도</Link>
            <Link href="/gallium/uv">자외선과 형광</Link>
            <Link href="/gallium/guide">집광판과 통로</Link>
          </div>
        </details>
      </Section>
      <Section id="fusion" n="02 / 09" title="두 개의 반사광이 하나가 되는 과정">
        <p>
          상온에서 액체인 금속의 매력은 거울이면서 계속 모양을 바꾼다는 점입니다. 가장 잘 보이는 광원을 찾기
          위해 폭이 다른 긴 조명을 두고 방울 표면의 기울기가 변할 때마다 반사 방향을 다시 계산했습니다.
        </p>
        <Fusion />
        <p>
          두 방울은 각각 0.25 g입니다. 산화막이 끊어져 가운데에 금속이 이어졌다고 놓고 시작합니다. 합쳐질 때
          자유 표면이 줄면 에너지가 내려갑니다. 반대로 두껍게 솟아오르면 중력 에너지가 늘고, 바닥을 적신
          면적도 에너지에 기여합니다. 이 세 항을 함께 줄이되 금속의 부피는 고정했습니다. 산화막은 실제로{" "}
          <a href="https://doi.org/10.1002/adfm.202308116">두 방울의 합류 자체를 막을 수 있습니다</a>.
        </p>
        <details>
          <summary>속도와 형상을 따로 계산한 이유</summary>
          <p>
            공간을 작은 칸으로 나누고 각 칸에 기체 0, 금속 1, 경계는 그 사이인 값 u를 둡니다. 경계가 길수록,
            한 칸에서 두 물질이 섞일수록 에너지를 더하는 확산 계면법입니다. 벽에는 접촉각, 높이에는 중력에
            따른 항을 둡니다. h(u) = 3u² − 2u³로 부피를 세고 매 단계 압력 항을 조절해 그 합을 일정하게
            유지합니다.{" "}
            <a href="https://pubs.rsc.org/en/content/articlehtml/2025/sm/d5sm00593k">
              접촉선과 위상장 모델 연구
            </a>
          </p>
          <p>
            이 계산은 표면이 안정되는 경로를 찾습니다. 관성과 진동, 산화막 파열 이후 실제 점도는 시간 축으로
            환산하지 않았습니다. 실제 흐름과 비교할 때는 합류 여부, 최종 높이와 폭을 먼저 봅니다. 속도는
            물체를 옆에서 촬영한 원본으로 비교합니다.
          </p>
          <Grid
            heads={["격자", "반복", "높이 mm", "가로 × 세로 mm", "부피 상대 편차"]}
            rows={fusion.checks.map((r) => [
              r.dx + " mm",
              r.steps,
              r.height.toFixed(3),
              r.length.toFixed(3) + " × " + r.width.toFixed(3),
              r.drift.toExponential(2),
            ])}
          />
          <p>
            별도로 푼 축대칭 방울의 높이는 {fusion.reference.height.toFixed(3)} mm, 지름은{" "}
            {fusion.reference.diameter.toFixed(3)} mm입니다. 최세 격자에서는 자유에너지가{" "}
            {fusion.frames[0].energy.toFixed(2)}에서 {fusion.frames.at(-1)!.energy.toFixed(2)} µJ로
            내려갔습니다. 광학 장면은 각 단계의 3차원 등위면을 다시 만들고 부피 오차를 없애기 위해 길이를 최대
            0.31% 보정했습니다. 금속의 반사율과 조명 세기는 연출 변수입니다.
          </p>
          <Download file="metal-fusion.csv">151단계의 크기와 에너지</Download>
        </details>
      </Section>
      <Section id="evidence" n="03 / 09" title="관찰된 것과 추론한 것을 분리하기">
        <p>
          <a href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1759s">원영상 29분 19초</a>에서 갈륨계 합금은
          유리병 벽을 적십니다. 제작자는 시야가 가려지고 전기적으로 이어질 수 있다고 말합니다. 공개한 장면에는
          이 합금을 넣은 네온 셀에서 전하와 섬광을 동시 측정한 기록이 없습니다.{" "}
          <a href="https://hackaday.com/2026/07/16/a-sloshing-mercury-powered-neon-light/">Hackaday 해설</a>
          에는 40 mTorr가 나오지만{" "}
          <a href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1592s">원영상의 26분 32초</a>는 40 Torr를
          지칭합니다. 두 수치는 1,000배 다릅니다.
        </p>
        <p>
          특히 <a href="https://www.youtube.com/watch?v=0Y-9GbsS9Fg&t=1612s">링크에 지정된 26분 52초</a>에는
          외부 테슬라 코일을 켜고 작은 구슬을 비추는 장면이 나옵니다. 은빛 구슬과 빛이 따라붙는 모습은 미감의
          기준으로 삼고, 무전원 대전량의 증거에서는 제외했습니다.
        </p>
        <p>
          <b>갈륨계라고 모두 같은 재료는 아닙니다.</b> 아래에서 Ga는 순수 갈륨, EGaIn은 갈륨·인듐의 공정 합금,
          Galinstan은 갈륨·인듐·주석을 주성분으로 하는 특정 상용 합금입니다. 공정 합금은 그 계에서 녹는 온도가
          낮아지는 특정 조성입니다. 액체 상태의 순수 갈륨으로 얻은 값을 상온의 합금에 대입할 수 없습니다.
        </p>
        <Grid
          heads={["실험과 출처", "실제로 측정한 내용", "여기서 얻는 판단"]}
          rows={[
            [
              <a key="a" href="https://www.nature.com/articles/34617">
                Budakian 등 · 1998
              </a>,
              "수은과 유리의 경계가 붙었다 미끄러지는 현상과 아주 짧은 방전",
              "매끈한 이동과 강한 국부 방전이 늘 같이 생긴다고 볼 수 없습니다.",
            ],
            [
              <a key="b" href="https://doi.org/10.1002/adfm.201501331">
                Tang 등 · 2015, 그림 3
              </a>,
              "같은 Kapton 필름에서 Hg 250.1 nC, 액체 Ga 50.7 nC. 면적당 416.8과 84.5 µC/m²",
              "Ga에서 약 5분의 1로 줄었습니다. 저자들은 잔류물이 전기장을 일부 가렸다고 해석했습니다. 유리 위 합금의 비율은 모릅니다.",
            ],
            [
              <a key="c" href="https://www.nature.com/articles/ncomms9376#Fig4">
                Zi 등 · 2015, 그림 4
              </a>,
              "아르곤에서 FEP와 Galinstan, 액체 Ga를 각각 접촉·분리해 133.24, 218.64 µC/m². 이 논문에서는 FEP가 음으로 대전될 때 밀도를 양으로 기재",
              "갈륨계 합금에도 측정 가능한 조합이 있습니다. 이 수치는 움직이는 유리벽의 잔류 밀도와 다릅니다.",
            ],
            [
              <a key="chen" href="https://lab.semi.ac.cn/library/upload/files/2020/12/161740317.pdf#page=41">
                Chen · 2019, 그림 2.4
              </a>,
              "갈륨계 합금과 접촉한 PTFE 등 고분자 6종은 질소·아르곤에서 모두 양전하. 공기에서는 산화막 때문에 합금 실험을 수행하지 못함",
              "표의 빗금은 미측정입니다. 이 조합에서 대전이 가능하다는 단서는 있지만 유리와 네온 조건은 빠져 있습니다.",
            ],
            [
              <a key="d" href="https://www.nature.com/articles/s41467-020-15926-1#Tab1">
                Zou 등 · 2020, 표 1
              </a>,
              "수은 상대 플로트 유리 +40.20, 붕규산 유리 +38.63, 초고온 석영 유리 −62.66 µC/m²",
              "유리 종류가 달라지면 부호까지 달라졌습니다. 합금의 부호도 측정해야 합니다.",
            ],
            [
              <a
                key="e"
                href="https://www.frontiersin.org/journals/materials/articles/10.3389/fmats.2021.692273/full"
              >
                Frontiers in Materials · 2021
              </a>,
              "갈륨의 산화와 Kapton에 남는 자국을 비교했고 최종 장치에는 수은을 채택",
              "산화와 오염은 제작을 막는 실제 사례입니다. 수은은 여기서 문헌 대조에만 씁니다.",
            ],
            [
              <a key="tilt" href="https://hit.alljournals.cn/html/mst_cn/2021/4/20210411.html">
                유리 기울기 스위치 · 2021
              </a>,
              "공기 중 5 µL Ga–In–Sn–Zn 방울의 정적 접촉각은 유리에서 129.2°, PTFE를 입힌 유리에서 159.5°. 스위치는 아르곤 환경에서 제작",
              "유리와 합금 사이에 막을 두면 퍼짐을 줄일 수 있습니다. 전류는 액체로 회로를 연결해 측정했습니다. 분리 후 남는 전하량은 알 수 없습니다.",
            ],
            [
              <a key="f" href="https://doi.org/10.1016/j.apsusc.2026.166952">
                Ren 등 · 2026
              </a>,
              "PTFE 위의 액체 금속과 전극 가장자리를 이용한 발전기에서 40 V, 768 nA, 4.79 nC를 보고",
              "전극 경계의 효과로 출력 전압이 약 26배가 된 사례입니다. 유리에서 생성되는 전하량이나 직접 발광의 배수가 아닙니다.",
            ],
            [
              <a key="zhang" href="https://doi.org/10.1002/adma.73450">
                Zhang 등 · 2026, 그림 2e
              </a>,
              "수은 10.42 nC, 갈륨 10.33 nC. 관 안에서 물이 움직이고 바깥의 액체 금속은 전극 역할",
              "두 수치가 비슷해도 유리와 이동하는 금속 사이의 접촉 대전량을 비교할 수 없습니다.",
            ],
          ]}
        />
        <p>
          전하 밀도는 단위 넓이에 남은 전하입니다. 1 µC/m²는 1 pC/mm²와 같습니다. 위의 면적당 값은 실험마다
          단락 상태의 전달 전하, 표준화된 접촉·분리 등 측정 정의가 다릅니다. 특히{" "}
          <b>같은 유리, 같은 합금 조성, 같은 산소·수분, 같은 미끄럼 이력과 네온 조건</b>에서 수은과 직접
          비교한 값은 확인하지 못했습니다. 문헌 수치를 아래의 발광 기준으로 나눠 성공 판정을 내리지 않습니다.
        </p>
        <p>
          수은과 PTFE 필름을 질소에서 접촉시킨 연구끼리도 부호가 일치하지 않습니다.{" "}
          <Link href="/gallium/sign">논문을 대조하고 유리 양쪽에서 동시에 읽는 설계</Link>를 검토했습니다.
          같은 자국에 유도된 전하와 표면에 남은 얇은 층의 전위차가 따로 존재할 때, 전하가 거의 없는데도 큰
          값을 읽을 수 있습니다.
        </p>
        <p>
          넓은 센서에서 신호가 거의 사라져도 표면의 좁은 영역에는 전하가 남을 수 있습니다. 이때{" "}
          <Link href="/gallium/layer#map">얇은 덮개 아래의 형광 입자가 받는 전기장</Link>을 따로 계산했습니다.
          실제로 서로 다른 부호의 무늬가 남는지도 측정해야 합니다.
        </p>
        <details>
          <summary>코팅에 관한 추가 단서와 한계</summary>
          <p>
            <a href="https://patents.google.com/patent/EP0723942A1/en">온도계·기압계용 유리 처리 특허</a>는
            유리 표면을 화학적으로 바꾸는 방법을,{" "}
            <a href="https://patents.google.com/patent/CN110010403A/en">갈륨계 기울기 스위치 특허</a>는 용기와
            전극의 표면을 따로 다루는 설계를 제안했습니다. 특허는 접근법의 선례입니다. 반복 대전 성능을 입증한
            시험표로 쓰지 않았습니다.
          </p>
          <p>
            <a href="https://doi.org/10.1109/TNANO.2022.3154593">산화갈륨을 입힌 평판 연구</a>에서는 기판의
            산화물과 액체 표면에 자연 생성된 막을 구분했습니다. 유리 위 정적 접촉각이 94.30°에서 증착 후
            137.69°로 커졌습니다. 방울이 덜 퍼지는 결과이고, 같은 방울의 반복 미끄럼과 대전은 추가로 확인해야
            합니다. <a href="https://www.nature.com/articles/s41467-025-66383-7">2025년 EGaIn 박리 연구</a>
            에서는 느린 분리와 큰 국소 접촉각이 깨끗한 분리에 중요했습니다. 수직으로 떼는 결과를 옆으로 구르는
            조건으로 옮기려면 분리 속도와 접촉선 모양을 같이 재야 합니다.
          </p>
          <p>
            <a href="https://doi.org/10.1002/smll.74609">2026년 매몰 계면 연구</a>에서는 질화규소 창 아래에
            묻힌 산화물을 분석하고, 별도 유리 실험에서 흡착수와 기포를 조사했습니다.{" "}
            <Link href="/gallium/oxide#stock">작은 용기 속 산소와 유리에 붙은 물을 나눈 계산</Link>은 산소
            농도 하나만으로 자국의 양을 정할 수 없는 이유를 보여 줍니다.
          </p>
        </details>
      </Section>
      <Section id="wetting" n="04 / 09" title="금속 안쪽은 액체여도 겉은 달라진다">
        <p>
          갈륨계 금속을 공기에 노출하면 표면에 산화막이 자랍니다. 이 얇은 막은 늘어났다 찢어지거나 유리에 붙은
          채 남을 수 있습니다. 안쪽의 금속, 바깥 산화막, 유리와 흡착수 중 무엇이 실제로 닿는지가 달라집니다.
          자국이 반짝인다는 사실만으로 전기가 연결됐다고 판단할 수 없습니다.{" "}
          <a href="https://pubs.rsc.org/en/content/articlehtml/2024/nh/d4nh00067f">
            2024년 갈륨계 액체 금속 계면 리뷰
          </a>
        </p>
        <p>
          방울 가장자리가 앞으로 넓어질 때의 각도를 전진각, 뒤에서 물러날 때의 각도를 후퇴각이라고 합니다. 두
          각도의 차이가 크면 경계가 바닥에 붙잡힐 수 있습니다. 방울의 모양은 중력과 휜 표면이 만드는 압력
          차이를 높이별로 맞추는 <b>영–라플라스 방정식</b>으로 구했습니다.
        </p>
        <Shape />
        <p>
          0.50 g, 형상계수 1에서 유리는 약 10.2°, AF는 약 3.6°부터 움직일 가능성이 있습니다. 하지만 바닥 접촉
          면적은 20.95에서 14.91 mm²로 약 29% 줄어듭니다. <b>같은 길이만큼 진행할 때</b> 새로 닿는 넓이는 접촉
          폭에 비례하므로 이때의 감소율은 약 16%입니다. 정지 면적과 쓸고 간 면적을 혼용하면 재료 순위를 잘못
          매깁니다.
        </p>
        <details>
          <summary>여기서 말하는 AF와 유리, 계산식</summary>
          <p>
            <a href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
              Liu·Sen·Kim의 원문
            </a>
            에서 소다석회 유리와 약 170 nm Teflon AF를 비교한 전진·후퇴각을 썼습니다. 산소가 1 ppm 미만인 질소
            환경이며 표면장력은 28 °C에서 534.6 ± 10.7 mN/m였습니다.{" "}
            <a href="https://escholarship.org/uc/item/1657f1dp">후속 논문</a>도 산화 이력의 중요성을 다룹니다.
            이미 산화된 방울을 단순히 밀폐하는 행위가 이 상태를 보장하지 않습니다.
          </p>
          <p>
            밀도는{" "}
            <a href="https://ebrary.net/179554/engineering/properties_gallium_based_liquid_metal_alloys">
              대표 물성
            </a>
            을 참고해 6,440 kg/m³로 둔 가정입니다. 원호 길이를 따라 반경과 높이를 적분하며 부피가 질량÷밀도와
            맞도록 꼭대기의 곡률을 조절합니다. 경사진 면의 힘은 mg sin α와 kγw(cos θᵣ − cos θₐ)를 비교합니다.
            w는 바닥과 닿은 폭입니다.{" "}
            <a href="https://pubs.acs.org/langd5/article/41/18/11785/3746405/Furmidge-Equation-Revisited">
              Furmidge 식의 형상계수
            </a>
            는 실측 기울기로 역산해야 합니다.
          </p>
          <p>
            AF는 비정질 불소수지입니다. 전하 밀도 실험에 쓰인 FEP, 요철이나 발전기 연구에서 사용한 PTFE와
            제품·표면 처리가 다릅니다. 위 각도를 세 재료에 같이 적용하지 않았습니다.
          </p>
        </details>
      </Section>
      <Section id="texture" n="05 / 09" title="잘 구르면서 필요한 만큼은 닿게 하려면">
        <p>
          두 가지 구조를 비교합니다. <Link href="/gallium/bridge">두 판에 방울이 모두 닿는 관찰창</Link>은
          출발점과 도착점을 감추고, <Link href="/gallium/facing">양쪽 유리의 전하가 반대인 경우</Link>에는
          중간의 기체 안에 강한 전기장을 만들 수 있습니다. 남긴 전하의 절댓값 합을 똑같이 고정하면 오히려 한
          면에 집중할 때의 증식 계수가 높았습니다. 실측 부호와 전하량이 설계를 가릅니다.
        </p>
        <p>
          <b>관찰창과 접촉 바닥을 분리합니다.</b> 투명한 위쪽 창은 금속이 직접 지나가지 않는 곳에 둡니다.
          아래만 바꿀 수 있는 시편을 기관에 의뢰합니다. 이렇게 하면 접촉면의 광학 투명도와 대전 성능을 한
          재료로 해결할 필요가 줄어듭니다. 사용자가 완성품을 열어 바닥을 바꾸는 구조는 피합니다.
        </p>
        <Grid
          heads={["시험 바닥", "분리해서 확인할 변수", "탈락 신호"]}
          rows={[
            ["가공하지 않은 유리", "기본 접촉량과 산화에 따른 자국", "반복할수록 붙거나 창을 가림"],
            ["매끈한 FEP 한 장", "재료가 바뀌었을 때 대전의 부호와 수명", "움직이더라도 전하가 빨리 사라짐"],
            [
              <a key="oxide" href="https://doi.org/10.1109/TNANO.2022.3154593">
                산화갈륨 증착 유리
              </a>,
              "표면만 바꾼 유리로 퍼짐과 잔류 확인",
              "정적 각도만 크고 뒤쪽 경계가 붙잡힘",
            ],
            [
              <a key="polymer" href="https://doi.org/10.1021/acs.langmuir.1c00689">
                플라스마 처리 수지
              </a>,
              "보고된 전진·후퇴각 차이 8.2~10.7°가 반복 이동에서도 작은지",
              "처리면이 노화하거나 금속과 함께 벗겨짐",
            ],
            [
              "같은 FEP의 가로 홈",
              "바닥 재질을 유지하면서 잔류막의 연결을 끊는 효과",
              "틈에 스며들거나 접촉량이 너무 줄어듦",
            ],
            [
              "미세 돌기 대조군",
              "가장 작은 접촉률에서 흐름이 회복되는지",
              "빛이 약하지만 움직인다면 반사형에만 사용",
            ],
          ]}
        />
        <p>
          산화된 갈린스탄 7.8 µL를 쓴{" "}
          <a href="https://engineering.purdue.edu/oxidemems/conferences/mems2012/PDFs/Papers/254_0878.pdf#page=3">
            MEMS 2012 실험
          </a>
          에서는 특정 불소계 표면 처리와 미세 기둥 배열에서 175 µm 주기일 때 미끄럼각 17.4°를 보고했습니다.
          275 µm보다 넓은 주기에서는 움직이지 않았습니다. 이 수치는 해당 표면과 방울의 결과입니다. 아래 제안은
          가공이 더 단순한 평행 홈입니다.
        </p>
        <p>
          이동 방식도 통제합니다.{" "}
          <a href="https://doi.org/10.1021/acs.langmuir.6c03241">2026년 산화된 Galinstan의 충돌 연구</a>에서는
          거칠기가 높아지면서 비산이 시작되는 속도가 낮아졌습니다. 기울여 천천히 움직이는 시험에서 성공해도
          흔드는 오브제에 그대로 적용하기 어렵습니다.{" "}
          <a href="https://doi.org/10.1021/acsami.8b13099">거친 코팅을 이용한 공기 중 이동 사례</a>는 전문
          기관의 대조군으로 남깁니다.
        </p>
        <Ridges />
        <p>
          <Link href="/gallium/optics">유리를 통해 두 표면 사이의 틈을 읽는 시험대</Link>로 방울이 닿아 보이는
          면적과 실제로 가까운 면적을 비교합니다. 구리 센서가 빛을 가릴 수 있어 광학 전용 시편과 전하 측정
          시편을 분리합니다.
        </p>
        <p>
          가설은 가로로 끊어진 바닥에서 금속이 짧은 자국만 남기고 다음 받침으로 넘어간다는 것입니다. 먼저 홈
          없는 판에서 현미경으로 잔류막을 확인합니다. 홈의 유무만 다른 시편을 서로 비교해, 같은 이동거리와
          노출 넓이에서 <b>연결된 자국의 길이는 줄고 유효 전하는 남을 때</b> 다음 단계로 보냅니다.
        </p>
        <details>
          <summary>계산한 압력과 실제 시험의 차이</summary>
          <p>
            긴 슬릿의 모세관 진입압은 −2γ cos θ / 홈 폭으로 놓습니다. 하중은 정적 방울 정점의 2γ/R, ρgh,
            속도에 대한 ρv²/2를 합친 비교치입니다. 접촉선이 모서리에서 고정된 원호의 곡률반경을 γ/하중으로
            놓고 처짐을 구합니다. 진입압이 높아도 홈 깊이가 처짐보다 얕거나 금속막이 양쪽을 잇는다면 기대한
            역할을 하지 못합니다.
          </p>
          <p>
            산화막의 항복과 표면장력을 분리하기 위해 의도적으로 깨끗한 계면의 식부터 썼습니다. 산화된 합금이
            모세관에 진입할 때는 추가 저항이 생길 수 있습니다.{" "}
            <a href="https://weitzlab.seas.harvard.edu/files/weitzlab/files/2008_afm_dickey.pdf#page=7">
              Dickey 등의 미세 유로 연구
            </a>
            와{" "}
            <a href="https://www.sciencedirect.com/science/article/pii/S0021979716310670">
              저비용 표면 가공 선례
            </a>
            를 참고하되, 산 처리와 분무 코팅은 가정 실험에서 제외했습니다.
          </p>
        </details>
      </Section>
      <Section id="wake" n="06 / 09" title="자국의 전하가 기체를 켤 수 있을까">
        <p>
          0.50 g 방울이 오른쪽으로 움직이고, 왼쪽의 유리 위에는 음전하가 남는 경우부터 풉니다. 반대 부호의
          전하는 방울에 있습니다. 양쪽을 합하면 0입니다. 이 상태에서 가속된 전자가 네온 원자에 충돌해 다른
          전자를 떼어 내면 전자가 늘어납니다. 늘어난 전자로 인해 다음 세대의 전자가 충분히 생기면 방전이
          이어질 수 있습니다.
        </p>
        <p>
          실제 부호는 재료와 표면 상태로 결정됩니다. 부호를 뒤집으면 전자의 출발면도 바뀝니다. 그때는 양이온
          등이 닿아 새 전자를 내놓는 비율인 <b>2차 방출 계수 γ</b>를 다른 표면의 값으로 다시 정해야 합니다.
          여기서 γ는 표면장력 기호와 용도가 다릅니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>여기서 구하는 값은 한 경로가 유리해지는 지점입니다.</b> 깨끗한 바닥의 4.99 µC/m²를 그대로 넣어
            전자 충돌과 이온 귀환까지 추적하면, γ = 0.03에서 장기적으로 한 세대가 0.23배만 남습니다. 희미한
            들뜸이 생기더라도 방전이 이어지기 어렵습니다.{" "}
            <Link href="/gallium/avalanche#outcome">전자 한 개에서 시작해 다시 계산한 결과</Link>
          </p>
          <p>
            전하 자체를 늘리기 어렵다면 기체 쪽에 걸리는 전기장을 바꿀 수 있습니다.{" "}
            <Link href="/gallium/back">표면과 금속을 그대로 두고 유리 밑의 간격을 바꾸는 설계</Link>에서 같은
            양의 전하를 넣은 경우와 접촉 대전량까지 달라지는 경우를 비교했습니다.
          </p>
        </div>
        <Wake />
        <h3>표면의 절반이 가려진 세 가지 경우</h3>
        <p>
          같은 4 mm 자국, 40 Torr, γ = 0.03에서 면적과 연결을 바꿨습니다. 이 압력은 비교를 위한 한 점입니다.
          아래는 중앙 한 줄에 그치지 않고 좌우 대칭을 이용해 드러난 영역의 절반에서 135개 출발점을 검사한
          결과입니다.
        </p>
        <EnergyTable />
        <p>
          먼저 절반에 전하가 없다고 놓습니다. 그 자리에 전기적으로 고립된 금속 조각을 더하면 조각의 순전하는
          0이어도 내부의 전하가 재배치됩니다. 이 조각과 방울의 전위를 같게 놓으면 필요한 밀도가 더 오릅니다.
          금속막이 75%를 차지하면 깨끗한 경우의 약 3.5배가 필요합니다. 반면 대전된 넓이가 줄어 총량은
          비슷하거나 더 작습니다. <b>센서에서 읽은 총 pC만으로는 이 차이를 알 수 없습니다.</b>
        </p>
        <SurfaceTest />
        <p>
          깨끗한 조건에서 개시 직전의 전기장 에너지는 약 11.5 nJ입니다. 초당 2회 같은 상태를 새로 만들고 저장
          에너지를 전부 꺼낸다고 놓아도 이 기여분은 평균 23 nW입니다. 이것은 모든 방울의 발전 한계가 아닙니다.
          한 번의 방전 조건만 만족해서는 지속적으로 밝은 인테리어 조명을 설계할 근거가 부족합니다.
        </p>
        <details>
          <summary>전기장, 이온화 적분과 수치 검산</summary>
          <p>
            유리 1 mm 위에 등전위 방울과 전하가 남는 띠를 놓았습니다. 이 계산에는 아래 센서가 없습니다. 균일한
            표면 전하 1 µC/m²에 대한 전기장을 유전율이 다른 층에서 풀었습니다. 전기장이 선형으로 변하는
            범위에서 전하 밀도를 0.05부터 200 µC/m²까지 로그 간격 900개로 비교했습니다. 기체 온도는 293.15
            K입니다.
          </p>
          <p>
            전자 한 개가 단위 거리에서 이온을 만드는 횟수를 α라 합니다. 전기장과 기체 입자수 밀도의 비 E/N을
            계산해{" "}
            <a href="https://mail.ipb.ac.rs/~sasha/papers/16-Petrovic_Dujko_09_jpd_Review.pdf#page=22">
              Petrović 등의 표 2
            </a>
            에서 네온의 α/N을 얻습니다. 이때 1 Td는 10⁻²¹ V·m²입니다. 경로를 따라 α를 더한 값이 ln(1 + 1/γ)
            이상인 첫 밀도를 찾습니다. γ = 0.03에서는 약 3.54입니다.{" "}
            <Link href="/discharge#avalanche">전자 증폭을 한 세대씩 계산하기</Link>
          </p>
          <p>
            10~9,000 Td 범위를 한 번이라도 벗어나거나, 마지막 격자에서 빠진 전위차가 10% 이상이면 그 경로는
            버렸습니다. 분리된 금속 조각은 방울로 이어지는 경로에서 제외했습니다. 조각과 방울 사이의 절연
            간격은 한 격자 크기로, 조각을 연결한 대조군에서도 같은 모양을 유지했습니다. 전하를 한쪽에 집중시킨
            사례는 총량은 같게 두고 거리에 따라 exp(±0.65 x)를 곱해 정규화했습니다. x의 단위는 mm입니다.
          </p>
          <Grid
            heads={["계산", "깨끗함", "연결막 50%", "연결막 75%"]}
            rows={[
              ["2차원 0.05 mm", at40(two.clear), at40(two.half), at40(two.heavy)],
              ["3차원 0.20 mm", at40(three.clear), at40(three.half), at40(three.heavy)],
              ["3차원 0.125 mm", at40(three.fine), at40(three.halfFine), at40(three.heavyFine)],
            ]}
          />
          <p className="hint">
            중앙 단면에서 구한 µC/m²입니다. 2차원은 옆으로 무한히 긴 띠와 바깥 절연 경계, 3차원은 유한한 폭과
            먼 접지 경계를 씁니다. 둘의 차이에는 차원과 경계 효과가 함께 들어 있습니다.
          </p>
          <p>
            3차원에서는 표면 전하를 먼저 풀고 독립적으로 부피 격자를 다시 풀어 금속 전위가 일치하는지
            확인했습니다. 0.20 mm에서 시작점을 135개에서 403개로 늘리면 깨끗한 조건은 4.99에서 4.95로
            바뀝니다. 같은 위치를 더 잘게 나누는 검사입니다. 0.125 mm의 651개에서는 4.86입니다. 유효 숫자 둘
            이상으로 물성을 역추정하지 않습니다.
          </p>
          <p>
            근사에서 확인되지 않는 핵심은 좁은 곳에서 전자가 충분히 빨리 평형에 이르는지, 처음 전자가 언제
            생기는지, 방전 중 전하가 얼마나 빨리 줄어드는지입니다. 전자 에너지가 경로에 따라 달라지고
            공간전하가 생기면 정전기장의 적분과 달라집니다. 실제 경로는 방전 직전의 전하 추정값, 광센서 펄스
            시각과 잔류 전하를 같은 시계로 기록해 반증합니다.
          </p>
        </details>
        <p>
          지금까지는 방울이 지나간 자리에 전하가 그대로 남아 있다고 가정했습니다.{" "}
          <Link href="/gallium/slide">방울의 앞뒤에서 일어나는 일을 한 단계씩 계산</Link>하면, 금속 가장자리로
          전류가 흐르는지에 따라 같은 양을 만들어도 점화에 필요한 초기 밀도가 크게 달라집니다.
        </p>
        <div className="actions">
          <Download file="metal-wake.csv">2D 단면</Download>
          <Download file="metal-wake3d.csv">3D 중앙 단면</Download>
          <Download file="metal-tracks.csv">전 영역 비교</Download>
        </div>
      </Section>
      <Section id="measure" n="07 / 09" title="대전 부족과 누설을 구별하는 실험">
        <p>
          전기적으로 빠져나갈 길이 있는 만큼 전하는 줄어듭니다. 전기용량 C에 모여 있는 전하가 저항 R을 통해
          샌다고 단순화하면 남는 비율은 exp(−t/RC)입니다. 예를 들어 C = 1 pF, t = 100 ms라면 절반을 남기려면
          약 144 GΩ가 필요합니다. 금속 자국이 희미한 것과 저항이 큰 것은 다른 문제입니다. 국소 무늬는 전체
          전하가 그대로여도 퍼지면서 사라집니다.{" "}
          <Link href="/gallium/decay#separation">분리 속도와 면저항을 바꾸는 계산</Link>에서 첫 측정 시각을
          정할 수 있습니다.
        </p>
        <p>
          측정기에는 먼저 드러난 유리와 이제 막 방울이 떠난 유리의 신호가 함께 들어옵니다.{" "}
          <Link href="/gallium/rings">두 판 바깥의 동심원 전극</Link>으로 위아래 면을 구분하고,{" "}
          <Link href="/gallium/release">마지막 1 ms에 드러난 면이 얼마나 보이는지</Link> 따져 봅니다.
          처음 분리된 양이 커도 빨리 사라지면 기록은 오차 안에 묻힙니다.
        </p>
        <Grid
          heads={["관찰 결과", "우선 의심할 원인", "다음에 하나만 바꿀 것"]}
          rows={[
            ["금속이 거의 움직이지 않음", "산화막과 접촉선 고정", "동일 합금으로 표면과 이력 비교"],
            ["구르지만 유리 뒤편이 흐림", "금속 또는 산화물 잔류", "위에서 비춘 영상과 투과광 영상을 비교"],
            [
              "이동 중만 큰 센서 신호",
              "이미 대전된 도체의 정전 유도",
              "비접촉 이동과 빈 셀을 같은 경로로 비교",
            ],
            [
              "분리 직후 충분한데 금방 약해짐",
              "연속막 또는 표면 누설",
              "기다린 시간별 감쇠와 잔류막 연결 상태를 기록",
            ],
            [
              "합계가 작고 위치에 따라 부호가 바뀜",
              "서로 상쇄된 전하 또는 표면 물질의 변화",
              "양면 동시 판독과 독립적인 전하 수지 비교",
            ],
            [
              "깨끗하게 떨어지고 유지되나 절대량이 적음",
              "재료 쌍의 전하 이동량 부족",
              "같은 접촉 면적에서 유리와 평탄 FEP 비교",
            ],
            [
              "잔류 전하가 커도 섬광이 없음",
              "국소 분포, 기체·방출 계수 또는 시야",
              "광학 검출 한계를 교정하고 독립된 발광 셀과 비교",
            ],
          ]}
        />
        <p>
          두 센서를 연결해 얻는 최대 신호와 실제 대전량은 다릅니다. 예를 들어 새 전하가 0인 채 100 pC를 들고
          지나가는 합성 시험 A에서는 표준 추정기가 약 −47 pC를 더 얻었다고 잘못 읽습니다. 이 문제를 검증하도록
          측정 기록과 전극 배치를 별도 페이지로 만들었습니다.
        </p>
        <div className="actions">
          <Link className="btn primary" href="/gallium/measure#analyzer">
            합성·실측 CSV 분석기 <Icon name="arrow" />
          </Link>
          <Link className="btn" href="/gallium/decay#fit">
            표면·내부 누설 분석기
          </Link>
          <Link className="btn" href="/gallium/measure#window">
            위치별 오차 확인
          </Link>
        </div>
      </Section>
      <Section id="model" n="08 / 09" title="금속이 닿는 곳과 빛이 들어오는 곳">
        <Assembly kind="gallium" />
        <p>
          <b>두 방울 합류</b>를 누르고 아래 막대를 옮기면 연결 부위가 굵어집니다. 원하는 단계에서 물체를 돌려
          아래쪽 접촉선을 확인할 수 있습니다. <b>평형 방울</b>을 누르면 정지한 방울 한 개로 돌아갑니다.
        </p>
        <details>
          <summary>3D에서 보이는 형상과 광학 영상의 차이</summary>
          <p>
            영상에 쓴 {loft.count}개의 계산 표면에서 각각 대칭인 4분의 1을 취했습니다. 길이 방향 {loft.nx}개
            단면에서 각 {loft.na + 1}개 방향으로 표면까지의 거리를 다시 쟀습니다. 화면에서 복원한 표면의 부피
            차이는 최대 {(100 * loft.relative).toFixed(3)}%입니다. 복원 꼭짓점에서 원래 삼각면까지의 최장
            거리는 {loft.max_mm.toFixed(4)} mm, 거꾸로 잰 값은 {loft.reverse_mm.toFixed(4)} mm입니다. 이
            비교는 계산 결과를 화면으로 옮기면서 생긴 차이만 나타냅니다. 합류 속도와 산화막 파열은 예측하지
            않았습니다.
          </p>
          <Download file="metal-loft.csv">단계별 형상 오차</Download>
        </details>
        <p>
          바닥은 76 × 26 × 1 mm, 가운데 비어 있는 공간은 너비 16 mm에 길이 64 mm, 높이 9 mm입니다. 위쪽 창의
          두께는 1.5 mm입니다. 양쪽의 가느다란 광원은 방울에서 가느다란 선으로 반사됩니다. 계측할 때는 바닥
          밑의 두 판과 영상에 찍힌 중심을 맞추고, 직접 발광을 검증할 때는 광원과 유도 전극을 제외한 독립
          시편을 씁니다.
        </p>
        <p>
          STEP은 바닥·간격재·덮개·두 측정판의 명목 치수를 정한 형상입니다. 외관 모형에는 광원과 받침이
          보입니다. 밀봉재, 압력 등급, 누출 방지와 파손 안전을 확보한 용기로 제작하려면 방호와 시험을 포함한
          별도 설계가 필요합니다. 도면의 시험 셀을 감압하거나 가정에서 합금을 채우지 않습니다.
        </p>
        <div className="actions">
          <Download file="metal-cell.step">치수 STEP</Download>
          <Download file="flow-print.svg">A4 위치 맞춤</Download>
          <Download file="metal-protocol.txt">실험 의뢰서</Download>
        </div>
      </Section>
      <Section id="decision" n="09 / 09" title="실내 오브제로 가져갈 수 있는 조건">
        <p>
          전하는 생기지만 빛이 보이지 않을 때는 방울이 <b>떠난 뒤의 거리</b>도 변수입니다.{" "}
          <Link href="/gallium/patch">한 구역에 전하를 남기고 더 움직인 계산</Link>에서는 같은 95 pC로도
          전자가 다음 세대에 줄어들던 조건이 늘어나는 쪽으로 바뀝니다. 실제 합금과 유리가 그 양과 분포를
          만드는지가 첫 시험입니다.
        </p>
        <p>
          <b>무수은이라는 말만으로 인체 무해 판정을 내릴 수 없습니다.</b> 예를 들어{" "}
          <a href="https://www.sigmaaldrich.com/US/en/sds/aldrich/495425?userType=anonymous">
            Sigma 495425 갈륨·인듐 합금의 안전자료
          </a>
          는 삼킴 유해성과 금속 부식 가능성을,{" "}
          <a href="https://assets.thermofisher.com/DirectWebViewer/private/document.aspx?prd=ALFAA14634~~PDF~~MTR~~CGV4~~EN~~2026-08-05+11%3A23%3A28~~Gallium+Indium+Tin+eutectic~~#page=2">
            Thermo ALFAA14634의 2026년 8월 안전자료
          </a>
          는 심한 피부·눈 손상 경고를 표시합니다.{" "}
          <a href="https://www.sigmaaldrich.com/KR/ko/product/aldrich/495425">국내 495425 제품 정보</a>에는
          H290·H302와 함께 장기 또는 반복 노출에 따른 장기 손상(H372), 수생 생물에 대한 장기적인 유해성(H412)도
          표시돼 있습니다. 제품별로 조성과 위험 분류가 다르므로 국내 안전자료와 실제 파손 조건을 확인합니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>같은 품번에 서로 다른 조성이 기재돼 있습니다.</b> Thermo 014634.03의{" "}
            <a href="https://www.thermofisher.com/order/catalog/product/jp/en/014634.03">제조사 상품 설명</a>
            과 위 안전자료 3절은 Ga/In/Sn 중량비가 62/22/16입니다.{" "}
            <a href="https://assets.thermofisher.com/chem-specs-pdf/retrievePdf?rootSku=014634&sku=014634.03#page=1">
              같은 제조사의 규격서
            </a>
            에는 공급자 성적서 기준 66/20.5/13.5가 적혀 있습니다. 실제 로트의 시험성적서와 국내 안전자료를
            함께 대조하기 전에는 이 품번으로 조성·응고점과 안전성을 확정할 수 없습니다.
          </p>
          <p>
            <a href="https://thelabchemical.com/m/product.html?GfDT=bmt5W1hH&branduid=11782983&current_category=020001&mcode=001&scode=008&search=&sort=regdate&type=X&xcode=020">
              국내 판매처의 014634 표시가
            </a>
            는 1 g 182,600원(품절 표시), 10 g 265,100원입니다. 이 한 사례만으로 최저가를 정하지 않습니다. 10
            g에서 0.5 g의 비례 원가는 13,255원이지만 실제로 한 통을 사면 연구용 금속만으로도 5만 원 한도를
            넘습니다.{" "}
            <a href="https://rac.kcarbon.or.kr/test/jobs/usageCharge.do?pageIndex=12">
              한국탄소산업진흥원의 접촉각 분석 공개 요금
            </a>{" "}
            31,000원은 일반 항목의 참고값입니다. 이 합금의 접수 여부와 동적 대전 측정 비용은 별도입니다.
          </p>
        </div>
        <p>
          <a href="https://www.cdc.gov/niosh/ershdb/emergencyresponsecard_29750021.html">수은 증기 위험</a>{" "}
          때문에 수은 대조는 문헌으로만 합니다.{" "}
          <a href="https://ehs.princeton.edu/laboratory-research/laboratory-safety/laboratory-safety-manual/sec7h">
            감압 유리의 파손 위험
          </a>
          과 금속 누출은 전기 문제와 별개입니다. 산·알칼리로 산화막을 벗기거나 온도계를 분해하는 방안도 가정
          실험에서 제외합니다.
        </p>
        <Grid
          heads={["경로", "사용자가 보는 것", "현재 판단"]}
          rows={[
            [
              <Link key="air" href="/prism/bubble">
                상승 기포
              </Link>,
              "금속 대신 공기와 글리세린의 굽은 경계가 가는 빛을 반사함",
              "집에서 움직이는 거울의 느낌을 먼저 판정",
            ],
            [
              <Link key="p" href="/prism">
                수동 프리즘
              </Link>,
              "투명한 유체의 실제 움직임이 밝은 금속 무늬를 드러냄",
              "가정용 첫 시험. 금속 취급과 전원 없이 미감부터 평가",
            ],
            [
              "실제 금속과 외부광",
              "합금 표면 자체가 빛을 반사함",
              "전문 제작 밀폐품의 안전성·가격 확인 전까지 기관 시편에 한정",
            ],
            [
              "금속과 네온의 직접 발광",
              "분리된 전하가 만드는 순간 섬광",
              "대전량, 전하 유지, 무전원 섬광을 순서대로 실측",
            ],
            [
              <Link key="pressure" href="/gallium/pressure">
                방울 아래 얇은 막
              </Link>,
              "합금이 투명한 막을 눌러 그 아래의 마른 면을 유리에 닿게 함",
              "아래쪽 대전과 분리만 먼저 측정합니다. 막이 다시 열려야 다음 방울을 받을 수 있습니다.",
            ],
            [
              <Link key="z" href="/gallium/layer">
                얇은 형광층
              </Link>,
              "금속이 불소수지에서 떨어질 때의 전기장 변화로 고체가 발광할지 검토",
              "대전 지도와 차폐 실험이 먼저입니다. 물방울 관찰을 합금으로 확대하는 가설",
            ],
            [
              <Link key="c" href="/barometric#copper">
                구리 비교군
              </Link>,
              "고체가 부딪힐 때 생기는 섬광",
              "기체 검출 체계의 비교 참고. 금속 유동의 미적 판정에서 제외",
            ],
          ]}
        />
        <p>
          제품 후보에서는 카트리지를 사용자가 열 수 없어야 합니다. 1차 용기와 독립된 2차 수용부, 누출 감지,
          낙하·기울기·온도 반복 시험, 파손품 회수와 국내 적용 규격까지 검증해야 합니다. 반사형에서는 사용 중
          한 방향으로만 구르게 하는 받침을 두고, 손을 놓으면 원위치로 돌아가는 수동 구조부터 시험합니다.
          임의의 감압 유리병이나 열전도용 액체 금속을 집에 들여 이 단계를 생략하지 않습니다.
        </p>
        <p>
          국내에서{" "}
          <a href="https://afmall.co.kr/product/테프론-비점착-fep0100-폭004/350/">두께 0.1 mm FEP 제품</a>은
          4만 원으로 표시됩니다. 재단 옵션·배송·합금·밀봉과 측정비를 포함하지 않은 금액입니다. 기관용 시험은
          낱장 구매보다 보유 시편과 계측 장비를 사용할 수 있는 곳에서 먼저 견적을 받습니다. 현재 금속 셀
          전체가 5만 원 안에 든다는 근거는 없습니다.
        </p>
        <div className="actions">
          <Link className="btn primary" href="/prism">
            집에서 빛의 흐름 시험 <Icon name="arrow" />
          </Link>
          <Link className="btn" href="/action-plan#start">
            단계와 비용 비교
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
