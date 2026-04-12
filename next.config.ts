import type { NextConfig } from "next";
import path from "path";


let nodeBuiltinStub = "./src/stubs/node-builtin.ts";
if (process.platform === 'win32') {
  nodeBuiltinStub = path.resolve(nodeBuiltinStub).split(path.sep).join("/");
}

const nextConfig: NextConfig = {
  reactCompiler: true,
  reactStrictMode: true,
  turbopack: {
    resolveAlias: {
      fs: nodeBuiltinStub,
    },
  },
};

export default nextConfig;
