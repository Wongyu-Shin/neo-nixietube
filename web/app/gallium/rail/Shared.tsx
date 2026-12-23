import Link from "next/link";
import { Download, Figure } from "../../lab/ui";
import s from "../../study/study.module.css";
import type { ReactNode } from "react";
const routes = [
  ["", "은빛 방울"],
  ["shape", "찍히는 폭"],
  ["load", "버티는 간격"],
  ["slide", "걸림과 대전"],
  ["color", "움직이는 색"],
  ["shade", "눈부심 줄이기"],
  ["water", "집에서 물 시험"],
] as const;

export function Path({ here }: { here: (typeof routes)[number][0] }) {
  return (
    <nav className="actions" aria-label="두 지지선 연구 순서">
      {routes.map(([id, title], i) =>
        here === id ? (
          <span key={id} className="btn" style={{ color: "#89dece", borderColor: "transparent" }} aria-current="page">
            0{i + 1} · {title}
          </span>
        ) : (
          <Link key={id} className="btn" href={"/gallium/rail" + (id ? "/" + id : "")}>
            0{i + 1} · {title}
          </Link>
        ),
      )}
    </nav>
  );
}
export function Logs({ names }: { names: string[][] }) {
  return (
    <div className="actions">
      {names.map(([file, label]) => (
        <Download key={file} file={"metal-rail-" + file + ".csv"}>
          {label} CSV
        </Download>
      ))}
    </div>
  );
}
export function Plate({ view, alt, children }: { view: string; alt: string; children: ReactNode }) {
  return (
    <figure className={s.heroPic}>
      <Figure name={"rail-" + view} alt={alt} />
      <figcaption>{children}</figcaption>
    </figure>
  );
}
export function Source() {
  return (
    <p>
      지지선 표면을 바꿨을 때의 차이를 보기 위해{" "}
      <a href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
        Liu·Sen·Kim의 평판 실험
      </a>
      을 출발점으로 삼았습니다. 산소를 1 ppm 미만으로 제한한 질소 환경에서 소다석회 유리와 약 170 nm 두께의 비정질
      불소수지 Teflon AF를 비교했습니다. <a href="https://escholarship.org/uc/item/1657f1dp">같은 연구진의 후속 논문</a>
      은 산소 노출 이력이 중요하다고 설명합니다. 시중의 흰색 PTFE 튜브에는 이 각도를 그대로 쓸 수 없습니다.
    </p>
  );
}
