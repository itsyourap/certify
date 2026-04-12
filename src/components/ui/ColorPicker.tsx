"use client"

import { useState } from "react"

interface ColorPickerProps {
  label?: string
  value: string
  onChange: (hex: string) => void
  className?: string
}

function isValidHex(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex)
}

export function ColorPicker({ label, value, onChange, className = "" }: ColorPickerProps) {
  const [inputValue, setInputValue] = useState(value)

  const handleColorInput = (hex: string) => {
    setInputValue(hex)
    if (isValidHex(hex)) onChange(hex)
  }

  const handleTextInput = (raw: string) => {
    const normalized = raw.startsWith("#") ? raw : `#${raw}`
    setInputValue(normalized)
    if (isValidHex(normalized)) onChange(normalized)
  }

  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      {label && (
        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</label>
      )}
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={isValidHex(inputValue) ? inputValue : value}
          onChange={(e) => handleColorInput(e.target.value)}
          className="h-7 w-8 cursor-pointer rounded border border-gray-200 p-0.5 dark:border-gray-600 dark:bg-gray-700"
        />
        <input
          type="text"
          value={inputValue}
          maxLength={7}
          onChange={(e) => handleTextInput(e.target.value)}
          className={[
            "h-7 w-24 rounded border border-gray-200 bg-white px-2 text-sm font-mono text-gray-900",
            "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
            "dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100",
          ].join(" ")}
        />
      </div>
    </div>
  )
}
