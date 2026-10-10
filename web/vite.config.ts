import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const shared = fileURLToPath(new URL('../shared', import.meta.url));

export default defineConfig({
  plugins: [react()],
  // shared/types.ts and shared/constants.ts are the single source of truth for web, mobile and functions.
  resolve: { alias: { '@shared': shared } },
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
