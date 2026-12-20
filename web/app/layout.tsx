import type { Metadata } from "next";
import "./globals.css";
import localFont from "next/font/local";
const kr = localFont({ src: "../public/fonts/PretendardVariable.woff2", weight: "100 900", display: "swap" });
import "./lab/lab.css";
import Studio from "./lab/Studio";

export const metadata: Metadata = {
  title: { default: "Neo Nixie Lab · 방전광 연구소", template: "%s · Neo Nixie Lab" },
  description:
    "저전압 닉시관과 무수은 기압계 발광을 연구합니다. 전극 설계, 물리 모델, 실험 기록과 원자료를 살펴보세요.",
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
