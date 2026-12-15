import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
// ใช้ defineConfig ของ vitest/config เพื่อให้ใส่ key `test` ได้ในไฟล์เดียว
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    // ต้องอยู่ก่อน react() · สร้าง src/routeTree.gen.ts จากไฟล์ใน src/routes/ และแยกโค้ดของแต่ละ route ออกเป็น chunk
    tanstackRouter({ target: 'react', autoCodeSplitting: true, quoteStyle: 'single', semicolons: false }),
    react(),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // สร้างข้อมูล 50,000 แถวครั้งแรกใช้เวลาพอสมควร
    testTimeout: 20_000,
  },
})
