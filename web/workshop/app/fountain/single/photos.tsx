"use client"
import { useState } from "react"
import { Choices, Figures, Notes, Out, Plan, Plans } from "../../ui"
import { url } from "../../paths"
import evidence from "../../data/nozzle.json"

const sheet = (id: 3 | 5) => url("/views/chao-" + id + ".png")
const find = (ms: number) => evidence.frames.find((d) => d.ms === ms)!
const times = evidence.frames.map((d) => d.ms)

export function Photos() {
  const [time, go] = useState(8),
    [limit, pick] = useState(32),
    [mark, highlight] = useState(true)
  const frame = find(time)
  const level = evidence.levels.indexOf(limit)
  const stats = frame.rows[level]
  const tests = frame.rows.slice(0, 3).map((r) => r.count)
  const high = Math.max(...tests),
    low = Math.min(...tests)
  const first = stats.first ?? evidence.top
  const field = 116
  const start = frame.x - field / 2
  const y0 = evidence.top
  const h = evidence.bottom - y0
  const y = first - y0
  return (
    <section className="space sgExperiment" id="nozzle">
      <h3>바늘 끝에 매달린 금속과 떨어진 방울</h3>
      <p>
        아래는 Chao와 Yi가 아르곤 압력으로 갈륨·인듐 합금을 밀어낸 실험의 고속 촬영 사진입니다. 1 ms는
        1,000분의 1초입니다. 5 ms와 10 ms를 번갈아 누르며 바늘 끝과 은빛 구슬 사이를 보세요.
      </p>
      <figure className="sgSeries">
        <div>
          <img
            width={1941}
            height={520}
            src={sheet(5)}
            loading="lazy"
            alt="고속 촬영 원본 그림 5. 바늘 끝에 매달린 합금이 커지다 마지막 두 장면에서 바늘 아래로 멀어진다."
          />
          <span
            style={{
              left: (start * 100) / evidence.width + "%",
              width: (field * 100) / evidence.width + "%",
              top: (y0 * 100) / evidence.height + "%",
              height: (h * 100) / evidence.height + "%",
            }}
          />
        </div>
        <figcaption>
          그림 5의 아홉 장면입니다. 마지막 두 칸은 8 ms와 10 ms입니다. 9 ms 장면은 제공되지 않았습니다.
        </figcaption>
      </figure>
      <Choices
        label="논문의 고속 촬영 시각"
        items={times}
        value={time}
        onChange={go}
        format={(t) => t + " ms"}
      />
      <div className="pair center sgScan">
        <div className="stack">
          <svg
            viewBox="0 0 330 226"
            role="img"
            aria-label={
              time +
              " ms의 바늘 끝 확대와 같은 줄의 색 차이. 기준에 못 미치는 최장 구간 " +
              stats.count +
              "픽셀"
            }
          >
            <rect width="330" height="226" rx="8" fill="#1b2021" />
            <g fill="#efeee8" fontSize="13">
              <text x="17" y="22">
                바늘 끝 확대
              </text>
              <text x="204" y="22">
                배경과의 차이
              </text>
            </g>
            <svg
              x="16"
              y="34"
              width="174"
              height={1.5 * h}
              viewBox={start + " " + y0 + " " + field + " " + h}
              overflow="hidden"
            >
              <image href={sheet(5)} x="0" y="0" width={evidence.width} height={evidence.height} />
              {mark && (
                <>
                  <rect
                    x={frame.x - 15}
                    width="31"
                    height={h}
                    y={y0}
                    stroke="#fff"
                    fill="none"
                    strokeWidth=".6"
                    strokeDasharray="2 2"
                  />
                  {[frame.x - 28, frame.x + 19].map((x) => (
                    <rect key={x} x={x} y={y0} width="10" height={h} fill="#5bdeff" fillOpacity=".14" />
                  ))}
                </>
              )}
            </svg>
            <g transform="translate(204,34)">
              <rect width={108} height={1.5 * h} fill="#303837" />
              {mark && stats.count > 0 && (
                <path
                  d={"M-188 " + y * 1.5 + "h296v" + 1.5 * stats.count + "h-296Z"}
                  fill="#ff9846"
                  fillOpacity=".44"
                />
              )}
              <path d={"M" + limit * 0.6 + " 0v" + h * 1.5} stroke="#ffab72" strokeDasharray="3 2" />
              <polyline
                points={frame.score.map((v, r) => Math.min(v, 180) * 0.6 + "," + 1.5 * (r + 0.5)).join(" ")}
                stroke="#a4e3dc"
                strokeWidth={1.35}
                fill="none"
              />
              <text x="0" y="187" fontSize="12" fill="#efeee8">
                0
              </text>
              <text x="108" y="187" textAnchor="end" fontSize="12" fill="#efeee8">
                180 이상
              </text>
            </g>
          </svg>
          <div className="row">
            <button
              className="btn quiet"
              type="button"
              aria-pressed={mark}
              onClick={() => highlight(!mark)}
            >
              {mark ? "표시 숨기기" : "판독 위치 표시"}
            </button>
            <Out href={sheet(5)}>그림 5 원본</Out>
          </div>
          <p className="small">
            왼쪽 사진의 각 가로줄을 따라 오른쪽에 색 차이를 그렸습니다. 청록 선이 주황 점선보다 왼쪽에 오래
            머물수록 배경과 비슷한 줄이 많이 이어집니다.
          </p>
        </div>
        <div className="stack" data-result="needle" aria-live="polite">
          <h3>{time} ms에서 읽은 틈</h3>
          <Choices
            label="배경과 구분할 색 차이"
            items={evidence.levels}
            value={limit}
            onChange={pick}
            format={(x) => "기준 " + x}
          />
          <Figures
            items={[
              ["가장 긴 배경 구간", stats.count + " px"],
              ["기준 24·32·40", low === high ? low + " px" : low + "~" + high + " px"],
              [
                "중심을 ±3 px 옮기면",
                stats.lo === stats.hi ? stats.lo + " px" : stats.lo + "~" + stats.hi + " px",
              ],
            ]}
          />
          <p>
            {limit === 50
              ? "2 ms 장면도 살펴보세요. 기준이 너무 엄격하면 바늘 자체가 어두운 배경과 비슷해져 중간이 끊긴 것처럼 보입니다."
              : time >= 8
                ? "세 기준에서 모두 배경과 비슷한 구간이 길게 남습니다. 원본을 확대하면 바늘과 그 아래 둥근 금속을 따로 볼 수 있습니다."
                : time >= 6
                  ? "몇 픽셀만 달라져도 판정이 바뀔 수 있는 구간입니다. 흐린 가장자리만 보고 분리 시각을 정하지 않습니다."
                  : "아직 매달린 상태로 보입니다. 표면 위의 하얀 반사광은 금속이 없는 곳으로 세면 안 됩니다."}
          </p>
          <p className="small">
            px는 공개된 그림의 픽셀입니다. 원본 센서의 한 칸 크기나 실제 거리로 환산하지 않습니다. 한
            방향에서 가느다란 목을 못 본 것과 실제로 끊어진 것은 구별해야 합니다.
          </p>
        </div>
      </div>
      <Notes title="아홉 장면에서 같은 규칙으로 줄을 세는 방법">
        <p>
          원본의 왼쪽 위가 (0, 0)입니다. 각 바늘 아래쪽 중심을 눈으로 한 번 정하고 위에서 390~504번 줄을
          읽습니다. 흰 점선 안 31픽셀이 검사 범위입니다. 좌우로 3픽셀씩 건너뛰고 양쪽의 10픽셀씩을 그 줄의
          배경으로 씁니다.
        </p>
        <p>
          배경 20픽셀의 빨강·초록·파랑 값을 각각 크기순으로 놓고 가운데 두 값의 평균을 냅니다. 검사 픽셀마다
          배경에서 가장 멀리 떨어진 색 성분의 차이를 구합니다. 0은 같은 색, 255는 가능한 가장 큰 차이입니다.
        </p>
        <p>
          이 차이가 기준 이상인 픽셀이 둘은 있어야 물체가 보인 줄로 셉니다. 점 하나만 튀는 잡음을 줄이기
          위해서입니다. 물체가 처음과 마지막으로 보인 두 줄 사이에서 배경으로 판독한 줄이 가장 길게 이어진
          구간을 찾습니다. 사진 아래 여백은 세지 않습니다.
        </p>
        <p>
          2 ms에서 기준 50을 고르면 바늘 몸통에 14픽셀의 가짜 틈이 잡힙니다. 같은 사진에서 24·32·40으로
          바꾸면 0픽셀입니다. 이 검사는 사진에서 분리되어 보이는 곳을 찾습니다. 실제 치수와 액체의 연결
          여부를 확정할 수는 없습니다.
        </p>
      </Notes>
      <Notes title="압력을 조절해도 항상 한 방울씩 나오지는 않습니다">
        <figure className="sgSeries">
          <img
            width={1494}
            height={602}
            src={sheet(3)}
            loading="lazy"
            alt="논문 그림 3의 여섯 분사 상태. 왼쪽에는 줄기가, 오른쪽에는 바늘 끝의 둥근 덩어리가 보인다."
          />
          <figcaption>
            그림 3에서 저자들은 왼쪽부터 연속 분사, 작은 방울 4개·3개·2개·1개, 바늘 끝에 매달린 상태를
            보고했습니다. <Out href={sheet(3)}>그림 3 원본</Out>
          </figcaption>
        </figure>
        <p>
          저자들은 이 비교에 공급압 2 kPa를 썼습니다. 논문에는 초당 1회, 한 주기에서 켜진 비율 80%와 여러
          켜짐 시간이 함께 적혀 있습니다. 앞의 두 수치가 고정되면 켜짐 시간은 800 ms 하나로 정해집니다. 이
          그림에서 분사 설정이나 낙하 주기를 역산하지 않았습니다.
        </p>
        <p>
          그림 5는 압력과 켜짐 비율을 바꾼 다른 조건입니다. 기체를 밀어 넣는 장치, 노즐을 거쳐 아래로 떨어질
          경로, 산화막 상태가 모두 관 속의 고정 코일과 다릅니다.
        </p>
      </Notes>
      <p className="small">
        사진 © 2021 Yanpu Chao · Hao Yi,{" "}
        <Out href="https://doi.org/10.32604/fdmp.2021.015478">
          Fluid Dynamics &amp; Materials Processing 17(3), 587–595
        </Out>
        , 그림 3·5. <Out href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Out>. 원본 파일을
        그대로 싣고 확대 창·표시선과 픽셀 분석을 추가했습니다.
      </p>
      <Plans>
        <Plan file="nozzle.csv">사진 속 위치와 판독값 · 36가지 비교</Plan>
      </Plans>
    </section>
  )
}
