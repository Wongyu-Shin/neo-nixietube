"use client"
import { useState } from "react"
import { digits, Digits } from "./ui"
import { view } from "./paths"
const order = [3, 7, 2, 1, 5, 0, 4, 8, 9, 6]
export function Dial() {
  const [digit, set] = useState(8)
  return (
    <section className="dial" aria-label="숫자별 가림 미리 보기">
      <div className="image">
        <img
          fetchPriority="high"
          src={view("bank-hero" + (digit < 0 ? "" : "-" + digit))}
          width={1575}
          height={1260}
          alt={digit < 0 ? "빛을 끈 철선 열 겹" : "금속선 열 겹 중 숫자 " + digit + "에 빛을 더한 모습"}
        />
        <button
          className="power"
          onClick={() => set(digit < 0 ? 8 : -1)}
          aria-label={digit < 0 ? "숫자 켜기" : "숫자 끄기"}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          >
            <path d="M12 3v9M7.25 5.7a8.5 8.5 0 1 0 9.5 0" />
          </svg>
        </button>
      </div>
      <div className="dialFoot">
        <div>
          <b>숫자를 바꿔 보세요</b>
          <span aria-live="polite">
            {digit < 0 ? "꺼짐" : "앞에서 " + (order.indexOf(digit) + 1) + "번째 층"}
          </span>
        </div>
        <Digits value={digit} items={digits} onChange={set} />
      </div>
    </section>
  )
}
