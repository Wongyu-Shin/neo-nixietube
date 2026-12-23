import type { ReactNode } from "react";
import Link from "next/link";
import { Figure, Download } from "../../lab/ui";
import c from "./peel.module.css";
export const article = "https://www.nature.com/articles/s41467-025-66383-7";
export const peer =
  "https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41467-025-66383-7/MediaObjects/41467_2025_66383_MOESM9_ESM.pdf";
export const supplement =
  "https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41467-025-66383-7/MediaObjects/41467_2025_66383_MOESM1_ESM.pdf";
export const book =
  "https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41467-025-66383-7/MediaObjects/41467_2025_66383_MOESM10_ESM.xlsx";
export const guide =
  "https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41467-025-66383-7/MediaObjects/41467_2025_66383_MOESM2_ESM.pdf";
export function Clip({ movie, children }: { movie: number; children?: ReactNode }) {
  return (
    <a
      href={
        "https://media.springernature.com/full/springer-static/esm/art%3A10.1038%2Fs41467-025-66383-7/MediaObjects/41467_2025_66383_MOESM" +
        (movie + 2) +
        "_ESM.avi"
      }
    >
      {children ?? "보충 영상 " + movie}
    </a>
  );
}
const nav = [
  ["", "방울이 떨어지는 순간"],
  ["edge", "움직인 경계 찾기"],
  ["skin", "막이 덮을 넓이"],
  ["mechanics", "표면장력과 산화막"],
  ["panel", "전극 세 개와 정지 시점"],
  ["read", "전하량 범위 계산"],
  ["test", "실험 순서와 비용"],
  ["audit", "근거와 재현 파일"],
] as const;
export function Route({ here }: { here: (typeof nav)[number][0] }) {
  return (
    <nav className={c.nav} aria-label="유리에서 갈륨 합금을 떼는 실험">
      {nav.map(([slug, name], i) =>
        here === slug ? (
          <span key={slug} aria-current="page">
            <em>0{i + 1}</em>
            {name}
          </span>
        ) : (
          <Link key={slug} href={"/gallium/peel" + (slug ? "/" + slug : "")}>
            <em>0{i + 1}</em>
            {name}
          </Link>
        ),
      )}
    </nav>
  );
}
const names = {
  duet: "duet-0",
  neck: "neck-1150",
  pads: "pads-276",
  layers: "layers-260",
  wide: "wide-125",
  tip: "tip-276",
  rise: "rise-270",
};
export function Plate({
  shot,
  alt,
  children,
}: {
  shot: keyof typeof names;
  alt: string;
  children: ReactNode;
}) {
  return (
    <figure className={c.plate}>
      <Figure name={"peel-" + names[shot]} alt={alt} />
      <figcaption>{children}</figcaption>
    </figure>
  );
}
export function Files({ rows }: { rows: string[][] }) {
  return (
    <div className="actions">
      {rows.map(([id, name]) => (
        <Download key={id} file={"metal-peel-" + id + ".csv"}>
          {name} CSV
        </Download>
      ))}
    </div>
  );
}
export function Note({ children }: { children: ReactNode }) {
  return <div className={c.foot}>{children}</div>;
}
