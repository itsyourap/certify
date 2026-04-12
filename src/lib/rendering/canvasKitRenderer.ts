/**
 * CanvasKit (Skia WASM) renderer for PNG certificate generation.
 * This module is designed to run ONLY inside a Web Worker — never import it
 * in a React component or Server Component.
 */

// Lazy-loaded CanvasKit instance (initialized once per worker lifetime)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ckInstance: any = null

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function initCanvasKit(): Promise<any> {
  if (ckInstance) return ckInstance
  // Dynamic import keeps canvaskit-wasm out of the main bundle
  const mod = await import("canvaskit-wasm")
  const CanvasKitInit = mod.default ?? mod
  ckInstance = await CanvasKitInit({
    locateFile: (filename: string) => `/wasm/${filename}`,
  })
  return ckInstance
}

import type { Placeholder, TemplateConfig } from "@certify/types"
import { computeTextLayout } from "./textLayout"

/**
 * Renders one certificate image and returns it as a PNG byte array.
 *
 * @param ck       Initialized CanvasKit instance
 * @param templateImageData  Raw bytes of the template PNG/JPG
 * @param config   Template configuration with placeholder definitions
 * @param row      CSV row data keyed by placeholder name
 * @param fonts    Font file ArrayBuffers keyed by fontFamily name
 */
export function renderCertificateToBuffer(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ck: any,
  templateImageData: ArrayBuffer,
  config: TemplateConfig,
  row: Record<string, string>,
  fonts: Record<string, ArrayBuffer>
): Uint8Array {
  const { templateWidth: W, templateHeight: H, placeholders } = config

  // Build a font manager from all provided font buffers.
  // FontMgr.FromData requires WOFF2 or TTF/OTF data — WOFF1 returns null.
  const fontDataArrays = Object.values(fonts).map((buf) => new Uint8Array(buf))
  const fontMgr = (fontDataArrays.length > 0
    ? ck.FontMgr.FromData(...fontDataArrays)
    : null) ?? ck.FontMgr.RefDefault()

  // Discover the first family name actually loaded into this manager so we
  // can fall back to it when the requested family name doesn't match.
  const fallbackFamily = fontMgr.countFamilies() > 0
    ? fontMgr.getFamilyName(0)
    : ""

  // Decode template image
  const templateBytes = new Uint8Array(templateImageData)
  const templateImg = ck.MakeImageFromEncoded(templateBytes)

  // Create an offscreen surface
  const surface = ck.MakeSurface(W, H)
  if (!surface) throw new Error("CanvasKit: failed to create surface")

  try {
    const canvas = surface.getCanvas()

    // Draw background template
    const imgPaint = new ck.Paint()
    imgPaint.setAntiAlias(true)
    const srcRect = ck.XYWHRect(0, 0, templateImg.width(), templateImg.height())
    const dstRect = ck.XYWHRect(0, 0, W, H)
    canvas.drawImageRect(templateImg, srcRect, dstRect, imgPaint)
    imgPaint.delete()
    templateImg.delete()

    // Use an OffscreenCanvas for text layout measurement
    const measureCanvas = new OffscreenCanvas(1, 1)
    const measureCtx = measureCanvas.getContext("2d")!

    for (const ph of placeholders) {
      const text = row[ph.name] ?? ""
      if (!text) continue

      const boxX = ph.x * W
      const boxY = ph.y * H
      const boxW = ph.width * W
      const boxH = ph.height * H

      // Compute text layout
      const layout = computeTextLayout(measureCtx, {
        text,
        boxWidth: boxW,
        boxHeight: boxH,
        fontSize: ph.fontSize,
        lineSpacing: ph.lineSpacing,
        autoFit: ph.autoFit,
        bold: ph.fontWeight === "bold",
        italic: ph.fontStyle === "italic",
        fontFamily: ph.fontFamily,
      })

      const effectiveSize = layout.effectiveFontSize
      const lineH = effectiveSize * ph.lineSpacing

      // Parse color
      const colorHex = ph.fontColor.replace("#", "")
      const r = parseInt(colorHex.slice(0, 2), 16) / 255
      const g = parseInt(colorHex.slice(2, 4), 16) / 255
      const b = parseInt(colorHex.slice(4, 6), 16) / 255

      const paint = new ck.Paint()
      paint.setAntiAlias(true)
      paint.setColor(ck.Color4f(r, g, b, 1.0))

      // Resolve typeface: try the requested family first, fall back to the
      // first loaded family (e.g. "Noto Sans") if there's no exact match.
      // matchFamilyStyle returns null when the family isn't found; passing
      // null to new ck.Font() silently produces a font that draws nothing.
      const style = {
        weight: ph.fontWeight === "bold" ? 700 : 400,
        slant: ph.fontStyle === "italic" ? ck.FontSlant.Italic : ck.FontSlant.Upright,
        width: ck.FontWidth.Normal,
      }
      const typeface =
        fontMgr.matchFamilyStyle(ph.fontFamily, style) ??
        fontMgr.matchFamilyStyle(fallbackFamily, style)
      const font = new ck.Font(typeface ?? null, effectiveSize)

      // Total text block height for vertical alignment
      const totalTextH = layout.lines.length * lineH

      let startY: number
      if (ph.verticalAlign === "top") {
        startY = boxY + effectiveSize
      } else if (ph.verticalAlign === "bottom") {
        startY = boxY + boxH - totalTextH + effectiveSize
      } else {
        // middle
        startY = boxY + (boxH - totalTextH) / 2 + effectiveSize
      }

      for (let i = 0; i < layout.lines.length; i++) {
        const line = layout.lines[i]
        // CanvasKit has no measureText(); sum advance widths via glyph metrics.
        const glyphWidths = font.getGlyphWidths(font.getGlyphIDs(line))
        let lineWidth = 0
        for (let j = 0; j < glyphWidths.length; j++) lineWidth += glyphWidths[j]

        let lineX: number
        if (ph.textAlign === "left") {
          lineX = boxX
        } else if (ph.textAlign === "right") {
          lineX = boxX + boxW - lineWidth
        } else {
          lineX = boxX + (boxW - lineWidth) / 2
        }

        canvas.drawText(line, lineX, startY + i * lineH, paint, font)
      }

      paint.delete()
      font.delete()
    }

    // Encode surface snapshot to PNG bytes
    const snapshot = surface.makeImageSnapshot()
    const pngBytes = snapshot.encodeToBytes(ck.ImageFormat.PNG, 100)
    snapshot.delete()

    if (!pngBytes) throw new Error("CanvasKit: failed to encode image to PNG")
    return pngBytes
  } finally {
    surface.delete()
    fontMgr.delete()
  }
}
