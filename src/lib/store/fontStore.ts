import { create } from "zustand"
import { createStore, entries, set as idbSet, del as idbDel } from "idb-keyval"
import type { CustomFont } from "@certify/types"

// Dedicated IndexedDB store — isolated from any other idb-keyval usage on the page
const idb = createStore("certify-fonts", "fonts")

interface FontStore {
  customFonts: Record<string, CustomFont>
  addCustomFont: (font: CustomFont) => void
  removeCustomFont: (id: string) => void
  clear: () => void
}

export const useFontStore = create<FontStore>((set, get) => ({
  customFonts: {},

  addCustomFont: (font) => {
    set((state) => ({ customFonts: { ...state.customFonts, [font.id]: font } }))
    idbSet(font.id, font, idb).catch(() => {})
  },

  removeCustomFont: (id) => {
    set((state) => {
      const next = { ...state.customFonts }
      delete next[id]
      return { customFonts: next }
    })
    idbDel(id, idb).catch(() => {})
  },

  clear: () => {
    const ids = Object.keys(get().customFonts)
    set({ customFonts: {} })
    Promise.all(ids.map((id) => idbDel(id, idb))).catch(() => {})
  },
}))

// ── Hydration ─────────────────────────────────────────────────────────────────
// Load persisted fonts from IndexedDB when the module first loads.
// Runs once; failure is silently swallowed (e.g. private-browsing mode).
async function hydrateFromIdb() {
  try {
    const stored = await entries<string, CustomFont>(idb)
    if (stored.length === 0) return
    const fonts: Record<string, CustomFont> = {}
    for (const [id, font] of stored) {
      if (font?.id) fonts[id] = font
    }
    useFontStore.setState({ customFonts: fonts })
  } catch {
    // IndexedDB unavailable — continue with empty store
  }
}

hydrateFromIdb()
