import Link from "next/link";
import type { ReactNode } from "react";
import { Download, Figure } from "../../lab/ui";
import c from "../peel/peel.module.css";
import s from "../cups/cups.module.css";

const nav = [
  ["", "거울 속 방울과 3D"],
  ["optics", "어느 각도에서 붙을까"],
  ["gloss", "유광판과 전면 거울"],
  ["bench", "집에서 종이로 확인"],
  ["photo", "사진에서 각도 읽기"],
  ["proof", "기준점과 시야 검산"],
  ["motion", "영상 6편과 무게중심"],
  ["turn", "멈춘 방향이 수직일까"],
  ["force", "흔들림을 멈춘 힘"],
  ["drive", "돌렸다가 놓을 때"],
  ["spots", "두 색으로 붙는 정도 읽기"],
  ["paper", "A4 회전판과 사진"],
  ["switch", "전기만 바꾸는 실험"],
  ["reader", "두 궤적에서 원인 읽기"],
  ["audit", "근거와 재현 파일"],
] as const;
type Page = (typeof nav)[number][0];
export function Route({ here }: { here: Page }) {
  return (
    <nav className={c.nav} aria-label="거울 두 장과 갈륨 합금 방울">
      {nav.map(([slug, title], i) =>
        here === slug ? (
          <span key={slug} aria-current="page">
            <em>{String(i + 1).padStart(2, "0")}</em>
            {title}
          </span>
        ) : (
          <Link key={slug} href={"/gallium/bowl" + (slug ? "/" + slug : "")}>
            <em>{String(i + 1).padStart(2, "0")}</em>
            {title}
          </Link>
        ),
      )}
    </nav>
  );
}
const images = {
  sway: "sway-30",
  resting: "resting-30",
  green: "green-30",
  rose: "rose-30",
  bench: "bench-0",
  six: "six-0",
  kiss: "kiss-27",
  rim: "rim-42",
  well: "well-32",
  rear: "rear-0",
  explode: "explode-0",
  entry: "entry-0",
  insert: "insert-20",
  wave: "wave-42",
  pinned: "pinned-27",
  lag: "lag-30",
  overshoot: "overshoot-44",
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
      <Figure name={"bowl-" + images[shot]} alt={alt} />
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
        <Download key={name} file={"metal-bowl-" + name + "." + ext}>
          {label} {ext.toUpperCase()}
        </Download>
      ))}
    </div>
  );
}
export const refs = {
  dahl: "https://lirias.kuleuven.be/server/api/core/bitstreams/58ae636a-0551-4878-9bf1-32e1b86e06c8/content#page=5",
  rubbing: "https://onlinelibrary.wiley.com/doi/10.1155/2013/946526",
  furmidge: "https://pubs.acs.org/langd5/article/41/18/11785/3746405/Furmidge-Equation-Revisited",
  momentum: "https://ocw.nagoya-u.jp/files/39/Mechanics4.pdf#page=11",
  interface: "https://pubs.rsc.org/en/content/articlehtml/2024/nh/d4nh00067f",
  chen: "https://doi.org/10.1021/acsami.9b12493",
  josh: "https://doi.org/10.1021/acsami.8b13099",
  paper: "https://doi.org/10.1021/acsami.8b13099.s003",
  base: "https://doi.org/10.1002/smll.74609",
  glass: "https://mete.cbpt.cnki.net/portal/journal/portal/client/paper/2a096da5b23e8495ff49f39c8b314309",
  config: "https://engineering.purdue.edu/oxidemems/conferences/mems2012/PDFs/Papers/254_0878.pdf",
  kit: "https://sangamall.co.kr/product/detail.html?cate_no=219&display_group=1&product_no=9165",
  fold: "https://raft.net/wp-content/uploads/2019/03/103-Hinged-Mirror-Kaleidoscope.pdf#page=1",
  mirror: "https://www.edmundoptics.com/f/first-surface-mirrors/12017",
  sds: "https://baisd-mi.safeschoolssds.com/document/repo/0acde612-47a4-11dd-9b6e-d8d230712f36#page=3",
  properties: "https://www.galinstan.de/faq/",
  bell: "https://stevenbellprojects.com/projects/fluidic-light-display/",
  rc: "https://perso.esiee.fr/~bassetp/fichiers/S%26A2016.pdf#page=2",
  diy: "https://diyfor.co.kr/shop/item.php?it_id=1130907799",
  iso: "https://cdn.standards.iteh.ai/samples/56807/4a8a4f7a4151419b826f78a00ebbf26f/ISO-2813-2014.pdf#page=6",
  fresnel: "https://www.rp-photonics.com/fresnel_equations.html",
  spec: "https://www.pbr-book.org/3ed-2018/Reflection_Models/Specular_Reflection_and_Transmission",
  photo: "https://www.shutterbug.com/content/black-acrylic-glass-magical-reflections",
  perspex: "https://www.plexiglas.de/en/service/product-info/light-transmission",
  pencil: "https://www.math.uwaterloo.ca/~cgodsil/pdfs/bigGeom.pdf#page=211",
  conic: "https://www.sciencedirect.com/science/article/abs/pii/S0031320399000497",
  vision: "https://visionbook.mit.edu/3d_scene_understanding_single_view.html",
  jones: "https://optics.synopsys.com/hc/en-us/articles/43071140222099-How-to-use-the-Jones-Matrix-surface",
};
