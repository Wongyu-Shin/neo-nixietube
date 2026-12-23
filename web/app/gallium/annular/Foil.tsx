"use client";
import { useState } from "react";
import { inks } from "../charts";
import check from "../annular-drc.json";
import a from "./annular.module.css";

const nets = ["R", "Q", "G"];
const description = [
  "R은 가운데 원판입니다. 중심 왼쪽의 작은 구멍을 지나 뒤에서 봤을 때 오른쪽 단자로 갑니다.",
  "Q는 받침 아래의 고리입니다. 받침 바깥 구멍을 통과해 뒤에서 봤을 때 왼쪽 단자로 이어집니다.",
  "G는 외부 차폐와 기준 전위에 연결합니다. 앞면 바깥 고리에서 구멍 여섯 개를 거쳐 뒤의 넓은 면과 패드 네 곳으로 연결됩니다.",
];
export default function Foil() {
  const [i, pick] = useState(0),
    [guide, set] = useState(true);
  const color = (k: number) => (k === i ? inks[k] : "#49606b");
  const holes = [-12.5, 12.5];
  return (
    <>
      <div className="picks">
        {["중앙 R", "고리 Q", "차폐 G"].map((v, k) => (
          <button key={k} aria-pressed={i === k} onClick={() => pick(k)}>
            {v}
          </button>
        ))}
        <button aria-pressed={guide} onClick={() => set(!guide)}>
          받침 자리
        </button>
      </div>
      <div className={a.pair}>
        {[0, 1].map((back) => (
          <svg
            key={back}
            viewBox="-17 -18 34 37"
            role="img"
            aria-label={(back ? "뒤" : "앞") + "에서 본 기판의 " + nets[i] + " 신호 경로"}
            className={a.board}
          >
            <rect
              x="-15"
              y="-15"
              width="30"
              height="30"
              rx=".24"
              fill="#172d31"
              stroke="#7c9da3"
              strokeWidth=".13"
            />
            {back ? (
              <g>
                <path fill={color(2)} d="M-14.55 -14.55h29.1v29.1h-29.1Z" />
                {holes.flatMap((x) =>
                  holes.map((y) => <circle key={x + "." + y} cx={x} cy={y} r="1.65" fill="#172d31" />),
                )}
                {[1.6, -4.3].map((x, k) => (
                  <g key={k}>
                    {[1, 0].map((z) => (
                      <g key={z} fill={z ? "#0b141d" : color(k)}>
                        <path
                          d={"M" + x + " 0H" + (k ? -12 : 12)}
                          stroke={z ? "#0b141d" : color(k)}
                          strokeWidth={z ? 0.8 : 0.3}
                        />
                        <circle cx={x} r={z ? 0.6 : 0.35} />
                        <circle cx={k ? -12 : 12} r={z ? 1.15 : 0.9} />
                      </g>
                    ))}
                    {[-3, 3].map((y) => (
                      <circle
                        key={y}
                        cx={k ? -12 : 12}
                        cy={y}
                        r=".80"
                        stroke="#d9e7f3"
                        strokeWidth=".08"
                        fill={color(2)}
                      />
                    ))}
                    <text
                      stroke="#16212a"
                      strokeWidth=".28"
                      paintOrder="stroke"
                      x={k ? -9 : 9}
                      y={-1.1}
                      textAnchor="middle"
                    >
                      {nets[k]}
                    </text>
                  </g>
                ))}
              </g>
            ) : (
              <>
                <circle r="2.30" fill={color(0)} />
                <circle r="3.575" stroke={color(1)} strokeWidth="2.15" fill="none" />
                <circle r="7.675" stroke={color(2)} strokeWidth="5.65" fill="none" />
                {guide &&
                  [2.5, 4, 8, 8.1].map((r) => (
                    <circle
                      key={r}
                      r={r}
                      stroke="#f9f9f9"
                      strokeDasharray=".45 .22"
                      strokeWidth=".09"
                      fill="none"
                    />
                  ))}
              </>
            )}
            {holes.flatMap((x) =>
              holes.map((y) => <circle key={x + "." + y} cx={x} cy={y} r="1.1" fill="#090e12" />),
            )}
            {check.through.map(([k, x, y], j) => (
              <circle
                key={j}
                cx={+x * (back ? -1 : 1)}
                cy={-y}
                r=".15"
                fill="#01060b"
                stroke={k === nets[i] ? "white" : "#7a9096"}
                strokeWidth=".08"
              />
            ))}
            <text textAnchor="middle" y="17.6">
              {back ? "뒷면 · 단자" : "앞면 · 유리 쪽"}
            </text>
          </svg>
        ))}
      </div>
      <p>{description[i]}</p>
      <p className="hint">
        가로와 세로는 30 mm입니다. 투시해 겹쳐 볼 때는 뒷면의 좌우를 바꿉니다. 흰 점선은 받침과 차폐 통이
        내려앉는 위치입니다. 뒤의 배선은 보호막을 벗겨 그렸습니다.
      </p>
    </>
  );
}
