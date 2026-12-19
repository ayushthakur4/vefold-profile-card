import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/Image 1.jpg': 'http://127.0.0.1:3000',
      '/Image 2.jpg': 'http://127.0.0.1:3000',
      '/Image 3.jpg': 'http://127.0.0.1:3000',
      '/Plane window.mp4': 'http://127.0.0.1:3000',
      '/plane window day.mp4': 'http://127.0.0.1:3000',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
