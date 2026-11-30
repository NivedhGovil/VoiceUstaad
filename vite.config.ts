/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

/**
 * Which version this is: the commit (when git is there; a Docker build has no
 * .git) and when it was built, in IST. Shown small at the foot of the landing page and
 * in the menu, so anyone can tell at a glance whether a page is up to date.
 */
function buildStamp(): string {
  let commit = process.env.BUILD_COMMIT ?? '';
  if (!commit) {
    try {
      commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      commit = '';
    }
  }
  // India Standard Time (UTC + 5:30), whatever the build machine's own time zone.
  const ist = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 16).replace('T', ' ');
  return commit ? `${commit} · ${ist} IST` : `${ist} IST`;
}

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths, so the built app can be served from any folder
  // (Docker, a static host, or a sub-path such as GitHub Pages).
  base: './',
  plugins: [react()],
  define: { __APP_BUILD__: JSON.stringify(buildStamp()) },
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  // Never inline assets as data: URIs, so the server can keep a strict
  // Content-Security-Policy (fonts and images only from this origin).
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0 },
  test: {
    include: ['src/**/*.test.ts', 'server/**/*.test.ts'],
    environment: 'node',
  },
});
