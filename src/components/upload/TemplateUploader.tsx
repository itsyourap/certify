"use client"

import { useRef, useState } from "react"
import type { TemplateConfig } from "@certify/types"
import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useEditorStore } from "@certify/lib/store/editorStore"
import { Button } from "@certify/components/ui/Button"

interface TemplateUploaderProps {
  onPreviewReady?: (bitmap: ImageBitmap | null, pageCount: number) => void
}

async function getImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("Failed to load image"))
    }
    img.src = url
  })
}

async function renderPdfFirstPage(file: File): Promise<{
  width: number
  height: number
  bitmap: ImageBitmap
  pageCount: number
}> {
  const pdfjsLib = await import("pdfjs-dist")
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.mjs",
    import.meta.url
  ).href

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const pageCount = pdf.numPages
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 1 })

  const scale = 2
  const scaledViewport = page.getViewport({ scale })
  const canvas = document.createElement("canvas")
  canvas.width = scaledViewport.width
  canvas.height = scaledViewport.height

  await page.render({ canvas, viewport: scaledViewport }).promise

  const bitmap = await createImageBitmap(canvas)
  return { width: viewport.width, height: viewport.height, bitmap, pageCount }
}

export function TemplateUploader({ onPreviewReady }: TemplateUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const processFile = async (file: File) => {
    setLoading(true)
    setError(null)
    try {
      const ext = file.name.split(".").pop()?.toLowerCase()
      let templateWidth: number
      let templateHeight: number
      let templateType: "image" | "pdf"
      let bitmap: ImageBitmap | null = null

      let pdfPageCount = 1
      if (ext === "pdf") {
        templateType = "pdf"
        const result = await renderPdfFirstPage(file)
        templateWidth = result.width
        templateHeight = result.height
        bitmap = result.bitmap
        pdfPageCount = result.pageCount
      } else if (["png", "jpg", "jpeg"].includes(ext ?? "")) {
        templateType = "image"
        const dims = await getImageDimensions(file)
        templateWidth = dims.width
        templateHeight = dims.height
      } else {
        throw new Error("Unsupported file type. Please upload PNG, JPG, or PDF.")
      }

      const config: TemplateConfig = {
        id: crypto.randomUUID(),
        name: file.name.replace(/\.[^.]+$/, ""),
        templateType,
        templateWidth,
        templateHeight,
        pageCount: pdfPageCount,
        placeholders: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      useTemplateStore.getState().setTemplate(config, file)
      useEditorStore.getState().reset()
      onPreviewReady?.(bitmap, pdfPageCount)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load template")
    } finally {
      setLoading(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
    e.target.value = ""
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) processFile(file)
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={[
          "rounded-lg border-2 border-dashed p-4 text-center transition-colors",
          isDragging
            ? "border-blue-400 bg-blue-50 dark:bg-blue-950"
            : "border-gray-300 dark:border-gray-600",
        ].join(" ")}
      >
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">
          Drop PNG, JPG or PDF here
        </p>
        <Button
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={() => fileInputRef.current?.click()}
        >
          {loading ? "Loading…" : "Browse"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.jpg,.jpeg,.pdf"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}
