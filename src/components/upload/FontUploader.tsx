"use client"

import { useRef } from "react"
import { useFontStore } from "@certify/lib/store/fontStore"
import { Button } from "@certify/components/ui/Button"
import type { CustomFont } from "@certify/types"

const ACCEPTED_FORMATS = ".ttf,.otf,.woff2"

function guessFormat(filename: string): CustomFont["format"] | null {
  const ext = filename.split(".").pop()?.toLowerCase()
  if (ext === "woff2") return "woff2"
  if (ext === "otf") return "otf"
  if (ext === "ttf") return "ttf"
  return null
}

interface FontUploaderProps {
  onClose: () => void
}

export function FontUploader({ onClose }: FontUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const customFontsMap = useFontStore((s) => s.customFonts)
  const addCustomFont = useFontStore((s) => s.addCustomFont)
  const removeCustomFont = useFontStore((s) => s.removeCustomFont)
  const fontList = Object.values(customFontsMap)

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    for (const file of files) {
      const format = guessFormat(file.name)
      if (!format) {
        alert(`"${file.name}" is not a supported font format.\nAccepted: .ttf, .otf, .woff2`)
        continue
      }
      const data = await file.arrayBuffer()
      const font: CustomFont = {
        id: crypto.randomUUID(),
        name: file.name.replace(/\.[^.]+$/, ""),
        format,
        data,
      }
      addCustomFont(font)
    }
    // Reset input so the same file can be re-uploaded after removal
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Upload zone */}
      <div
        className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-5 text-center cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition-colors"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          handleFiles(e.dataTransfer.files)
        }}
      >
        <svg className="w-8 h-8 mx-auto mb-2 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-sm text-gray-600 dark:text-gray-300 font-medium">
          Click or drop font files here
        </p>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
          Supported: .ttf, .otf, .woff2
        </p>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
          Note: WOFF2 fonts are not embeddable in PDF output — use TTF/OTF for PDF.
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_FORMATS}
        multiple
        className="hidden"
        aria-label="Upload font file"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {/* Font list */}
      {fontList.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider dark:text-gray-400">
            Uploaded fonts ({fontList.length})
          </p>
          {fontList.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between px-3 py-2 rounded-md bg-gray-50 dark:bg-gray-700/50"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{f.name}</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 uppercase">{f.format}</p>
              </div>
              <button
                onClick={() => removeCustomFont(f.id)}
                className="ml-3 text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 transition-colors shrink-0"
                aria-label={`Remove ${f.name}`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      {fontList.length === 0 && (
        <p className="text-xs text-center text-gray-400 dark:text-gray-500">
          No custom fonts uploaded yet.
        </p>
      )}

      <Button variant="secondary" size="sm" className="w-full" onClick={onClose}>
        Done
      </Button>
    </div>
  )
}

