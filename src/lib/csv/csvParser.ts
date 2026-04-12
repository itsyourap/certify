import Papa from "papaparse"
import type { CsvData } from "@certify/types"

export function parseCSV(file: File): Promise<CsvData> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields ?? []
        resolve({
          headers,
          rows: results.data,
          filename: file.name,
        })
      },
      error: (error) => reject(new Error(error.message)),
    })
  })
}
