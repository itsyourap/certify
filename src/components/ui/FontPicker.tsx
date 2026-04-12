"use client"

import { Select } from "./Select"

const FONT_OPTIONS = [
  { value: "Arial", label: "Arial" },
  { value: "Georgia", label: "Georgia" },
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "Courier New", label: "Courier New" },
  { value: "Verdana", label: "Verdana" },
  { value: "Helvetica", label: "Helvetica" },
  { value: "Trebuchet MS", label: "Trebuchet MS" },
  { value: "Roboto", label: "Roboto" },
]

interface FontPickerProps {
  label?: string
  value: string
  onChange: (family: string) => void
  className?: string
}

export function FontPicker({ label, value, onChange, className }: FontPickerProps) {
  return (
    <Select
      label={label}
      value={value}
      onChange={onChange}
      options={FONT_OPTIONS}
      className={className}
    />
  )
}
