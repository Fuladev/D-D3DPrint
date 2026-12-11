import { jsPDF } from 'jspdf'
import logoUrl from '../assets/logo.svg'
import interBoldUrl from '../assets/fonts/Inter-Bold.ttf?url'
import interExtraBoldUrl from '../assets/fonts/Inter-ExtraBold.ttf?url'
import interMediumUrl from '../assets/fonts/Inter-Medium.ttf?url'
import interRegularUrl from '../assets/fonts/Inter-Regular.ttf?url'
import { money, today } from './format.js'
import { tintedPng } from './raster.js'

// Grayscale layout of the D&D price list (A4, millimeters), compact to fit as many products as possible.
const PAGE_W = 210
const PAGE_H = 297
const SIDE = 15
const TABLE_W = PAGE_W - SIDE * 2
const PT = 0.3528 // mm per point

const C = {
  page: 244,
  dark: 26,
  head: 58,
  rowAlt: 236,
  line: 214,
  muted: 107,
  label: 166,
  tag: 217,
  pill: 92,
}

const LOGO_H = 20
const LOGO_W = (LOGO_H * 1047.42) / 477.16
const HEADER_H = 32
const HEAD_SIZE = 9
const HEAD_ROW_H = 2.6 * 2 + HEAD_SIZE * PT * 1.21
const CELL_PAD_X = 5
const CELL_PAD_Y = 2.2
const BODY_SIZE = 10.5
const BODY_LINE = BODY_SIZE * PT * 1.21
const LABEL_SIZE = 8
const NOTE_SIZE = 8.5
const PILL_H = 9
const PILL_ICON = 5.5
const PHONE_SIZE = 12
const FOOTER_H = 4.5 + LABEL_SIZE * PT * 1.21 + 2.5 + PILL_H + 5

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
    doc.setFontSize(LABEL_SIZE)
    doc.setTextColor(C.label)
    const labelH = LABEL_SIZE * PT * 1.21
    const labelY = footerTop + 4.5 + labelH / 2
    spaced(doc, 'PEDIDOS Y CONTACTO', PAGE_W / 2, labelY, { align: 'center', space: LABEL_SIZE * PT * 0.3 })

    const pillY = labelY + labelH / 2 + 2.5
    const textSpace = PHONE_SIZE * PT * 0.02
    doc.setFont('Inter', 'bold')
    doc.setFontSize(PHONE_SIZE)
    const widths = phones.map((p) => 2.5 + PILL_ICON + 2 + doc.getTextWidth(p) + textSpace * p.length + 4.5)
    const gap = 6
    let x = PAGE_W / 2 - (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) / 2
    phones.forEach((p, i) => {
      doc.setDrawColor(C.pill)
      doc.setLineWidth(0.3)
      doc.roundedRect(x, pillY, widths[i], PILL_H, PILL_H / 2, PILL_H / 2, 'S')
      if (waIcon) doc.addImage(waIcon, 'PNG', x + 2.5, pillY + (PILL_H - PILL_ICON) / 2, PILL_ICON, PILL_ICON)
      doc.setTextColor(255)
      spaced(doc, p, x + 2.5 + PILL_ICON + 2, pillY + PILL_H / 2, { space: textSpace })
      x += widths[i] + gap
    })
  }

  // First page: dark band with the logo on the left and the title on the right.
  pageBackground()
  doc.setFillColor(C.dark)
  doc.rect(0, 0, PAGE_W, HEADER_H, 'F')
  if (logo) doc.addImage(logo, 'PNG', SIDE, (HEADER_H - LOGO_H) / 2, LOGO_W, LOGO_H)
  const titleRight = PAGE_W - SIDE
  const titleMax = titleRight - (SIDE + LOGO_W + 10)
  doc.setFont('InterExtraBold', 'normal')
  let titleSize = 20
  doc.setFontSize(titleSize)
  const titleText = title || 'Lista de precios'
  while (doc.getTextWidth(titleText) > titleMax && titleSize > 10) doc.setFontSize(--titleSize)
  doc.setTextColor(255)
  doc.text(titleText, titleRight, HEADER_H / 2 - 2.2, { align: 'right', baseline: 'middle' })
  doc.setFont('InterMedium', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(C.tag)
  spaced(doc, 'IMPRESIÓN 3D', titleRight, HEADER_H / 2 + 5, { align: 'right', space: 8.5 * PT * 0.32 })

  // Table, split across pages when it does not fit above the footer.
  doc.setFont('Inter', 'normal')
  doc.setFontSize(BODY_SIZE)
  const nameWidth = TABLE_W - CELL_PAD_X * 2 - 30
  const measured = rows.map((r) => {
    const lines = doc.splitTextToSize(r.name, nameWidth)
    return { ...r, lines, h: CELL_PAD_Y * 2 + lines.length * BODY_LINE }
  })
  const noteH = note ? 4 + NOTE_SIZE * PT * 1.21 : 0
  const bottomLimit = footerTop - 3

  const drawSegment = (top, segment, startIndex) => {
    const height = HEAD_ROW_H + segment.reduce((s, r) => s + r.h, 0)
    doc.saveGraphicsState()
    doc.roundedRect(SIDE, top, TABLE_W, height, 2.5, 2.5, null)
    doc.clip()
    doc.discardPath()
    doc.setFillColor(C.head)
    doc.rect(SIDE, top, TABLE_W, HEAD_ROW_H, 'F')
    doc.setFont('Inter', 'bold')
    doc.setFontSize(HEAD_SIZE)
    doc.setTextColor(255)
    spaced(doc, 'PRODUCTO', SIDE + CELL_PAD_X, top + HEAD_ROW_H / 2, { space: HEAD_SIZE * PT * 0.12 })
    spaced(doc, 'PRECIO', SIDE + TABLE_W - CELL_PAD_X, top + HEAD_ROW_H / 2, { align: 'right', space: HEAD_SIZE * PT * 0.12 })
    let y = top + HEAD_ROW_H
    segment.forEach((r, i) => {
      doc.setFillColor((startIndex + i) % 2 ? C.rowAlt : 255)
      doc.rect(SIDE, y, TABLE_W, r.h, 'F')
      doc.setDrawColor(C.line)
      doc.setLineWidth(0.2)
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
    doc.roundedRect(SIDE, top, TABLE_W, height, 2.5, 2.5, 'S')
    return top + height
  }

  let top = HEADER_H + 8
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
      top = 12
    }
  }
  if (!measured.length) drawFooter()

  if (note) {
    doc.setFont('Inter', 'normal')
    doc.setFontSize(NOTE_SIZE)
    doc.setTextColor(C.muted)
    doc.text(note, PAGE_W / 2, tableEnd + 4 + (NOTE_SIZE * PT * 1.21) / 2, { align: 'center', baseline: 'middle' })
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
