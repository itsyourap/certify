/**
 * pdf-lib renderer for PDF certificate generation.
 * Runs inside a Web Worker — do not import in React components.
 */
import { PDFDocument, PDFPage, rgb, StandardFonts, PDFFont } from "pdf-lib"
import type { TemplateConfig, Placeholder } from "@certify/types"

// ─── Custom-font helpers ──────────────────────────────────────────────────────

/**
 * Detect font format from file magic bytes.
 * pdf-lib (via fontkit) only supports TTF and OTF for embedding;
 * WOFF/WOFF2 require prior decompression.
 */
function detectFontFormat(buf: ArrayBuffer): "ttf" | "otf" | "woff" | "woff2" | "unknown" {
  const view = new Uint8Array(buf.slice(0, 4))
  const tag = String.fromCharCode(view[0], view[1], view[2], view[3])
  if (tag === "wOF2") return "woff2"
  if (tag === "wOFF") return "woff"
  if (tag === "OTTO") return "otf"
  if (view[0] === 0 && view[1] === 1) return "ttf"
  if (tag === "true" || tag === "typ1") return "ttf"
  return "unknown"
}

/** Cache embedded fonts per document to avoid re-embedding the same font data. */
const embedCache = new WeakMap<PDFDocument, Map<string, PDFFont>>()

async function getEmbeddedFont(
  pdfDoc: PDFDocument,
  ph: Placeholder,
  customFonts: Record<string, ArrayBuffer>
): Promise<PDFFont> {
  // Initialise per-document cache
  if (!embedCache.has(pdfDoc)) embedCache.set(pdfDoc, new Map())
  const cache = embedCache.get(pdfDoc)!

  const cacheKey = `${ph.fontFamily}|${ph.fontWeight}|${ph.fontStyle}`
  if (cache.has(cacheKey)) return cache.get(cacheKey)!

  let font: PDFFont

  if (ph.fontFamily.startsWith("custom:")) {
    const id = ph.fontFamily.slice(7)
    const buf = customFonts[id]
    if (buf) {
      const fmt = detectFontFormat(buf)
      if (fmt === "ttf" || fmt === "otf") {
        try {
          font = await pdfDoc.embedFont(buf, { subset: true })
          cache.set(cacheKey, font)
          return font
        } catch {
          // Fall through to standard font
        }
      }
      // WOFF/WOFF2 are not directly embeddable — fall through to standard font
    }
  }

  // Standard font fallback
  const standardFont = pickStandardFont(ph)
  font = await pdfDoc.embedFont(standardFont)
  cache.set(cacheKey, font)
  return font
}

/** Word-wrap using pdf-lib font metrics (no canvas needed) */
function wrapTextPdf(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return [""]

  const lines: string[] = []
  let current = ""

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

/** Auto-fit: binary search fontSize so wrapped text fits both height AND width,
 *  preferring multi-line wrapping over a single tiny line when the box allows. */
function fitTextPdf(
  text: string,
  font: PDFFont,
  startSize: number,
  boxWidth: number,
  boxHeight: number,
  lineSpacing: number
): { lines: string[]; fontSize: number } {
  const measure = (size: number) => {
    const lines = wrapTextPdf(text, font, size, boxWidth)
    const totalH = lines.length * size * lineSpacing
    const maxLineWidth = lines.reduce(
      (max, l) => Math.max(max, font.widthOfTextAtSize(l, size)),
      0
    )
    return { lines, totalH, maxLineWidth }
  }

  const fits = (r: { totalH: number; maxLineWidth: number }) =>
    r.totalH <= boxHeight && r.maxLineWidth <= boxWidth

  let lo = 4
  let hi = startSize
  const init = measure(startSize)

  if (fits(init)) {
    lo = startSize
  } else {
    while (lo < hi - 0.5) {
      const mid = (lo + hi) / 2
      const result = measure(mid)
      if (fits(result)) {
        lo = mid
      } else {
        hi = mid
      }
    }
  }

  const final = measure(lo)

  // Multi-line preference: if single-line result, look for a larger font that
  // wraps to multiple lines and still fits.
  // Use boxHeight / lineSpacing as ceiling so we can find fonts above startSize
  // that naturally wrap — this produces larger, more readable multi-line text.
  if (final.lines.length === 1) {
    const multiLineCeiling = Math.max(lo, Math.floor(boxHeight / lineSpacing))
    const atCeiling = measure(multiLineCeiling)
    if (atCeiling.lines.length > 1) {
      // Find minimum wrapping size in [lo, multiLineCeiling]
      let wLo = lo
      let wHi = multiLineCeiling
      while (wLo < wHi - 0.5) {
        const mid = (wLo + wHi) / 2
        if (measure(mid).lines.length > 1) {
          wHi = mid
        } else {
          wLo = mid
        }
      }
      const minWrap = wHi

      // Above minWrap all sizes wrap; find largest fitting one
      let mLo = minWrap
      let mHi = multiLineCeiling
      let mBestLines: string[] | null = null
      let mBestSize = minWrap

      while (mLo < mHi - 0.5) {
        const mid = (mLo + mHi) / 2
        const result = measure(mid)
        if (fits(result)) {
          mLo = mid
          mBestLines = result.lines
          mBestSize = mid
        } else {
          mHi = mid
        }
      }
      // Check converged lower bound
      const finalCheck = measure(mLo)
      if (fits(finalCheck)) {
        mBestLines = finalCheck.lines
        mBestSize = mLo
      }

      if (mBestLines !== null && mBestSize > lo) {
        return { lines: mBestLines, fontSize: mBestSize }
      }
    }
  }

  return { lines: final.lines, fontSize: lo }
}

function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const c = hex.replace("#", "")
  return {
    r: parseInt(c.slice(0, 2), 16) / 255,
    g: parseInt(c.slice(2, 4), 16) / 255,
    b: parseInt(c.slice(4, 6), 16) / 255,
  }
}

/** Picks the closest standard font available in pdf-lib */
function pickStandardFont(ph: Placeholder): StandardFonts {
  const bold = ph.fontWeight === "bold"
  const italic = ph.fontStyle === "italic"

  const serif = ["georgia", "times new roman", "times"].some((f) =>
    ph.fontFamily.toLowerCase().includes(f)
  )
  const mono = ["courier", "mono"].some((f) =>
    ph.fontFamily.toLowerCase().includes(f)
  )

  if (mono) {
    if (bold && italic) return StandardFonts.CourierBoldOblique
    if (bold) return StandardFonts.CourierBold
    if (italic) return StandardFonts.CourierOblique
    return StandardFonts.Courier
  }
  if (serif) {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic
    if (bold) return StandardFonts.TimesRomanBold
    if (italic) return StandardFonts.TimesRomanItalic
    return StandardFonts.TimesRoman
  }
  // Helvetica / sans-serif fallback
  if (bold && italic) return StandardFonts.HelveticaBoldOblique
  if (bold) return StandardFonts.HelveticaBold
  if (italic) return StandardFonts.HelveticaOblique
  return StandardFonts.Helvetica
}

/**
 * Draws text for all placeholders on a single PDF page.
 */
async function renderPlaceholdersOnPage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  placeholders: Placeholder[],
  row: Record<string, string>,
  customFonts: Record<string, ArrayBuffer>
): Promise<void> {
  const { width: pageW, height: pageH } = page.getSize()

  for (const ph of placeholders) {
    const text = row[ph.name] ?? ""
    if (!text) continue

    const boxXPx = ph.x * pageW
    const boxYPdf = pageH - ph.y * pageH // pdf-lib bottom-left origin
    const boxW = ph.width * pageW
    const boxH = ph.height * pageH

    const font = await getEmbeddedFont(pdfDoc, ph, customFonts)

    const { lines, fontSize } = ph.autoFit
      ? fitTextPdf(text, font, ph.fontSize, boxW, boxH, ph.lineSpacing)
      : { lines: wrapTextPdf(text, font, ph.fontSize, boxW), fontSize: ph.fontSize }

    const { r, g, b } = parseHexColor(ph.fontColor)
    const lineH = fontSize * ph.lineSpacing
    const totalTextH = lines.length * lineH

    // Compute starting Y (pdf-lib: y increases upward, baseline of first line)
    let startY: number
    if (ph.verticalAlign === "top") {
      startY = boxYPdf - fontSize
    } else if (ph.verticalAlign === "bottom") {
      startY = boxYPdf - boxH + totalTextH - lineH + fontSize
    } else {
      // middle
      startY = boxYPdf - (boxH - totalTextH) / 2 - fontSize
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const lineWidth = font.widthOfTextAtSize(line, fontSize)

      let lineX: number
      if (ph.textAlign === "left") {
        lineX = boxXPx
      } else if (ph.textAlign === "right") {
        lineX = boxXPx + boxW - lineWidth
      } else {
        lineX = boxXPx + (boxW - lineWidth) / 2
      }

      page.drawText(line, {
        x: lineX,
        y: startY - i * lineH,
        size: fontSize,
        font,
        color: rgb(r, g, b),
      })
    }
  }
}

/**
 * Renders one certificate by overlaying text on all pages of the template PDF.
 * Returns raw PDF bytes.
 *
 * @param customFonts - ArrayBuffers keyed by CustomFont.id (TTF/OTF for embedding;
 *                      WOFF2 fonts fall back to a standard PDF font).
 */
export async function renderCertificateToPdf(
  templatePdfBytes: ArrayBuffer,
  config: TemplateConfig,
  row: Record<string, string>,
  customFonts: Record<string, ArrayBuffer> = {}
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(templatePdfBytes)
  const pages = pdfDoc.getPages()

  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const pageNum = pageIdx + 1
    const pagePlaceholders = config.placeholders.filter((ph) => (ph.page ?? 1) === pageNum)
    if (pagePlaceholders.length === 0) continue
    await renderPlaceholdersOnPage(pdfDoc, pages[pageIdx], pagePlaceholders, row, customFonts)
  }

  return pdfDoc.save()
}
