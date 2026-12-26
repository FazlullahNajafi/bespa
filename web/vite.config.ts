import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * GitHub Pages serves a project site from a subpath — `/bespa/`, not `/` — so every
 * built asset URL has to carry it or the page loads and stays blank with 404s for its
 * own JavaScript. The workflow sets `PAGES_BASE`; locally it stays `/`, because a dev
 * server on a subpath is a nuisance for no gain.
 */
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  plugins: [react()],
});
