"use client"

import { useTemplateStore } from "@certify/lib/store/templateStore"
import { useEditorStore } from "@certify/lib/store/editorStore"
import { Button } from "@certify/components/ui/Button"
import { Input } from "@certify/components/ui/Input"
import { ColorPicker } from "@certify/components/ui/ColorPicker"
import { FontPicker } from "@certify/components/ui/FontPicker"
import type { Placeholder } from "@certify/types"

export function PropertyPanel() {
  const selectedId = useEditorStore((s) => s.selectedId)
  // Do NOT use `s.config?.placeholders ?? []` — the `?? []` creates a new
  // array reference on every getSnapshot call when config is null, which
  // causes useSyncExternalStore to loop endlessly.
  const config = useTemplateStore((s) => s.config)
  const selected = config?.placeholders.find((p) => p.id === selectedId) ?? null
  const previewText = useEditorStore((s) => s.previewText)

  const update = (updates: Partial<Omit<Placeholder, "id">>) => {
    if (selectedId) useTemplateStore.getState().updatePlaceholder(selectedId, updates)
  }

  if (!selected) {
    return (
      <aside className="flex flex-col h-full p-4 bg-white border-l border-gray-200 dark:bg-gray-800 dark:border-gray-700">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">Properties</h2>
        <div className="flex-1 flex flex-col items-center justify-center gap-2 text-center">
          <svg className="w-10 h-10 text-gray-300 dark:text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <rect x="3" y="3" width="18" height="18" rx="2" strokeWidth="1.5" />
            <path d="M8 12h8M12 8v8" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Draw a rectangle on the canvas<br />or select a placeholder
          </p>
        </div>
      </aside>
    )
  }

  const toggleBtnBase = "flex-1 h-7 rounded border text-sm transition-colors"
  const toggleActive = "border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950 dark:text-blue-300"
  const toggleInactive = "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"

  return (
    <aside className="flex flex-col h-full bg-white border-l border-gray-200 overflow-y-auto dark:bg-gray-800 dark:border-gray-700">
      <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Properties</h2>
      </div>

      <div className="flex flex-col gap-4 p-4">
        {/* Identifier */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 dark:text-gray-400">
            Identifier
          </h3>
          <Input
            label="Name (matches CSV header)"
            value={selected.name}
            onChange={(v) => update({ name: v })}
          />
        </section>

        {/* Typography */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 dark:text-gray-400">
            Typography
          </h3>
          <div className="flex flex-col gap-2">
            <FontPicker
              label="Font family"
              value={selected.fontFamily}
              onChange={(v) => update({ fontFamily: v })}
            />
            <div className="flex gap-2">
              <Input
                label="Size (pt)"
                type="number"
                value={selected.fontSize}
                min={4}
                max={300}
                step={1}
                onChange={(v) => update({ fontSize: Number(v) })}
                className="flex-1"
              />
              <ColorPicker
                label="Color"
                value={selected.fontColor}
                onChange={(v) => update({ fontColor: v })}
                className="flex-1"
              />
            </div>
            <div className="flex gap-2">
              <div className="flex flex-col gap-0.5 flex-1">
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Style</span>
                <div className="flex gap-1">
                  <button
                    onClick={() => update({ fontWeight: selected.fontWeight === "bold" ? "normal" : "bold" })}
                    className={[toggleBtnBase, "font-bold", selected.fontWeight === "bold" ? toggleActive : toggleInactive].join(" ")}
                  >
                    B
                  </button>
                  <button
                    onClick={() => update({ fontStyle: selected.fontStyle === "italic" ? "normal" : "italic" })}
                    className={[toggleBtnBase, "italic", selected.fontStyle === "italic" ? toggleActive : toggleInactive].join(" ")}
                  >
                    I
                  </button>
                </div>
              </div>
              <Input
                label="Line spacing"
                type="number"
                value={selected.lineSpacing}
                min={0.8}
                max={3}
                step={0.1}
                onChange={(v) => update({ lineSpacing: Number(v) })}
                className="flex-1"
              />
            </div>
          </div>
        </section>

        {/* Alignment */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 dark:text-gray-400">
            Alignment
          </h3>
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Horizontal</span>
              <div className="flex gap-1">
                {(["left", "center", "right"] as const).map((align) => (
                  <button
                    key={align}
                    onClick={() => update({ textAlign: align })}
                    title={align}
                    className={[
                      "flex-1 h-7 rounded border text-xs capitalize transition-colors",
                      selected.textAlign === align ? toggleActive : toggleInactive,
                    ].join(" ")}
                  >
                    {align === "left" ? "⬅" : align === "center" ? "⬛" : "➡"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Vertical</span>
              <div className="flex gap-1">
                {(["top", "middle", "bottom"] as const).map((align) => (
                  <button
                    key={align}
                    onClick={() => update({ verticalAlign: align })}
                    title={align}
                    className={[
                      "flex-1 h-7 rounded border text-xs capitalize transition-colors",
                      selected.verticalAlign === align ? toggleActive : toggleInactive,
                    ].join(" ")}
                  >
                    {align === "top" ? "⬆" : align === "middle" ? "⬛" : "⬇"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Position & Size */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 dark:text-gray-400">
            Position &amp; Size
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <Input
              label="X (%)"
              type="number"
              value={Math.round(selected.x * 10000) / 100}
              min={0} max={100} step={0.1}
              onChange={(v) => update({ x: Math.max(0, Math.min(1, Number(v) / 100)) })}
            />
            <Input
              label="Y (%)"
              type="number"
              value={Math.round(selected.y * 10000) / 100}
              min={0} max={100} step={0.1}
              onChange={(v) => update({ y: Math.max(0, Math.min(1, Number(v) / 100)) })}
            />
            <Input
              label="W (%)"
              type="number"
              value={Math.round(selected.width * 10000) / 100}
              min={1} max={100} step={0.1}
              onChange={(v) => update({ width: Math.max(0.01, Math.min(1, Number(v) / 100)) })}
            />
            <Input
              label="H (%)"
              type="number"
              value={Math.round(selected.height * 10000) / 100}
              min={1} max={100} step={0.1}
              onChange={(v) => update({ height: Math.max(0.01, Math.min(1, Number(v) / 100)) })}
            />
          </div>
        </section>

        {/* Auto-fit */}
        <section>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selected.autoFit}
              onChange={(e) => update({ autoFit: e.target.checked })}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-gray-600"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Auto-fit text to box</span>
          </label>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
            Automatically reduces font size to fit the bounding box
          </p>
        </section>

        {/* Text Preview */}
        <section>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2 dark:text-gray-400">
            Preview
          </h3>
          <input
            type="text"
            value={previewText}
            onChange={(e) => useEditorStore.getState().setPreviewText(e.target.value)}
            placeholder="Type text to preview on canvas…"
            className={[
              "w-full text-sm border border-gray-200 rounded-md px-2 py-1.5",
              "focus:outline-none focus:ring-2 focus:ring-blue-400",
              "dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-500",
            ].join(" ")}
          />
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5">
            Text is rendered inside the selected placeholder on the canvas.
          </p>
        </section>

        {/* Delete */}
        <section className="pt-2 border-t border-gray-100 dark:border-gray-700">
          <Button
            variant="danger"
            size="sm"
            className="w-full"
            onClick={() => {
              useTemplateStore.getState().deletePlaceholder(selected.id)
              useEditorStore.getState().select(null)
            }}
          >
            Delete Placeholder
          </Button>
        </section>
      </div>
    </aside>
  )
}
