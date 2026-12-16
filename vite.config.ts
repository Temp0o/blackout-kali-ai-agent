import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import electron from "vite-plugin-electron/simple";
import path from "node:path";
import { builtinModules } from "node:module";
import pkg from "./package.json" with { type: "json" };

// ssh2 (and anything else listed as a real dependency) ships native bindings
// and must stay a real require() in the output, never bundled by Rollup —
// bundling it tries to parse its compiled .node binary as JS.
const externalModules = [
  "electron",
  ...builtinModules,
  ...builtinModules.map((m) => `node:${m}`),
  ...Object.keys(pkg.dependencies ?? {}),
];

export default defineConfig({
  root: "src/renderer",
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "src/shared"),
    },
  },
  plugins: [
    react(),
    electron({
      main: {
        entry: path.resolve(__dirname, "src/main/index.ts"),
        vite: {
          build: {
            outDir: path.resolve(__dirname, "dist-electron/main"),
            rollupOptions: { external: externalModules },
          },
        },
      },
      preload: {
        input: path.resolve(__dirname, "src/preload/index.ts"),
        vite: {
          build: {
            outDir: path.resolve(__dirname, "dist-electron/preload"),
            rollupOptions: {
              external: externalModules,
              // Electron preload scripts must be CommonJS here: contextIsolation +
              // sandbox: true (main/index.ts) doesn't support ESM preload on all
              // Electron versions, so force .js/cjs rather than the package's
              // default ESM output.
              output: {
                format: "cjs",
                entryFileNames: "index.js",
              },
            },
          },
        },
      },
    }),
  ],
  build: {
    outDir: path.resolve(__dirname, "dist/renderer"),
    emptyOutDir: true,
  },
});
