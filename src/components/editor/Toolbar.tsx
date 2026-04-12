"use client"

import { useRef } from "react"
import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useEditorStore } from "@certify/lib/store/editorStore"
import { useCsvStore } from "@certify/lib/store/csvStore"
import { exportTemplate, importTemplate } from "@certify/lib/template/templateManager"
import { useTheme } from "@certify/lib/theme"
import { Button } from "@certify/components/ui/Button"

interface ToolbarProps {
  onUploadTemplate: () => void
  onUploadCsv: () => void
  onManageFonts: () => void
  onGenerate: () => void
  onHowToUse: () => void
  onRestoreTemplate: (config: import("@certify/types").TemplateConfig, file?: File) => void
}

export function Toolbar({ onUploadTemplate, onUploadCsv, onManageFonts, onGenerate, onHowToUse, onRestoreTemplate }: ToolbarProps) {
  const jsonInputRef = useRef<HTMLInputElement>(null)

  const config = useTemplateStore((s) => s.config)
  const csvData = useCsvStore((s) => s.data)
  const selectedId = useEditorStore((s) => s.selectedId)
  const zoom = useEditorStore((s) => s.zoom)
  const activeTool = useEditorStore((s) => s.activeTool)
  const { dark, toggle: toggleTheme } = useTheme()

  const handleSaveJson = async () => {
    if (!config) return
    const templateFile = useTemplateStore.getState().templateFile
    await exportTemplate(config, templateFile)
  }

  const handleLoadJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    importTemplate(file)
      .then(({ config: loaded, templateFile }) => {
        onRestoreTemplate(loaded, templateFile)
      })
      .catch((err) => alert(`Failed to load template: ${err.message}`))
    e.target.value = ""
  }

  const handleDelete = () => {
    if (selectedId) {
      useTemplateStore.getState().deletePlaceholder(selectedId)
      useEditorStore.getState().select(null)
    }
  }

  const handleZoomIn = () => useEditorStore.getState().setZoom(zoom * 1.25)
  const handleZoomOut = () => useEditorStore.getState().setZoom(zoom / 1.25)
  const handleZoomReset = () => useEditorStore.getState().setZoom(1)

  const canGenerate = !!(config && csvData && csvData.rows.length > 0)

  const toolActive = "bg-blue-50 text-blue-700 font-medium dark:bg-blue-950 dark:text-blue-300"
  const toolInactive = "bg-white text-gray-600 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"

  return (
    <header className="flex items-center gap-2 px-4 py-2 bg-white border-b border-gray-200 shrink-0 overflow-x-auto dark:bg-gray-800 dark:border-gray-700">
      {/* Brand */}
      <span className="text-base font-bold text-gray-900 mr-2 shrink-0 dark:text-gray-100">Certify</span>

      {/* Divider */}
      <div className="h-6 w-px bg-gray-200 mx-1 shrink-0 dark:bg-gray-700" />

      {/* Template */}
      <Button variant="secondary" size="sm" onClick={onUploadTemplate}>
        Template
      </Button>

      {/* Fonts */}
      <Button variant="secondary" size="sm" onClick={onManageFonts}>
        Fonts
      </Button>

      {/* CSV */}
      <Button variant="secondary" size="sm" onClick={onUploadCsv}>
        CSV
        {csvData && (
          <span className="ml-1 rounded-full bg-green-500 text-white text-[10px] px-1.5 py-0.5">
            {csvData.rows.length}
          </span>
        )}
      </Button>

      {/* Divider */}
      <div className="h-6 w-px bg-gray-200 mx-1 shrink-0 dark:bg-gray-700" />

      {/* Tool toggle */}
      <div className="flex items-center rounded-md border border-gray-200 overflow-hidden shrink-0 dark:border-gray-600">
        <button
          onClick={() => useEditorStore.getState().setActiveTool("pan")}
          title="Pan — drag to move the canvas"
          className={[
            "flex items-center gap-1 px-2.5 py-1 text-xs transition-colors",
            activeTool === "pan" ? toolActive : toolInactive,
          ].join(" ")}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
              d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 013 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
          </svg>
          Pan
        </button>
        <button
          onClick={() => useEditorStore.getState().setActiveTool("placeholder")}
          title="Edit — draw and select placeholders"
          className={[
            "flex items-center gap-1 px-2.5 py-1 text-xs border-l border-gray-200 transition-colors dark:border-gray-600",
            activeTool === "placeholder" ? toolActive : toolInactive,
          ].join(" ")}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
          </svg>
          Edit
        </button>
      </div>

      {/* Divider */}
      <div className="h-6 w-px bg-gray-200 mx-1 shrink-0 dark:bg-gray-700" />

      {/* Template JSON */}
      <Button
        variant="ghost"
        size="sm"
        disabled={!config}
        onClick={handleSaveJson}
        title="Save template as JSON"
      >
        Save JSON
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => jsonInputRef.current?.click()}
        title="Load template from JSON"
      >
        Load JSON
      </Button>
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleLoadJson}
      />

      {/* Divider */}
      <div className="h-6 w-px bg-gray-200 mx-1 shrink-0 dark:bg-gray-700" />

      {/* Zoom */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={handleZoomOut}
          title="Zoom out"
          className="text-gray-500 hover:text-gray-800 transition-colors dark:text-gray-400 dark:hover:text-gray-200"
          aria-label="Zoom out"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0zM8 11h6" />
          </svg>
        </button>
        <input
          type="range"
          min={10}
          max={400}
          step={5}
          value={Math.round(zoom * 100)}
          onChange={(e) => useEditorStore.getState().setZoom(Number(e.target.value) / 100)}
          className="w-24 h-1.5 accent-blue-500 cursor-pointer dark:accent-blue-400"
          title={`Zoom: ${Math.round(zoom * 100)}%`}
        />
        <button
          onClick={handleZoomIn}
          title="Zoom in"
          className="text-gray-500 hover:text-gray-800 transition-colors dark:text-gray-400 dark:hover:text-gray-200"
          aria-label="Zoom in"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0zM11 8v6M8 11h6" />
          </svg>
        </button>
        <button
          onClick={handleZoomReset}
          className="text-xs text-gray-500 w-10 text-center hover:text-gray-900 tabular-nums dark:text-gray-400 dark:hover:text-gray-200"
          title="Reset zoom to 100%"
        >
          {Math.round(zoom * 100)}%
        </button>
      </div>

      {/* Delete selected */}
      <Button
        variant="ghost"
        size="sm"
        disabled={!selectedId}
        onClick={handleDelete}
        title="Delete selected placeholder (Delete key)"
      >
        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
        Delete
      </Button>

      {/* Spacer */}
      <div className="flex-1" />

      {/* How to use */}
      <button
        onClick={onHowToUse}
        className="text-xs text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 underline underline-offset-2 transition-colors shrink-0 mr-2"
      >
        How to Use?
      </button>

      {/* Theme toggle */}
      <button
        onClick={toggleTheme}
        title={dark ? "Switch to light mode" : "Switch to dark mode"}
        className="text-gray-500 hover:text-gray-800 transition-colors dark:text-gray-400 dark:hover:text-gray-200 mr-1"
        aria-label="Toggle dark mode"
      >
        {dark ? (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
          </svg>
        )}
      </button>

      {/* Generate */}
      <Button
        variant="primary"
        size="md"
        disabled={!canGenerate}
        onClick={onGenerate}
        title={!config ? "Upload a template first" : !csvData ? "Upload a CSV first" : "Generate certificates"}
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Generate ({csvData?.rows.length ?? 0})
      </Button>
    </header>
  )
}
