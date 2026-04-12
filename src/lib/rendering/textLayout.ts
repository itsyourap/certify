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

function buildCssFont(bold: boolean, italic: boolean, size: number, family: string): string {
  const style = italic ? "italic " : ""
  const weight = bold ? "bold " : ""
  return `${style}${weight}${size}px ${family}`
}

function wrapText(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  if (words.length === 0) return [""]

  const lines: string[] = []
  let current = ""

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      // If single word is too wide, force it on its own line
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

export function computeTextLayout(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  opts: TextLayoutOptions
): TextLayoutResult {
  const { text, boxWidth, boxHeight, lineSpacing, autoFit, bold, italic, fontFamily } = opts
  const fontSize = opts.fontSize

  // measure() sets ctx.font and returns layout metrics at the given size.
  // IMPORTANT: ctx.font is always left at whatever size was last measured.
  // Every return path must call measure(returnedSize) as its last operation
  // so that ctx.font matches effectiveFontSize for callers that rely on it
  // (e.g. CanvasEditor calls ctx.measureText/fillText after this function).
  const measure = (size: number) => {
    ctx.font = buildCssFont(bold, italic, size, fontFamily)
    const lines = wrapText(ctx, text, boxWidth)
    const lineH = size * lineSpacing
    const totalHeight = lines.length * lineH
    const maxLineWidth = lines.reduce(
      (max, l) => Math.max(max, ctx.measureText(l).width),
      0
    )
    return { lines, totalHeight, lineH, maxLineWidth }
  }

  // A result fits only when text is within BOTH box dimensions
  const fits = (r: { totalHeight: number; maxLineWidth: number }) =>
    r.totalHeight <= boxHeight && r.maxLineWidth <= boxWidth

  if (!autoFit) {
    // measure() sets ctx.font to fontSize — correct for callers.
    const { lines, totalHeight } = measure(fontSize)
    return { lines, effectiveFontSize: fontSize, totalHeight }
  }

  // ── Pass 1: find the largest font where wrapped text fits both dimensions ──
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
  // ctx.font is at the last mid tested, which may not equal lo.

  // ── Pass 2 (optional): prefer multi-line over a shrunk single line ──
  // If pass 1 produced a single-line result, look for a larger font that causes
  // word-wrap (≥2 lines) while still fitting the box.  This is desirable when
  // the box is tall enough for multiple lines but the optimal single-line font
  // would just barely fit all words on one line.
  //
  // Strategy:
  //   a) Find the 1→multi transition size (smallest font that wraps to ≥2 lines).
  //   b) In [transition, fontSize] every size wraps (monotone), so a standard
  //      binary search for the largest *fitting* size there is correct.
  //
  // ctx.font contract: we always call measure(effectiveSize) as the last step
  // so ctx.font equals effectiveFontSize on return.

  // Peek at the pass-1 result without committing ctx.font yet.
  const pass1 = measure(lo)           // ctx.font = lo ← correct for default return
  const pass1Lines = pass1.lines.length

  if (pass1Lines === 1) {
    // Check whether the text can wrap at all within the configured size ceiling.
    const ceilLines = measure(fontSize).lines.length  // ctx.font temporarily at fontSize

    if (ceilLines > 1) {
      // a) Binary-search for the 1→multi transition in [lo, fontSize]
      let wLo = lo
      let wHi = fontSize
      while (wLo < wHi - 0.5) {
        const mid = (wLo + wHi) / 2
        if (measure(mid).lines.length > 1) wHi = mid
        else wLo = mid
      }
      const minWrapSize = wHi  // ≈ smallest font producing ≥2 lines

      // b) Largest fitting size in [minWrapSize, fontSize] (all sizes here wrap)
      let mLo = minWrapSize
      let mHi = fontSize
      let mBest: number | null = null
      while (mLo < mHi - 0.5) {
        const mid = (mLo + mHi) / 2
        if (fits(measure(mid))) { mLo = mid; mBest = mid }
        else mHi = mid
      }

      if (mBest !== null && mBest > lo) {
        // measure(mBest) is the last call → ctx.font = mBest ✓
        const r = measure(mBest)
        return { lines: r.lines, effectiveFontSize: mBest, totalHeight: r.totalHeight }
      }
    }

    // No better multi-line result found; restore ctx.font to lo so callers see
    // the correct font after this function returns.
    measure(lo)
  }
  // ctx.font is at lo (set by pass1 measurement or by the restore call above).

  return { lines: pass1.lines, effectiveFontSize: lo, totalHeight: pass1.totalHeight }
}
