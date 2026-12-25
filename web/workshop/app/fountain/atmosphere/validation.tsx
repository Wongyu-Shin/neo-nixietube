import { Out, Plan, Plans, Notes } from "../../ui"
import { number as n, signed } from "../../paths"
import { gases, name } from "./estimate"
import results from "../../data/helium.json"

export function Validation() {
  return (
    <>
      <div className="pair">
        {gases.map((atom) => (
          <div key={atom}>
            <table className="heTable">
              <caption>{name(atom)} · 기체 밀도를 맞춰 비교</caption>
              <thead>
                <tr>
                  <th scope="col">E/N (Td)</th>
                  <th scope="col">실측표</th>
                  <th scope="col">이 계산</th>
                  <th scope="col">가까운 값과 차이</th>
                </tr>
              </thead>
              <tbody>
                {results.swarm
                  .filter((r) => r.atom === atom)
                  .map((r) => {
                    const nearest = Math.min(r.high, Math.max(r.low, r.value))
                    const error = 100 * (r.value / nearest - 1)
                    return (
                      <tr key={r.field}>
                        <th scope="row">{r.field}</th>
                        <td>{r.low === r.high ? r.low : r.low + "~" + r.high}</td>
                        <td>{n(r.value, 2)}</td>
                        <td className="heDiff">{signed(error, 1)}%</td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>평행한 두 판부터 확인합니다</h3>
          <p>
            전자가 이동한 거리 1 cm당 얼마나 빠르게 수가 늘어나는지를 이온화 계수 α로 표현합니다. 수가 exp(α
            × 거리)에 비례할 때의 기울기입니다. 같은 온도에서 기체가 빽빽하면 충돌 횟수도 바뀝니다.
          </p>
          <p>
            전기장 E를 단위 부피 속 원자 수 N으로 나눈 값이 같도록 맞춥니다. 그 단위가 타운센드(Td)이며 1
            Td는 10⁻²¹ V·m²입니다. 표의 세 번째 열은 α/N을 10⁻¹⁸ cm² 단위로 표시합니다. 실제로 수집한 전자
            수의 자연로그를 세 거리에 대해 직선으로 맞췄습니다.
          </p>
          <p className="small">
            <Out href="https://srd.nist.gov/JPCRD/jpcrd69.pdf#page=146">
              Dutton의 실측값 모음 표 7.1과 7.2
            </Out>
            에서 기체별 여섯 점을 골랐습니다. 같은 전기장 조건에 두 개 이상 있으면 최솟값과 최댓값을
            적었습니다. 범위를 넘으면 가까운 끝값에 대한 차이를 표시합니다.
          </p>
        </div>
        <div className="stack">
          <h3>왜 이 오차가 중요할까요?</h3>
          <p>
            헬륨은 26.01 Td에서 실측보다 51.5% 낮고 85.3 Td에서는 4.7% 높습니다. 네온은 여섯 점 모두 실측
            범위의 하단보다 약 22~35% 낮습니다. 작은 기울기 차이도 여러 충돌 세대를 거치면 큰 차이가 됩니다.
            이 수치를 일괄 보정해서 실제 점화 기준으로 쓸 근거는 없습니다.
          </p>
          <p>
            여기서는 전자가 기체 원자와 부딪힐 때 직접 떼어 낸 전자를 셉니다.{" "}
            <Out href="https://doi.org/10.6100/IR79393">네온 방전에서 이온의 질량을 구분한 연구</Out>에서는
            에너지를 얻은 네온 원자가 다른 원자와 만나 분자 이온과 전자를 만드는 경로도 관찰했습니다. 압력
            범위가 달라 여기서 빠진 양을 그 결과로 정할 수는 없습니다.
          </p>
          <p>
            관 안의 불순물과 표면의 전자 방출도 함께 바뀝니다.{" "}
            <Out href="https://iopscience.iop.org/article/10.1088/1361-6463/ac0219">
              헬륨과 질소의 혼합 실험
            </Out>
            처럼 조성과 압력을 따로 바꿔야 원인을 구분할 수 있습니다. 실측이 먼저 필요한 값은 같은 안쪽
            면에서 떨어지고 남은 전하입니다.
          </p>
        </div>
      </div>
      <div className="space">
        <Notes title="헬륨에서 두 근사식을 교차 검사했습니다">
          <p>
            300 K, 1기압에서{" "}
            <Out href="https://pure.tue.nl/ws/portalfiles/portal/60718228/1.4979310.pdf#page=6">
              Sretenović 등의 그림 5 부근
            </Out>
            에 나온 BOLSIG+ 계산식은 α = 700 exp(−26/E)입니다. E의 단위는 kV/cm입니다.{" "}
            <Out href="https://iopscience.iop.org/article/10.1088/1361-6595/ac4574/pdf#page=7">
              기체 방전 계수표
            </Out>
            의 헬륨 식은 α = 3p exp(−34p/E)이며 p는 Torr, 이 식의 E는 V/cm입니다. E/p가 20~150 범위에 들어갈
            때만 값을 표시합니다.
          </p>
          <table className="heTable">
            <caption>헬륨의 이온화 계수 α · cm⁻¹</caption>
            <thead>
              <tr>
                <th scope="col">kV/cm</th>
                <th scope="col">전자 추적</th>
                <th scope="col">BOLSIG+ 식</th>
                <th scope="col">계수표 식</th>
              </tr>
            </thead>
            <tbody>
              {results.slope.map(([e, a, , , ref, wide]) => (
                <tr key={e}>
                  <th scope="row">{e}</th>
                  <td>{n(a!, 1)}</td>
                  <td>{n(ref!, 1)}</td>
                  <td>{wide === null ? "범위 밖" : n(wide, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            두 식 모두 근사입니다. 16 kV/cm에서 119와 453처럼 큰 차이가 나므로 간단한 계수표에서 얻은
            문턱값만으로 헬륨을 고를 수 없습니다. 기체에 따라 산란 방향과 에너지 손실을 추적해서 다시
            비교했습니다.
          </p>
        </Notes>
        <Notes title="전자와 이온의 경로를 어떻게 검산했나요?">
          <p>
            먼저{" "}
            <Out href="https://github.com/UTA-NURES/PyGasMix/tree/5f056fe099fba1c25ba22d2aa8f88a93992c0231/PyGasMix/Gases">
              PyGasMix 수치 자료
            </Out>
            로 0.025 eV 간격의 충돌 표를 만듭니다. 1 eV는 전자가 1 V의 전위차를 통과하며 얻을 수 있는
            에너지입니다. 탄성 산란, 들뜸과 이온화를 구분해 각 전자의 방향과 에너지를 갱신하고, 이온화로
            생긴 전자도 추적합니다.
          </p>
          <p>
            구동 전류가 사라진 한 순간의 원통 단면에서 전위를 풉니다. 접점 근처 3 mm 안에서 원둘레 방향의
            휘어짐은 무시합니다. 출발 에너지는 2 eV로 두고 각 구역의 면적 안에서 고르게 뽑습니다. 1차 전자{" "}
            {n(results.primaries, 0)}개를 총 {results.cases.length}개 조건에 나누었습니다. 96 × 96 지도는
            출발 구역마다 같은 수를 보내고 합한 값입니다. 실제 표면이 어디서 전자를 더 많이 내보낼지는 별도
            변수입니다.
          </p>
          <p>
            이온에는 전기장 방향으로 이동하는 근사를 적용합니다. 같은 전기력선을 표시하는 값을 삼각형마다
            구한 뒤 같은 값을 갖는 표면까지 연결합니다. 각 이온이 전자를 내보낸 표면의 어느 구역으로
            돌아갈지 셉니다. 따로 전기장을 따라 89개 선을 직접 추적해 표면 도착 위치를 비교했습니다.
          </p>
          <table className="heTable">
            <caption>원래 액면에서의 도착 위치 차이</caption>
            <thead>
              <tr>
                <th scope="col">계산점 수</th>
                <th scope="col">중앙값 (µm)</th>
                <th scope="col">최대 (µm)</th>
              </tr>
            </thead>
            <tbody>
              {results.flux.map((row) => (
                <tr key={row.mesh}>
                  <th scope="row">{n(row.nodes, 0)}</th>
                  <td>{n(row.median, 3)}</td>
                  <td>{n(row.worst, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            위치는 두 계산 사이의 차이입니다. 실제 이온의 확산이나 전자 구름이 전기장을 바꾸는 효과를 구한
            값은 아닙니다. 그 영향은 방전이 커질 때 특히 중요합니다.
          </p>
        </Notes>
        <Plans>
          <Plan file="swarm-check.csv">두 기체의 실측 대조</Plan>
          <Plan file="swarm-arrivals.csv">전극 간격별 수집 수</Plan>
          <Plan file="he-slope.csv">헬륨 근사식 대조</Plan>
          <Plan file="he-plane.csv">헬륨 평행판 계산</Plan>
          <Plan file="he-flux.csv">세 격자에서 경로 대조</Plan>
        </Plans>
      </div>
    </>
  )
}
