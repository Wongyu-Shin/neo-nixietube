import Link from "next/link";
import { Download } from "../../lab/ui";
const routes = [
  ["", "전하의 부호"],
  ["field", "액정과 이온"],
  ["reflection", "두 반사각"],
  ["read", "전하 복원"],
  ["skin", "잔막 구별"],
  ["calibration", "전극 교정"],
  ["bench", "3D와 견적"],
] as const;
export function Path({ here }: { here: (typeof routes)[number][0] }) {
  return (
    <nav className="actions" aria-label="전하를 빛으로 읽는 순서">
      {routes.map(([id, label], i) =>
        here === id ? (
          <span key={id} className="btn" style={{ color: "#9ec5cf", borderColor: "transparent" }} aria-current="page">
            0{i + 1} · {label}
          </span>
        ) : (
          <Link key={id} className="btn" href={"/gallium/tilt" + (id ? "/" + id : "")}>
            0{i + 1} · {label}
          </Link>
        ),
      )}
    </nav>
  );
}
export function Logs({ names }: { names: string[][] }) {
  return (
    <div className="actions">
      {names.map(([n, title]) => (
        <Download key={n} file={"metal-tilt-" + n + ".csv"}>
          {title} CSV
        </Download>
      ))}
    </div>
  );
}
