import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: true },
  build: {
    // three.js alone is ~680 kB pre-gzip; raise the warning to silence
    // false alarms on that chunk (we've already isolated it).
    chunkSizeWarningLimit: 800,
    // Inline assets <= 4KB as data URIs so tiny icons don't each
    // cost an HTTP round-trip on first paint.
    assetsInlineLimit: 4096,
    // esbuild minify is faster than terser and good enough for
    // dead-code elimination on our React/three.js code.
    minify: 'esbuild',
    target: 'es2019',
    cssCodeSplit: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        // Split heavy third-party libs into their own cacheable chunks
        // so app-code changes don't bust the vendor cache (and vice
        // versa). The browser can load these in parallel.
        //
        // Using a function so we catch transitive node_modules imports,
        // not just the package's entry id. With an object spec, sub-
        // modules of e.g. react-dom or @react-three/drei get re-merged
        // into the main app chunk by default.
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('node_modules/three/')) return 'three';
          if (
            id.includes('node_modules/@react-three/fiber') ||
            id.includes('node_modules/@react-three/drei')
          ) {
            return 'react-three';
          }
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }
          // Everything else from node_modules goes into a shared
          // vendor chunk (small utility libs pulled in transitively).
          return 'vendor';
        },
      },
    },
  },
  esbuild: {
    // Strip console.log and debugger statements in production builds.
    drop: ['console', 'debugger'],
    legalComments: 'none',
  },
});
