"use client"

import { useState } from "react"

const STORAGE_KEY = "certify-theme"

export function useTheme() {
  // Read the class that was applied by the inline FOUC-prevention script in layout.tsx.
  // This avoids a setState-in-effect pattern while staying in sync with the DOM.
  const [dark, setDark] = useState(() => {
    if (typeof window === "undefined") return false
    return document.documentElement.classList.contains("dark")
  })

  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle("dark", next)
    localStorage.setItem(STORAGE_KEY, next ? "dark" : "light")
  }

  return { dark, toggle }
}
