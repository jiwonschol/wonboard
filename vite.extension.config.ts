import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// The browser extension page. scripts/build-extension.mjs copies this output into
// one folder per browser and adds that browser's manifest.json.
export default defineConfig({
  root: resolve("apps/extension"),
  publicDir: resolve("public"),
  plugins: [react()],
  build: {
    outDir: resolve("dist-extension/.page"),
    emptyOutDir: true,
    // Extension pages allow only bundled scripts (no inline scripts, no eval).
    modulePreload: { polyfill: false },
  },
});
