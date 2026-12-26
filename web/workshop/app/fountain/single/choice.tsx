"use client"
import { createContext, useContext, useState, type ReactNode } from "react"
import { Choices } from "../../ui"
import { names } from "./values"

const Study = createContext<{ which: number; choose: (id: number) => void } | null>(null)
export const useStudy = () => useContext(Study)!
export function Comparison({ children }: { children: ReactNode }) {
  const [which, choose] = useState(0)
  return <Study.Provider value={{ which, choose }}>{children}</Study.Provider>
}
export function Selector({ label }: { label: string }) {
  const { which, choose } = useStudy()
  return (
    <Choices label={label} items={[0, 1, 2, 3]} value={which} onChange={choose} format={(i) => names[i]} />
  )
}
