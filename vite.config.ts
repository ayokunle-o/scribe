import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// One build serves both outputs: the web app (Cloudflare) and the Android app (Capacitor copies dist/).
export default defineConfig({
  plugins: [svelte()],
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 900 },
  define: { __VERSION__: JSON.stringify(process.env.npm_package_version ?? '2.0.0') },
});
