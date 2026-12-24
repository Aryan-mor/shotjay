import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "electron-vite";
import { cpSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";
import { MEDIA_ORIGIN } from "./src/shared/media-url";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "font-src 'self' data:",
  `img-src 'self' data: blob: ${MEDIA_ORIGIN}`,
  `media-src 'self' blob: ${MEDIA_ORIGIN}`,
  "style-src 'self' 'unsafe-inline'",
].join("; ");

/** Builds only: the dev server needs inline scripts for hot reload. */
const contentSecurityPolicy = (): Plugin => ({
  apply: "build",
  name: "content-security-policy",
  transformIndexHtml: () => [
    {
      attrs: { content: CONTENT_SECURITY_POLICY, "http-equiv": "Content-Security-Policy" },
      injectTo: "head-prepend",
      tag: "meta",
    },
  ],
});

const MIGRATIONS = path.resolve(import.meta.dirname, "../../packages/db/migrations");

const SPEECH_WASM = path.resolve(import.meta.dirname, "../../packages/speech/wasm/tinyasr.wasm");

/** The app reads its database migrations and the speech code from next to the main bundle. */
const copyFiles = (): Plugin => ({
  name: "copy-files",
  writeBundle: ({ dir = "" }) => {
    cpSync(MIGRATIONS, path.join(dir, "migrations"), { recursive: true });
    cpSync(SPEECH_WASM, path.join(dir, "tinyasr.wasm"));
  },
});

export default defineConfig({
  main: { plugins: [copyFiles()] },
  preload: {
    build: {
      // A sandboxed preload must be one CommonJS file with its dependencies inside.
      externalizeDeps: false,
      rolldownOptions: { output: { entryFileNames: "[name].cjs", format: "cjs" } },
    },
  },
  renderer: {
    plugins: [react(), tailwindcss(), contentSecurityPolicy()],
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "src/renderer/src") } },
  },
});
