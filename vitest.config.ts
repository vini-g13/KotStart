import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test-setup.ts',
    // Tests must not depend on a developer's .env: no Google client ID means the e-mail form shows directly.
    env: { VITE_GOOGLE_CLIENT_ID: '' },
  },
})
