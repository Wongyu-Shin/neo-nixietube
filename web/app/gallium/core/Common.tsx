import Link from "next/link";
import type { ReactNode } from "react";
import { Download, Figure } from "../../lab/ui";
import s from "../../study/study.module.css";
const pages = [
  ["", "두 번 읽기"],
  ["clip", "실제 움직임"],
  ["window", "전극 모양"],
  ["field", "전기장 단면"],
  ["polarity", "두 부호의 증거"],
  ["meter", "측정값 판정"],
  ["work", "중력과 전하"],
  ["fixture", "조립과 비용"],
  ["audit", "검산"],
  ["circuit", "측정 회로"],
] as const;

export function Path({ here }: { here: (typeof pages)[number][0] }) {
  return (
    <nav className="actions" aria-label="유리관 속 전극 연구 순서">
      {pages.map(([id, name], i) =>
        here === id ? (
          <span
            className="btn"
            aria-current="page"
            key={id}
            style={{ color: "#89dece", borderColor: "transparent" }}
          >
            {String(i + 1).padStart(2, "0")} · {name}
          </span>
        ) : (
          <Link className="btn" key={id} href={"/gallium/core" + (id ? "/" + id : "")}>
            {String(i + 1).padStart(2, "0")} · {name}
          </Link>
        ),
      )}
    </nav>
  );
}
export function Plate({ view, alt, children }: { view: string; alt: string; children: ReactNode }) {
  return (
    <figure className={s.heroPic}>
      <Figure name={"core-" + view + "-7"} alt={alt} />
      <figcaption>{children}</figcaption>
    </figure>
  );
}
export function Files({ rows }: { rows: string[][] }) {
  return (
    <div className="actions">
      {rows.map(([file, label]) => (
        <Download key={file} file={"metal-core-" + file + ".csv"}>
          {label} CSV
        </Download>
      ))}
    </div>
  );
}
