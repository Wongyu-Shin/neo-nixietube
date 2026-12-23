import s from "./cups.module.css";

export default function Amplifier() {
  return (
    <svg
      className={s.scheme}
      viewBox="0 0 520 300"
      role="img"
      aria-label="금속 관 한 곳의 신호가 반전 증폭기와 기록기로 흐릅니다. 출력에서 입력으로 축전기와 누설 경로가 나란히 돌아옵니다."
    >
      <g fill="none" stroke="#a7bdc7" strokeWidth="2" strokeLinejoin="round">
        <path d="M36 141 V194 M50 141 V194 M50 155 H215 M143 155 V50 H201 M276 50 H337 V178 H300" />
        <path d="M143 106 H232 M232 90 V122 M244 90 V122 M244 106 H337 M337 178 H396 M215 201 H179 V260 H451 V211" />
        <path d="M201 50 l7 -7 10 14 10 -14 10 14 10 -14 10 14 10 -14 8 7" strokeDasharray="4 1" />
        <path d="M215 130 L300 178 L215 226 Z" fill="#193143" stroke="#78cbbf" />
        <path d="M396 144 H495 V211 H396 Z" fill="#1d3341" stroke="#d7a371" />
        <path d="M43 114 V139 M39 132 l4 7 4 -7" stroke="#e0a577" />
      </g>
      <g fill="#81d2bf">
        {[
          [143, 155],
          [143, 106],
          [337, 106],
          [337, 178],
        ].map(([x, y]) => (
          <circle key={x + "-" + y} cx={x} cy={y} r={4} />
        ))}
      </g>
      <text x="28" y="98">
        시편
      </text>
      <text x="18" y="217">
        감지관
      </text>
      <text x="82" y="180">
        입력 u
      </text>
      <text x="225" y="161">
        −
      </text>
      <text x="225" y="206">
        +
      </text>
      <text x="236" y="27" textAnchor="middle" data-title>
        누설 경로 10 TΩ
      </text>
      <text x="234" y="82" textAnchor="middle" data-title>
        100 pF
      </text>
      <text x="347" y="155">
        출력 v
      </text>
      <text x="446" y="174" textAnchor="middle" data-title>
        전압 기록
      </text>
      <text x="446" y="195" textAnchor="middle">
        16 bit
      </text>
      <text x="251" y="284">
        공통 기준 2.5 V
      </text>
    </svg>
  );
}
