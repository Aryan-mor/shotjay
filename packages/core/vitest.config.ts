import { defineConfig } from "vitest/config";

export default defineConfig({
  // Tests and their setup run ffmpeg many times, which is slow on the CI machines for macOS.
  test: { hookTimeout: 30_000, testTimeout: 30_000 },
});
