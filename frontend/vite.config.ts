import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    // El mismo puerto que PUBLIC_URL en .env.example
    port: 5190,
    strictPort: true,
    // 8010 y no 8000: ese es el de PiarApp, y en 001 hacen falta las dos a la vez
    proxy: { '/api': 'http://127.0.0.1:8010', '/uploads': 'http://127.0.0.1:8010' },
  },
  test: {
    environment: 'jsdom',
    // Para comprobar los colores: por defecto llegan vacíos
    css: true,
    setupFiles: './src/pruebas.ts',
    unstubGlobals: true,
    restoreMocks: true,
  },
})
