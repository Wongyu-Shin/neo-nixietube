import { fileURLToPath } from "node:url"

/** @type {import('next').NextConfig} */
const config = {
  devIndicators: false,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  turbopack: { root: fileURLToPath(new URL("..", import.meta.url)) },
}

export default config
