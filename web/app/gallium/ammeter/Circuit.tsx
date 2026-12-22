import s from "../../study/study.module.css";
export function Circuit({ sleeve = false }: { sleeve?: boolean }) {
  return (
    <figure className={s.plot}>
      <svg
        viewBox="0 0 590 333"
        style={{ width: "100%", display: "block" }}
        role="img"
        aria-label={
          (sleeve ? "관 바깥의 세 띠 전극" : "오른쪽 위아래 감지 전극") +
          "이 연산 증폭기의 반전 입력에 연결됩니다. 출력에서 저항과 축전기를 거쳐 같은 입력으로 돌아옵니다."
        }
      >
        <g fill="none" stroke="#cbd8df" strokeWidth="2.2" strokeLinejoin="round">
          <path d="M96 172H291 M166 172V240 M150 240H182 M150 251H182 M166 251V284 M149 284H183 M155 290H177 M161 296H171" />
          <path d="M291 130L291 264 417 197Z" fill="#1c2128" />
          <path d="M291 222H215 M417 197H535" />
          <path
            stroke="#ff9d62"
            d="M218 172V50H302l6 -8 12 16 12 -16 12 16 12 -16 12 16 6 -8H461V197 M218 105H331 M331 89V121 M344 89V121 M344 105H461"
          />
          <path stroke="#abdeea" d="M37 127H96V217H37" />
          <rect x="32" y="133" width="60" height="78" fill="#184961" opacity=".65" stroke="none" />
          <rect x="15" y="149" width="71" height="46" rx="21" fill="#a3b8c1" stroke="none" />
        </g>
        {[
          [96, 172],
          [166, 172],
          [218, 172],
          [218, 105],
          [461, 105],
          [461, 197],
          [535, 197],
          [215, 222],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4" fill={i === 7 ? "#a7e1ed" : "#ffae79"} />
        ))}
        <g fill="#e3eaef" fontSize="18" textAnchor="middle">
          <text x="336" y="27" style={{ fill: "#ffb17c" }}>
            Rf · 100 MΩ / 1 GΩ
          </text>
          <text x="335" y="82" style={{ fill: "#ffb17c" }}>
            Cf · 10 pF
          </text>
          <text x="57" y="100" style={{ fill: "#a7e1ed" }}>
            {sleeve ? "세 띠" : "전극 쌍"}
          </text>
          <text x="50" y="178" style={{ fill: "#0e181b" }}>
            {sleeve ? "q" : "−q"}
          </text>
          <text x="128" y="155">
            Qₚ
          </text>
          <text x="251" y="159">
            x
          </text>
          <text x="313" y="179" fontSize="25">
            −
          </text>
          <text x="313" y="230" fontSize="24">
            +
          </text>
          <text x="352" y="204">
            A
          </text>
          <text x="532" y="179">
            출력 y
          </text>
          <text x="294" y="288" style={{ fill: "#a7e1ed" }}>
            {sleeve ? "기준 v = 0 mV" : "기준 v = +25 mV"}
          </text>
          <path d="M215 227V269" stroke="#a7e1ed" strokeWidth="1.5" />
          <text x="86" y="253">
            Cin 60 pF
          </text>
          <text x="345" y="322" fontSize="16" style={{ fill: "#a2afba" }}>
            {sleeve ? "한 채널 · 공통 전위 기준" : "오른쪽 채널 · 공통 전위 기준"}
          </text>
        </g>
      </svg>
      <figcaption>
        전극만 증폭기에 연결합니다. 금속과 전극 사이에는 유리가 있습니다.{" "}
        {sleeve
          ? "세 띠를 하나로 연결하고 나머지 전극은 공통 기준에 둡니다."
          : "왼쪽에는 기준을 반대로 둔 같은 회로를 씁니다."}{" "}
        회로 기호에서 아래의 세 줄은 변화량을 0으로 보는 기준점입니다.
      </figcaption>
    </figure>
  );
}
