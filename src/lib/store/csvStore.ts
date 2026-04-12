import { create } from "zustand"
import type { CsvData } from "@certify/types"

interface CsvStore {
  data: CsvData | null
  setCsvData: (data: CsvData) => void
  clear: () => void
}

export const useCsvStore = create<CsvStore>((set) => ({
  data: null,

  setCsvData: (data) => set({ data }),

  clear: () => set({ data: null }),
}))
