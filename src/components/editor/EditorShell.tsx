"use client"

import { useState } from "react"
import { CanvasEditor } from "./CanvasEditor"
import { PropertyPanel } from "./PropertyPanel"
import { Toolbar } from "./Toolbar"
import { TemplateUploader } from "@certify/components/upload/TemplateUploader"
import { CsvUploader } from "@certify/components/upload/CsvUploader"
import { GenerationDialog } from "@certify/components/generation/GenerationDialog"
import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useCsvStore } from "@certify/lib/store/csvStore"
import { Button } from "@certify/components/ui/Button"

type ModalState = "none" | "template" | "csv" | "generate"

export function EditorShell() {
  const [modal, setModal] = useState<ModalState>("none")
  const [pdfBitmap, setPdfBitmap] = useState<ImageBitmap | null>(null)

  const config = useTemplateStore((s) => s.config)
  const csvData = useCsvStore((s) => s.data)

  const handlePreviewReady = (bitmap: ImageBitmap | null) => {
    setPdfBitmap(bitmap)
    setModal("none")
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100 overflow-hidden dark:bg-gray-900">
      {/* Toolbar */}
      <Toolbar
        onUploadTemplate={() => setModal("template")}
        onUploadCsv={() => setModal("csv")}
        onGenerate={() => setModal("generate")}
      />

      {/* Main content area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Canvas */}
        <div className="flex-1 overflow-hidden">
          <CanvasEditor pdfBitmap={pdfBitmap} />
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
          <span className="text-gray-400 dark:text-gray-600">·</span>
          <span>{config.placeholders.length} placeholder{config.placeholders.length !== 1 ? "s" : ""}</span>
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
    </div>
  )
}
