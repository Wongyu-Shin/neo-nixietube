import Link from "next/link";
import type { ReactNode } from "react";
import { Download, Figure } from "../../lab/ui";
import c from "../peel/peel.module.css";
import s from "./cups.module.css";

const nav = [
  ["", "두 관과 왕복 장치"],
  ["return", "왕복 신호 판독기"],
  ["field", "전기장 단면 탐색"],
  ["limits", "오염과 전하의 구별"],
  ["guard", "열린 관의 오차 증명"],
  ["circuit", "회로와 잡음"],
  ["build", "비용과 실험 순서"],
  ["audit", "근거와 재현 파일"],
] as const;
type Page = (typeof nav)[number][0];
export function Route({ here }: { here: Page }) {
  return (
    <nav className={c.nav} aria-label="유리판과 방울의 전하 측정">
      {nav.map(([slug, title], i) =>
        here === slug ? (
          <span key={slug} aria-current="page">
            <em>0{i + 1}</em>
            {title}
          </span>
        ) : (
          <Link key={slug} href={"/gallium/cups" + (slug ? "/" + slug : "")}>
            <em>0{i + 1}</em>
            {title}
          </Link>
        ),
      )}
    </nav>
  );
}
const images = {
  centre: "centre-0",
  pocket: "pocket-49",
  halves: "halves-49",
  drive: "drive-0",
  guide: "guide-49",
  joint: "joint-27",
  throat: "throat-4",
};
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
    <figure className={c.plate}>
      <Figure name={"cups-" + images[shot]} alt={alt} />
      <figcaption>{children}</figcaption>
    </figure>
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
        <Download key={name} file={"metal-cups-" + name + "." + ext}>
          {label} {ext.toUpperCase()}
        </Download>
      ))}
    </div>
  );
}
export const refs = {
  faraday: "https://link.springer.com/article/10.1007/s40544-022-0740-z",
  peel: "https://www.nature.com/articles/s41467-025-66383-7",
  slide: "https://www.nature.com/articles/s41567-026-03449-3",
  paired: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11839458/",
  collection: "https://pubs.rsc.org/en/content/articlehtml/2025/sm/d4sm01124d",
  beam: "https://www.nature.com/articles/s41598-023-45798-6",
  reciprocity: "https://cztlab.engin.umich.edu/wp-content/uploads/sites/187/2015/03/ShockleyRamo.pdf",
  meter:
    "https://www.tek.com/en/documents/product-article/keithley-low-level-measurements-handbook---eighth-edition",
  home: "https://robruark.com/projects/picoammeter/picoammeter.html",
  alloy: "https://www.sigmaaldrich.com/KR/ko/product/aldrich/495425",
  ti: "https://www.ti.com/lit/ds/symlink/lmc662.pdf#page=6",
  adc: "https://www.ti.com/lit/ds/symlink/ads1115.pdf#page=11",
  silica: "https://www.crystran.com/optical-materials/fused-silica-sio2/",
  steel:
    "https://www.mwcomponents.com/uploads/Resource-Center/Elgin-Material-Sheets/Stainless-Steel-304-Data-Sheet_Elgin.pdf#page=2",
};
export function Sequence() {
  return (
    <div
      className={s.diagram}
      role="img"
      aria-label="관 안에서 두 시편을 꺼내 중앙에서 접촉과 분리를 진행하고 다시 관으로 옮깁니다."
    >
      {["접촉 전", "중앙에서 정지", "분리 뒤", "같은 곳으로"].map((name, i) => {
        const x = 85,
          inner = i === 1 || i === 2,
          d = inner ? 12 : 63;
        return (
          <svg key={name} viewBox="0 0 170 308" aria-hidden="true" className={s.scheme}>
            <g transform={"translate(" + x + " 0)"}>
              <text x="-66" y="31" data-number>
                0{i + 1}
              </text>
              <text x="8" y="32" textAnchor="middle" data-title>
                {name}
              </text>
              {[-1, 1].map((sign) => (
                <g key={sign}>
                  {[-1, 1].map((s) => (
                    <g
                      key={s}
                      transform={"translate(" + (s === -1 ? -30 : 17) + " 151) scale(1 " + sign + ")"}
                    >
                      <rect x="0" y="21" width="13" height="85" rx="2" fill="#384d5c" />
                      <rect
                        x="0"
                        y="40"
                        width="13"
                        height="46"
                        rx="2"
                        fill={sign === -1 ? "#d98d58" : "#5aabdd"}
                      />
                    </g>
                  ))}
                  <path
                    d={"M0 " + (151 + sign * d) + " V" + (151 + sign * 111)}
                    stroke="#9fb7c4"
                    strokeWidth="3"
                  />
                </g>
              ))}
              <circle cy={151 - d} r="7.7" fill="#ecf4f8" />
              <rect x="-13" y={147 + d} width="26" height="8" rx="2" fill="#afe2fc" />
              {i === 2 || i === 3 ? (
                <>
                  <text x="36" y={156 - d}>
                    −
                  </text>
                  <text x="36" y={156 + d}>
                    +
                  </text>
                </>
              ) : null}
              {i === 2 ? <path d="M-59 65 V244 M53 65 V244" stroke="#67818a" strokeDasharray="3 5" /> : null}
              {i !== 3 && (
                <path d="M48 151 h28 m-9 -8 9 8 -9 8" stroke="#d8ae7b" strokeWidth="2" fill="none" />
              )}
              <text x="0" y="285" textAnchor="middle">
                {["관 안에서 시작", "첫 기록 종료", "둘째 기록 시작", "관 안에서 끝"][i]}
              </text>
            </g>
          </svg>
        );
      })}
    </div>
  );
}
