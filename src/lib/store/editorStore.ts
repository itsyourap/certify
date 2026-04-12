import { create } from "zustand"
import type { EditorMode, ResizeHandle } from "@certify/types"

interface DrawingRect {
  x: number
  y: number
  w: number
  h: number
}

interface ResizeOrigin {
  x: number
  y: number
  width: number
  height: number
}

interface EditorStore {
  selectedId: string | null
  mode: EditorMode
  /** Active canvas tool: 'pan' moves the view; 'placeholder' draws/edits placeholders */
  activeTool: "pan" | "placeholder"
  zoom: number
  panX: number
  panY: number
  drawingRect: DrawingRect | null
  dragOffset: { x: number; y: number } | null
  resizeHandle: ResizeHandle | null
  resizeOrigin: ResizeOrigin | null
  /** Normalized mouse position at drag/resize start */
  interactionStart: { normX: number; normY: number } | null
  /** Preview text shown inside the selected placeholder on the canvas */
  previewText: string
  /** 1-indexed current page (for multi-page PDF templates) */
  currentPage: number

  select: (id: string | null) => void
  setMode: (mode: EditorMode) => void
  setActiveTool: (tool: "pan" | "placeholder") => void
  setZoom: (zoom: number) => void
  setPan: (x: number, y: number) => void
  startDrawing: (normX: number, normY: number) => void
  updateDrawing: (normX: number, normY: number) => void
  /** Returns the final rect (or null if too small) then clears drawing state */
  finishDrawing: () => DrawingRect | null
  startDrag: (normOffsetX: number, normOffsetY: number, normX: number, normY: number) => void
  startResize: (handle: ResizeHandle, origin: ResizeOrigin, normX: number, normY: number) => void
  endInteraction: () => void
  setPreviewText: (text: string) => void
  setCurrentPage: (page: number) => void
  reset: () => void
}

const MIN_PLACEHOLDER_SIZE = 0.01 // 1% of template dimension

export const useEditorStore = create<EditorStore>((set, get) => ({
  selectedId: null,
  mode: "idle",
  activeTool: "pan",
  zoom: 1,
  panX: 0,
  panY: 0,
  drawingRect: null,
  dragOffset: null,
  resizeHandle: null,
  resizeOrigin: null,
  interactionStart: null,
  previewText: "",
  currentPage: 1,

  select: (id) => set({ selectedId: id }),

  setMode: (mode) => set({ mode }),

  setActiveTool: (tool) =>
    set({
      activeTool: tool,
      mode: "idle",
      dragOffset: null,
      resizeHandle: null,
      resizeOrigin: null,
      interactionStart: null,
    }),

  setZoom: (zoom) => set({ zoom: Math.max(0.1, Math.min(5, zoom)) }),

  setPan: (panX, panY) => set({ panX, panY }),

  startDrawing: (normX, normY) =>
    set({
      mode: "drawing",
      drawingRect: { x: normX, y: normY, w: 0, h: 0 },
      interactionStart: { normX, normY },
    }),

  updateDrawing: (normX, normY) => {
    const start = get().interactionStart
    if (!start) return
    const x = Math.min(normX, start.normX)
    const y = Math.min(normY, start.normY)
    const w = Math.abs(normX - start.normX)
    const h = Math.abs(normY - start.normY)
    set({ drawingRect: { x, y, w, h } })
  },

  finishDrawing: () => {
    const rect = get().drawingRect
    set({ mode: "idle", drawingRect: null, interactionStart: null })
    if (!rect || rect.w < MIN_PLACEHOLDER_SIZE || rect.h < MIN_PLACEHOLDER_SIZE) {
      return null
    }
    return rect
  },

  startDrag: (normOffsetX, normOffsetY, normX, normY) =>
    set({
      mode: "dragging",
      dragOffset: { x: normOffsetX, y: normOffsetY },
      interactionStart: { normX, normY },
    }),

  startResize: (handle, origin, normX, normY) =>
    set({
      mode: "resizing",
      resizeHandle: handle,
      resizeOrigin: origin,
      interactionStart: { normX, normY },
    }),

  endInteraction: () =>
    set({
      mode: "idle",
      dragOffset: null,
      resizeHandle: null,
      resizeOrigin: null,
      interactionStart: null,
    }),

  setPreviewText: (text) => set({ previewText: text }),

  setCurrentPage: (page) => set({ currentPage: page }),

  reset: () =>
    set({
      selectedId: null,
      mode: "idle",
      activeTool: "pan",
      zoom: 1,
      panX: 0,
      panY: 0,
      drawingRect: null,
      dragOffset: null,
      resizeHandle: null,
      resizeOrigin: null,
      interactionStart: null,
      previewText: "",
      currentPage: 1,
    }),
}))
