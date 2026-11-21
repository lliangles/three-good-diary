import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// 本機開發同時啟動 `vercel dev`（預設 port 3000）即可透過 Vite proxy 存取 Serverless API。
// 若未啟動 vercel dev，請在前端加上 ?demo=1 或將 VITE_DEMO_MODE=true，走純前端預覽模式。
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: process.env.VITE_DEV_API_TARGET || 'http://localhost:3000',
        changeOrigin: true,
        secure: false
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false
  }
});
