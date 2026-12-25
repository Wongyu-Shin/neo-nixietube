// Local static export preview with GitHub Pages' path and 404 behaviour.
import { createServer } from "node:http"
import { stat } from "node:fs/promises"
import { createReadStream } from "node:fs"
import { resolve, extname, sep } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../workshop/out/", import.meta.url))
const base = process.env.NEXT_PUBLIC_BASE_PATH || ""
const port = Number(process.env.PORT || 4209)
const mime = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "application/javascript",
  json: "application/json",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  ico: "image/x-icon",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
  woff2: "font/woff2",
  glb: "model/gltf-binary",
  pdf: "application/pdf",
  mp4: "video/mp4",
  webm: "video/webm",
  step: "model/step",
  dxf: "image/vnd.dxf",
  stl: "model/stl",
}
if (!(await stat(root + "index.html").catch(() => null))) throw Error("먼저 npm run build를 실행하세요.")
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname)
    if (path === base && base) {
      res.writeHead(302, { Location: base + "/" }).end()
      return
    }
    if (!path.startsWith(base + "/")) throw Error()
    let file = resolve(root, path.slice(base.length + 1) || "index.html")
    if (file !== root.slice(0, -1) && !file.startsWith(root)) throw Error()
    let meta = await stat(file)
    if (meta.isDirectory()) {
      if (!path.endsWith("/")) {
        res.writeHead(301, { Location: encodeURI(path + "/") }).end()
        return
      }
      file += sep + "index.html"
      meta = await stat(file)
    }
    if (!meta.isFile()) throw Error()
    const size = meta.size
    const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/)
    let start = 0,
      end = size - 1
    if (range) {
      if (range[1]) {
        start = Number(range[1])
        if (range[2]) end = Math.min(end, Number(range[2]))
      } else {
        start = Math.max(0, size - Number(range[2]))
      }
      if (start > end) {
        res.writeHead(416, { "Content-Range": "bytes */" + size }).end()
        return
      }
    }
    const headers = {
      "Content-Type": mime[extname(file).slice(1)] || "application/octet-stream",
      "Content-Length": end - start + 1,
      "Accept-Ranges": "bytes",
    }
    if (range) headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size
    res.writeHead(range ? 206 : 200, headers)
    if (req.method === "HEAD" || !size) res.end()
    else
      createReadStream(file, { start, end })
        .on("error", () => res.destroy())
        .pipe(res)
  } catch {
    res.writeHead(404, { "Content-Type": mime.html })
    createReadStream(root + "404.html")
      .on("error", () => res.end())
      .pipe(res)
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port + base + "/"))
