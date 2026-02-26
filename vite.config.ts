// for production

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

 export default defineConfig({
  plugins: [react()],
  server: {
    host: 'nambisposfuel.co.tz',
    port: 5173,        // Frontend dev server; backend at nambisposfuel.co.tz
    proxy: {
      '/api': {
        target: 'http://nambisposfuel.co.tz',
        changeOrigin: true,
      },
    },
  },
})
// for development (localhost)
// export default defineConfig({
//   plugins: [react()],
//   server: {
//     host: 'localhost',
//     port: 5173,
//     proxy: { '/api': { target: 'http://localhost:5558', changeOrigin: true } },
//   },
// })