import { create } from "zustand"
import type { Placeholder, TemplateConfig } from "@certify/types"

interface TemplateStore {
  config: TemplateConfig | null
  templateFile: File | null
  templateObjectUrl: string | null

  setTemplate: (config: TemplateConfig, file: File) => void
  updatePlaceholder: (id: string, updates: Partial<Omit<Placeholder, "id">>) => void
  addPlaceholder: (p: Placeholder) => void
  deletePlaceholder: (id: string) => void
  loadConfig: (config: TemplateConfig) => void
  reset: () => void
}

export const useTemplateStore = create<TemplateStore>((set, get) => ({
  config: null,
  templateFile: null,
  templateObjectUrl: null,

  setTemplate: (config, file) => {
    const prev = get().templateObjectUrl
    if (prev) URL.revokeObjectURL(prev)
    const url = URL.createObjectURL(file)
    set({ config, templateFile: file, templateObjectUrl: url })
  },

  updatePlaceholder: (id, updates) =>
    set((state) => {
      if (!state.config) return state
      return {
        config: {
          ...state.config,
          updatedAt: new Date().toISOString(),
          placeholders: state.config.placeholders.map((p) =>
            p.id === id ? { ...p, ...updates } : p
          ),
        },
      }
    }),

  addPlaceholder: (p) =>
    set((state) => {
      if (!state.config) return state
      return {
        config: {
          ...state.config,
          updatedAt: new Date().toISOString(),
          placeholders: [...state.config.placeholders, p],
        },
      }
    }),

  deletePlaceholder: (id) =>
    set((state) => {
      if (!state.config) return state
      return {
        config: {
          ...state.config,
          updatedAt: new Date().toISOString(),
          placeholders: state.config.placeholders.filter((p) => p.id !== id),
        },
      }
    }),

  loadConfig: (config) =>
    set((state) => {
      // Keep the existing file/url, just replace the config
      return { config }
    }),

  reset: () => {
    const prev = get().templateObjectUrl
    if (prev) URL.revokeObjectURL(prev)
    set({ config: null, templateFile: null, templateObjectUrl: null })
  },
}))
