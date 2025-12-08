import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const proxyTarget = 'http://localhost:8080'
const mkProxy = () => ({
  target: proxyTarget,
  changeOrigin: true,
  secure: false,
  cookieDomainRewrite: '',
  configure: (proxy: any) => {
    proxy.on('proxyRes', (proxyRes: any) => {
      const loc = proxyRes.headers?.location as string | undefined
      if (loc && loc.startsWith('http://localhost:8080')) {
        proxyRes.headers.location = loc.replace('http://localhost:8080', 'http://localhost:5173')
      }
      const setCookie = proxyRes.headers?.['set-cookie'] as string[] | undefined
      if (Array.isArray(setCookie)) {
        proxyRes.headers['set-cookie'] = setCookie.map((c) => c.replace(/;\s*Domain=[^;]+/i, ''))
      }
    })
  }
})

export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': mkProxy(),
      '/users': mkProxy(),
      '/login': mkProxy(),
      '/logout': mkProxy(),
      '/error': mkProxy(),
      '/v3': mkProxy(),
      '/swagger-ui': mkProxy()
    }
  },
  plugins: [react()]
})
