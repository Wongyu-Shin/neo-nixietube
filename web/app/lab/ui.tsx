import Link from "next/link";
export const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const nav = [
  ["/", "홈"],
  ["/planar", "평면 닉시관"],
  ["/gallium", "무수은 조명"],
  ["/discharge", "방전 원리"],
  ["/viewer", "3D 관찰실"],
  ["/action-plan", "실행 계획"],
  ["/lab", "실험실"],
  ["/review", "설계 검토"],
  ["/library", "자료실"],
];
export const archive = [
  ["/archive", "초기 제안서"],
  ["/glossary", "기체 방전 용어"],
  ["/bridges", "15가지 기술 후보"],
  ["/simulation", "이전 시뮬레이션"],
  ["/bootstrap", "장비 확보 구상"],
  ["/path-frit", "프릿 봉착"],
  ["/path-roomtemp", "상온 봉착과 초기 CAD"],
  ["/archive-plan", "종전 일정"],
  ["/bom", "과거 부품 명세"],
  ["/harness", "연구 자동화"],
  ["/harness/constitution", "하네스 헌법"],
  ["/harness/flow", "반복 절차"],
  ["/harness/wiki", "기술 위키"],
  ["/harness/catalog", "기능 목록"],
];
const paths = {
  arrow: "M4 12h16m-6-6 6 6-6 6",
  up: "M5 19 19 5M6 5h13v13",
  right: "m9 6 6 6-6 6",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-2 5 6 6",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "m5 5 14 14M19 5 5 19",
  power: "M12 2v9m-5.8-6a9 9 0 1 0 11.6 0",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  lab: "M9 3h6M10 3v6L3.9 19Q3 21 5 21h14q2 0 1-2L14 9V3M7 14h10",
  cube: "M12 2 3 7v10l9 5 9-5V7l-9-5Zm0 20V12L3 7m9 5 9-5",
  book: "M4 18a2 2 0 0 1 2-2h13V3H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13M8 8h7",
  reset: "M3 10a9 9 0 1 1 1.4 7M3 4v6h6",
};
export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Neo Nixie Lab 홈">
      <svg
        viewBox="0 0 34 40"
        width="30"
        height="36"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        aria-hidden
      >
        <path d="M4 31V16Q4 5 15 5L17 2 19 5Q30 5 30 16V31ZM9 35v4m8-4v4m8-4v4" />
        <path d="M11 25V12l12 13V12" strokeWidth="2.7" strokeLinejoin="round" />
      </svg>
      Neo Nixie <span>Lab</span>
    </Link>
  );
}
export function Download({ file, children }: { file: string; children: React.ReactNode }) {
  return (
    <a className="btn" href={base + "/lab/" + file} download>
      <Icon name="download" />
      {children}
    </a>
  );
}
export function Paper({
  index,
  title,
  summary,
  sections,
  children,
}: {
  index: string;
  title: string;
  summary: string;
  sections: string[][];
  children: React.ReactNode;
}) {
  return (
    <div className="sheet limit">
      <header>
        <span className="code">{index}</span>
        <h1>{title}</h1>
        <p>{summary}</p>
      </header>
      <div className="reading">
        <aside>
          <b>이 페이지에서</b>
          {sections.map(([id, name], i) => (
            <a key={id} href={"#" + id}>
              <small>{String(i+1).padStart(2,"0")}</small>
              {name}
            </a>
          ))}
          <a className="top" href="#top">
            처음으로 ↑
          </a>
        </aside>
        <article>{children}</article>
      </div>
    </div>
  );
}
export function Section({
  id,
  n,
  title,
  children,
}: {
  id: string;
  n: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id}>
      <span className="number">{n}</span>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Grid({ heads, rows }: { heads: string[]; rows: (string | number | React.ReactNode)[][] }) {
  return (
    <div className="gridwrap">
      <table>
        <thead>
          <tr>
            {heads.map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((x, j) => (
                <td key={j}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Figure({ name, alt }: { name: string; alt: string }) {
  return <img src={base + "/optics/" + name + ".webp"} alt={alt} loading="lazy" />;
}
