import { prepareWithSegments, measureLineStats, layoutWithLines } from "@chenglou/pretext"

export interface TextLayoutOptions {
  text: string
  boxWidth: number
  boxHeight: number
  fontSize: number
  lineSpacing: number
  autoFit: boolean
  bold: boolean
  italic: boolean
  fontFamily: string
}

export interface TextLayoutResult {
  lines: string[]
  effectiveFontSize: number
  totalHeight: number
}

/**
 * Converts a fontFamily value (possibly `"custom:{id}"`) to the CSS family
 * name that must have been registered via FontFace API before use.
 */
function toCssFamilyName(family: string): string {
  if (family.startsWith("custom:")) return `"custom-${family.slice(7)}"`
  return family
}

function buildCssFont(bold: boolean, italic: boolean, size: number, family: string): string {
  const style = italic ? "italic " : ""
  const weight = bold ? "bold " : ""
  return `${style}${weight}${size}px ${toCssFamilyName(family)}`
}

/** Fast stats via pretext (no line materialization — used in binary search loops) */
function measureFast(
  text: string,
  bold: boolean,
  italic: boolean,
  size: number,
  fontFamily: string,
  boxWidth: number,
  lineSpacing: number
): { lineCount: number; totalHeight: number; maxLineWidth: number } {
  const cssFont = buildCssFont(bold, italic, size, fontFamily)
  const prepared = prepareWithSegments(text, cssFont)
  const { lineCount, maxLineWidth } = measureLineStats(prepared, boxWidth)
  const totalHeight = lineCount * size * lineSpacing
  return { lineCount, totalHeight, maxLineWidth }
}

/** Materialize actual line strings at the given size */
function buildLines(
  text: string,
  bold: boolean,
  italic: boolean,
  size: number,
  fontFamily: string,
  boxWidth: number,
  lineSpacing: number
): string[] {
  const cssFont = buildCssFont(bold, italic, size, fontFamily)
  const prepared = prepareWithSegments(text, cssFont)
  const lineH = size * lineSpacing
  const result = layoutWithLines(prepared, boxWidth, lineH)
  return result.lines.map((l) => l.text)
}

export function computeTextLayout(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  opts: TextLayoutOptions
): TextLayoutResult {
  const { text, boxWidth, boxHeight, lineSpacing, autoFit, bold, italic, fontFamily } = opts
  const fontSize = opts.fontSize

  // Callers rely on ctx.font being set to effectiveFontSize after this function
  // returns so they can call ctx.measureText / ctx.fillText at the right size.
  // Every return path must call setCtxFont(effectiveSize) as its last step.
  const setCtxFont = (size: number) => {
    ctx.font = buildCssFont(bold, italic, size, fontFamily)
  }

  const fits = (r: { totalHeight: number; maxLineWidth: number }) =>
    r.totalHeight <= boxHeight && r.maxLineWidth <= boxWidth

  const measure = (size: number) =>
    measureFast(text, bold, italic, size, fontFamily, boxWidth, lineSpacing)

  if (!autoFit) {
    setCtxFont(fontSize)
    const lines = buildLines(text, bold, italic, fontSize, fontFamily, boxWidth, lineSpacing)
    const totalHeight = lines.length * fontSize * lineSpacing
    return { lines, effectiveFontSize: fontSize, totalHeight }
  }

  // ── Pass 1: binary search [6, fontSize] for the largest font that fits ──
  let lo = 6
  let hi = fontSize

  if (!fits(measure(hi))) {
    while (lo < hi - 0.5) {
      const mid = (lo + hi) / 2
      if (fits(measure(mid))) lo = mid
      else hi = mid
    }
  } else {
    lo = hi
  }

  const pass1 = measure(lo)

  // ── Pass 2 (multi-line preference) ──────────────────────────────────────
  // If Pass 1 returned a single line, check whether a LARGER font would cause
  // the text to wrap to ≥2 lines while still fitting both dimensions.
  //
  // We use `Math.floor(boxHeight / lineSpacing)` as the ceiling — this is the
  // theoretical maximum font size where one line can fill the box height.
  // Searching above `fontSize` is intentional: with autoFit, we want the
  // largest readable font, even if that's larger than the configured target.
  if (pass1.lineCount === 1) {
    const multiLineCeiling = Math.max(lo, Math.floor(boxHeight / lineSpacing))

    if (multiLineCeiling > lo) {
      const ceilMeasure = measure(multiLineCeiling)

      if (ceilMeasure.lineCount > 1) {
        // a) Find the smallest size that wraps text (1→multi transition)
        let wLo = lo
        let wHi = multiLineCeiling
        while (wLo < wHi - 0.5) {
          const mid = (wLo + wHi) / 2
          if (measure(mid).lineCount > 1) wHi = mid
          else wLo = mid
        }
        const minWrapSize = wHi

        // b) Binary search [minWrapSize, multiLineCeiling] for largest fitting multi-line
        let mLo = minWrapSize
        let mHi = multiLineCeiling
        let mBest: number | null = null
        while (mLo < mHi - 0.5) {
          const mid = (mLo + mHi) / 2
          if (fits(measure(mid))) { mLo = mid; mBest = mid }
          else mHi = mid
        }
        // Check the converged lower bound
        if (fits(measure(mLo))) mBest = mLo

        if (mBest !== null && mBest > lo) {
          const lines = buildLines(text, bold, italic, mBest, fontFamily, boxWidth, lineSpacing)
          const totalHeight = lines.length * mBest * lineSpacing
          setCtxFont(mBest)
          return { lines, effectiveFontSize: mBest, totalHeight }
        }
      }
    }
  }

  // Default: return Pass 1 result
  const lines = buildLines(text, bold, italic, lo, fontFamily, boxWidth, lineSpacing)
  const totalHeight = lines.length * lo * lineSpacing
  setCtxFont(lo)
  return { lines, effectiveFontSize: lo, totalHeight }
}
