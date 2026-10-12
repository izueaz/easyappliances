import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const shared = fileURLToPath(new URL('../shared', import.meta.url));
const core = fileURLToPath(new URL('../core', import.meta.url));
const firebasePkg = fileURLToPath(new URL('./node_modules/firebase', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // shared/types.ts and shared/constants.ts are the single source of truth for web, mobile and functions.
  // /core is shared with the Android app and sits outside web/, so it cannot find web/node_modules by itself:
  // point its `firebase/...` imports at the one copy this app installs (also avoids two copies of Firebase).
  resolve: { alias: [
    { find: '@shared', replacement: shared },
    { find: '@core', replacement: core },
    { find: /^firebase\/(.*)$/, replacement: `${firebasePkg}/$1` },
  ] },
  server: { port: 5173, fs: { allow: ['..'] } },
  build: {
    outDir: 'dist',
    sourcemap: true,
    // Firebase and React change rarely — separate chunks stay cached across app releases.
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Functions + Storage stay with the lazily loaded blaze services.
          if (/node_modules\/(@firebase|firebase)\/(functions|storage)/.test(id)) return undefined;
          if (id.includes('node_modules/@firebase/firestore') || id.includes('node_modules/firebase/firestore')) return 'firebase-firestore';
          if (id.includes('node_modules/@firebase/') || id.includes('node_modules/firebase/')) return 'firebase';
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react';
          return undefined;
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
});
