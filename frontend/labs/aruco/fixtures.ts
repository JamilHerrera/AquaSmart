import { createDetector } from './detector'

export interface ImageOptions { size?: number; angle?: number; shear?: number; dark?: number; light?: number; occlusion?: number; wrong?: boolean }
/** Deterministic inverse affine projection; synthetic tilt is NOT optical calibration. */
export function markerImage(id: number | null, options: ImageOptions = {}) {
  const width = 640, height = 480
  const data = new Uint8ClampedArray(width * height * 4)
  const { size = 240, angle = 0, shear = 0, dark = 0, light = 255, occlusion = 0, wrong = false } = options
  const code = id === null ? '' : createDetector().dictionary.codeList[id]
  const radians = angle * Math.PI / 180, c = Math.cos(radians), s = Math.sin(radians)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const rx = c * (x - width / 2) + s * (y - height / 2)
    const ry = (-s * (x - width / 2) + c * (y - height / 2)) / (1 - Math.abs(shear) * .4)
    const u = (rx - shear * ry) / size + .5, v = ry / size + .5
    let value = light
    if (id !== null && u >= 0 && u < 1 && v >= 0 && v < 1) {
      const col = Math.floor(u * 8), row = Math.floor(v * 8)
      const border = row === 0 || row === 7 || col === 0 || col === 7
      const bit = wrong ? (row + col) % 2 : Number(code[(row - 1) * 6 + col - 1])
      value = border || !bit ? dark : light
      if (occlusion && u < occlusion) value = light
    }
    const index = (y * width + x) * 4
    data[index] = data[index + 1] = data[index + 2] = value; data[index + 3] = 255
  }
  return { width, height, data }
}
