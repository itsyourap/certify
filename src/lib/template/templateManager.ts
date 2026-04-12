import type { TemplateConfig } from "@certify/types"

/** Shape of the JSON file on disk — extends TemplateConfig with an optional embedded template. */
interface SavedTemplate extends TemplateConfig {
  /** Base64 data URL of the original template file (e.g. data:image/png;base64,...) */
  templateDataUrl?: string
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as string)
    reader.onerror = () => reject(new Error("Failed to read file"))
    reader.readAsDataURL(file)
  })
}

function dataUrlToFile(dataUrl: string, filename: string): File {
  const commaIdx = dataUrl.indexOf(",")
  const header = dataUrl.slice(0, commaIdx)
  const base64 = dataUrl.slice(commaIdx + 1)
  const mime = header.match(/:(.*?);/)?.[1] ?? "application/octet-stream"
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new File([bytes], filename, { type: mime })
}

function guessTemplateFilename(config: TemplateConfig): string {
  const safeName = config.name.replace(/[^a-z0-9]/gi, "_")
  return config.templateType === "pdf" ? `${safeName}.pdf` : `${safeName}.png`
}

export async function exportTemplate(config: TemplateConfig, templateFile?: File | null): Promise<void> {
  const saved: SavedTemplate = { ...config }

  if (templateFile) {
    try {
      saved.templateDataUrl = await fileToDataUrl(templateFile)
    } catch {
      // Non-fatal — export without embedded template
    }
  }

  const json = JSON.stringify(saved, null, 2)
  const blob = new Blob([json], { type: "application/json" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${config.name.replace(/[^a-z0-9]/gi, "_")}.certify.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export interface ImportResult {
  config: TemplateConfig
  /** Reconstructed File when the JSON contained an embedded templateDataUrl */
  templateFile?: File
}

export function importTemplate(file: File): Promise<ImportResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const raw = e.target?.result
        if (typeof raw !== "string") throw new Error("Could not read file")

        const saved = JSON.parse(raw) as SavedTemplate
        if (!saved.id || !Array.isArray(saved.placeholders)) {
          throw new Error("Invalid template file: missing required fields")
        }

        // Separate embedded template from the config
        const { templateDataUrl, ...config } = saved

        let templateFile: File | undefined
        if (templateDataUrl) {
          templateFile = dataUrlToFile(templateDataUrl, guessTemplateFilename(config))
        }

        resolve({ config, templateFile })
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to parse template"))
      }
    }
    reader.onerror = () => reject(new Error("File read error"))
    reader.readAsText(file)
  })
}
