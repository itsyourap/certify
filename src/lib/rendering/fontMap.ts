/**
 * Maps font family names to paths under /public/fonts/.
 * Falls back to the default font when a specific family isn't found.
 *
 * CanvasKit WASM supports WOFF2 (Brotli-compressed) but NOT WOFF1
 * (zlib-compressed). Always use .woff2 files here.
 */

const REGULAR = "/fonts/NotoSans-Regular.woff2"
const BOLD = "/fonts/NotoSans-Bold.woff2"

export const FONT_PATH_MAP: Record<string, string> = {
  Arial: REGULAR,
  Georgia: REGULAR,
  "Times New Roman": REGULAR,
  "Courier New": REGULAR,
  Verdana: REGULAR,
  Helvetica: REGULAR,
  "Trebuchet MS": REGULAR,
  Roboto: REGULAR,
}

export const DEFAULT_FONT_PATH = REGULAR
export const BOLD_FONT_PATH = BOLD

export const AVAILABLE_FONTS = Object.keys(FONT_PATH_MAP)

export function getFontPath(family: string): string {
  return FONT_PATH_MAP[family] ?? DEFAULT_FONT_PATH
}
