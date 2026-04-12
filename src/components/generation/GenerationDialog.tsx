"use client"

import { useRef, useState, useEffect } from "react"
import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useCsvStore } from "@certify/lib/store/csvStore"
import { getFontPath, BOLD_FONT_PATH } from "@certify/lib/rendering/fontMap"
import { useFontStore } from "@certify/lib/store/fontStore"
import { Button } from "@certify/components/ui/Button"
import type { OutputFormat, WorkerOutboundMessage } from "@certify/types"

type Phase = "idle" | "warning" | "generating" | "complete" | "error"

interface GenerationDialogProps {
  open: boolean
  onClose: () => void
}

export function GenerationDialog({ open, onClose }: GenerationDialogProps) {
  const [phase, setPhase] = useState<Phase>("idle")
  const [format, setFormat] = useState<OutputFormat>("png")
  const [progress, setProgress] = useState({ current: 0, total: 0 })
  const [errorMsg, setErrorMsg] = useState("")
  const [zipData, setZipData] = useState<ArrayBuffer | null>(null)
  const [missingPlaceholders, setMissingPlaceholders] = useState<string[]>([])

  const workerRef = useRef<Worker | null>(null)

  const isPdfAvailable = useTemplateStore.getState().config?.templateType === "pdf"

  // Reset to PNG if the template is an image (PDF not supported for image templates)
  useEffect(() => {
    if (open && !isPdfAvailable) {
      setFormat("png")
    }
  }, [open, isPdfAvailable])

  const handleClose = () => {
    workerRef.current?.terminate()
    workerRef.current = null
    setPhase("idle")
    setProgress({ current: 0, total: 0 })
    setZipData(null)
    setErrorMsg("")
    setMissingPlaceholders([])
    onClose()
  }

  /** Called by the "Start Generation" button — validates CSV headers first. */
  const handleStartClick = () => {
    const config = useTemplateStore.getState().config
    const csvData = useCsvStore.getState().data
    if (!config || !csvData) return

    const csvHeaders = new Set(csvData.headers)
    const missing = config.placeholders
      .map((p) => p.name)
      .filter((name) => !csvHeaders.has(name))

    if (missing.length > 0) {
      setMissingPlaceholders(missing)
      setPhase("warning")
    } else {
      runGeneration()
    }
  }

  /** Kicks off the actual worker-based generation. */
  const runGeneration = async () => {
    const config = useTemplateStore.getState().config
    const templateFile = useTemplateStore.getState().templateFile
    const csvData = useCsvStore.getState().data

    if (!config || !templateFile || !csvData || csvData.rows.length === 0) return

    setPhase("generating")
    setProgress({ current: 0, total: csvData.rows.length })

    try {
      const uniqueFamilies = [...new Set(config.placeholders.map((p) => p.fontFamily))]
      const fonts: Record<string, ArrayBuffer> = {}

      // Fetch system font files
      const fontPaths = new Set<string>()
      for (const family of uniqueFamilies) {
        if (!family.startsWith("custom:")) fontPaths.add(getFontPath(family))
      }
      fontPaths.add(BOLD_FONT_PATH)

      let fontIndex = 0
      for (const path of fontPaths) {
        try {
          const resp = await fetch(path)
          if (resp.ok) {
            fonts[`font_${fontIndex++}`] = await resp.arrayBuffer()
          }
        } catch {
          // Skip fonts that fail to load
        }
      }

      // Collect custom font buffers (keyed by font ID without "custom:" prefix)
      const storeCustomFonts = useFontStore.getState().customFonts
      const customFonts: Record<string, ArrayBuffer> = {}
      for (const family of uniqueFamilies) {
        if (!family.startsWith("custom:")) continue
        const id = family.slice(7)
        const fontDef = storeCustomFonts[id]
        if (fontDef) customFonts[id] = fontDef.data
      }

      const templateImageData = await templateFile.arrayBuffer()

      // For PDF templates with PNG output, pre-render each page to PNG bytes
      // so CanvasKit (which can't decode PDF) has raster images to work with.
      let pageImageBuffers: Record<number, ArrayBuffer> | undefined

      if (config.templateType === "pdf" && format === "png") {
        const pageCount = config.pageCount ?? 1
        const pdfjsLib = await import("pdfjs-dist")
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.mjs",
          import.meta.url
        ).href

        // Use a fresh read so templateImageData is not consumed before transfer
        const pdfBuffer = await templateFile.arrayBuffer()
        const pdf = await pdfjsLib.getDocument({ data: pdfBuffer }).promise

        pageImageBuffers = {}
        for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
          const page = await pdf.getPage(pageNum)
          const viewport = page.getViewport({ scale: 2 })
          const canvas = document.createElement("canvas")
          canvas.width = viewport.width
          canvas.height = viewport.height
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          await page.render({ canvas, viewport } as any).promise
          const blob = await new Promise<Blob>((resolve) =>
            canvas.toBlob((b) => resolve(b!), "image/png")
          )
          pageImageBuffers[pageNum] = await blob.arrayBuffer()
        }
      }

      const worker = new Worker(
        new URL("@certify/workers/generateWorker.ts", import.meta.url)
      )
      workerRef.current = worker

      worker.onmessage = (e: MessageEvent<WorkerOutboundMessage>) => {
        const msg = e.data
        if (msg.type === "progress") {
          setProgress({ current: msg.current, total: msg.total })
        } else if (msg.type === "complete") {
          setZipData(msg.zipData)
          setPhase("complete")
          worker.terminate()
          workerRef.current = null
        } else if (msg.type === "error") {
          setErrorMsg(msg.message)
          setPhase("error")
          worker.terminate()
          workerRef.current = null
        }
      }

      worker.onerror = (e) => {
        setErrorMsg(e.message || "Worker crashed")
        setPhase("error")
        worker.terminate()
        workerRef.current = null
      }

      const transferables: Transferable[] = [templateImageData]
      if (pageImageBuffers) {
        for (const buf of Object.values(pageImageBuffers)) {
          transferables.push(buf)
        }
      }

      worker.postMessage(
        {
          type: "generate",
          templateConfig: config,
          templateImageData,
          csvRows: csvData.rows,
          outputFormat: format,
          fonts,
          customFonts,
          pageImageBuffers,
        },
        transferables
      )
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start generation")
      setPhase("error")
    }
  }

  const downloadZip = () => {
    if (!zipData) return
    const blob = new Blob([zipData], { type: "application/zip" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "certificates.zip"
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={phase === "generating" ? undefined : handleClose}
      />

      {/* Dialog */}
      <div className="relative z-10 w-full max-w-md mx-4 bg-white rounded-xl shadow-2xl overflow-hidden dark:bg-gray-800">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">
            Generate Certificates
          </h2>
          {phase !== "generating" && (
            <button
              onClick={handleClose}
              className="text-gray-400 hover:text-gray-600 transition-colors dark:text-gray-500 dark:hover:text-gray-300"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <div className="px-5 py-5 space-y-4">
          {/* IDLE phase */}
          {phase === "idle" && (
            <>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                  {(() => {
                    const rows = useCsvStore.getState().data?.rows.length ?? 0
                    const phs = useTemplateStore.getState().config?.placeholders.length ?? 0
                    return `${rows} certificate${rows !== 1 ? "s" : ""} · ${phs} placeholder${phs !== 1 ? "s" : ""}`
                  })()}
                </p>
              </div>

              {/* Format selection */}
              <fieldset>
                <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 dark:text-gray-400">
                  Output format
                </legend>
                <div className="flex gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="format"
                      value="png"
                      checked={format === "png"}
                      onChange={() => setFormat("png")}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm font-medium text-gray-700 uppercase dark:text-gray-300">PNG</span>
                  </label>
                  {isPdfAvailable && (
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="format"
                        value="pdf"
                        checked={format === "pdf"}
                        onChange={() => setFormat("pdf")}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm font-medium text-gray-700 uppercase dark:text-gray-300">PDF</span>
                    </label>
                  )}
                </div>
                {!isPdfAvailable && (
                  <p className="text-xs text-gray-400 mt-1.5 dark:text-gray-500">
                    PDF output requires a PDF template. Image templates only support PNG output.
                  </p>
                )}
              </fieldset>

              {format === "png" && (
                <p className="text-xs text-gray-400 bg-gray-50 rounded-md px-3 py-2 dark:bg-gray-700 dark:text-gray-400">
                  Images are generated at the original template resolution using Skia WASM (CanvasKit).
                </p>
              )}
              {format === "pdf" && isPdfAvailable && (
                <p className="text-xs text-gray-400 bg-gray-50 rounded-md px-3 py-2 dark:bg-gray-700 dark:text-gray-400">
                  Text is embedded directly into a copy of the template PDF using pdf-lib.
                </p>
              )}

              <Button variant="primary" className="w-full" onClick={handleStartClick}>
                Start Generation
              </Button>
            </>
          )}

          {/* WARNING phase — missing CSV columns */}
          {phase === "warning" && (
            <>
              <div className="flex flex-col items-center gap-3 py-1">
                <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-950 flex items-center justify-center shrink-0">
                  <svg className="w-6 h-6 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                  </svg>
                </div>
                <div className="text-center">
                  <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-1">
                    Missing CSV columns
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    The following placeholder{missingPlaceholders.length !== 1 ? "s are" : " is"} not found as a column header in the CSV.
                    Those fields will be left blank.
                  </p>
                </div>
              </div>

              <ul className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 divide-y divide-amber-100 dark:divide-amber-900 max-h-40 overflow-y-auto">
                {missingPlaceholders.map((name) => (
                  <li key={name} className="flex items-center gap-2 px-3 py-2">
                    <svg className="w-3.5 h-3.5 text-amber-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    <code className="text-xs font-mono text-amber-800 dark:text-amber-300">{name}</code>
                  </li>
                ))}
              </ul>

              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setPhase("idle")}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={runGeneration}
                >
                  Continue anyway
                </Button>
              </div>
            </>
          )}

          {/* GENERATING phase */}
          {phase === "generating" && (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-700 dark:text-gray-300">Generating…</span>
                  <span className="font-mono text-gray-900 dark:text-gray-100">
                    {progress.current} / {progress.total}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="relative h-3 bg-gray-100 rounded-full overflow-hidden dark:bg-gray-700">
                  <div
                    className="absolute inset-y-0 left-0 bg-blue-500 rounded-full transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">{pct}% complete</p>
              </div>

              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  workerRef.current?.terminate()
                  workerRef.current = null
                  setPhase("idle")
                  setProgress({ current: 0, total: 0 })
                }}
              >
                Cancel
              </Button>
            </>
          )}

          {/* COMPLETE phase */}
          {phase === "complete" && (
            <>
              <div className="flex flex-col items-center gap-3 py-2">
                <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-950 flex items-center justify-center">
                  <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                  {progress.total} certificate{progress.total !== 1 ? "s" : ""} ready
                </p>
              </div>

              <Button variant="primary" className="w-full" onClick={downloadZip}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                Download ZIP
              </Button>

              <Button variant="ghost" className="w-full" onClick={handleClose}>
                Close
              </Button>
            </>
          )}

          {/* ERROR phase */}
          {phase === "error" && (
            <>
              <div className="flex flex-col items-center gap-3 py-2">
                <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950 flex items-center justify-center">
                  <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">Generation failed</p>
                <p className="text-xs text-red-600 dark:text-red-400 text-center bg-red-50 dark:bg-red-950 rounded-md px-3 py-2 max-w-full break-words">
                  {errorMsg}
                </p>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setPhase("idle")}
                >
                  Try Again
                </Button>
                <Button variant="ghost" className="flex-1" onClick={handleClose}>
                  Close
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
