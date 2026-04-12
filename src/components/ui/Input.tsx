"use client"

interface InputProps {
  label?: string
  value: string | number
  onChange: (value: string) => void
  type?: "text" | "number"
  min?: number
  max?: number
  step?: number
  placeholder?: string
  className?: string
  disabled?: boolean
}

export function Input({
  label,
  value,
  onChange,
  type = "text",
  min,
  max,
  step,
  placeholder,
  className = "",
  disabled = false,
}: InputProps) {
  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      {label && (
        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</label>
      )}
      <input
        type={type}
        value={value}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={[
          "h-7 rounded border border-gray-200 bg-white px-2 text-sm text-gray-900",
          "placeholder:text-gray-400",
          "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
          "disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed",
          "dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-500",
          "dark:disabled:bg-gray-800 dark:disabled:text-gray-500",
        ].join(" ")}
      />
    </div>
  )
}
