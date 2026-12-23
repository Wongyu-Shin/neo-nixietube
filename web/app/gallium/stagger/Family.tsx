import type { ReactNode } from "react";
import Link from "next/link";
import { Figure, Download } from "../../lab/ui";
import s from "../../study/study.module.css";
const pages = [
  ["", "두 관의 신호"],
  ["design", "전극 고르기"],
  ["proof", "부호와 에너지"],
  ["calibrate", "교정 모형"],
  ["decode", "전압 판독"],
  ["blind", "놓치는 무늬"],
  ["audit", "계산 검산"],
] as const;
export function Family({ here }: { here: (typeof pages)[number][0] }) {
  return (
    <nav aria-label="엇갈린 전극 연구 순서" className="actions">
      {pages.map(([slug, title], j) =>
        here === slug ? (
          <span
            className="btn"
            aria-current="page"
            key={slug}
            style={{ borderColor: "transparent", color: "#7ee3cf" }}
          >
            0{j + 1} · {title}
          </span>
        ) : (
          <Link className="btn" key={slug} href={"/gallium/stagger" + (slug ? "/" + slug : "")}>
            0{j + 1} · {title}
          </Link>
        ),
      )}
    </nav>
  );
}
const images = { path: "path--5", split: "split--14", joint: "joint-30", crown: "crown-1" };
export function Plate({
  shot,
  alt,
  children,
}: {
  shot: keyof typeof images;
  alt: string;
  children: ReactNode;
}) {
  return (
    <figure className={s.heroPic}>
      <Figure name={"stagger-" + images[shot]} alt={alt} />
      <figcaption>{children}</figcaption>
    </figure>
  );
}
export function Data({ rows }: { rows: string[][] }) {
  return (
    <div className="actions">
      {rows.map(([id, name]) => (
        <Download key={id} file={"metal-stagger-" + id + ".csv"}>
          {name} CSV
        </Download>
      ))}
    </div>
  );
}
