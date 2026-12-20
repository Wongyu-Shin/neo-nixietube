"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Nav from "../components/Nav";
import { Icon, Brand, nav, archive } from "./ui";
const directory = [
  ...nav.slice(1),
  ["/discharge#bound", "타운젠드 이온화 · 24 V · 120 V · 기체 증폭"],
  ["/discharge#surface", "음극 재료 · 2차 전자 방출"],
  ["/discharge#wiring", "공간전하 · 배선과 시동"],
  ["/discharge#starter", "보조 방전 · 시동 전극"],
  ["/viewer?model=baro", "유리 셀 · 구리 입자 · 3D 관찰실 · GLB"],
  ["/viewer?model=nixie", "닉시관 · 자유 회전 · Cycles · GLB"],
  ["/action-plan#film", "판독 시험 · 40회 · 인쇄 필름"],
  ["/action-plan#motion", "기울기 · 잔광 · 동작 시험"],
  ["/action-plan#strike", "점화 시험 · 1,200회 · 판정기"],
  ["/action-plan#flash", "섬광 시험 · 180회 · 대조군"],
  ["/barometric#relay", "섬광 감지 · 광학 분리"],
  ["/barometric#pulse", "점화와 소호 · 계측기 부하"],
  ["/nixie#coupon", "S0 · S1 · 시동 빗살 · 엇갈린 탭 · 간격 오차"],
  ["/nixie#r1", "전극 도면 · STEP · 핀 배치 · STL · 리드선"],
  ["/nixie#r4", "R4 · R4C · 3D · 망 가림 · 굴절 · 스넬 법칙 · 통합 전극"],
  ["/nixie#r3", "숫자 도안 · R3 필름 · 시인성"],
  ["/lab#photo", "영상 분석기 · 표본 · 밝기"],
  ["/nixie#screen", "다중 양극 · 가림 · 점화 전압"],
  ["/barometric#energy", "탈진기 · 시계 · 중력 · 광속 · 위치 에너지"],
  ["/barometric#charge", "마찰전기 · 전하 예산 · 기생 정전용량"],
  ["/barometric#copper", "구리 입자 · 기압계 발광 · Barometric light"],
  ["/review#data", "파셴 곡선 · MAPE · 아르곤 · 실측 대조"],
  ["/review#timeline", "프로젝트 이력 · CAD · 하네스"],
  ["/review#optics", "광선 추적 · Blender · 렌더링"],
  ["/lab#cost", "한국 가정 · 예산 · 부품 비용 · BOM"],
  ["/lab#bench", "micro:bit · 펌웨어 · 종이 도면"],
  ["/lab#log", "기록지 · CSV 내보내기 · 판정"],
  ["/library#references", "학술 문헌 · 논문"],
  ["/library#makers", "영상 · 제작자 · YouTube"],
  ["/library#files", "연구 소스 · ZIP · 도면 다운로드"],
  ...archive,
];
export default function Studio({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, "") || "/";
  const old = !nav.some(([url]) => url === path);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLDialogElement>(null);
  const open = () => {
    setQuery("");
    setMenu(false);
    search.current?.showModal();
  };
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
      if (e.key === "Escape") setMenu(false);
    }
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const matches = directory.filter((entry) =>
    entry.join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div id="top">
      <header className="mast">
        <div className="limit">
          <Brand />
          <nav className={menu ? "opened" : ""} aria-label="연구 메뉴">
            {nav.map(([url, label]) => (
              <Link
                key={url}
                href={url}
                aria-current={path === url ? "page" : undefined}
                onClick={() => setMenu(false)}
              >
                {label}
              </Link>
            ))}
          </nav>
          <button className="find" onClick={open} aria-label="문서 검색">
            <Icon name="search" size={20} />
            <span>검색</span>
            <kbd>⌘ K</kbd>
          </button>
          <button aria-expanded={menu} aria-label="메뉴" className="menu" onClick={() => setMenu(!menu)}>
            <Icon name={menu ? "close" : "menu"} size={24} />
          </button>
        </div>
      </header>
      <dialog
        ref={search}
        className="searchBox"
        aria-label="연구 문서 검색"
        onClick={(e) => {
          if (e.target === search.current) search.current?.close();
        }}
      >
        <div>
          <div className="query">
            <Icon name="search" />
            <input
              placeholder="제목, 주제, 자료 검색"
              aria-label="검색어"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") search.current?.querySelector("a")?.click();
              }}
            />
            <button aria-label="닫기" onClick={() => search.current?.close()}>
              <Icon name="close" />
            </button>
          </div>
          <div className="results">
            {matches.map(([url, title]) => (
              <Link key={url} href={url} onClick={() => search.current?.close()}>
                {title}
                <Icon name="right" />
              </Link>
            ))}
            {matches.length === 0 && <p>일치하는 문서가 없습니다.</p>}
          </div>
        </div>
      </dialog>
      {old && (
        <>
          <div className="notice">
            2026년 4월 보관본입니다. 가스·진공·점화 공정을 가정에서 따라 하지 마세요.{" "}
            <Link href="/review">설계 검토</Link>와 <Link href="/lab#rules">가정 실험 기준</Link>을
            확인하세요.
          </div>
          <Nav />
        </>
      )}
      <main className={old ? "max-w-4xl mx-auto px-4 py-8" : "research"}>{children}</main>
      <footer className="end">
        <div className="limit">
          <Brand />
          <span>SEOUL · KR &nbsp; / &nbsp; 2026.12</span>
          <Link href="/library">출처 및 자료실 ↗</Link>
        </div>
      </footer>
    </div>
  );
}
