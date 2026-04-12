"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import type { Placeholder, ResizeHandle } from "@certify/types"
import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useEditorStore } from "@certify/lib/store/editorStore"
import { useFontStore } from "@certify/lib/store/fontStore"
import { useCsvStore } from "@certify/lib/store/csvStore"
import { computeTextLayout } from "@certify/lib/rendering/textLayout"

// ─── Constants ────────────────────────────────────────────────────────────────

const HANDLE_SIZE = 8
// Placeholder colors keyed by CSV-match status, with separate selected variants
const PH_FILL     = { none: "rgba(59,130,246,0.22)", hit: "rgba(34,197,94,0.22)",  miss: "rgba(239,68,68,0.22)"  }
const PH_FILL_SEL = { none: "rgba(59,130,246,0.35)", hit: "rgba(34,197,94,0.35)",  miss: "rgba(239,68,68,0.35)"  }
const PH_STROKE   = { none: "#3b82f6",               hit: "#16a34a",               miss: "#dc2626"               }
const PH_STROKE_SEL = { none: "#2563eb",             hit: "#15803d",               miss: "#b91c1c"               }
const PH_LABEL    = { none: "#2563eb",               hit: "#15803d",               miss: "#b91c1c"               }
const HANDLE_FILL = "#ffffff"
const DRAWING_FILL = "rgba(59,130,246,0.12)"
const DRAWING_STROKE = "#3b82f6"

// ─── Helper types ─────────────────────────────────────────────────────────────

interface CanvasTransform {
  templateOffsetX: number
  templateOffsetY: number
  displayW: number
  displayH: number
  zoom: number
}

// ─── Coordinate helpers ───────────────────────────────────────────────────────

function toNorm(
  canvasX: number,
  canvasY: number,
  transform: CanvasTransform
): { normX: number; normY: number } {
  return {
    normX: (canvasX - transform.templateOffsetX) / transform.displayW,
    normY: (canvasY - transform.templateOffsetY) / transform.displayH,
  }
}

function toCanvas(
  normX: number,
  normY: number,
  transform: CanvasTransform
): { cx: number; cy: number } {
  return {
    cx: normX * transform.displayW + transform.templateOffsetX,
    cy: normY * transform.displayH + transform.templateOffsetY,
  }
}

function buildTransform(
  canvasW: number,
  canvasH: number,
  templateW: number,
  templateH: number,
  zoom: number,
  panX = 0,
  panY = 0
): CanvasTransform {
  const displayW = templateW * zoom
  const displayH = templateH * zoom
  return {
    templateOffsetX: (canvasW - displayW) / 2 + panX,
    templateOffsetY: (canvasH - displayH) / 2 + panY,
    displayW,
    displayH,
    zoom,
  }
}

// ─── Handle geometry ──────────────────────────────────────────────────────────

function getHandlePositions(
  p: Placeholder,
  t: CanvasTransform
): Record<ResizeHandle, { cx: number; cy: number }> {
  const { cx: x1, cy: y1 } = toCanvas(p.x, p.y, t)
  const { cx: x2, cy: y2 } = toCanvas(p.x + p.width, p.y + p.height, t)
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  return {
    nw: { cx: x1, cy: y1 },
    n: { cx: mx, cy: y1 },
    ne: { cx: x2, cy: y1 },
    w: { cx: x1, cy: my },
    e: { cx: x2, cy: my },
    sw: { cx: x1, cy: y2 },
    s: { cx: mx, cy: y2 },
    se: { cx: x2, cy: y2 },
  }
}

function hitTestHandle(
  mouseX: number,
  mouseY: number,
  p: Placeholder,
  t: CanvasTransform
): ResizeHandle | null {
  const handles = getHandlePositions(p, t)
  const half = HANDLE_SIZE / 2 + 2
  for (const [key, pos] of Object.entries(handles) as [ResizeHandle, { cx: number; cy: number }][]) {
    if (
      mouseX >= pos.cx - half && mouseX <= pos.cx + half &&
      mouseY >= pos.cy - half && mouseY <= pos.cy + half
    ) {
      return key
    }
  }
  return null
}

function hitTestPlaceholder(
  mouseX: number,
  mouseY: number,
  p: Placeholder,
  t: CanvasTransform
): boolean {
  const { cx: x1, cy: y1 } = toCanvas(p.x, p.y, t)
  const { cx: x2, cy: y2 } = toCanvas(p.x + p.width, p.y + p.height, t)
  return mouseX >= x1 && mouseX <= x2 && mouseY >= y1 && mouseY <= y2
}

// ─── Cursor helpers ───────────────────────────────────────────────────────────

const HANDLE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nw-resize", n: "n-resize", ne: "ne-resize",
  w: "w-resize", e: "e-resize",
  sw: "sw-resize", s: "s-resize", se: "se-resize",
}

// ─── Apply resize based on handle ────────────────────────────────────────────

function applyResize(
  handle: ResizeHandle,
  origin: { x: number; y: number; width: number; height: number },
  dx: number,
  dy: number
): { x: number; y: number; width: number; height: number } {
  let { x, y, width, height } = origin
  const minSize = 0.01
  switch (handle) {
    case "se": width = Math.max(minSize, width + dx); height = Math.max(minSize, height + dy); break
    case "sw": x += dx; width = Math.max(minSize, width - dx); height = Math.max(minSize, height + dy); break
    case "ne": width = Math.max(minSize, width + dx); y += dy; height = Math.max(minSize, height - dy); break
    case "nw": x += dx; width = Math.max(minSize, width - dx); y += dy; height = Math.max(minSize, height - dy); break
    case "e":  width = Math.max(minSize, width + dx); break
    case "w":  x += dx; width = Math.max(minSize, width - dx); break
    case "s":  height = Math.max(minSize, height + dy); break
    case "n":  y += dy; height = Math.max(minSize, height - dy); break
  }
  return { x: Math.max(0, x), y: Math.max(0, y), width, height }
}

// ─── Main component ───────────────────────────────────────────────────────────

interface CanvasEditorProps {
  /** Page bitmaps for PDF templates, keyed by 1-indexed page number */
  pdfBitmaps: Record<number, ImageBitmap>
}

interface PanDrag {
  startMouseX: number
  startMouseY: number
  startPanX: number
  startPanY: number
}

export function CanvasEditor({ pdfBitmaps }: CanvasEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef<number>(0)
  const bgRef = useRef<HTMLImageElement | null>(null)
  const panDragRef = useRef<PanDrag | null>(null)
  // Kept in sync via useLayoutEffect so the RAF loop always sees the latest bitmaps
  const pdfBitmapsRef = useRef<Record<number, ImageBitmap>>({})
  useLayoutEffect(() => {
    pdfBitmapsRef.current = pdfBitmaps
  }, [pdfBitmaps])

  // Read store state in RAF — avoid subscribing to avoid per-frame re-renders
  const config = useTemplateStore((s) => s.config)
  const templateObjectUrl = useTemplateStore((s) => s.templateObjectUrl)
  const templateType = useTemplateStore((s) => s.config?.templateType)
  const zoom = useEditorStore((s) => s.zoom)
  const activeTool = useEditorStore((s) => s.activeTool)

  // ── Register @font-face for custom fonts so canvas ctx.font can use them ──
  useEffect(() => {
    // Extracted so we can call it both immediately on mount AND on every
    // subsequent store change. Two cases to handle:
    //   1. Reload: IndexedDB hydration often completes before React commits
    //      effects — the subscribe alone would miss those fonts entirely.
    //   2. First load: user uploads a font mid-session — subscribe catches it.
    async function registerFonts(fonts: Record<string, { id: string; format: string; data: ArrayBuffer }>) {
      for (const [id, font] of Object.entries(fonts)) {
        const cssFamily = `custom-${id}`
        if ([...document.fonts].some((f) => f.family === cssFamily)) continue
        const mime =
          font.format === "woff2" ? "font/woff2" :
          font.format === "otf"   ? "font/otf"   : "font/ttf"
        const blob = new Blob([font.data], { type: mime })
        const url = URL.createObjectURL(blob)
        try {
          const face = new FontFace(cssFamily, `url(${url})`)
          await face.load()
          document.fonts.add(face)
        } catch {
          // Malformed font — ignore silently
        } finally {
          URL.revokeObjectURL(url)
        }
      }
    }

    // Immediately register whatever is already in the store at mount time.
    registerFonts(useFontStore.getState().customFonts)

    // Also subscribe so fonts added or hydrated after mount are caught.
    return useFontStore.subscribe((state) => {
      registerFonts(state.customFonts)
    })
  }, [])

  // ── Load background image for image templates ──
  // PDF templates use pdfBitmapsRef directly in the RAF loop.
  // `config` is excluded from deps — updatePlaceholder creates a new config
  // object on every call, so including it would reload the background on
  // every drag event. hasConfig covers the null → non-null transition.
  const hasConfig = !!config
  useEffect(() => {
    if (!hasConfig || templateType === "pdf") {
      if (!hasConfig) bgRef.current = null
      return
    }
    if (templateObjectUrl) {
      const img = new Image()
      img.onload = () => { bgRef.current = img }
      img.src = templateObjectUrl
    }
  }, [templateObjectUrl, templateType, hasConfig])

  // ── ResizeObserver to keep canvas pixel size in sync with container ──
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver((entries) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const entry = entries[0]
      canvas.width = entry.contentRect.width
      canvas.height = entry.contentRect.height
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  // ── RAF render loop ──────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const render = () => {
      const ctx = canvas.getContext("2d")
      if (!ctx) { rafRef.current = requestAnimationFrame(render); return }

      const cw = canvas.width
      const ch = canvas.height
      ctx.clearRect(0, 0, cw, ch)

      const cfg = useTemplateStore.getState().config
      const editorState = useEditorStore.getState()
      const csvHeaders = useCsvStore.getState().data
        ? new Set(useCsvStore.getState().data!.headers)
        : null
      const currentZoom = editorState.zoom

      const isDark = document.documentElement.classList.contains("dark")

      if (!cfg) {
        // Draw empty state hint
        ctx.fillStyle = isDark ? "#1e293b" : "#f3f4f6"
        ctx.fillRect(0, 0, cw, ch)
        ctx.fillStyle = isDark ? "#64748b" : "#9ca3af"
        ctx.font = "14px system-ui"
        ctx.textAlign = "center"
        ctx.fillText("Upload a template to get started", cw / 2, ch / 2)
        rafRef.current = requestAnimationFrame(render)
        return
      }

      const currentPage = editorState.currentPage
      const t = buildTransform(cw, ch, cfg.templateWidth, cfg.templateHeight, currentZoom, editorState.panX, editorState.panY)

      // ── Fill canvas background (area outside the template) ──
      ctx.fillStyle = isDark ? "#111827" : "#f3f4f6"
      ctx.fillRect(0, 0, cw, ch)

      // ── Draw checkerboard background (for transparency) ──
      const cbSize = 12
      const cbA = isDark ? "#1e293b" : "#e5e7eb"
      const cbB = isDark ? "#0f172a" : "#f9fafb"
      for (let row = 0; row * cbSize < t.displayH; row++) {
        for (let col = 0; col * cbSize < t.displayW; col++) {
          ctx.fillStyle = (row + col) % 2 === 0 ? cbA : cbB
          ctx.fillRect(
            t.templateOffsetX + col * cbSize,
            t.templateOffsetY + row * cbSize,
            Math.min(cbSize, t.displayW - col * cbSize),
            Math.min(cbSize, t.displayH - row * cbSize)
          )
        }
      }

      // ── Draw template background ──
      const bg = cfg.templateType === "pdf"
        ? (pdfBitmapsRef.current[currentPage] ?? null)
        : bgRef.current
      if (bg) {
        ctx.drawImage(bg as CanvasImageSource, t.templateOffsetX, t.templateOffsetY, t.displayW, t.displayH)
      }

      // ── Draw placeholders for the current page only ──
      const placeholders = cfg.placeholders.filter((p) => (p.page ?? 1) === currentPage)
      const selectedId = editorState.selectedId

      for (let i = 0; i < placeholders.length; i++) {
        const p = placeholders[i]
        // Determine CSV match status for this placeholder
        const status: "none" | "hit" | "miss" =
          csvHeaders === null ? "none"
          : csvHeaders.has(p.name) ? "hit"
          : "miss"
        const { cx: px, cy: py } = toCanvas(p.x, p.y, t)
        const pw = p.width * t.displayW
        const ph = p.height * t.displayH

        const isSelected = p.id === selectedId

        const activeStroke = isSelected ? PH_STROKE_SEL[status] : PH_STROKE[status]

        ctx.fillStyle = isSelected ? PH_FILL_SEL[status] : PH_FILL[status]
        ctx.fillRect(px, py, pw, ph)

        ctx.strokeStyle = activeStroke
        ctx.lineWidth = isSelected ? 2 : 1
        ctx.setLineDash(isSelected ? [] : [4, 3])
        ctx.strokeRect(px, py, pw, ph)
        ctx.setLineDash([])

        // Label
        ctx.fillStyle = PH_LABEL[status]
        ctx.font = "bold 11px system-ui"
        ctx.textAlign = "left"
        ctx.textBaseline = "top"
        const label = p.name || "(unnamed)"
        ctx.fillText(label, px + 3, py + 3, pw - 6)
        ctx.textBaseline = "alphabetic"

        // Resize handles for selected
        if (isSelected) {
          const handles = getHandlePositions(p, t)
          for (const pos of Object.values(handles)) {
            const hs = HANDLE_SIZE
            ctx.fillStyle = HANDLE_FILL
            ctx.fillRect(pos.cx - hs / 2, pos.cy - hs / 2, hs, hs)
            ctx.strokeStyle = activeStroke
            ctx.lineWidth = 1.5
            ctx.strokeRect(pos.cx - hs / 2, pos.cy - hs / 2, hs, hs)
          }
        }

        // Determine preview text for this placeholder:
        //  • CSV loaded → use the first row's value for this placeholder's name
        //  • No CSV, placeholder is selected → fall back to the manual previewText
        const firstRow = useCsvStore.getState().data?.rows[0] ?? null
        const displayText = firstRow
          ? (firstRow[p.name] ?? "")
          : (isSelected ? editorState.previewText : "")

        if (displayText) {
          const layout = computeTextLayout(ctx, {
            text: displayText,
            boxWidth: pw,
            boxHeight: ph,
            fontSize: p.fontSize,
            lineSpacing: p.lineSpacing,
            autoFit: p.autoFit,
            bold: p.fontWeight === "bold",
            italic: p.fontStyle === "italic",
            fontFamily: p.fontFamily,
          })

          ctx.fillStyle = p.fontColor
          ctx.textBaseline = "top"

          const lineH = layout.effectiveFontSize * p.lineSpacing
          // visibleH = pixel height from top of first character to bottom of last
          // character (no trailing line-spacing gap after the last line).
          const visibleH =
            (layout.lines.length - 1) * lineH + layout.effectiveFontSize

          let startY: number
          if (p.verticalAlign === "top") {
            startY = py
          } else if (p.verticalAlign === "bottom") {
            startY = py + ph - visibleH
          } else {
            startY = py + (ph - visibleH) / 2
          }

          for (let li = 0; li < layout.lines.length; li++) {
            const line = layout.lines[li]
            const lw = ctx.measureText(line).width

            let lineX: number
            if (p.textAlign === "left") {
              lineX = px
            } else if (p.textAlign === "right") {
              lineX = px + pw - lw
            } else {
              lineX = px + (pw - lw) / 2
            }

            ctx.fillText(line, lineX, startY + li * lineH)
          }

          ctx.textBaseline = "alphabetic"
        }
      }

      // ── Drawing preview ──
      const drawingRect = editorState.drawingRect
      if (drawingRect && editorState.mode === "drawing") {
        const { cx: dx, cy: dy } = toCanvas(drawingRect.x, drawingRect.y, t)
        const dw = drawingRect.w * t.displayW
        const dh = drawingRect.h * t.displayH
        ctx.fillStyle = DRAWING_FILL
        ctx.fillRect(dx, dy, dw, dh)
        ctx.strokeStyle = DRAWING_STROKE
        ctx.lineWidth = 2
        ctx.setLineDash([6, 3])
        ctx.strokeRect(dx, dy, dw, dh)
        ctx.setLineDash([])
      }

      rafRef.current = requestAnimationFrame(render)
    }

    rafRef.current = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafRef.current)
  }, []) // empty deps — always reads latest state via getState()

  // ── Mouse event handlers ─────────────────────────────────────────────────

  const getMousePos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return { mx: e.clientX - rect.left, my: e.clientY - rect.top }
  }

  const getTransform = () => {
    const canvas = canvasRef.current
    const cfg = useTemplateStore.getState().config
    const { zoom: currentZoom, panX, panY } = useEditorStore.getState()
    if (!canvas || !cfg) return null
    return buildTransform(canvas.width, canvas.height, cfg.templateWidth, cfg.templateHeight, currentZoom, panX, panY)
  }

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    const { mx, my } = getMousePos(e)

    const editorState = useEditorStore.getState()

    // ── Pan tool ──────────────────────────────────────────────────────────────
    if (editorState.activeTool === "pan") {
      panDragRef.current = {
        startMouseX: mx,
        startMouseY: my,
        startPanX: editorState.panX,
        startPanY: editorState.panY,
      }
      canvasRef.current!.style.cursor = "grabbing"
      return
    }

    // ── Placeholder tool ──────────────────────────────────────────────────────
    const t = getTransform()
    if (!t) return

    const { config: cfg } = useTemplateStore.getState()
    const { selectedId } = editorState
    if (!cfg) return

    const placeholders = cfg.placeholders.filter((p) => (p.page ?? 1) === editorState.currentPage)

    // 1. Check handles of currently selected placeholder
    if (selectedId) {
      const selected = placeholders.find((p) => p.id === selectedId)
      if (selected) {
        const handle = hitTestHandle(mx, my, selected, t)
        if (handle) {
          const { normX, normY } = toNorm(mx, my, t)
          useEditorStore.getState().startResize(
            handle,
            { x: selected.x, y: selected.y, width: selected.width, height: selected.height },
            normX, normY
          )
          canvasRef.current!.style.cursor = HANDLE_CURSORS[handle]
          return
        }
        // Body drag
        if (hitTestPlaceholder(mx, my, selected, t)) {
          const { normX, normY } = toNorm(mx, my, t)
          useEditorStore.getState().startDrag(
            normX - selected.x,
            normY - selected.y,
            normX, normY
          )
          canvasRef.current!.style.cursor = "move"
          return
        }
      }
    }

    // 2. Hit test all other placeholders (last on top)
    for (let i = placeholders.length - 1; i >= 0; i--) {
      const p = placeholders[i]
      if (hitTestPlaceholder(mx, my, p, t)) {
        useEditorStore.getState().select(p.id)
        const { normX, normY } = toNorm(mx, my, t)
        useEditorStore.getState().startDrag(
          normX - p.x,
          normY - p.y,
          normX, normY
        )
        canvasRef.current!.style.cursor = "move"
        return
      }
    }

    // 3. Start drawing a new placeholder
    useEditorStore.getState().select(null)
    const { normX, normY } = toNorm(mx, my, t)
    const clampedX = Math.max(0, Math.min(1, normX))
    const clampedY = Math.max(0, Math.min(1, normY))
    useEditorStore.getState().startDrawing(clampedX, clampedY)
    canvasRef.current!.style.cursor = "crosshair"
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { mx, my } = getMousePos(e)

    // ── Pan drag ──────────────────────────────────────────────────────────────
    if (panDragRef.current) {
      const drag = panDragRef.current
      useEditorStore.getState().setPan(
        drag.startPanX + (mx - drag.startMouseX),
        drag.startPanY + (my - drag.startMouseY)
      )
      return
    }

    // Hover cursor for pan tool (no drag active)
    if (useEditorStore.getState().activeTool === "pan") {
      canvasRef.current!.style.cursor = "grab"
      return
    }

    // ── Placeholder tool ──────────────────────────────────────────────────────
    const t = getTransform()
    if (!t) return

    const state = useEditorStore.getState()
    const { mode, selectedId, dragOffset, resizeHandle, resizeOrigin, interactionStart } = state
    const cfg = useTemplateStore.getState().config

    if (mode === "drawing") {
      const { normX, normY } = toNorm(mx, my, t)
      const clampedX = Math.max(0, Math.min(1, normX))
      const clampedY = Math.max(0, Math.min(1, normY))
      state.updateDrawing(clampedX, clampedY)
      return
    }

    if (mode === "dragging" && selectedId && dragOffset && interactionStart) {
      const { normX, normY } = toNorm(mx, my, t)
      const selected = cfg?.placeholders.find((p) => p.id === selectedId && (p.page ?? 1) === state.currentPage)
      if (selected) {
        const newX = Math.max(0, Math.min(1 - selected.width, normX - dragOffset.x))
        const newY = Math.max(0, Math.min(1 - selected.height, normY - dragOffset.y))
        useTemplateStore.getState().updatePlaceholder(selectedId, { x: newX, y: newY })
      }
      return
    }

    if (mode === "resizing" && selectedId && resizeHandle && resizeOrigin && interactionStart) {
      const { normX, normY } = toNorm(mx, my, t)
      const dx = normX - interactionStart.normX
      const dy = normY - interactionStart.normY
      const newBounds = applyResize(resizeHandle, resizeOrigin, dx, dy)
      useTemplateStore.getState().updatePlaceholder(selectedId, newBounds)
      return
    }

    // Hover cursor for placeholder tool
    const currentPagePlaceholders = cfg?.placeholders.filter((p) => (p.page ?? 1) === state.currentPage) ?? []
    if (cfg && selectedId) {
      const selected = currentPagePlaceholders.find((p) => p.id === selectedId)
      if (selected) {
        const handle = hitTestHandle(mx, my, selected, t)
        if (handle) {
          canvasRef.current!.style.cursor = HANDLE_CURSORS[handle]
          return
        }
        if (hitTestPlaceholder(mx, my, selected, t)) {
          canvasRef.current!.style.cursor = "move"
          return
        }
      }
    }

    if (cfg) {
      for (let i = currentPagePlaceholders.length - 1; i >= 0; i--) {
        if (hitTestPlaceholder(mx, my, currentPagePlaceholders[i], t)) {
          canvasRef.current!.style.cursor = "pointer"
          return
        }
      }
    }

    canvasRef.current!.style.cursor = cfg ? "crosshair" : "default"
  }

  const handleMouseUp = () => {
    // End pan drag
    if (panDragRef.current) {
      panDragRef.current = null
      canvasRef.current!.style.cursor = "grab"
      return
    }

    const state = useEditorStore.getState()
    const { mode } = state

    if (mode === "drawing") {
      const t = getTransform()
      if (!t) { state.endInteraction(); return }

      const rect = state.finishDrawing()
      if (rect) {
        // Clamp to template bounds
        const x = Math.max(0, Math.min(1, rect.x))
        const y = Math.max(0, Math.min(1, rect.y))
        const width = Math.min(1 - x, rect.w)
        const height = Math.min(1 - y, rect.h)

        const newPlaceholder: Placeholder = {
          id: crypto.randomUUID(),
          name: `field_${Date.now().toString(36)}`,
          x, y, width, height,
          fontFamily: "Arial",
          fontSize: 24,
          fontColor: "#1a1a1a",
          fontWeight: "normal",
          fontStyle: "normal",
          textAlign: "center",
          verticalAlign: "middle",
          lineSpacing: 1.2,
          autoFit: true,
          page: useEditorStore.getState().currentPage,
        }
        useTemplateStore.getState().addPlaceholder(newPlaceholder)
        useEditorStore.getState().select(newPlaceholder.id)
      }
      canvasRef.current!.style.cursor = "crosshair"
      return
    }

    if (mode === "dragging" || mode === "resizing") {
      state.endInteraction()
      canvasRef.current!.style.cursor = "default"
    }
  }

  const handleMouseLeave = () => {
    if (panDragRef.current) {
      panDragRef.current = null
      return
    }

    const state = useEditorStore.getState()
    if (state.mode === "drawing") {
      const rect = state.finishDrawing()
      if (rect) {
        const newPh: Placeholder = {
          id: crypto.randomUUID(),
          name: `field_${Date.now().toString(36)}`,
          x: Math.max(0, rect.x), y: Math.max(0, rect.y),
          width: Math.min(1, rect.w), height: Math.min(1, rect.h),
          fontFamily: "Arial", fontSize: 24, fontColor: "#1a1a1a",
          fontWeight: "normal", fontStyle: "normal",
          textAlign: "center", verticalAlign: "middle",
          lineSpacing: 1.2, autoFit: true,
          page: useEditorStore.getState().currentPage,
        }
        useTemplateStore.getState().addPlaceholder(newPh)
        useEditorStore.getState().select(newPh.id)
      }
    } else {
      state.endInteraction()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      const { selectedId } = useEditorStore.getState()
      if (selectedId) {
        useTemplateStore.getState().deletePlaceholder(selectedId)
        useEditorStore.getState().select(null)
      }
    }
    // Zoom shortcuts
    if (e.key === "=" || e.key === "+") {
      useEditorStore.getState().setZoom(useEditorStore.getState().zoom * 1.2)
    }
    if (e.key === "-") {
      useEditorStore.getState().setZoom(useEditorStore.getState().zoom / 1.2)
    }
    if (e.key === "0") {
      useEditorStore.getState().setZoom(1)
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const isPan = useEditorStore.getState().activeTool === "pan"
    if (isPan || e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY > 0 ? 0.9 : 1.1
      useEditorStore.getState().setZoom(useEditorStore.getState().zoom * delta)
    }
  }

  return (
    <div ref={containerRef} className="relative w-full h-full bg-gray-100 dark:bg-gray-900 overflow-hidden">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
        className="absolute inset-0 w-full h-full focus:outline-none"
        style={{ cursor: activeTool === "pan" ? "grab" : (config ? "crosshair" : "default") }}
      />

      {/* Zoom indicator */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1 bg-white/80 backdrop-blur-sm rounded-full px-2 py-1 text-xs text-gray-600 select-none pointer-events-none">
        {Math.round(zoom * 100)}%
      </div>
    </div>
  )
}
