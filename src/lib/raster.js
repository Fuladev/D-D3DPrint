// Rasterizes an SVG (URL or markup) to a PNG data URL painted in one solid color, for jsPDF.
const cache = new Map()

export function tintedPng(svg, color, width, height) {
  const key = `${svg.length}:${svg.slice(0, 64)}:${color}:${width}x${height}`
  if (!cache.has(key)) {
    cache.set(
      key,
      new Promise((resolve) => {
        const img = new Image()
        img.onload = () => {
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)
          ctx.globalCompositeOperation = 'source-in'
          ctx.fillStyle = color
          ctx.fillRect(0, 0, width, height)
          resolve(canvas.toDataURL('image/png'))
        }
        img.onerror = () => resolve(null)
        img.src = svg.startsWith('<') ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : svg
      }),
    )
  }
  return cache.get(key)
}
