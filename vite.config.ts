import react from '@vitejs/plugin-react'
// ใช้ defineConfig ของ vitest/config เพื่อให้ใส่ key `test` ได้ในไฟล์เดียว
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // สร้างข้อมูล 50,000 แถวครั้งแรกใช้เวลาพอสมควร
    testTimeout: 20_000,
  },
})
