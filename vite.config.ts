import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the built page also works in a subfolder
  base: './',
  build: { target: 'es2022', modulePreload: false },
  // Generous, because the tests really draw every frame
  test: { environment: 'node', testTimeout: 60_000 },
});
