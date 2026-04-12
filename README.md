# Certify

A browser-based bulk certificate generator. Upload an image or PDF template, draw text placeholder boxes on the canvas, import a CSV, and generate one certificate per row — exported as a ZIP of PNGs or PDFs. Everything runs client-side; no backend or account required.

---

## Features

- **Interactive canvas editor** — draw, drag, and resize placeholder boxes directly on the template
- **PNG and PDF templates** — supports JPG, PNG, and multi-page PDF source files
- **Multi-page PDF support** — navigate pages, add placeholders to any page
- **CSV-driven generation** — one certificate per row; column names map to placeholder names
- **CSV validation** — missing columns are highlighted before generation starts; canvas shows green/red placeholders based on CSV match
- **PNG output** — rendered at full template resolution via CanvasKit (Skia WASM)
- **PDF output** — text embedded directly into a copy of the template PDF via pdf-lib
- **Auto-fit text** — font size shrinks automatically to fit the bounding box; prefers multi-line wrapping when the box allows it
- **Custom fonts** — upload `.ttf`, `.otf`, or `.woff2` files; persisted across reloads via IndexedDB
- **Template save/load** — export and import placeholder configuration as a `.certify.json` file
- **Dark mode** — class-based, persisted to localStorage, with flash-free SSR

---

## Tech Stack

| Layer | Library / Tool |
| --- | --- |
| Framework | Next.js 16.2.3 (Turbopack) |
| UI | React 19 + React Compiler |
| Styling | Tailwind CSS v4 |
| State | Zustand v5 |
| Text layout | Pretext v0.0.5 |
| PNG rendering | canvaskit-wasm 0.41 (Skia) |
| PDF rendering | pdf-lib 1.17 |
| PDF preview | pdfjs-dist 5 |
| CSV parsing | PapaParse 5 |
| ZIP export | JSZip 3 |
| Font persistence | idb-keyval 6 |
| Package manager | Bun |

---

## Getting Started

### 1. Install dependencies

```bash
bun install
```

### 2. Copy the CanvasKit WASM binary and default fonts to `public/`

```bash
bun run copy-wasm
```

This copies `canvaskit.wasm` to `public/wasm/` and the Noto Sans fallback fonts to `public/fonts/`. Run this once after install and again after upgrading `canvaskit-wasm`.

### 3. Start the dev server

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build for production

```bash
bun run build
bun start
```

---

## Usage

1. **Upload a template** — click **Template** in the toolbar and select a PNG, JPG, or PDF file.
2. **Draw placeholders** — switch to **Edit** mode, then click and drag on the canvas to create a text box. Each box has a name that must match a CSV column header.
3. **Configure each placeholder** — select it and use the **Properties** panel on the right to set font, size, color, alignment, and whether to auto-fit text.
4. **Upload a CSV** — click **CSV** in the toolbar. The first row must contain column headers matching your placeholder names. The canvas will immediately show green (matched) or red (unmatched) placeholders.
5. **Add custom fonts** (optional) — click **Fonts** to upload `.ttf`, `.otf`, or `.woff2` files. Uploaded fonts are saved in the browser and survive reloads.
6. **Save your layout** — click **Save JSON** to download a `.certify.json` file you can reload later with **Load JSON**.
7. **Generate** — click **Generate**, choose PNG or PDF output, and click **Start Generation**. A progress bar tracks the batch. When complete, download the ZIP.

---

## Project Structure

```text
src/
├── app/                        # Next.js App Router
├── components/
│   ├── editor/
│   │   ├── CanvasEditor.tsx    # Interactive canvas (RAF loop, hit-testing)
│   │   ├── PropertyPanel.tsx   # Placeholder property editor
│   │   ├── Toolbar.tsx         # Top bar actions
│   │   └── EditorShell.tsx     # Root layout, modal state
│   ├── generation/
│   │   └── GenerationDialog.tsx
│   ├── upload/
│   │   ├── TemplateUploader.tsx
│   │   ├── CsvUploader.tsx
│   │   └── FontUploader.tsx
│   └── ui/                     # Button, Input, Select, ColorPicker, FontPicker
├── lib/
│   ├── store/                  # Zustand stores (template, editor, csv, font)
│   ├── rendering/
│   │   ├── textLayout.ts       # Word-wrap + auto-fit (used by editor + worker)
│   │   ├── canvasKitRenderer.ts# PNG generation via CanvasKit WASM
│   │   └── pdfRenderer.ts      # PDF generation via pdf-lib
│   ├── csv/
│   ├── template/
│   └── export/                 # JSZip wrapper
├── workers/
│   └── generateWorker.ts       # Web Worker — runs all generation off-thread
└── types/
    └── index.ts                # Shared TypeScript interfaces

public/
├── wasm/canvaskit.wasm         # Copied by `bun run copy-wasm`
└── fonts/                      # Noto Sans fallback fonts
```

---

## Architecture Notes

- **No backend** — all processing (layout, rendering, ZIP creation) runs in the browser.
- **Web Worker** — generation runs in a dedicated worker to keep the UI responsive. Progress is reported via `postMessage`.
- **CanvasKit memory** — every Skia object (`Paint`, `Font`, `Surface`, `Image`) is `.delete()`d after use to avoid WASM heap leaks.
- **Normalized coordinates** — placeholder positions and sizes are stored as fractions of the template dimensions (0–1), so they scale correctly to any output resolution.
- **React Compiler** — enabled (`reactCompiler: true`). Do not add manual `useMemo` or `useCallback`; the compiler handles memoization.
- **Zustand selectors** — never derive arrays or objects inside a selector (e.g. `s => Object.values(s.x)`); this creates a new reference on every call and causes an infinite `useSyncExternalStore` loop. Derive outside the selector instead.
- **Custom fonts in PDF** — pdf-lib embeds TTF/OTF directly. WOFF2 is not supported for PDF embedding and automatically falls back to a matching standard font.
