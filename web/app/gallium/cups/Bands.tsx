import { f } from "../tilt/Chart";
import u from "./cups.module.css";
export function Bands({
  low,
  high,
  marks,
  delta = false,
}: {
  low: number[];
  high: number[];
  marks?: number[];
  delta?: boolean;
}) {
  const max = Math.ceil(Math.max(...low.map(Math.abs), ...high.map(Math.abs), 1) * 1.06);
  const x = (q: number) => 50 + (q / max) * 50;
  const opposite = (low[0] > 0 && high[1] < 0) || (low[1] > 0 && high[0] < 0);
  const zero = low[0] <= -low[1] && high[0] >= -high[1];
  return (
    <div className={u.bands} aria-label="가능한 순전하 범위">
      {low.map((v, j) => (
        <div key={j}>
          <div className={u.ends}>
            <b>
              {j === 0 ? "G · 유리 쪽" : "M · 금속 쪽"}
              {delta ? " 변화" : ""}
            </b>
            <span>
              {f(v, 2)} ~ {f(high[j], 2)} fC
            </span>
          </div>
          <div className={u.track}>
            <i
              style={{
                left: x(v) + "%",
                width: x(high[j]) - x(v) + "%",
                backgroundColor: j === 0 ? "#67cafa" : "#ff9763",
              }}
            />
            {marks && <b style={{ left: x(marks[j]) + "%" }} />}
          </div>
        </div>
      ))}
      <div className={u.ends}>
        <span>−{max}</span>
        <span>0</span>
        <span>+{max} fC</span>
      </div>
      <p className={u.read}>
        <b>
          {opposite
            ? "반대 부호가 필요합니다"
            : low.some((v, j) => v <= 0 && high[j] >= 0)
              ? "적어도 한쪽은 0일 수 있습니다"
              : "같은 부호가 필요합니다"}
        </b>
        <br />
        {zero
          ? "두 구간에서 합이 0인 조합을 고를 수 있습니다."
          : "어느 조합에서도 두 값의 합이 0이 되지 않습니다."}
      </p>
    </div>
  );
}
