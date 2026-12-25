"use client"
import { useState } from "react"
import data from "../../data/clearance.json"
import { Choices, Figures, Notes, Out } from "../../ui"
import { number as n } from "../../paths"

const tests = data.tests
const all = (name: string) => tests.filter((a) => a.family === name)
const column = (name: string) => all(name)[0]
const best = (name: string) => all(name).reduce((a, b) => (a.mean > b.mean ? a : b))
const raw = column("raw"),
  fixed = column("corrected"),
  middle = column("refined")
const names = [
  "유리",
  "두 띠",
  "넓게 붙는 두 띠",
  "감쇠비 0.02",
  "벽의 힘 1.5배",
  "벽의 힘 2배",
  "12 mm 간격",
]
const compare = [best("bare"), ...all("middle").slice(1), best("far")]
const mm = (x: number) => n(x, 2) + " mm"
const watts = (x: number) => n(x, 2) + " W"
const share = (x: number) => n(x * 100) + "%"
const mass = middle.wire * Math.PI * (middle.wireDiameter / 2) ** 2 * 8.89
export function Gap() {
  const [pick, choose] = useState(1)
  const q = compare[pick]
  return (
    <>
      <div className="pair">
        <div className="stack">
          <h3>같은 선으로 같은 속도에서 다시 계산</h3>
          <p>
            지름 1 mm 선을 54회 감고 4.5 kHz를 중심으로 초당 여섯 바퀴를 만들었습니다. 직류 저항과 합금
            발열만 고려한 4 W에 <strong>{watts(raw.noCorrectionExtra)}</strong>가 더 생깁니다. 전류를 줄여
            다시 4 W에 맞추니 평균 이동 폭은 절반 가까이 줄었습니다.
          </p>
          <div className="gridtable">
            <table className="narrow">
              <thead>
                <tr>
                  <th>조건</th>
                  <th>전류</th>
                  <th>열 합계</th>
                  <th>평균 이동</th>
                </tr>
              </thead>
              <tbody>
                {[raw, fixed, column("lower")].map((a, i) => (
                  <tr key={i}>
                    <th>{["처음 전류", "낮춘 전류", "3 kHz로 조정"][i]}</th>
                    <td>{n(a.amps, 2)} A</td>
                    <td>{watts(a.total)}</td>
                    <td>{mm(a.mean)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">
            원둘레 47곳 기준입니다. 3 kHz에서는 물결 속도도 6.1 Hz로 바꿨습니다. 손실에는 구리의 직류 저항,
            구리 안의 전류 분포가 바뀌면서 생기는 추가 열, 합금 발열이 들어갑니다. 전원과 심의 손실은
            측정해야 합니다.
          </p>
        </div>
        <div className="stack">
          <h3>선 지름과 감는 횟수를 함께 바꿔 보기</h3>
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>지름 · 횟수</th>
                  <th>주파수</th>
                  <th>평균 이동</th>
                  <th>네 출력</th>
                </tr>
              </thead>
              <tbody>
                {data.choices.map((a) => (
                  <tr key={a.windings}>
                    <th>
                      {n(a.wireDiameter)} mm · {a.windings}
                    </th>
                    <td>{n(a.carrier / 1000)} kHz</td>
                    <td>{mm(a.mean)}</td>
                    <td>{n(a.va, 0)} VA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">
            6개 권선 × 7개 중심 주파수 × 8개 물결 속도로 336가지를 비교했습니다. 백운모에 이음매 두 곳, 4 W,
            원둘레 15곳에서 각 권선의 평균이 가장 큰 조건입니다. 예비 비교이므로 근소한 차이로 우열을
            확정하지 않습니다.
          </p>
        </div>
      </div>
      <div className="space pair center">
        <div className="lnPanel stack">
          <h3>0.7 mm 선을 100회 감는 경우</h3>
          <Choices
            label="내벽과 거리"
            items={names.map((_, i) => i)}
            value={pick}
            onChange={choose}
            format={(i) => names[i]}
          />
          <div className="lnRow">
            <b>심과 합금 사이 {q.gap} mm</b>
            <span>{n(q.speed)} Hz</span>
            <span>47곳</span>
          </div>
          <Figures
            items={[
              ["평균 폭", mm(q.mean)],
              ["최소 폭", mm(q.whole)],
              ["0.5 mm 이상", share(q.fraction05)],
              ["1 mm 이상", share(q.fraction1)],
            ]}
          />
          <div className="lnBars">
            <b>구리선 직류 저항　{watts(q.copper)}</b>
            <div style={{ width: (100 * q.copper) / q.total + "%" }} />
            <b>구리선 추가 발열　{watts(q.skin + q.cross + q.axial)}</b>
            <div style={{ width: (100 * (q.skin + q.cross + q.axial)) / q.total + "%" }} />
            <b>액체금속　{watts(q.metal)}</b>
            <div style={{ width: (100 * q.metal) / q.total + "%" }} />
          </div>
          <p className="small">
            중심 주파수 3.5 kHz입니다. 유리는 물결 속도 6.7~6.9 Hz, 12 mm 간격은 6.2~6.4 Hz 중 평균이 가장
            큰 값입니다. 다른 항목은 6.1 Hz에서 두 띠를 썼습니다. 한 번에 한 조건씩 바꿉니다.
          </p>
        </div>
        <div className="stack">
          <h3>방호재를 줄일 근거로 쓸 수 없습니다</h3>
          <p>
            8 mm에서 63곳으로 늘려 확인하니 두 이음매가 한 칸씩 붙었을 때 평균 {mm(middle.mean)}였습니다.
            이음매를 각각 네 칸으로 넓히면 0.5 mm 이상 움직인 비율이 {share(middle.fraction05)}에서{" "}
            {share(all("refined")[1].fraction05)}로 바뀝니다. 실제 간격이 12 mm면 같은 코일과 4 W로는 여전히
            어렵습니다.
          </p>
          <Figures
            items={[
              ["코일 한 개 실효 전류", n(middle.amps, 2) + " A"],
              ["한 개 실효 전압", n(middle.volts, 2) + " V"],
              ["네 출력의 피상전력", n(middle.va, 1) + " VA"],
              ["구리선 네 개분", n(mass, 1) + " g"],
            ]}
          />
          <p>
            기본 5 V 구리 고리 시험대로는 이 조건을 만들 수 없습니다. 0.8 mm 간격으로 4열과 높이 25칸을
            가정해 감는 높이가 20 mm입니다. 더 큰 새 틀과 구동 장치가 필요합니다.
          </p>
          <p className="small">
            <Out href="https://m.jsenamel.com/goods/goods_list.php?cateCd=001001002">
              국내 에나멜선 판매 단위
            </Out>
            는 100 g에 10,000원, 300 g에 21,000원이었습니다. 구리만 {n(middle.wire, 1)} m입니다. 피복을
            포함한 외경과 실제 길이, 인출선과 여유분은 구매 전에 별도 확인해야 합니다.
          </p>
        </div>
      </div>
      <div className="space">
        <Notes title="추가 손실을 계산하고 검산한 방법">
          <p>
            표피 효과는 교류 전류가 선 바깥쪽으로 몰리는 현상입니다. 근접 효과는 주변 자기장으로 선 안에
            전류가 더 도는 현상입니다. 표피 효과만 보면 지름 1 mm 선의 추가 열을 대부분 놓칩니다.
          </p>
          <p>
            각 턴을 원으로 둔 뒤 해당 턴을 뺀 다른 선, 심 네 개와 합금 속 전류의 자기장을 더했습니다. 가는
            선의 짧은 구간에서 자기장이 균일하다고 가정하고, 선 방향 성분과 수직 성분에 대한 원통 내부 전류
            분포를 각각 풀었습니다.{" "}
            <Out href="https://rotorcraft.arc.nasa.gov/Publications/files/TM-20205005815.pdf#page=41">
              NASA 기술 보고서의 부록 E
            </Out>
            에 나온 낮은 주파수에서의 수직 성분 손실과도 대조합니다.
          </p>
          <p>
            한 바퀴의 자기장을 8곳, 16곳, 32곳에서 계산할 때 0.7 mm 선의 추가 열은 처음 전류에서 각각{" "}
            {all("resolution")
              .map((a) => n(a.noCorrectionExtra, 3))
              .join(" · ")}{" "}
            W입니다. 위 예비 비교에서만 물결 속도를 6 Hz로 두고 구리의 추가 저항을 공통 적용했습니다.
          </p>
          <p>
            5 mm 간격의 첫 비교에 같은 방법을 적용하면 아래와 같습니다. 31곳으로 나눈 계산에서 전류를 줄이기
            전의 값입니다.
          </p>
          {all("base").map((r, i) => (
            <div className="lnRow" key={i}>
              <b>
                {i ? "백운모" : "유리"} · {r.windings}회
              </b>
              <span>
                {watts(r.power)} + {watts(r.noCorrectionExtra)}
              </span>
              <span>약 {watts(r.total)}</span>
            </div>
          ))}
          <p>
            이 계산은 권선에서 새로 생긴 전류가 다른 선의 자기장을 다시 바꾸는 과정과 도선 한 가닥의 곡률을
            생략합니다. 전압과 VA는 바뀐 전류를 처음 전기 모형에 넣은 값입니다.{" "}
            <Out href="https://fair-rite.com/61-material-data-sheet/">61 재료의 초기 투자율</Out>은 약한
            자기장에서 125입니다. 강한 자기장의 포화, 주파수에 따른 심의 손실과 실제 전압은 시험실에서
            조립체로 확인합니다.
          </p>
        </Notes>
      </div>
    </>
  )
}
