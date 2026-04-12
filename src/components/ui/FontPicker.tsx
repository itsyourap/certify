"use client"

import { useFontStore } from "@certify/lib/store/fontStore"

const SYSTEM_FONTS = [
  "Arial",
  "Georgia",
  "Times New Roman",
  "Courier New",
  "Verdana",
  "Helvetica",
  "Trebuchet MS",
  "Roboto",
]

interface FontPickerProps {
  label?: string
  value: string
  onChange: (family: string) => void
  className?: string
}

export function FontPicker({ label, value, onChange, className = "" }: FontPickerProps) {
  // Select the plain object — NOT Object.values() — to keep the reference
  // stable between renders when the store hasn't changed.
  // Creating a derived array inside a Zustand selector returns a new reference
  // on every invocation, which triggers an infinite useSyncExternalStore loop.
  const customFontsMap = useFontStore((s) => s.customFonts)
  const customFonts = Object.values(customFontsMap)

  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      {label && (
        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</label>
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={[
          "h-7 rounded border border-gray-200 bg-white px-2 text-sm text-gray-900",
          "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
          "cursor-pointer",
          "dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100",
        ].join(" ")}
      >
        {customFonts.length > 0 && (
          <optgroup label="Custom Fonts">
            {customFonts.map((f) => (
              <option key={f.id} value={`custom:${f.id}`}>
                {f.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="System Fonts">
          {SYSTEM_FONTS.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </optgroup>
      </select>
    </div>
  )
}
