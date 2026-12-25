import { view } from "../paths"

export const detailedLimit = 3200

export function read(file: File | string) {
  return readPhoto(file, 1700)
}

export function readDetailed(file: File | string) {
  return readPhoto(file, detailedLimit)
}

async function readPhoto(file: File | string, limit: number) {
  const blob =
    typeof file === "string" ? await (await fetch(file.startsWith("/") ? file : view(file))).blob() : file
  const image = await createImageBitmap(blob)
  try {
    if (image.width * image.height > 5e7) throw Error()
    const k = Math.min(1, limit / Math.max(image.width, image.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(image.width * k)
    canvas.height = Math.round(image.height * k)
    const g = canvas.getContext("2d", { willReadFrequently: true })!
    g.drawImage(image, 0, 0, canvas.width, canvas.height)
    return g.getImageData(0, 0, canvas.width, canvas.height)
  } finally {
    image.close()
  }
}
