import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  build: { outDir: mode === 'demo' ? 'demo-build' : 'build', assetsInlineLimit: 0 },
  resolve: { alias: mode === 'demo' ? { '@forge/bridge': path.resolve(__dirname, 'src/mockBridge.js') } : {} },
  server: { fs: { allow: ['..', '../..'] } },
}));
