import type { TemplateConfig } from "@certify/types"

export function exportTemplate(config: TemplateConfig): void {
  const json = JSON.stringify(config, null, 2)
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

export function importTemplate(file: File): Promise<TemplateConfig> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const raw = e.target?.result
        if (typeof raw !== "string") throw new Error("Could not read file")
        const config = JSON.parse(raw) as TemplateConfig
        if (!config.id || !Array.isArray(config.placeholders)) {
          throw new Error("Invalid template file: missing required fields")
        }
        resolve(config)
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to parse template"))
      }
    }
    reader.onerror = () => reject(new Error("File read error"))
    reader.readAsText(file)
  })
}
