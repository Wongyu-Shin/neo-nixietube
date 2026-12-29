import localFont from "next/font/local"
import Link from "next/link"
import { Top } from "./header"
import { Out } from "./ui"
import { repo, url } from "./paths"
import "./site.css"

const sans = localFont({
  src: "../../public/fonts/PretendardVariable.woff2",
  weight: "100 900",
  display: "swap",
})
export const metadata = {
  title: { default: "네오 닉시 · 집에서 만드는 빛", template: "%s · 네오 닉시" },
  description:
    "철선을 구부려 겹치는 닉시관, 맨유리와 갈륨 합금의 접촉대전을 이용한 조명, 점으로 글자를 그리는 가스 디스플레이를 직접 설계하고 검증합니다.",
}
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={sans.className}>
      <body>
        <a className="skip" href="#main">
          본문으로 건너뛰기
        </a>
        <Top />
        <main id="main">{children}</main>
        <footer className="dark">
          <div className="wrap">
            <Link href="/">NEO NIXIE</Link>
            <span>
              도안 · 전산 실험 · 제작 기록　<a href={url("/Pretendard-OFL.txt")}>글꼴 사용권</a>
            </span>
            <Out href={repo + "/tree/main/workshop"}>계산과 3D 원본</Out>
          </div>
        </footer>
      </body>
    </html>
  )
}
