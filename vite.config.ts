import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' → el mismo build funciona en GitHub Pages (/<repo>/),
// en S3 + CloudFront y en cualquier subruta.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
  },
} as never)
