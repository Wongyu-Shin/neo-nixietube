import { Part, Lead, Plate, Plans, Plan, Notes, End, Figures, Out, Step, Go } from "../../ui"
import { number as n, repo, won } from "../../paths"
import { initialize, total } from "../../build/bill"
import d from "../../data/orbit.json"
import fine from "../../data/orbitFine.json"
import pull from "../../data/orbitPull.json"
import rock from "../../data/rock.json"
import fields from "../../data/orbitField.json"
import { Timeline } from "../rock/timeline"
import { Budget, Drive, Hold, Tune } from "./knobs"
import { Field } from "./field"
import { Sensor } from "./sensor"
import { Line } from "./line"
import "../rock/rock.css"
import "./orbit.css"

export const metadata = { title: "원통을 한 바퀴 도는 액체금속 물결 · 바닥 코일과 네 전극" }
const a = d.reference
const refinedPull = pull.filter((r) => r.arcs === 31)
const code = repo + "/tree/main/workshop"
const prices = (id: string) => won(total(initialize(id), {}).known)
const area = (v: number) => n(v, 1) + " mm²"
export default function OrbitPage() {
  return (
    <>
      <Lead
        tag="02　/　액체금속　·　둘레를 도는 파도"
        title={
          <>
            유리벽을 따라
            <br />
            도는 은빛
          </>
        }
        aside={
          <Plate
            name="orbit-night-18"
            priority
            alt="코일을 모두 숨긴 호두나무 받침과 그 위의 세로 원통. 은빛 금속은 바닥에 모여 있다."
          />
        }
        trail={[
          ["motion", "영상과 3D"],
          ["drive", "받침 속 코일"],
          ["limits", "제작 오차"],
          ["sense", "진짜 전하 찾기"],
          ["light", "빛의 조건"],
          ["home", "제작 판단"],
        ]}
      >
        <p>
          세로로 세운 유리 원통의 바닥에 액체금속을 얕게 담습니다. 한쪽을 밀어 올린 뒤 높은 곳을 차례로
          옮깁니다. 코일 네 개는 나무 받침 안에 고정해 둡니다.
        </p>
        <p>
          계산에서 파도가 한 바퀴 도는 데 약 0.16초가 걸립니다. 산화막이 없고 바닥 간격이 5 mm일 때 가장 덜
          움직인 벽에서도 약 {n(a.whole, 2)} mm를 오갑니다. 실제 금속이 방울로 나뉘거나 스스로 빛난다는
          증거는 아직 없습니다.
        </p>
        <div className="actions">
          <Go href="#motion">두 바퀴 따라가기</Go>
          <Go href="#home" quiet>
            집에서 만들 범위
          </Go>
          <Go href="/fountain/vessel/#load" quiet>
            압력 용기와 내파 방호
          </Go>
        </div>
      </Lead>
      <Part
        id="motion"
        tag="01　/　형상"
        title="높은 곳이 동쪽에서 북쪽으로 넘어갑니다"
        intro="접촉선은 액체와 유리, 기체가 만나는 경계입니다. 원 위의 흰 점을 움직이면 그곳의 접촉선이 얼마나 오르내리는지 확인할 수 있습니다. 밝은 무늬는 바깥 광원이 금속에 비친 모습입니다."
      >
        <Timeline kind="orbit" data={d.film} speed={a.speed} />
        <div className="space pair">
          <div className="stack">
            <Plate
              name="orbit-edge-18"
              alt="원통 오른쪽에서 높아진 접촉선과 반사된 빛"
              caption="높은 쪽이 동쪽에 가까운 시점"
            />
            <Plate
              name="orbit-edge-42"
              alt="반 바퀴 뒤에는 원통 왼쪽이 올라와 있다."
              caption="약 81 ms 뒤 같은 카메라에서 본 모습"
            />
          </div>
          <div className="stack">
            <h3>한 방울이 도는 장면일까</h3>
            <p>
              계산에서 바닥은 한 번도 드러나지 않습니다. 금속은 이어져 있고 수면의 높은 쪽만 옮겨 갑니다.
              경기장에서 사람들이 차례로 일어섰다 앉으면 물결이 한 바퀴 도는 것과 비슷합니다. 금속 한 조각이
              매초 6.2바퀴를 돈다는 뜻은 아닙니다.
            </p>
            <Figures
              items={[
                ["두 주기 중 가장 작은 이동 폭", n(a.whole, 2) + " mm"],
                ["벽에서 가장 큰 폭", n(a.peak, 2) + " mm"],
                ["한가운데 이동 폭", n(a.center, 2) + " mm"],
                ["바닥 위 최저 높이", n(a.lowest, 2) + " mm"],
              ]}
            />
            <p>
              안지름 26 mm, 금속 20 g, 심 끝과 금속 바닥 사이 5 mm를 가정했습니다. 19바퀴를 계산하고 마지막
              두 바퀴에서 둘레 63곳의 최고점과 최저점을 비교했습니다. 높이를 확대하지 않았습니다.
            </p>
            <p>
              물결이 통과한 벽의 면적은 {area(a.area)}입니다. 같은 원통에서{" "}
              <a href="../rock/#look" className="source">
                양옆만 번갈아 밀었을 때
              </a>
              의 {area(rock.reference.area)}보다 약 {n(a.area / rock.reference.area)}배 넓습니다. 두 계산은
              코일의 구리 발열이 같고, 구동 회로와 합금 발열이 다릅니다.
            </p>
          </div>
        </div>
        <Notes title="왜 연속으로 떨어지는 방울 대신 한 덩어리를 계산했나요?">
          <p>
            방울이 만들어지려면 먼저 좁아진 목이 끊어지고, 다음 방울이 같은 자리에서 다시 시작해야 합니다.{" "}
            <Out href="https://engineering.purdue.edu/oxidemems/conferences/mems2014/PDFs/Papers/247_0937.pdf#page=3">
              갈륨 합금의 출구 실험
            </Out>
            은 출구에 젖는 면적이 바뀌면 떨어지는 양도 달라짐을 보여 줍니다. 산화막을 제어한 실험의 조건을
            저압 유리병에서 재현한 적은 없습니다.
          </p>
          <p>
            <Out href="https://doi.org/10.1017/jfm.2026.11300">
              2026년 자기장으로 갈륨 합금을 움직인 실험
            </Out>
            은 지름 86 mm 용기의 알칼리 수용액 안에서 진행됐습니다. 여기서 원하는 조합은 마른 유리, 기체,
            금속입니다. 수용액 속에서 분리된 액체 덩어리의 모양을 그대로 옮길 수 없습니다.
          </p>
          <p>
            현재 계산도 하나의 연속된 표면을 전제로 합니다. 금속이 실제 원통의 벽에 닿는지, 갈라지거나
            바닥에 기포를 가두는지부터 시험해야 합니다. 처음부터 벽에 닿지 않거나 산화막이 접혀 붙는다면 이
            영상과 수치의 적용을 멈춥니다.
          </p>
          <div className="actions">
            <Go href="/fountain/vessel/#wet" quiet>
              벽에 닿는 폭
            </Go>
            <Go href="/fountain/#surface" quiet>
              출구에서 방울이 달라지는 이유
            </Go>
          </div>
        </Notes>
        <Notes title="화면과 계산을 맞춘 방법">
          <p>
            한 시점에 반지름 방향 121점의 높이를 둡니다. 각 점에서 평균과 코사인 31개, 사인 31개를 더하면
            어느 방향에서든 높이를 복구할 수 있습니다. 매 장면 금속 부피는 약 {n(d.film.volume, 3)}{" "}
            mL입니다. 한쪽 높이가 올라갈 때 다른 쪽에서 그만큼 내려갑니다.
          </p>
          <p>
            Blender Cycles에서는 원을 384등분해 유리와 기체 사이의 굴절과 금속 표면의 반사를 추적했습니다.
            브라우저 3D는 원을 96등분하고 같은 파일을 읽습니다. 카메라 방향은 달라도 물결의 방향은 같습니다.
            3D 파일만 내려받으면 첫 장면이 열립니다.
          </p>
          <Plans>
            <Plan file="orbit-surface.f32">96장 표면 계수</Plan>
            <Plan file="orbit-wall.csv">시간·각도별 높이</Plan>
          </Plans>
        </Notes>
      </Part>
      <Part
        dark
        id="drive"
        tag="02　/　구동"
        title="코일도 원통도 제자리에 둡니다"
        intro="교류가 흐르는 코일 위에는 시간에 따라 바뀌는 자기장이 생깁니다. 유리 너머 금속 안에는 전류가 유도됩니다. 그 전류와 자기장이 만나면 금속이 힘을 받습니다."
      >
        <div className="pair">
          <Drive />
          <div className="stack">
            <h3>빠른 진동으로, 천천히 도는 힘을 만드는 법</h3>
            <p>
              네 위치에 4,000 Hz 성분을 공통으로 둡니다. 그 위에 3,993.8 Hz와 4,006.2 Hz 성분을 섞습니다.
              위상을 다르게 주면 한쪽의 전류가 커졌다가 작아지는 동안 다음 쪽에서 같은 변화가 일어납니다.
            </p>
            <p>
              금속을 미는 힘에는 전류와 자기장의 곱이 들어갑니다. 두 진동을 곱하면 두 주파수의 차이로 변하는
              성분이 생깁니다. 여기서는 6.2 Hz가 수면을 기울이고, 12.4 Hz 성분과 일정한 방향의 힘도 함께
              남습니다. 빠른 진동은 한 주기 평균을 씁니다.
            </p>
            <p>
              이 계산에선 각각의 코일에 흐르는 전류를 따로 정합니다. 코일 두 쌍을 연결한 기존의 구리 고리
              시험 회로로 네 파형을 만들 수 없습니다. 받침의 기계 구조를 유지하더라도 전자회로와 냉각을 새로
              검증해야 합니다.
            </p>
            <div className="actions">
              <Go href="/fountain/vessel/#form">받침을 열어 보기</Go>
              <Go href="/fountain/poles/#lateral" quiet>
                힘의 방향만 시험
              </Go>
            </div>
          </div>
        </div>
        <Notes title="네 파형의 정의와 전원에 필요한 여유">
          <p>
            동·북·서·남의 위치각 θ를 0°, 90°, 180°, 270°로 둡니다. x = 2π × 6.2t − θ일 때 각 코일의 복소
            실효값은 3 × [1/√2 + exp(i·120°) cos(x)] A입니다. 이 값의 크기와 각도가 앞의 원에 표시됩니다.
            여기에 exp(−i·2π·4000t)를 곱하고 실수 부분에 √2를 곱하면 순간 전류가 됩니다.
          </p>
          <p>
            한 코일의 장시간 실효 전류는 3 A, 실효 전압은 {n(a.volts, 2)} V입니다. 느리게 변하는 진폭은
            실효값 기준 최대 {n(a.peakA, 2)} A, {n(a.peakV, 2)} V까지 올라갑니다. 순간값의 계산 상한은 각각{" "}
            {n(a.peakA * Math.SQRT2, 2)} A와 {n(a.peakV * Math.SQRT2, 2)} V입니다. 전원 고장·시동·스위칭
            시의 과도 전압을 포함하는 정격이 아닙니다.
          </p>
          <p>
            코일별 실효 전류와 실효 전압을 곱해 더한 값은 {n(a.va, 2)} VA입니다. 이것이 피상 전력입니다.
            자기장이 에너지를 받아 두었다 돌려주기 때문에 열로 소모하는 전력과 다릅니다. 전류가 흐르는
            구리와 합금에서 각각 {n(a.copper, 2)} W와 {n(a.metal, 2)} W가 열로 바뀝니다. 구리선에 주변
            자기장이 만드는 추가 전류까지 추정하면 약 0.19 W가 더 생깁니다. 전원과 심에서도 열이 나므로 작은
            받침을 계속 켜 둘 수 있는지는 실측이 필요합니다.
          </p>
          <p>
            <Out href="https://doi.org/10.1007/s11663-003-0038-5">두 주파수로 갈륨을 자극한 실험</Out>과{" "}
            <Out href="https://doi.org/10.1103/PhysRevFluids.2.084801">
              원통의 회전 물결과 평균 흐름을 구별한 실험
            </Out>
            을 참고했습니다. 여기의 코일 배치와 세 주파수 조합, 금속의 이동 폭은 이 프로젝트의 수치
            가설입니다.
          </p>
        </Notes>
      </Part>
      <Part
        id="limits"
        tag="03　/　비용과 오차"
        title="유리가 두꺼워지면 속도부터 바꿉니다"
        intro="원통을 받치는 덮개, 유리 바닥, 빈틈과 보호재가 모두 코일 심과 금속 사이에 들어갑니다. 5 mm는 외관 모형에서 정한 간격입니다. 실제 압력 용기에 쓸 수 있는 치수는 정격을 확인한 뒤에만 정합니다."
      >
        <Tune />
        <div className="space pair">
          <Hold />
          <div className="stack">
            <h3>병에 적힌 30 mm를 그대로 넣으면 안 되는 이유</h3>
            <p>
              30 mm는 바깥지름입니다. 안지름이 바뀌면 금속이 차지하는 깊이와 가장 큰 파도를 만드는 진동수가
              달라집니다. 20 g을 같은 속도로 흔들 때 26 mm에서는 최소 1.04 mm를 움직여도, 25 mm에서는 0.01
              mm 미만입니다.
            </p>
            <p>
              특히 산화가 중요한 이유는 얇은 막도 접히거나 벽에 달라붙을 수 있기 때문입니다. 기본 계산은{" "}
              <Out href="https://escholarship.org/content/qt1657f1dp/qt1657f1dp.pdf#page=17">
                산화시키지 않은 합금과 유리의 건조 질소 시험
              </Out>
              에서 전진각 146.8°, 후퇴각 121.5°를 가져왔습니다. 원통에서 실제로 얻을 수 있는 두 각도는 별도
              실험값입니다.
            </p>
            <p>
              <Out href="https://pubmed.ncbi.nlm.nih.gov/34491063/">갈륨계 금속의 표면 연구</Out>에서 보듯
              멈춰 있는 한 장의 사진만으로 잘 미끄러질지 판단하기 어렵습니다. 마른 유리에 닿았다 물러날 때
              남는 막, 움직이기 시작하는 힘과 반복 후 변화를 봅니다.
            </p>
            <div className="actions">
              <Go href="/fountain/vessel/#measure">안지름과 바닥 실측</Go>
            </div>
          </div>
        </div>
        <div className="space stack">
          <h3>전원 부담을 줄이면 얼마큼 움직일까</h3>
          <Budget />
          <p className="small">
            위 조절 도구는 조건의 차이를 보기 위해 둘레 23곳, 주기당 144단계로 통일했습니다. 영상은 63곳,
            480단계입니다. 같은 기준 조건에서 두 계산의 최소 이동 폭은 1.04 mm와 1.16 mm로 다릅니다.
          </p>
        </div>
        <div className="actions">
          <Go href="/fountain/liner/">4 W로 여섯 표면 비교</Go>
          <Go href="/fountain/liner/#heat" quiet>
            받침에 쌓이는 열
          </Go>
        </div>
        <Notes title="영상과 같은 해상도에서 거리·발열·마찰을 바꾼 결과" open>
          <p>
            간격이 8 mm로 벌어지면 6.2 Hz에서는 거의 움직이지 않습니다. 6.6 Hz로 바꾸면 모든 구간에서 약
            0.39 mm 이상 움직입니다. 12 mm에서는 7.0 Hz에서도 약 0.10 mm에 그칩니다. 유리의 정격과 방호를
            그대로 유지한 뒤 실제 간격으로 시험합니다.
          </p>
          <div className="gridtable">
            <table className="narrow">
              <thead>
                <tr>
                  <th>간격</th>
                  <th>주파수</th>
                  <th>물결</th>
                  <th>전류</th>
                  <th>추가 감쇠</th>
                  <th>붙는 힘</th>
                  <th>최소 폭</th>
                  <th>지나간 면적</th>
                  <th>전원</th>
                </tr>
              </thead>
              <tbody>
                {[a, ...fine].map((r, i) => (
                  <tr key={i} className={i === 0 ? "selected" : ""}>
                    <th>{r.gap} mm</th>
                    <td>{n(r.carrier, 0)} Hz</td>
                    <td>{n(r.speed)} Hz</td>
                    <td>{r.current} A</td>
                    <td>{r.loss * 100}%</td>
                    <td>{r.window}배</td>
                    <td>{n(r.whole, 3)} mm</td>
                    <td>{area(r.area)}</td>
                    <td>{n(r.va)} VA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            1,900 Hz에서 물결이 초당 6.5번 돌게 설정하면 벽을 오간 면적은 {area(fine[0].area)}입니다. 양옆만
            흔들 때의 {area(rock.reference.area)}보다 넓고 최소 이동 폭은 {n(fine[0].whole, 2)} mm입니다. 이
            조건도 네 출력을 따로 제어해야 해서 피상 전력이 작아졌다는 이유만으로 더 싸다고 말할 수
            없습니다.
          </p>
          <Plans>
            <Plan file="orbit-refined.csv">기준 외 8가지 정밀 비교</Plan>
          </Plans>
        </Notes>
        <Notes title="해상도를 높여 다시 계산하기">
          <div className="gridtable">
            <table className="narrow">
              <thead>
                <tr>
                  <th>둘레 구간</th>
                  <th>반지름 분할</th>
                  <th>주기당 단계</th>
                  <th>벽 최소</th>
                  <th>벽 평균</th>
                  <th>지나간 벽</th>
                </tr>
              </thead>
              <tbody>
                {d.grid.map((q) => (
                  <tr key={q.mesh[0]}>
                    <th>{q.mesh[0] * 2 + 1}</th>
                    <td>{q.mesh[2]}</td>
                    <td>{q.mesh[4]}</td>
                    <td>{n(q.whole, 3)} mm</td>
                    <td>{n(q.mean, 3)} mm</td>
                    <td>{area(q.area)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            단면마다 전자기 유도로 생긴 체적력을 계산하고 그 힘이 할 수 있는 일을 물결 모양별로 나눕니다.
            중력과 표면장력, 점성, 벽의 마찰을 포함합니다. 각 지점은 벽이 버티는 범위 안에 있으면 멈추고,
            한계를 넘으면 미끄러집니다. 유체 관성은 정지한 액면 근처에서 구한 값을 씁니다. 높이가 크게
            달라지거나 표면이 갈라지면 적용할 수 없습니다.
          </p>
          <p>
            금속 안의 자기장 전체로 계산한 수평 힘과 코일·심의 자기장만 넣어 적분한 힘의 차이는 마지막
            격자에서 {n(d.probe.at(-1)![5] * 100, 3)}%입니다. 코일 순서를 반대로 뒤집은 뒤 유리벽의 높이
            기록을 거울처럼 뒤집으면 수치 오차 안에서 일치했습니다.
          </p>
          <p>
            19주기 동안 외부에서 한 일은 약 {n(a.work)} µJ입니다. 벽 마찰 {n(a.friction)} µJ와 점성·추가
            감쇠 {n(a.heat)} µJ를 빼면 끝에 남은 에너지가 약 {n(a.energy)} µJ입니다. 이 수치는 기계적인 일만
            나타냅니다. 전원 소비량과는 단위와 크기가 다릅니다.
          </p>
          <Plans>
            <Plan file="orbit-grid.csv">격자 7단계</Plan>
            <Plan file="orbit-scan.csv">조건 161개</Plan>
            <Plan file="orbit-force.csv">수평 힘 검산</Plan>
          </Plans>
        </Notes>
      </Part>
      <Part
        id="sense"
        tag="04　/　전기 신호"
        title="전류가 잡혀도 마찰전기라고 할 수 있을까"
        intro="금속이 물러난 자리에 전하가 남는 현상이 접촉대전입니다. 이미 대전된 유리 앞에서 금속이 움직이기만 해도 바깥 전극에 비슷한 신호가 생깁니다. 두 경우를 바꿔 넣어 보세요."
      >
        <div className="pair">
          <div className="stack">
            <h3>한순간에는 절반만 드러납니다</h3>
            <p>
              계산한 물결이 지나간 자리를 모두 더하면 약 {area(a.area)}입니다. 반대편이 올라오는 동안 이쪽은
              내려가므로, 한순간에 드러난 자리는 약{" "}
              {area(Math.max(...fields.data[0].rows.map((r) => r.pC)))}입니다. 전하를 한 줄로 합치면 이
              변화가 작아집니다.
            </p>
            <p>
              벽에 처음 남는 전하 밀도를 1 µC/m²로 놓고 누설이 없다고 가정하면, 전극 네 개를 다 더한 신호는
              한 바퀴에 {n(fields.data[0].stats.total, 3)} pC를 오갑니다. 동쪽 값에서 서쪽을 빼면 약{" "}
              {n(fields.data[0].stats.lateral, 2)} pC까지 커집니다. 합계와 차이를 모두 보려는 이유입니다.
            </p>
          </div>
          <div className="stack">
            <h3>벽 바깥의 임시 측정 전극</h3>
            <p>
              시험실에서만 쓰는 작은 전극 네 장을 유리 바깥에 둔다고 가정합니다. 금속이나 기체에 닿지
              않습니다.{" "}
              <Out href="https://doi.org/10.1016/j.xcrp.2024.101800">물방울과 네 전극을 쓴 실험</Out>과{" "}
              <Out href="https://doi.org/10.1016/j.apsusc.2026.166952">
                갈륨·인듐 합금과 PTFE의 전극 가장자리 연구
              </Out>
              가 참고 사례입니다. 여기서 계산한 유리병의 전하는 따로 측정해야 합니다.
            </p>
            <p>
              전극을 붙이면 첫 장면의 전위차 최댓값도 약{" "}
              {n(100 * (1 - fields.data[0].rows[0].probe / fields.data[0].rows[0].volts))}% 작아집니다.
              움직임을 촬영하는 시험과 전하를 읽는 시험, 전극을 떼고 빛을 보는 시험을 나눕니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Sensor />
        </div>
      </Part>
      <Part
        id="light"
        tag="05　/　발광"
        dark
        title="전하가 사라지기 전에 빛을 낼 수 있을까"
        intro="한 바퀴가 약 161 ms입니다. 표면에 남은 전하가 그보다 빨리 새면, 넓은 면을 적셔도 순간 전위차는 작을 수 있습니다. 바깥 전극을 뗀 채 수면과 유리 안팎의 전기장을 계산했습니다."
      >
        <Field />
        <div className="space">
          <Line />
        </div>
        <Notes title="남은 전하가 다음 물결을 바꿀까" open>
          <p>
            절연체인 유리에 전하가 남으면 반대 부호의 전하가 있는 합금을 다시 끌어당깁니다. 이 힘의 방향이나
            크기가 물결의 어느 시점에 달라지는지에 따라 움직임이 커지거나 작아질 수 있습니다. 앞의 영상과
            조절 도구에는 이 힘을 넣지 않았습니다.
          </p>
          <p>
            별도 계산에서는 둘레 31곳을 추적하고 한 바퀴의 24개 시점에서 분리된 전하의 힘을 구했습니다. 그
            힘을 다시 넣고 물결을 계산한 뒤 전하가 남는 위치를 고쳐 가며 반복했습니다. 전하 밀도는 58
            µC/m²로 가정합니다. 방전이 일어나면 아래 전하 분포는 유지될 수 없습니다.
          </p>
          <div className="gridtable">
            <table className="narrow">
              <thead>
                <tr>
                  <th>힘을 구하는 방법</th>
                  <th>잔류 시간</th>
                  <th>벽의 최소 이동 폭</th>
                  <th>전기장이 한 일</th>
                  <th>누설로 잃은 에너지</th>
                  <th>두 값의 합</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>전기력 제외</th>
                  <td>—</td>
                  <td>{n(refinedPull[0].before, 3)} mm</td>
                  <td>—</td>
                  <td>—</td>
                  <td>—</td>
                </tr>
                {refinedPull.map((r) => (
                  <tr key={r.method + r.ms}>
                    <th>{r.method === "work" ? "저장 에너지 변화" : "표면 압력 근사"}</th>
                    <td>{r.ms ? r.ms + " ms" : "한 바퀴 유지"}</td>
                    <td>{n(r.minimum, 3)} mm</td>
                    <td>{n(r.work, 4)} µJ</td>
                    <td>{n(r.drain, 4)} µJ</td>
                    <td>{n(r.residual, 4)} µJ</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            전기장이 한 일이 음수면 물결에서 에너지를 가져간 것입니다. 같은 운동을 한 바퀴 반복하고 전기장에
            저장된 에너지가 처음으로 돌아오면, 누설로 잃은 에너지와 더한 값은 0에 가까워야 합니다. 다시 젖을
            때 전하가 지워지고, 마를 때 금속에 맞닿은 위치부터 전하가 남기 시작한다는 가정입니다.
          </p>
          <p>
            유리와 기체를 포함한 전체 저장 에너지가 액면을 조금 옮겼을 때 얼마나 바뀌는지 계산하면, 한 바퀴
            유지 조건에서 차이가 {n(Math.abs(refinedPull[0].residual), 4)} µJ입니다. 기체 쪽 전기장으로
            표면의 압력만 근사해 더하면 차이가 {n(Math.abs(refinedPull[3].residual), 4)} µJ로 커집니다.
            접촉선 부근의 힘을 거칠게 합산하면 에너지가 생긴 것처럼 보일 수 있어 그 방법으로는 성능을
            판정하지 않습니다.
          </p>
          <p>
            물결의 힘과 전하를 함께 풀어도 새 전하가 얼마나 생길지는 결정되지 않습니다. 이 표는 구동과
            동기화된 반복 운동을 가정한 민감도 비교입니다. 첫 점화 후 전하가 얼마나 지워지는지와 다음 주기에
            다시 쌓이는 양은 전기 신호와 빛을 함께 기록해 확인합니다.
          </p>
          <Plans>
            <Plan file="orbit-pull.csv">전기력과 물결을 번갈아 계산한 기록</Plan>
          </Plans>
        </Notes>
      </Part>
      <Part
        id="home"
        tag="06　/　제작 판단"
        title="집에서는 원통과 받침을 따로 확인합니다"
        intro="집에서 유리 앰플을 직접 성형·봉입해 내파와 누출 위험을 없애고, 저비용으로 반복 생산할 수 있다는 근거는 없습니다. 코일도 외장도 대기 쪽에 놓을 수 있습니다."
      >
        <div className="pair">
          <div>
            <Step n="1" title="빈 병에 종이만 감기">
              <p>
                외경 30 mm인 열린 병에 100%로 인쇄한 종이띠를 댑니다. 병의 가장 아랫면에서 안쪽 바닥까지
                거리를 먼저 재야 합니다. 밑면의 둥근 부분에 띠가 걸리거나 높이가 일정하지 않으면 모형과 다른
                조건입니다.
              </p>
              <Plans>
                <Plan file="orbit-gauge.pdf">두 방식의 실제 크기 도안</Plan>
              </Plans>
            </Step>
            <Step n="2" title="물의 움직임과 코일의 힘을 분리해서 보기">
              <p>
                열린 병과 물로 카메라가 1 mm 변화를 읽는지 확인합니다. 물과 유리를 치운 뒤에는 구리 고리
                시험으로 바닥 코일의 힘이 뒤집히는지만 확인합니다. 전류 제한이나 독립 차단을 확인할 수
                없다면 종이와 무전원 치수 시험까지만 합니다.
              </p>
            </Step>
            <Step n="3" title="실제 금속과 압력 용기는 시설에서 판단">
              <p>
                우선 차압 없이 표면의 산화 이력을 통제한 시편으로 시작합니다. 유리에서 오르내리는 폭, 전하가
                남는 시간과 전기적 잡음을 따로 확인합니다. 감압은 정격과 차폐를 갖춘 조립체에서만
                고려합니다. 기체가 통하는 열린 내컵과 외부 정격 용기의 내부는 같은 압력이 됩니다.
              </p>
            </Step>
          </div>
          <div className="stack">
            <Plate name="rod-bare" alt="나무 외장을 벗긴 원형 받침 안에 같은 높이로 고정된 코일 네 개" />
            <Figures
              items={[
                ["열린 병 한 개와 배송", prices("fit")],
                ["네 코일 시험 확인분", prices("rod")],
                ["시험실 100형 포함 누적", prices("lab")],
                ["내압병·마개 비교 누적", prices("shell")],
                ["감압 조명 완성 비용", "산정 전"],
              ]}
            />
            <p className="small">
              100형과 내압병은 별개 후보입니다. 각각 확인된 비용만 합산했습니다. 합금, 네 출력을 만드는
              전원, 계측기, 방호와 시설 비용은 별도입니다. 인쇄할 종이띠와 실측 도구도 보유 여부에 따라
              더합니다. 압력 용기 후보를 사더라도 바닥 두께, 열, 가스와의 적합성은 확인해야 합니다.
            </p>
            <div className="actions">
              <Go href="/fountain/vessel/#load">정격과 품질 검사</Go>
              <Go href="/fountain/bottle/#bore" quiet>
                좁은 컵의 이동 폭
              </Go>
              <Go href="/build/?item=lab#price" quiet>
                비용표 조정
              </Go>
            </div>
          </div>
        </div>
        <Notes title="실험이 통과해야 하는 조건">
          <p>
            기준 속도에서 파도의 방향과 벽 이동 폭을 여러 각도에서 기록합니다. 전류를 반대로 했을 때 파도도
            반대로 도는지, 고정한 금속에서는 같은 신호가 사라지는지 확인합니다. 표면에 남은 금속과 산화막이
            반복 횟수에 따라 늘어나거나 전원 온도가 계속 오르면 연속 동작을 중지합니다.
          </p>
          <p>
            미리 남아 있던 전하가 젖은 구간에서 가려졌다가 마르면서 드러나면 새 전하와 전기적으로 구별하기
            어려울 수 있습니다. 처음 닿기 전과 떨어진 뒤의 같은 위치를 비교하고, 금속의 움직임이 멈춘 뒤
            신호가 사라지는 시간까지 기록합니다. 센서가 받는 전기적 잡음은 빈 용기와 고정 도체로 따로
            뺍니다.
          </p>
          <p>
            마지막에는 바깥 불빛을 완전히 가리고, 전하의 갑작스러운 감소와 동시에 같은 위치에서 빛이
            반복되는지 확인합니다. 코일만 켠 대조 시험과 금속이 움직이지 않는 경우도 함께 기록합니다. 저압
            용기와 합금의 차폐·누설·열·전기 안전이 검증되기 전에는 실내 장식품으로 설치하지 않습니다.
          </p>
          <p>
            <Out href={code + "/README.md"}>재현 명령</Out>에서 orbit 단계를 찾으세요.{" "}
            <Out href={code + "/orbit.py"}>코일과 물결</Out>,{" "}
            <Out href={code + "/quadrant.py"}>유리 안팎의 전기장</Out>,{" "}
            <Out href={code + "/tworows.py"}>기존 전하 대조</Out>,{" "}
            <Out href={code + "/orbitpaths.py"}>기체의 전자 증폭</Out>,{" "}
            <Out href={code + "/orbitpull.py"}>전기장이 물결에 하는 일</Out>을 따로 확인할 수 있습니다.
          </p>
        </Notes>
      </Part>
      <End
        paths={[
          ["/fountain/vessel/#measure", "열린 병 실측", "바닥과 안지름 확인"],
          ["/fountain/poles/#lateral", "구리 고리 시험", "전류를 바꾸면 힘도 뒤집힐까"],
          ["/fountain/rock/", "양쪽으로 흔들기", "두 쌍으로 연결하는 방법"],
        ]}
      />
    </>
  )
}
