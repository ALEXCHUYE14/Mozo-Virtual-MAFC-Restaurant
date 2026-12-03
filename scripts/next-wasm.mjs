/**
 * Ejecuta Next.js con el compilador WASM en lugar del binario nativo.
 * Úsalo SOLO si Windows (Smart App Control / Control de aplicaciones) bloquea
 * "next-swc.win32-x64-msvc.node". En Vercel no se usa.
 *   npm run dev:wasm      -> servidor de desarrollo
 *   npm run build:wasm    -> build de producción local
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const wasmDir = path.dirname(require.resolve("@next/swc-wasm-nodejs/package.json"));
const nextBin = require.resolve("next/dist/bin/next");
const args = [...process.argv.slice(2), "--webpack"];

const hijo = spawn(process.execPath, [nextBin, ...args], {
  stdio: "inherit",
  env: { ...process.env, NEXT_TEST_WASM: "1", NEXT_TEST_WASM_DIR: wasmDir },
});
hijo.on("exit", (code) => process.exit(code ?? 0));
