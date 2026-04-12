"use client"

import { useRef, useState } from "react"
import type { TemplateConfig } from "@certify/types"
import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useEditorStore } from "@certify/lib/store/editorStore"
import { Button } from "@certify/components/ui/Button"

interface TemplateUploaderProps {
  onPreviewReady?: (bitmap: ImageBitmap | null) => void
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
}> {
  // Lazy-load pdfjs-dist — keeps it out of the initial bundle
  const pdfjsLib = await import("pdfjs-dist")
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.mjs",
    import.meta.url
  ).href

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 1 })

  // Render at 2× for sharpness using a regular HTMLCanvasElement (pdfjs-dist v5 requires it)
  const scale = 2
  const scaledViewport = page.getViewport({ scale })
  const canvas = document.createElement("canvas")
  canvas.width = scaledViewport.width
  canvas.height = scaledViewport.height

  await page.render({
    canvas,
    viewport: scaledViewport,
  }).promise

  const bitmap = await createImageBitmap(canvas)
  return { width: viewport.width, height: viewport.height, bitmap }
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

      if (ext === "pdf") {
        templateType = "pdf"
        const result = await renderPdfFirstPage(file)
        templateWidth = result.width
        templateHeight = result.height
        bitmap = result.bitmap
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
        placeholders: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      useTemplateStore.getState().setTemplate(config, file)
      useEditorStore.getState().reset()
      onPreviewReady?.(bitmap)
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
          isDragging ? "border-blue-400 bg-blue-50" : "border-gray-300",
        ].join(" ")}
      >
        <p className="text-sm text-gray-500 mb-2">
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
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}
