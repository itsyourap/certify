import JSZip from "jszip"
import type { OutputFormat } from "@certify/types"

export interface CertificateEntry {
  filename: string
  data: Uint8Array
}

/**
 * Bundles all certificate files into a ZIP archive.
 * Uses STORE compression since PNG/PDF are already compressed formats.
 */
export async function createCertificatesZip(
  certificates: CertificateEntry[],
  format: OutputFormat
): Promise<Blob> {
  const zip = new JSZip()
  const ext = format === "png" ? "png" : "pdf"

  for (const { filename, data } of certificates) {
    const safeName = filename.replace(/[/\\?%*:|"<>]/g, "_")
    zip.file(`${safeName}.${ext}`, data)
  }

  return zip.generateAsync({ type: "blob", compression: "STORE" })
}
