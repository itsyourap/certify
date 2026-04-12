"use client"

interface SelectOption<T extends string> {
  value: T
  label: string
}

interface SelectProps<T extends string> {
  label?: string
  value: T
  onChange: (value: T) => void
  options: SelectOption<T>[]
  className?: string
  disabled?: boolean
}

export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
  className = "",
  disabled = false,
}: SelectProps<T>) {
  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      {label && (
        <label className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</label>
      )}
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
        className={[
          "h-7 rounded border border-gray-200 bg-white px-2 text-sm text-gray-900",
          "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent",
          "disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed",
          "cursor-pointer",
          "dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100",
          "dark:disabled:bg-gray-800 dark:disabled:text-gray-500",
        ].join(" ")}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}
