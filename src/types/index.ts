// ─── Custom Font ─────────────────────────────────────────────────────────────

export interface CustomFont {
  id: string
  /** User-visible display name, e.g. "MyBrandFont" */
  name: string
  /** File extension of the uploaded font */
  format: "woff2" | "ttf" | "otf"
  /** Raw font file bytes */
  data: ArrayBuffer
}

// ─── Placeholder ────────────────────────────────────────────────────────────

export interface Placeholder {
  id: string
  name: string
  /** Normalized position relative to template width/height (0–1) */
  x: number
  y: number
  width: number
  height: number
  fontFamily: string
  /** Font size in points */
  fontSize: number
  /** CSS hex color, e.g. '#1a1a1a' */
  fontColor: string
  fontWeight: "normal" | "bold"
  fontStyle: "normal" | "italic"
  textAlign: "left" | "center" | "right"
  verticalAlign: "top" | "middle" | "bottom"
  /** Line height multiplier, default 1.2 */
  lineSpacing: number
  /** Automatically shrink font to fit bounding box */
  autoFit: boolean
  /** 1-indexed PDF page number; defaults to 1 when omitted */
  page?: number
}

// ─── Template ────────────────────────────────────────────────────────────────

export interface TemplateConfig {
  id: string
  name: string
  templateType: "image" | "pdf"
  /** Natural (unscaled) pixel dimensions of the template */
  templateWidth: number
  templateHeight: number
  /** Number of pages for PDF templates; defaults to 1 */
  pageCount?: number
  placeholders: Placeholder[]
  createdAt: string
  updatedAt: string
}

// ─── CSV ─────────────────────────────────────────────────────────────────────

export interface CsvData {
  headers: string[]
  rows: Record<string, string>[]
  filename: string
}

// ─── Editor interaction ──────────────────────────────────────────────────────

export type EditorMode = "idle" | "drawing" | "dragging" | "resizing"

export type ResizeHandle = "nw" | "n" | "ne" | "w" | "e" | "sw" | "s" | "se"

export type OutputFormat = "png" | "pdf"

// ─── Worker messages ─────────────────────────────────────────────────────────

export interface WorkerGenerateRequest {
  type: "generate"
  templateConfig: TemplateConfig
  templateImageData: ArrayBuffer
  csvRows: Record<string, string>[]
  outputFormat: OutputFormat
  /** System font file contents keyed by an opaque index string */
  fonts: Record<string, ArrayBuffer>
  /** Custom font ArrayBuffers keyed by CustomFont.id (no "custom:" prefix) */
  customFonts?: Record<string, ArrayBuffer>
  /**
   * Pre-rendered PNG images of each PDF page (1-indexed).
   * Required when templateType is "pdf" and outputFormat is "png".
   */
  pageImageBuffers?: Record<number, ArrayBuffer>
}

export interface WorkerProgressMessage {
  type: "progress"
  current: number
  total: number
}

export interface WorkerCompleteMessage {
  type: "complete"
  zipData: ArrayBuffer
}

export interface WorkerErrorMessage {
  type: "error"
  message: string
}

export type WorkerOutboundMessage =
  | WorkerProgressMessage
  | WorkerCompleteMessage
  | WorkerErrorMessage
