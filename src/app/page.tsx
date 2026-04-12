import dynamic from "next/dynamic"

/**
 * The editor shell is entirely client-side (canvas, WASM, Web Workers).
 * ssr: false prevents Next.js from attempting server-side rendering of
 * browser-only APIs such as HTMLCanvasElement and WebAssembly.
 */
const EditorShell = dynamic(
  () =>
    import("@certify/components/editor/EditorShell").then((m) => ({
      default: m.EditorShell,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-gray-500">Loading Certify…</p>
        </div>
      </div>
    ),
  }
)

export default function Home() {
  return <EditorShell />
}
