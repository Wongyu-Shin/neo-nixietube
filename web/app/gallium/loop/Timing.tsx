import s from "../../study/study.module.css";
export function Timing() {
  return (
    <figure className={s.plot}>
      <svg
        viewBox="0 0 624 303"
        role="img"
        aria-label="처음 1 ms 동안 전압을 올리고 10 ms 기다립니다. 11에서 151 ms까지 이동하고 전압을 1 ms에 걸쳐 내린 뒤 1 ms 더 기록합니다."
        style={{ width: "100%", display: "block" }}
      >
        <rect x="246" y="46" width="215" height="194" fill="#25484e" opacity=".47" />
        {[111, 171, 246, 461, 522, 583].map((x) => (
          <path key={x} d={"M" + x + " 42V249"} stroke="#646c78" strokeDasharray="3 5" />
        ))}
        <g stroke="#69717b" strokeWidth="1.2">
          <path d="M111 115H583 M111 221H583" />
        </g>
        <g fill="none" strokeWidth="3.5" strokeLinejoin="round">
          <path d="M111 115L171 62H461L522 115H583" stroke="#ff985e" />
          <path d="M111 221H246L461 159H583" stroke="#acdcec" />
        </g>
        <g fill="#dce1e6" textAnchor="middle" fontSize="17">
          {["0", "1", "11", "151", "152", "153"].map((v, i) => (
            <text key={v} y="269" x={[111, 171, 246, 461, 522, 583][i]}>
              {v}
            </text>
          ))}
          <text x="47" y="271">
            ms
          </text>
          <text x="53" y="68" style={{ fill: "#ff985e" }}>
            +25 mV
          </text>
          <text x="53" y="121">
            0
          </text>
          <text x="53" y="165" style={{ fill: "#acdcec" }}>
            14 mm
          </text>
          <text x="53" y="227">
            0
          </text>
          <text x="196" y="27">
            충전
          </text>
          <text x="353" y="27">
            분리 후 이동
          </text>
          <text x="522" y="27">
            복귀·기록
          </text>
          <text x="348" y="105" style={{ fill: "#ffb788" }}>
            오른쪽 기준 전압
          </text>
          <text x="354" y="219" style={{ fill: "#bcf0ff" }}>
            방울 위치
          </text>
        </g>
      </svg>
      <figcaption>
        한 주기의 순서입니다. 전압과 위치는 각각 다른 세로축을 씁니다. 처음과 끝의 짧은 구간은 길게
        펼쳤습니다. 0 mV는 두 쪽의 공통 전위입니다.
      </figcaption>
    </figure>
  );
}
