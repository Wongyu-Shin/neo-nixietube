import Link from "next/link"
import { plan, view } from "./paths"
import type { ReactNode } from "react"

export function Arrow({ down = false, ext = false }: { down?: boolean; ext?: boolean }) {
  return (
    <svg
      className="arrow"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ transform: down ? "rotate(90deg)" : ext ? "rotate(-45deg)" : "" }}
    >
      <path d="M3 12H21M13 4L21 12L13 20" stroke="currentColor" strokeWidth="1.8" fill="none" />
    </svg>
  )
}
export function Go({
  href,
  children,
  quiet = false,
}: {
  href: string
  children: ReactNode
  quiet?: boolean
}) {
  return (
    <Link className={quiet ? "go quiet" : "go"} href={href}>
      {children}
      <Arrow />
    </Link>
  )
}
export function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="source" href={href} target="_blank" rel="noreferrer">
      {children}
      <Arrow ext />
    </a>
  )
}
export function Plan({ file, children }: { file: string; children: ReactNode }) {
  return (
    <a href={plan(file)} className="plan" download>
      <span>{children}</span>
      <small>{file.split(".").pop()?.toUpperCase()}</small>
      <Arrow down />
    </a>
  )
}
export function Plans({ children }: { children: ReactNode }) {
  return <div className="plans">{children}</div>
}
export function Plate({
  name,
  alt,
  caption,
  priority = false,
}: {
  name: string
  alt: string
  caption?: ReactNode
  priority?: boolean
}) {
  return (
    <figure className="plate">
      <img src={view(name)} alt={alt} loading={priority ? "eager" : "lazy"} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  )
}
export function Lead({
  tag,
  title,
  children,
  aside,
  trail,
}: {
  tag: string
  title: ReactNode
  children: ReactNode
  aside?: ReactNode
  trail?: [string, string][]
}) {
  return (
    <div className="dark">
      <div className="wrap">
        <div className="lead">
          <div>
            <div className="tag">{tag}</div>
            <h1>{title}</h1>
            <div className="intro">{children}</div>
          </div>
          {aside && <div className="leadSide">{aside}</div>}
        </div>
        {trail && (
          <nav className="trail" aria-label="이 페이지에서">
            {trail.map(([href, text], i) => (
              <a key={href} href={"#" + href}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {text}
              </a>
            ))}
          </nav>
        )}
      </div>
    </div>
  )
}
export function Part({
  tag,
  title,
  children,
  id,
  dark = false,
  intro,
}: {
  tag: string
  title: ReactNode
  children: ReactNode
  id?: string
  dark?: boolean
  intro?: ReactNode
}) {
  return (
    <section className={dark ? "part dark" : "part"} id={id}>
      <div className="wrap">
        <header className="title">
          <div className="tag">{tag}</div>
          <h2>{title}</h2>
          {intro && <div className="intro">{intro}</div>}
        </header>
        {children}
      </div>
    </section>
  )
}
export function Notes({
  title,
  children,
  open = false,
}: {
  title: string
  children: ReactNode
  open?: boolean
}) {
  return (
    <details className="notes" open={open}>
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  )
}
export function End({ paths }: { paths: [string, string, string][] }) {
  return (
    <nav className="dark" aria-label="다음 작업">
      <div className="wrap end">
        {paths.map(([link, t, descr]) => (
          <Link key={link} href={link}>
            <div>
              <strong>{t}</strong>
              <p>{descr}</p>
            </div>
            <Arrow />
          </Link>
        ))}
      </div>
    </nav>
  )
}
export function Figures({ items }: { items: [ReactNode, ReactNode][] }) {
  return (
    <dl className="numbers">
      {items.map(([k, v], i) => (
        <div key={i}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
export function Step({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <div className="step">
      <span>{n}</span>
      <div>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  )
}
export function Range({
  label,
  min,
  max,
  value,
  step = 1,
  onChange,
  display,
}: {
  label: string
  min: number
  max: number
  value: number
  step?: number
  onChange: (n: number) => void
  display?: ReactNode
}) {
  return (
    <label className="range">
      <span>{label}</span>
      <output>{display ?? value}</output>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(+e.currentTarget.value)}
      />
    </label>
  )
}
export function Choices<T extends string | number>({
  label,
  items,
  value,
  onChange,
  format,
}: {
  label: string
  items: readonly T[]
  value: T
  onChange: (n: T) => void
  format?: (x: T) => ReactNode
}) {
  return (
    <div className="choices" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item} aria-pressed={item === value} type="button" onClick={() => onChange(item)}>
          {format?.(item) ?? item}
        </button>
      ))}
    </div>
  )
}
export const digits = Array.from({ length: 10 }, (_, i) => i)
export function Digits({
  value,
  items = digits,
  onChange,
  label = "숫자 선택",
}: {
  value: number
  items?: number[]
  onChange: (n: number) => void
  label?: string
}) {
  return (
    <div className="digits" role="group" aria-label={label}>
      {items.map((i) => (
        <button
          type="button"
          aria-label={i < 0 ? "끄기" : "숫자 " + i}
          key={i}
          aria-pressed={value === i}
          onClick={() => onChange(i)}
        >
          {i < 0 ? "○" : i}
        </button>
      ))}
    </div>
  )
}
