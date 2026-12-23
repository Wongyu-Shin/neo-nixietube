"use client";
import { useRef, useState } from "react";
import { shuffle } from "../../../action-plan/trials";
import { Range, saveText } from "../../../study/Controls";
import { digits } from "../model";
import { FromSeat, Switch } from "../Charts";
import b from "../comb.module.css";
import s from "../../../study/study.module.css";

type Response = { key: number; read: number };
export function Single() {
  const [width, setWidth] = useState(188);
  const [angle, setAngle] = useState(0);
  const [queue, start] = useState<number[]>([]);
  const [log, record] = useState<Response[]>([]);
  const [ready, wait] = useState(true);
  const busy = useRef(false);
  const active = queue.length > 0;
  const trial = queue[0];
  const face = [0, -25, 25][angle];
  const mistakes = log.filter((v) => v.read !== v.key);
  const valid =
    log.length === 20 &&
    mistakes.length <= 2 &&
    !mistakes.some((a, i) => mistakes.slice(0, i).some((v) => v.key === a.key));
  function begin() {
    busy.current = false;
    record([]);
    start(shuffle([...digits, ...digits]));
    wait(true);
  }
  function answer(read: number) {
    if (!ready || !active || busy.current) return;
    busy.current = true;
    record([...log, { key: trial, read }]);
    start(queue.slice(1));
    wait(false);
  }
  return (
    <div className={s.plot}>
      <h3>숫자의 위치를 가리고 혼자 읽기</h3>
      {!active && log.length === 0 && (
        <>
          <Range name="화면에서 50 mm가 될 폭" min={100} max={440} value={width} onChange={setWidth} unit="px" />
          <div className={b.scroll}>
            <div
              style={{
                width,
                height: 16,
                border: "solid #87cced",
                borderWidth: "0 2px",
                position: "relative",
                margin: "10px auto",
              }}
            >
              <div style={{ position: "absolute", width: "100%", top: 7, borderTop: "1px solid #87cced" }} />
            </div>
          </div>
          <p className={b.mute}>
            선 양끝의 거리를 자로 50 mm에 맞춥니다. 화면이 좁으면 가로로 돌리세요. 시작하고 나서는 확대율을 바꾸지
            마세요. 정답은 마지막에 공개합니다.
          </p>
          <Switch name="판독 방향" value={angle} onChange={setAngle} options={["정면", "왼쪽 25°", "오른쪽 25°"]} />
          <button className={b.apply} type="button" onClick={begin}>
            판독 20회 시작
          </button>
        </>
      )}
      {active && (
        <>
          <div className={b.mark}>
            남은 문제 {queue.length}개 · {face}°
          </div>
          <div className={b.scroll} style={{ background: "#0a1019" }}>
            <div
              style={{ width: (width * 28.8) / 50, margin: "32px auto", aspectRatio: "288 / 180" }}
              aria-hidden="true"
            >
              {ready && <FromSeat d={trial} ax={face} ay={0} />}
            </div>
          </div>
          {ready ? (
            <>
              <div className={b.address}>
                {digits.map((v) => (
                  <button key={v} type="button" onClick={() => answer(v)} aria-label={"답 " + v}>
                    {v}
                  </button>
                ))}
              </div>
              <button type="button" className={b.apply} onClick={() => answer(-1)}>
                못 읽음
              </button>
            </>
          ) : (
            <button
              className={b.apply}
              style={{ marginTop: 12 }}
              type="button"
              onClick={() => {
                busy.current = false;
                wait(true);
              }}
            >
              다음 숫자
            </button>
          )}
          <button
            type="button"
            style={{ marginLeft: 10 }}
            className={b.choice}
            onClick={() => {
              record([]);
              start([]);
            }}
          >
            중단
          </button>
        </>
      )}
      {log.length === 20 && (
        <>
          <p role="status" className={s.status}>
            {20 - mistakes.length}/20 · {valid ? "판독 기준 충족" : "획을 다시 확인하세요."}{" "}
            {mistakes.length
              ? "원래 숫자 → 답 " + mistakes.map((v) => v.key + " → " + (v.read === -1 ? "?" : v.read)).join(", ")
              : "오독 없음"}
          </p>
          <div className={b.toggle}>
            <button
              type="button"
              onClick={() =>
                saveText(
                  "comb-blind.csv",
                  [
                    "trial,digit,answer,angle,px_per_50mm",
                    ...log.map((v, i) => [i + 1, v.key, v.read < 0 ? "unknown" : v.read, face, width].join(",")),
                  ].join("\r\n"),
                )
              }
            >
              판독 CSV 저장
            </button>
            <button type="button" onClick={() => record([])}>
              다시 설정
            </button>
          </div>
        </>
      )}
      <p className={b.mute}>
        계산한 빛을 크기만 맞춰 항상 가운데 보여 줍니다. 각 숫자는 두 번씩 나옵니다. 화면 밝기와 방의 반사는 실제 네온과
        달라 획의 모양만 비교할 수 있습니다. 결과는 이 탭을 벗어나기 전에 저장하세요.
      </p>
    </div>
  );
}
