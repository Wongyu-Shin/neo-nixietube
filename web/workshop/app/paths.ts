export const url = (path: string) => (process.env.NEXT_PUBLIC_BASE_PATH || "") + path
export const view = (id: string) => url("/views/" + id + ".webp")
export const plan = (id: string) => url("/plans/" + id)
export const repo = "https://github.com/Wongyu-Shin/neo-nixietube"
export const number = (v: number, digits = 1) =>
  v.toLocaleString("ko-KR", { minimumFractionDigits: digits, maximumFractionDigits: digits })
export const signed = (v: number, digits = 1) => (v > 0 ? "+" : "") + number(v, digits)
export const won = (v: number) => number(v, 0) + "원"
