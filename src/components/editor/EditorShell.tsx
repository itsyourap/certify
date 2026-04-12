"use client"

import { useState } from "react"
import { CanvasEditor } from "./CanvasEditor"
import { PropertyPanel } from "./PropertyPanel"
import { Toolbar } from "./Toolbar"
import { TemplateUploader } from "@certify/components/upload/TemplateUploader"
import { CsvUploader } from "@certify/components/upload/CsvUploader"
import { FontUploader } from "@certify/components/upload/FontUploader"
import { GenerationDialog } from "@certify/components/generation/GenerationDialog"
import { HowToUseDialog } from "@certify/components/help/HowToUseDialog"
import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useCsvStore } from "@certify/lib/store/csvStore"
import { useEditorStore } from "@certify/lib/store/editorStore"
import { Button } from "@certify/components/ui/Button"
import type { TemplateConfig } from "@certify/types"

type ModalState = "none" | "template" | "csv" | "fonts" | "generate" | "help"

export function EditorShell() {
  const [modal, setModal] = useState<ModalState>("none")
  const [pdfBitmaps, setPdfBitmaps] = useState<Record<number, ImageBitmap>>({})
  const [pdfPageCount, setPdfPageCount] = useState(0)
  const [loadingPage, setLoadingPage] = useState<number | null>(null)

  const config = useTemplateStore((s) => s.config)
  const csvData = useCsvStore((s) => s.data)
  const currentPage = useEditorStore((s) => s.currentPage)

  const handlePreviewReady = (bitmap: ImageBitmap | null, pageCount: number) => {
    setPdfBitmaps(bitmap ? { 1: bitmap } : {})
    setPdfPageCount(pageCount)
    setModal("none")
  }

  const loadPdfPage = async (pageNum: number) => {
    if (pdfBitmaps[pageNum] || loadingPage === pageNum) return
    const templateFile = useTemplateStore.getState().templateFile
    if (!templateFile) return

    setLoadingPage(pageNum)
    try {
      const pdfjsLib = await import("pdfjs-dist")
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.mjs",
        import.meta.url
      ).href

      const arrayBuffer = await templateFile.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const page = await pdf.getPage(pageNum)
      const scale = 2
      const scaledViewport = page.getViewport({ scale })

      const canvas = document.createElement("canvas")
      canvas.width = scaledViewport.width
      canvas.height = scaledViewport.height
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await page.render({ canvas, viewport: scaledViewport } as any).promise

      const bitmap = await createImageBitmap(canvas)
      setPdfBitmaps((prev) => ({ ...prev, [pageNum]: bitmap }))
    } finally {
      setLoadingPage(null)
    }
  }

  /** Called when Load JSON restores a saved template. Handles image and PDF cases. */
  const handleRestoreTemplate = async (config: TemplateConfig, file?: File) => {
    useEditorStore.getState().reset()

    if (!file) {
      // No embedded template — just restore the config (canvas will be empty)
      useTemplateStore.getState().loadConfig(config)
      return
    }

    if (config.templateType === "pdf") {
      useTemplateStore.getState().setTemplate(config, file)
      const pageCount = config.pageCount ?? 1
      setPdfPageCount(pageCount)
      setPdfBitmaps({})

      // Render page 1 so the canvas is not blank
      try {
        const pdfjsLib = await import("pdfjs-dist")
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.mjs",
          import.meta.url
        ).href

        const arrayBuffer = await file.arrayBuffer()
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        const page = await pdf.getPage(1)
        const viewport = page.getViewport({ scale: 2 })
        const canvas = document.createElement("canvas")
        canvas.width = viewport.width
        canvas.height = viewport.height
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await page.render({ canvas, viewport } as any).promise
        const bitmap = await createImageBitmap(canvas)
        setPdfBitmaps({ 1: bitmap })
      } catch {
        // Non-fatal — PDF will render as blank until the user navigates pages
      }
    } else {
      useTemplateStore.getState().setTemplate(config, file)
      setPdfBitmaps({})
      setPdfPageCount(0)
    }
  }

  const goToPage = (pageNum: number) => {
    if (pageNum < 1 || pageNum > pdfPageCount) return
    useEditorStore.getState().setCurrentPage(pageNum)
    if (!pdfBitmaps[pageNum]) {
      loadPdfPage(pageNum)
    }
  }

  const isPdfMultiPage = config?.templateType === "pdf" && pdfPageCount > 1

  return (
    <div className="flex flex-col h-screen bg-gray-100 overflow-hidden dark:bg-gray-900">
      {/* Toolbar */}
      <Toolbar
        onUploadTemplate={() => setModal("template")}
        onUploadCsv={() => setModal("csv")}
        onManageFonts={() => setModal("fonts")}
        onGenerate={() => setModal("generate")}
        onHowToUse={() => setModal("help")}
        onRestoreTemplate={handleRestoreTemplate}
      />

      {/* Main content area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Canvas + page nav */}
        <div className="flex-1 overflow-hidden relative">
          <CanvasEditor pdfBitmaps={pdfBitmaps} />

          {/* Page navigation overlay — only for multi-page PDFs */}
          {isPdfMultiPage && (
            <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-full px-2.5 py-1.5 shadow-lg border border-gray-200 dark:border-gray-700 select-none">
              <button
                onClick={() => goToPage(currentPage - 1)}
                disabled={currentPage <= 1}
                className="w-6 h-6 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                aria-label="Previous page"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              <span className="px-1.5 min-w-[5.5rem] text-center text-xs font-medium text-gray-700 dark:text-gray-200">
                {loadingPage !== null
                  ? `Loading p${loadingPage}…`
                  : `Page ${currentPage} / ${pdfPageCount}`}
              </span>

              <button
                onClick={() => goToPage(currentPage + 1)}
                disabled={currentPage >= pdfPageCount}
                className="w-6 h-6 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                aria-label="Next page"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Property panel */}
        <div className="w-72 shrink-0 overflow-y-auto">
          <PropertyPanel />
        </div>
      </div>

      {/* Placeholder summary bar */}
      {config && (
        <div className="flex items-center gap-3 px-4 py-1.5 bg-white border-t border-gray-200 text-xs text-gray-500 shrink-0 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400">
          <span className="font-medium text-gray-700 dark:text-gray-200">{config.name}</span>
          <span className="text-gray-400 dark:text-gray-600">·</span>
          <span>{config.templateWidth} × {config.templateHeight}px</span>
          {isPdfMultiPage && (
            <>
              <span className="text-gray-400 dark:text-gray-600">·</span>
              <span>{pdfPageCount} pages</span>
            </>
          )}
          <span className="text-gray-400 dark:text-gray-600">·</span>
          <span>
            {config.placeholders.filter((p) => (p.page ?? 1) === currentPage).length} placeholder
            {config.placeholders.filter((p) => (p.page ?? 1) === currentPage).length !== 1 ? "s" : ""} on page {currentPage}
          </span>
          {csvData && (
            <>
              <span className="text-gray-400 dark:text-gray-600">·</span>
              <span className="text-green-600 font-medium dark:text-green-400">{csvData.rows.length} rows loaded</span>
            </>
          )}
          <div className="flex-1" />
          <span className="text-gray-400 text-[10px] dark:text-gray-600">Draw on canvas to add placeholders · Delete key to remove</span>
        </div>
      )}

      {/* Font manager modal */}
      {modal === "fonts" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setModal("none")}
          />
          <div className="relative z-10 w-full max-w-sm mx-4 bg-white rounded-xl shadow-xl p-5 dark:bg-gray-800">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Custom Fonts</h2>
              <button
                onClick={() => setModal("none")}
                className="text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
              >
                ✕
              </button>
            </div>
            <FontUploader onClose={() => setModal("none")} />
          </div>
        </div>
      )}

      {/* Template upload modal */}
      {modal === "template" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setModal("none")}
          />
          <div className="relative z-10 w-full max-w-sm mx-4 bg-white rounded-xl shadow-xl p-5 dark:bg-gray-800">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Upload Template</h2>
              <button
                onClick={() => setModal("none")}
                className="text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
              >
                ✕
              </button>
            </div>
            <TemplateUploader onPreviewReady={handlePreviewReady} />
            {config && (
              <p className="mt-3 text-xs text-amber-600 dark:text-amber-400">
                ⚠ Uploading a new template will clear all current placeholders.
              </p>
            )}
          </div>
        </div>
      )}

      {/* CSV upload modal */}
      {modal === "csv" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setModal("none")}
          />
          <div className="relative z-10 w-full max-w-sm mx-4 bg-white rounded-xl shadow-xl p-5 dark:bg-gray-800">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Upload CSV</h2>
              <button
                onClick={() => setModal("none")}
                className="text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300"
              >
                ✕
              </button>
            </div>
            <CsvUploader />
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              First row must contain column headers that match your placeholder names.
            </p>
            {csvData && (
              <Button
                onClick={() => setModal("none")}
                variant="primary"
                size="sm"
                className="mt-3 w-full"
              >
                Done
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Generation dialog */}
      <GenerationDialog
        open={modal === "generate"}
        onClose={() => setModal("none")}
      />

      {/* How to use dialog */}
      <HowToUseDialog
        open={modal === "help"}
        onClose={() => setModal("none")}
      />
    </div>
  )
}
