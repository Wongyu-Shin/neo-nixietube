import type { Metadata } from "next";
import "./globals.css";
import localFont from "next/font/local";
const kr = localFont({ src: "../public/fonts/PretendardVariable.woff2", weight: "100 900", display: "swap" });
import "./lab/lab.css";
import Studio from "./lab/Studio";

export const metadata: Metadata = {
  title: { default: "Neo Nixie Lab · 방전광 연구소", template: "%s · Neo Nixie Lab" },
  description:
    "평면 닉시관과 무수은 조명을 연구합니다. 갈륨 합금과 유리 사이의 접촉 대전, 움직이는 반사광, 전극 도면과 실험 기록을 살펴보세요.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-scroll-behavior="smooth">
      <body className={kr.className}>
        <Studio>{children}</Studio>
      </body>
    </html>
  );
}
