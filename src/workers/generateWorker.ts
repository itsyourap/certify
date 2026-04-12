/**
 * Web Worker for bulk certificate generation.
 * Runs entirely off the main thread.
 * Do NOT import React, Next.js, or any browser-DOM APIs here.
 */
import type {
  WorkerGenerateRequest,
  WorkerProgressMessage,
  WorkerCompleteMessage,
  WorkerErrorMessage,
} from "@certify/types"
import { initCanvasKit, renderCertificateToBuffer } from "@certify/lib/rendering/canvasKitRenderer"
import { renderCertificateToPdf } from "@certify/lib/rendering/pdfRenderer"
import { createCertificatesZip } from "@certify/lib/export/zipExporter"

function sendProgress(current: number, total: number): void {
  const msg: WorkerProgressMessage = { type: "progress", current, total }
  self.postMessage(msg)
}

function sendComplete(zipData: ArrayBuffer): void {
  const msg: WorkerCompleteMessage = { type: "complete", zipData }
  // Transfer the ArrayBuffer back to avoid copying — type cast required because
  // TypeScript libs resolve self as Window instead of DedicatedWorkerGlobalScope
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ;(self as any).postMessage(msg, [zipData])
}

function sendError(message: string): void {
  const msg: WorkerErrorMessage = { type: "error", message }
  self.postMessage(msg)
}

self.onmessage = async (e: MessageEvent<WorkerGenerateRequest>) => {
  if (e.data.type !== "generate") return

  const { templateConfig, templateImageData, csvRows, outputFormat, fonts } = e.data
  const total = csvRows.length

  if (total === 0) {
    sendError("No CSV rows to process")
    return
  }

  try {
    const certificates: Array<{ filename: string; data: Uint8Array }> = []

    if (outputFormat === "png") {
      const ck = await initCanvasKit()

      for (let i = 0; i < total; i++) {
        const row = csvRows[i]
        const data = renderCertificateToBuffer(ck, templateImageData, templateConfig, row, fonts)
        const filename = sanitizeFilename(row["name"] ?? row["Name"] ?? row[Object.keys(row)[0]] ?? `certificate_${i + 1}`)
        certificates.push({ filename, data })
        sendProgress(i + 1, total)
      }
    } else {
      // PDF output
      for (let i = 0; i < total; i++) {
        const row = csvRows[i]
        const data = await renderCertificateToPdf(templateImageData, templateConfig, row)
        const filename = sanitizeFilename(row["name"] ?? row["Name"] ?? row[Object.keys(row)[0]] ?? `certificate_${i + 1}`)
        certificates.push({ filename, data })
        sendProgress(i + 1, total)
      }
    }

    const zipBlob = await createCertificatesZip(certificates, outputFormat)
    const zipBuffer = await zipBlob.arrayBuffer()
    sendComplete(zipBuffer)
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error during generation"
    sendError(message)
  }
}

function sanitizeFilename(name: string): string {
  return name.replace(/[/\\?%*:|"<>]/g, "_").slice(0, 100)
}
