import type { NextConfig } from "next";
import path from "path";

// Build an absolute path with forward slashes — Turbopack on Windows rejects
// backslash paths returned by path.resolve() directly.
const nodeBuiltinStub = path.resolve("./src/stubs/node-builtin.ts").split(path.sep).join("/");

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Turbopack alias: stub out the 'fs' built-in that canvaskit-wasm checks for
  // at runtime. The require('fs') call is guarded (`if(pa){ require('fs') }`)
  // and never executes in the browser, but static analysis must resolve it.
  // NOTE: Do NOT alias 'path' here — Next.js server internals need the real one.
  turbopack: {
    resolveAlias: {
      fs: nodeBuiltinStub,
    },
  },
};

export default nextConfig;
