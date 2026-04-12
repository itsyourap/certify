import { create } from "zustand"
import type { CustomFont } from "@certify/types"

interface FontStore {
  customFonts: Record<string, CustomFont>
  addCustomFont: (font: CustomFont) => void
  removeCustomFont: (id: string) => void
  clear: () => void
}

export const useFontStore = create<FontStore>((set) => ({
  customFonts: {},

  addCustomFont: (font) =>
    set((state) => ({
      customFonts: { ...state.customFonts, [font.id]: font },
    })),

  removeCustomFont: (id) =>
    set((state) => {
      const next = { ...state.customFonts }
      delete next[id]
      return { customFonts: next }
    }),

  clear: () => set({ customFonts: {} }),
}))
