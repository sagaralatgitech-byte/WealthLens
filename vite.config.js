import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

const PROXY_HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }

const apiProxies = {
  '/api/yahoo': {
    target: 'https://query1.finance.yahoo.com',
    changeOrigin: true,
    secure: true,
    rewrite: p => p.replace(/^\/api\/yahoo/, ''),
    headers: PROXY_HEADERS,
  },
  '/api/mfapi': {
    target: 'https://api.mfapi.in',
    changeOrigin: true,
    rewrite: p => p.replace(/^\/api\/mfapi/, ''),
  },
  '/api/coingecko': {
    target: 'https://api.coingecko.com',
    changeOrigin: true,
    rewrite: p => p.replace(/^\/api\/coingecko/, ''),
  },
  '/api/exchangerate': {
    target: 'https://api.exchangerate-api.com',
    changeOrigin: true,
    rewrite: p => p.replace(/^\/api\/exchangerate/, ''),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
  server: { proxy: apiProxies },
  preview: { proxy: apiProxies },
})
