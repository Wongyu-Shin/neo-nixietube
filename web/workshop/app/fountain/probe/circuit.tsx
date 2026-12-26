export function Circuit({ single = false }: { single?: boolean }) {
  return (
    <svg
      className="probeDiagram"
      viewBox="0 0 472 308"
      role="img"
      aria-label="5 V와 GND 사이 두 저항의 가운데를 P로 삼습니다. 권선, 축전기와 저항을 각각 P와 X 사이에 연결하고 D4와 A0를 각자 저항을 거쳐 X에 잇습니다."
    >
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M58 34v12m0 24v32m0 24v14M181 86v14m0 34v18m0 34v20m114-120v53m0 13v54m103-120v46m0 27v80m0 26v13m-217-72v33m0 26v13" />
        <path d="M58 86H398" stroke="#7dd5c6" />
        <path d="M181 206H398" stroke="#fc9c69" />
        <path d="M49 46h18v24H49zM49 102h18v24H49zM389 132h18v27H389zM172 239h18v26H172zM389 239h18v26H389z" />
        <path d="M269 139h52m-52 13h52" />
        {single && <path d="M181 152v34" />}
        {(single ? [100] : [100, 152]).map((d) => (
          <path
            key={d}
            d={"M181 " + d + "q-20 4.25 0 8.5q-20 4.25 0 8.5q-20 4.25 0 8.5q-20 4.25 0 8.5"}
            stroke="#fc9c69"
          />
        ))}
      </g>
      <g fill="currentColor">
        {[58, 181, 295, 398].map((x) => (
          <circle key={x} cx={x} cy={86} r={4.5} />
        ))}
        {[181, 295, 398].map((x) => (
          <circle key={x} cx={x} cy={206} r={4.5} />
        ))}
        <text x="39" y="25">
          5 V
        </text>
        <text x="36" y="160">
          GND
        </text>
        <text x="19" y="92" fill="#7dd5c6">
          P
        </text>
        <text x="431" y="212" fill="#fc9c69">
          X
        </text>
        <text x="192" y="122">
          W1
        </text>
        {!single && (
          <text x="192" y="175">
            W2
          </text>
        )}
        <text x="241" y="127">
          220 nF
        </text>
        <text x="162" y="299">
          D4
        </text>
        <text x="382" y="299">
          A0
        </text>
        <text x="120" y="35" fontSize="16">
          사각형 다섯 개 모두 680 Ω
        </text>
      </g>
    </svg>
  )
}
