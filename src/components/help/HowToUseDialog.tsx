"use client"

import { Button } from "@certify/components/ui/Button"

interface HowToUseDialogProps {
  open: boolean
  onClose: () => void
}

const steps = [
  {
    number: 1,
    title: "Upload a template",
    description:
      "Click Template in the toolbar and select a PNG, JPG, or PDF file. The template becomes the background of each certificate.",
    note: null,
  },
  {
    number: 2,
    title: "Draw placeholder boxes",
    description:
      'Switch to Edit mode in the toolbar, then click and drag on the canvas to draw a text box. Each box represents a field that will be filled from your CSV.',
    note: "Each placeholder must have a name that exactly matches a column header in your CSV.",
  },
  {
    number: 3,
    title: "Configure placeholders",
    description:
      "Select a placeholder on the canvas to see its properties in the right panel. Adjust font, size, color, alignment, and whether text should auto-fit the box.",
    note: null,
  },
  {
    number: 4,
    title: "Upload a CSV",
    description:
      "Click CSV in the toolbar and select a .csv file. The first row must contain column headers — these map to your placeholder names. Matched placeholders turn green; unmatched turn red.",
    note: "Once a CSV is loaded, each placeholder previews the first row's value on the canvas.",
  },
  {
    number: 5,
    title: "Add custom fonts (optional)",
    description:
      "Click Fonts to upload .ttf, .otf, or .woff2 font files. Uploaded fonts appear in the font picker and are saved in your browser across reloads.",
    note: "WOFF2 fonts are not embeddable in PDF output — use TTF or OTF if you need PDF generation.",
  },
  {
    number: 6,
    title: "Save / load your layout (optional)",
    description:
      "Click Save JSON to download a .certify.json file containing your placeholder configuration. Load JSON restores it later — even with a different template of the same dimensions.",
    note: null,
  },
  {
    number: 7,
    title: "Generate certificates",
    description:
      "Click Generate, choose PNG or PDF output, then click Start Generation. A progress bar tracks the batch. When complete, download the ZIP file containing one certificate per CSV row.",
    note: "PDF output is only available when the template itself is a PDF. Image templates (PNG/JPG) always produce PNG output.",
  },
]

const tips = [
  "Drag a placeholder to reposition it; drag the handles on its edges to resize.",
  "Press Delete or Backspace to remove the selected placeholder.",
  "Use the zoom slider or +/– buttons to work comfortably on large templates.",
  "Pan mode lets you drag the canvas without accidentally moving placeholders.",
  "Auto-fit shrinks text to fill the box — useful when CSV values vary in length.",
]

export function HowToUseDialog({ open, onClose }: HowToUseDialogProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Dialog */}
      <div className="relative z-10 w-full max-w-lg mx-4 bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] dark:bg-gray-800">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 shrink-0 dark:border-gray-700">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-blue-100 dark:bg-blue-950 flex items-center justify-center">
              <svg className="w-4 h-4 text-blue-600 dark:text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">How to Use Certify</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors dark:text-gray-500 dark:hover:text-gray-300"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto px-5 py-4 space-y-1">
          {/* Steps */}
          <div className="space-y-3">
            {steps.map((step) => (
              <div key={step.number} className="flex gap-3">
                {/* Step number */}
                <div className="shrink-0 w-6 h-6 rounded-full bg-blue-600 dark:bg-blue-500 text-white text-xs font-bold flex items-center justify-center mt-0.5">
                  {step.number}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-snug">
                    {step.title}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-300 mt-0.5 leading-relaxed">
                    {step.description}
                  </p>
                  {step.note && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 rounded-md px-2.5 py-1.5 leading-relaxed">
                      {step.note}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Divider */}
          <div className="h-px bg-gray-100 dark:bg-gray-700 my-1" />

          {/* Tips */}
          <div>
            <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">
              Tips
            </p>
            <ul className="space-y-1.5">
              {tips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <svg className="w-3.5 h-3.5 text-blue-400 dark:text-blue-500 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-100 dark:border-gray-700 shrink-0">
          <Button variant="primary" className="w-full" onClick={onClose}>
            Got it
          </Button>
        </div>
      </div>
    </div>
  )
}
