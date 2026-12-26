"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
export function Top() {
  const path = usePathname()
  return (
    <header className="top">
      <div className="wrap">
        <Link className="brand" aria-label="네오 닉시 홈" href="/">
          <svg
            viewBox="0 0 36 38"
            width="32"
            height="34"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5 33V7a3 3 0 0 1 5.45-1.8L25 30a3 3 0 0 0 5.5-1.7V3" />
            <path d="M12 34V18M23 3v16" stroke="#ff793e" />
          </svg>
          NEO NIXIE
        </Link>
        <nav aria-label="주요 메뉴">
          {[
            ["nixie", "적층 닉시관"],
            ["fountain", "금속 분수"],
            ["matrix", "점 배열"],
            ["build", "제작 순서"],
          ].map(([p, n]) => (
            <Link
              key={p}
              aria-current={path?.startsWith("/" + p) ? "page" : undefined}
              href={p === "fountain" ? "/fountain/single/" : "/" + p + "/"}
            >
              {n}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}
