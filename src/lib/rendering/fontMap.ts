/**
 * Maps font family names to paths under /public/fonts/.
 * Falls back to the default font when a specific family isn't found.
 */
export const FONT_PATH_MAP: Record<string, string> = {
  Arial: "/fonts/NotoSans-Regular.woff2",
  "Arial Bold": "/fonts/NotoSans-Bold.woff2",
  Georgia: "/fonts/NotoSerif-Regular.woff2",
  "Times New Roman": "/fonts/NotoSerif-Regular.woff2",
  "Courier New": "/fonts/NotoSansMono-Regular.woff2",
  Verdana: "/fonts/NotoSans-Regular.woff2",
  Helvetica: "/fonts/NotoSans-Regular.woff2",
  "Trebuchet MS": "/fonts/NotoSans-Regular.woff2",
  "Roboto": "/fonts/NotoSans-Regular.woff2",
}

export const DEFAULT_FONT_PATH = "/fonts/NotoSans-Regular.woff2"

export const AVAILABLE_FONTS = Object.keys(FONT_PATH_MAP)

export function getFontPath(family: string): string {
  return FONT_PATH_MAP[family] ?? DEFAULT_FONT_PATH
}
