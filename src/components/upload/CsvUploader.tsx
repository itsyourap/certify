"use client"

import { useRef, useState } from "react"
import { parseCSV } from "@certify/lib/csv/csvParser"
import { useCsvStore } from "@certify/lib/store/csvStore"
import { Button } from "@certify/components/ui/Button"

export function CsvUploader() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const csvData = useCsvStore((s) => s.data)

  const processFile = async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      setError("Please upload a .csv file")
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await parseCSV(file)
      if (data.headers.length === 0) throw new Error("CSV has no headers")
      if (data.rows.length === 0) throw new Error("CSV has no data rows")
      useCsvStore.getState().setCsvData(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse CSV")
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
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">Drop CSV file here</p>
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
          accept=".csv,text/csv"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {csvData && (
        <div className="rounded-md bg-green-50 border border-green-200 px-3 py-2 text-xs text-green-800 dark:bg-green-950 dark:border-green-800 dark:text-green-300">
          <p className="font-semibold">{csvData.filename}</p>
          <p>{csvData.headers.length} columns · {csvData.rows.length} rows</p>
          <p className="text-green-700 dark:text-green-400 truncate">
            Columns: {csvData.headers.join(", ")}
          </p>
        </div>
      )}

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}
