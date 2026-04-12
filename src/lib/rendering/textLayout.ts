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
    return { lines, totalHeight, lineH }
  }

  if (!autoFit) {
    const { lines, totalHeight } = measure(fontSize)
    return { lines, effectiveFontSize: fontSize, totalHeight }
  }

  // Binary-search downward until text fits in height (min 6px)
  let lo = 6
  let hi = fontSize
  let best = measure(hi)

  if (best.totalHeight <= boxHeight) {
    return { lines: best.lines, effectiveFontSize: hi, totalHeight: best.totalHeight }
  }

  while (lo < hi - 0.5) {
    const mid = (lo + hi) / 2
    const result = measure(mid)
    if (result.totalHeight <= boxHeight) {
      lo = mid
      best = result
    } else {
      hi = mid
    }
  }

  const final = measure(lo)
  return { lines: final.lines, effectiveFontSize: lo, totalHeight: final.totalHeight }
}
