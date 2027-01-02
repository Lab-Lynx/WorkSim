import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },

  build: {
    rollupOptions: {
      output: {
        // Split the stable, eagerly-loaded vendor libraries into their own
        // chunks so they cache across app-code releases and download in
        // parallel. Route chunks (and lazy libraries like recharts) are left to
        // Vite's default splitting, which keeps them lazy.
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (/[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id))
            return 'react-vendor';
          if (id.includes('@tanstack')) return 'react-query';
          if (id.includes('framer-motion') || id.includes('motion-dom') || id.includes('motion-utils'))
            return 'motion';
          return undefined;
        },
      },
    },
  },

  server: {
    port: 5173,
    strictPort: true, // Forces Vite to error out instead of switching ports automatically
  },
});
