/**
 * Maps font family names to paths under /public/fonts/.
 * Falls back to the default font when a specific family isn't found.
 * Uses WOFF format for CanvasKit compatibility.
 */
export const FONT_PATH_MAP: Record<string, string> = {
  Arial: "/fonts/NotoSans-Regular.woff",
  Georgia: "/fonts/NotoSans-Regular.woff",
  "Times New Roman": "/fonts/NotoSans-Regular.woff",
  "Courier New": "/fonts/NotoSans-Regular.woff",
  Verdana: "/fonts/NotoSans-Regular.woff",
  Helvetica: "/fonts/NotoSans-Regular.woff",
  "Trebuchet MS": "/fonts/NotoSans-Regular.woff",
  Roboto: "/fonts/NotoSans-Regular.woff",
}

export const DEFAULT_FONT_PATH = "/fonts/NotoSans-Regular.woff"

export const AVAILABLE_FONTS = Object.keys(FONT_PATH_MAP)

export function getFontPath(family: string): string {
  return FONT_PATH_MAP[family] ?? DEFAULT_FONT_PATH
}
