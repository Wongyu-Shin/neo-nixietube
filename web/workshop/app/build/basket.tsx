"use client"
import { useEffect, useState } from "react"
import { won } from "../paths"
import { Choices, Out } from "../ui"
import { budgets, initialize, valueOf, total, type Input, type Ledger, type Item } from "./bill"
import "./cost.css"
const normalize = (s: string) => s.replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "")
const caps = { qty: 4, price: 10, fee: 9 }
const labels = { qty: "구매 단위 수", price: "한 단위 금액", fee: "배송비" }
const columns = ["qty", "price", "fee"] as const
function Entry({ item, v, onEdit }: { item: Item; v: Input; onEdit: (e: Input) => void }) {
  return (
    <div className={"billItem" + (v.own ? " owned" : "")}>
      <div>
        <h4>{item.href ? <Out href={item.href}>{item.label}</Out> : item.label}</h4>
        <small>{item.desc}</small>
      </div>
      {columns.map((k) => (
        <label key={k}>
          <span>{labels[k]}</span>
          <input
            aria-label={item.label + " " + labels[k]}
            type="text"
            inputMode="numeric"
            placeholder="미확인"
            disabled={v.own}
            value={v[k]}
            maxLength={caps[k] + 3}
            onChange={(e) => onEdit({ ...v, [k]: normalize(e.target.value).slice(0, caps[k]) })}
            aria-invalid={k === "qty" && !v.own && v.qty !== "" && +v.qty <= 0}
          />
        </label>
      ))}
      <label className="ownedCheck">
        <input
          type="checkbox"
          checked={v.own}
          onChange={() => onEdit({ ...v, own: !v.own })}
          aria-label={item.label + " 보유"}
        />
        보유
      </label>
    </div>
  )
}
function record(name: string, items: Item[], edits: Ledger, limit: string) {
  const s = total(items, edits)
  const rows = [
    [name, "규격", "보유", "수량", "단가 원", "배송비 원", "묶음", "무료 기준 원", "출처"],
    ...items.map((i) => {
      const x = valueOf(i, edits[i.key])
      return [
        i.label,
        i.desc,
        x.own ? "예" : "아니오",
        x.qty,
        x.price,
        x.fee,
        i.group || i.key,
        i.free ?? "",
        i.href || "",
      ]
    }),
    [],
    ["예산 원", limit],
    ["확인한 재료비", s.cost],
    ["묶음 반영 배송비", s.ship],
    ["확인한 합계", s.known],
    ["미정", s.unknown.join(" · ")],
  ]
  const a = document.createElement("a")
  a.download = name + "-제작비.csv"
  a.href =
    "data:text/csv;charset=utf-8," +
    encodeURIComponent(
      "\ufeff" +
        rows
          .map((row) => row.map((t) => '"' + String(t).replaceAll('"', '""') + '"').join(","))
          .join("\r\n"),
    )
  a.click()
}
export function Basket() {
  const [id, pick] = useState("pair")
  const active = [
    "pair",
    "twin",
    "cards",
    "paper",
    "led",
    "neon",
    "pail",
    "pailGlass",
    "egain",
    "signal",
    "contact",
  ]
  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("item")
    if (key && key !== "fiber" && budgets.some((x) => x.key === key)) pick(key)
    if (key === "fiber") pick("signal")
  }, [])
  const [sheets, set] = useState<Record<string, Ledger>>({})
  const [budget, change] = useState("30000")
  const current = budgets.find((a) => a.key === id)!
  const items = initialize(id),
    edits = sheets[id] || {}
  const { cost, ship, known, unknown } = total(items, edits)
  const diff = Number(budget) - known
  const more = unknown.length !== 0
  return (
    <>
      <div className="stack">
        <Choices
          label="제작할 대상"
          items={budgets.filter((t) => active.includes(t.key) || t.key === id).map((t) => t.key)}
          value={id}
          onChange={pick}
          format={(x) => budgets.find((t) => t.key === x)?.name}
        />
        <p>{current.caption}</p>
      </div>
      <div className="ledger space">
        <div>
          <div className="columnsBill">
            <span>품목과 판매처</span>
            {columns.map((k) => (
              <span key={k}>{labels[k]}</span>
            ))}
            <span />
          </div>
          {items.map((i) => (
            <Entry
              key={i.key}
              item={i}
              v={valueOf(i, edits[i.key])}
              onEdit={(e) => set({ ...sheets, [id]: { ...edits, [i.key]: e } })}
            />
          ))}
        </div>
        <aside className="estimate dark" aria-label="견적">
          <div className="tag">{current.name}</div>
          <div className="totalBill" aria-live="polite">
            <span>{more ? "가격을 아는 항목만" : "입력한 합계"}</span>
            <b>{won(known)}</b>
          </div>
          <div className="subBill">
            <span>재료와 장비</span>
            <span>{won(cost)}</span>
          </div>
          <div className="subBill">
            <span>배송비</span>
            <span>{won(ship)}</span>
          </div>
          <label className="limitBill">
            내 예산 (원)
            <input
              aria-label="내 예산 (원)"
              type="text"
              inputMode="numeric"
              placeholder="직접 입력"
              value={budget}
              maxLength={13}
              onChange={(e) => change(normalize(e.target.value).slice(0, 10))}
            />
          </label>
          <div role="status">
            {budget !== "" && (
              <p>
                <b>
                  {diff < 0
                    ? won(-diff) + " 초과"
                    : more
                      ? "미정 항목에 쓸 수 있는 금액 " + won(diff)
                      : "남는 금액 " + won(diff)}
                </b>
              </p>
            )}
            {more && (
              <p className="small">
                확인할 항목 {unknown.length}개<br />
                {unknown.join(" · ")}
              </p>
            )}
          </div>
          <button className="btn" onClick={() => record(current.name, items, edits, budget)}>
            이 견적 저장 · CSV ↓
          </button>
          <button className="billReset" onClick={() => set({ ...sheets, [id]: {} })}>
            이 목록만 초기화
          </button>
        </aside>
      </div>
      <div className="small space">
        금액과 수량은 정수로 입력합니다. 무료 배송은 0원으로 적고 이미 가진 물건은 보유를 선택합니다.
        목록별로 값을 따로 보관하며 페이지를 떠나면 사라집니다.
      </div>
    </>
  )
}
