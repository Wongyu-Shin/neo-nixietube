import Link from "next/link";
import type { ReactNode } from "react";
import { Download, Figure, Paper, Section } from "../../lab/ui";
import c from "../peel/peel.module.css";
import s from "../cups/cups.module.css";
import css from "./shell.module.css";
const nav = [
  ["", "은빛 방울 안팎의 힘", "유리 너머에서 방울의 전하 읽기"],
  ["transfer", "바깥에서 읽는 원리", "방울을 움직이면 바깥 전극에 무엇이 남을까"],
  ["bound", "전극을 바꿀 수 있는 한계", "전극을 마음대로 그리면 얼마나 나아질까"],
  ["pull", "당겨 붙는 한계", "틈이 남았는데도 방울이 당겨 붙는 이유"],
  ["search", "전극 768가지", "틈을 지키면서 전극을 가깝게"],
  ["cover", "평평한 유리로 바꾸기", "둥근 초박막 유리를 평판으로 바꾼다면"],
  ["wall", "유리에 남은 전하", "방울의 전하와 유리의 전하가 다르다면"],
  ["sign", "옆으로 미는 힘", "스위치 하나로 힘의 방향을 뒤집을까"],
  ["hertz", "속도와 전하 누설", "기다리면 사라지는 전기 스프링"],
  ["support", "중력과 받침", "아무것도 없이 방울을 띄울 수 있을까"],
  ["gap", "틈으로 빛 보내기", "금속에 가려진 20 µm를 빛으로 읽기"],
  ["trace", "밝기 여섯 개로 판별", "방울이 내려온 걸까, 길어진 걸까"],
  ["meter", "전압에서 거꾸로", "측정기가 방울에 주는 영향"],
  ["leads", "전선과 스위치", "전선 두 가닥에 신호가 가려질까"],
  ["card", "집에서 해 보는 비교", "종이로 틈을 키워서 비교하기"],
  ["math", "계산식과 검산", "힘과 전하와 빛을 한 모델로 연결하기"],
  ["audit", "파일과 출처", "계산을 재현하고 틀린 지점 찾기"],
] as const;
type Page = (typeof nav)[number][0];
export const path = (p: Page) => "/gallium/shell" + (p ? "/" + p : "");
export function Next({ to, children }: { to: Page; children?: ReactNode }) {
  return <Link href={path(to)}>{children ?? nav.find(([a]) => a === to)![1]}</Link>;
}
function Route({ here }: { here: Page }) {
  return (
    <nav className={c.nav} aria-label="유리와 갈륨 합금 사이의 힘">
      {nav.map(([slug, title], i) => {
        const name = (
          <>
            <em>{String(i + 1).padStart(2, "0")}</em>
            {title}
          </>
        );
        return here === slug ? (
          <span key={slug} aria-current="page">
            {name}
          </span>
        ) : (
          <Next key={slug} to={slug}>
            {name}
          </Next>
        );
      })}
    </nav>
  );
}
export function Chapter({
  here,
  intro,
  parts,
}: {
  here: Page;
  intro: string;
  parts: [string, string, ReactNode][];
}) {
  const k = nav.findIndex(([a]) => here === a);
  const seq = (i: number) => String(i + 1).padStart(2, "0");
  return (
    <Paper
      index={"02 / GLASS & CHARGE　·　" + seq(k) + " / " + nav.length}
      title={nav[k][2]}
      summary={intro}
      sections={parts.map(([id, t]) => [id, t])}
    >
      {parts.map(([id, t, child], i) => (
        <Section key={id} id={id} title={t} n={seq(i) + " / " + seq(parts.length - 1)}>
          {child}
        </Section>
      ))}
      {k + 1 < nav.length && (
        <p className="actions">
          <Link className="btn" href={path(nav[k + 1][0])}>
            다음　{nav[k + 1][2]}　→
          </Link>
        </p>
      )}
      <Route here={here} />
      <p>
        <Link href="/gallium/glass">합금과 유리의 접촉 대전 근거</Link>　·　
        <Link href="/gallium/bowl">거울 오브제</Link>　·　<Link href="/action-plan">실행 계획</Link>
      </p>
    </Paper>
  );
}
const images = {
  cup: "cup-2",
  reverse: "reverse-2",
  pearl: "pearl-2",
  stack: "stack-1",
  section: "section-1",
  sheet: "pearl-4",
  apart: "stack-4",
  open: "throat-6",
  slit: "throat-4",
  bare: "detail-0",
  neck: "detail-1",
  wide: "detail-2",
  sheetDetail: "detail-4",
  shell: "pearl-1",
};
type Shot = keyof typeof images;
export function Plate({ shot, alt, children }: { shot: Shot; alt: string; children?: ReactNode }) {
  return (
    <figure className={c.plate}>
      <Figure name={"shell-" + images[shot]} alt={alt} />
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}
export function Compare({ a, b }: { a: [Shot, string]; b: [Shot, string] }) {
  return (
    <div className={css.double}>
      {[a, b].map(([shot, alt]) => (
        <Plate key={shot} shot={shot} alt={alt}>
          {alt}
        </Plate>
      ))}
    </div>
  );
}
export function Note({ children }: { children: ReactNode }) {
  return <div className={c.foot}>{children}</div>;
}
export function Eq({ children }: { children: ReactNode }) {
  return <div className={s.formula}>{children}</div>;
}
export function Files({ rows }: { rows: string[][] }) {
  return (
    <div className="actions">
      {rows.map(([name, label, ext = "csv"]) => (
        <Download key={name + "." + ext} file={"metal-shell-" + name + "." + ext}>
          {label} {ext.toUpperCase()}
        </Download>
      ))}
    </div>
  );
}
