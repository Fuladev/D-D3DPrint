import { jsPDF } from 'jspdf'
import logoUrl from '../assets/logo.svg'
import interBoldUrl from '../assets/fonts/Inter-Bold.ttf?url'
import interExtraBoldUrl from '../assets/fonts/Inter-ExtraBold.ttf?url'
import interMediumUrl from '../assets/fonts/Inter-Medium.ttf?url'
import interRegularUrl from '../assets/fonts/Inter-Regular.ttf?url'
import { money, today } from './format.js'
import { tintedPng } from './raster.js'

// Grayscale layout of the D&D price list (A4, millimeters).
const PAGE_W = 210
const PAGE_H = 297
const SIDE = 22
const TABLE_W = PAGE_W - SIDE * 2
const PT = 0.3528 // mm per point

const C = {
  page: 244,
  dark: 26,
  head: 58,
  rowAlt: 236,
  line: 214,
  muted: 107,
  rule: 140,
  label: 166,
  tag: 217,
  pill: 92,
}

const LOGO_W = 92
const LOGO_H = (LOGO_W * 477.16) / 1047.42
const HEADER_H = 14 + LOGO_H + 7 + 3.7 + 11
const HEAD_ROW_H = 4.5 * 2 + 11 * PT * 1.21
const CELL_PAD_X = 7
const CELL_PAD_Y = 4.3
const BODY_SIZE = 13
const BODY_LINE = BODY_SIZE * PT * 1.21
const FOOTER_H = 8 + 9.5 * PT * 1.21 + 4 + 12.8 + 10

// WhatsApp-style icon: chat bubble with a phone handset inside.
const WA_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
<path d="M3.6 20.4l1.25-4.1A8.9 8.9 0 1 1 8.2 19.3z" fill="none" stroke="#000" stroke-width="1.7" stroke-linejoin="round"/>
<path transform="translate(6.6 6.4) scale(0.46)" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/>
</svg>`

const FONTS = [
  ['Inter-Regular.ttf', interRegularUrl, 'Inter', 'normal'],
  ['Inter-Medium.ttf', interMediumUrl, 'InterMedium', 'normal'],
  ['Inter-Bold.ttf', interBoldUrl, 'Inter', 'bold'],
  ['Inter-ExtraBold.ttf', interExtraBoldUrl, 'InterExtraBold', 'normal'],
]

let fontData
const loadFonts = () =>
  (fontData ??= Promise.all(
    FONTS.map(async ([, url]) => {
      const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer())
      let binary = ''
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return btoa(binary)
    }),
  ))

// Draws text with letter spacing; jsPDF's own alignment ignores the extra spacing.
function spaced(doc, text, x, y, { align = 'left', space = 0 } = {}) {
  doc.setCharSpace(space)
  const width = doc.getTextWidth(text) + space * Math.max(0, text.length - 1)
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x
  doc.text(text, left, y, { baseline: 'middle' })
  doc.setCharSpace(0)
  return width
}

export const priceListFileName = () => `Lista_de_precios_DD_${today()}.pdf`

// rows: [{ name, price }]; phones: array of display strings.
export async function buildPriceList({ title, note, phones, rows }) {
  const [fonts, logo, waIcon] = await Promise.all([
    loadFonts(),
    tintedPng(logoUrl, '#ffffff', 1400, 638),
    tintedPng(WA_ICON, '#ffffff', 160, 160),
  ])
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  FONTS.forEach(([file, , family, style], i) => {
    doc.addFileToVFS(file, fonts[i])
    doc.addFont(file, family, style)
  })

  const footerTop = PAGE_H - FOOTER_H
  const pageBackground = () => {
    doc.setFillColor(C.page)
    doc.rect(0, 0, PAGE_W, PAGE_H, 'F')
  }

  const drawFooter = () => {
    doc.setFillColor(C.dark)
    doc.rect(0, footerTop, PAGE_W, FOOTER_H, 'F')
    doc.setFont('InterMedium', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(C.label)
    const labelY = footerTop + 8 + (9.5 * PT * 1.21) / 2
    spaced(doc, 'PEDIDOS Y CONTACTO', PAGE_W / 2, labelY, { align: 'center', space: 9.5 * PT * 0.3 })

    const pillH = 12.8
    const pillY = labelY + (9.5 * PT * 1.21) / 2 + 4
    doc.setFont('Inter', 'bold')
    doc.setFontSize(16)
    const widths = phones.map((p) => 3.5 + 8 + 3 + doc.getTextWidth(p) + 16 * PT * 0.02 * p.length + 6)
    const gap = 8
    let x = PAGE_W / 2 - (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) / 2
    phones.forEach((p, i) => {
      doc.setDrawColor(C.pill)
      doc.setLineWidth(0.35)
      doc.roundedRect(x, pillY, widths[i], pillH, pillH / 2, pillH / 2, 'S')
      if (waIcon) doc.addImage(waIcon, 'PNG', x + 3.5, pillY + (pillH - 8) / 2, 8, 8)
      doc.setTextColor(255)
      spaced(doc, p, x + 3.5 + 8 + 3, pillY + pillH / 2, { space: 16 * PT * 0.02 })
      x += widths[i] + gap
    })
  }

  // First page: header with logo, title and rule.
  pageBackground()
  doc.setFillColor(C.dark)
  doc.rect(0, 0, PAGE_W, HEADER_H, 'F')
  if (logo) doc.addImage(logo, 'PNG', (PAGE_W - LOGO_W) / 2, 14, LOGO_W, LOGO_H)
  doc.setFont('InterMedium', 'normal')
  doc.setFontSize(10.5)
  doc.setTextColor(C.tag)
  spaced(doc, 'IMPRESIÓN 3D', PAGE_W / 2, 14 + LOGO_H + 7 + 1.85, { align: 'center', space: 10.5 * PT * 0.32 })

  const titleTop = HEADER_H + 11
  const titleH = 26 * PT * 1.21
  doc.setFont('InterExtraBold', 'normal')
  doc.setFontSize(26)
  doc.setTextColor(C.dark)
  doc.text(title || 'Lista de precios', PAGE_W / 2, titleTop + titleH / 2, { align: 'center', baseline: 'middle' })
  const ruleY = titleTop + titleH + 4
  doc.setFillColor(C.rule)
  doc.roundedRect((PAGE_W - 26) / 2, ruleY, 26, 1.2, 0.5, 0.5, 'F')

  // Table, split across pages when it does not fit above the footer.
  doc.setFont('Inter', 'normal')
  doc.setFontSize(BODY_SIZE)
  const nameWidth = TABLE_W - CELL_PAD_X * 2 - 36
  const measured = rows.map((r) => {
    const lines = doc.splitTextToSize(r.name, nameWidth)
    return { ...r, lines, h: CELL_PAD_Y * 2 + lines.length * BODY_LINE }
  })
  const noteH = note ? 6 + 9.5 * PT * 1.21 : 0
  const bottomLimit = footerTop - 3

  const drawSegment = (top, segment, startIndex) => {
    const height = HEAD_ROW_H + segment.reduce((s, r) => s + r.h, 0)
    doc.saveGraphicsState()
    doc.roundedRect(SIDE, top, TABLE_W, height, 3, 3, null)
    doc.clip()
    doc.discardPath()
    doc.setFillColor(C.head)
    doc.rect(SIDE, top, TABLE_W, HEAD_ROW_H, 'F')
    doc.setFont('Inter', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(255)
    spaced(doc, 'PRODUCTO', SIDE + CELL_PAD_X, top + HEAD_ROW_H / 2, { space: 11 * PT * 0.12 })
    spaced(doc, 'PRECIO', SIDE + TABLE_W - CELL_PAD_X, top + HEAD_ROW_H / 2, { align: 'right', space: 11 * PT * 0.12 })
    let y = top + HEAD_ROW_H
    segment.forEach((r, i) => {
      doc.setFillColor((startIndex + i) % 2 ? C.rowAlt : 255)
      doc.rect(SIDE, y, TABLE_W, r.h, 'F')
      doc.setDrawColor(C.line)
      doc.setLineWidth(0.25)
      doc.line(SIDE, y, SIDE + TABLE_W, y)
      doc.setFont('Inter', 'normal')
      doc.setFontSize(BODY_SIZE)
      doc.setTextColor(C.dark)
      r.lines.forEach((line, n) => doc.text(line, SIDE + CELL_PAD_X, y + CELL_PAD_Y + BODY_LINE * (n + 0.5), { baseline: 'middle' }))
      doc.setFont('Inter', 'bold')
      doc.text(money(r.price), SIDE + TABLE_W - CELL_PAD_X, y + r.h / 2, { align: 'right', baseline: 'middle' })
      y += r.h
    })
    doc.restoreGraphicsState()
    doc.setDrawColor(C.dark)
    doc.setLineWidth(0.4)
    doc.roundedRect(SIDE, top, TABLE_W, height, 3, 3, 'S')
    return top + height
  }

  let top = ruleY + 1.2 + 10
  let index = 0
  let tableEnd = top
  while (index < measured.length) {
    const segment = []
    let h = HEAD_ROW_H
    while (index + segment.length < measured.length) {
      const next = measured[index + segment.length]
      const isLast = index + segment.length === measured.length - 1
      if (top + h + next.h + (isLast ? noteH : 0) > bottomLimit && segment.length) break
      segment.push(next)
      h += next.h
    }
    tableEnd = drawSegment(top, segment, index)
    index += segment.length
    drawFooter()
    if (index < measured.length) {
      doc.addPage()
      pageBackground()
      top = 18
    }
  }
  if (!measured.length) drawFooter()

  if (note) {
    doc.setFont('Inter', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(C.muted)
    doc.text(note, PAGE_W / 2, tableEnd + 6 + (9.5 * PT * 1.21) / 2, { align: 'center', baseline: 'middle' })
  }
  return doc
}

// Shares the PDF through the phone's share sheet when possible, otherwise downloads it.
export async function exportPriceList(list, { share = false } = {}) {
  const doc = await buildPriceList(list)
  const name = priceListFileName()
  if (share) {
    const file = new File([doc.output('blob')], name, { type: 'application/pdf' })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: list.title })
        return 'shared'
      } catch (err) {
        if (err?.name === 'AbortError') return 'cancelled'
      }
    }
  }
  doc.save(name)
  return 'downloaded'
}
