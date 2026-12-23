import Link from "next/link";
import { Download } from "../../lab/ui";
const branches = [
  ["head", "01", "막과 전극의 조립"],
  ["travel", "02", "이동 후 기다릴 시간"],
  ["window", "03", "유리와 가장자리의 영향"],
  ["gauge", "04", "전기 신호 판정"],
] as const;
export function Path({ here }: { here: (typeof branches)[number][0] }) {
  return (
    <nav className="actions" aria-label="검출기 설계 순서">
      {branches.map(([k, n, t]) =>
        here === k ? (
          <span className="btn" style={{ color: "#9ec5cf", borderColor: "transparent" }} aria-current="page" key={k}>
            {n} · {t}
          </span>
        ) : (
          <Link key={k} className="btn" href={"/gallium/force/" + k}>
            {n} · {t}
          </Link>
        ),
      )}
    </nav>
  );
}
export function Logs({ names }: { names: string[][] }) {
  return (
    <div className="actions">
      {names.map(([name, title]) => (
        <Download key={name} file={"metal-force-head-" + name + ".csv"}>
          {title} CSV
        </Download>
      ))}
    </div>
  );
}
