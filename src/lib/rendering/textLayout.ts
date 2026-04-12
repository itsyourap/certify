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

  const measure = (size: number) => {
    ctx.font = buildCssFont(bold, italic, size, fontFamily)
    const lines = wrapText(ctx, text, boxWidth)
    const lineH = size * lineSpacing
    const totalHeight = lines.length * lineH
    // Track the widest line so we can catch horizontal overflow from long words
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
    const { lines, totalHeight } = measure(fontSize)
    return { lines, effectiveFontSize: fontSize, totalHeight }
  }

  // Binary-search downward until text fits both height AND width (min 6px).
  // Checking width matters when a single long word cannot be broken by the
  // word-wrapper — it will overflow horizontally at large font sizes even
  // though it only occupies one line (totalHeight is fine).
  let lo = 6
  let hi = fontSize
  let best = measure(hi)

  if (fits(best)) {
    return { lines: best.lines, effectiveFontSize: hi, totalHeight: best.totalHeight }
  }

  while (lo < hi - 0.5) {
    const mid = (lo + hi) / 2
    const result = measure(mid)
    if (fits(result)) {
      lo = mid
      best = result
    } else {
      hi = mid
    }
  }

  const final = measure(lo)
  return { lines: final.lines, effectiveFontSize: lo, totalHeight: final.totalHeight }
}
