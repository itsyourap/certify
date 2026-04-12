import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Prevent the RSC bundler from trying to resolve these browser/worker-only packages
  serverExternalPackages: ["pdfjs-dist", "canvaskit-wasm"],
};

export default nextConfig;
