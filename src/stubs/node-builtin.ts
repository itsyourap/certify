// Empty stub for Node.js built-in modules (fs, path) that are
// conditionally required by browser-targeted WASM packages like canvaskit-wasm.
// These requires are guarded by runtime checks and never execute in the browser.
const nodeBuiltinStub = {}
export default nodeBuiltinStub
export const readFile = undefined
export const writeFile = undefined
export const existsSync = undefined
export const join = undefined
export const dirname = undefined
export const resolve = undefined
