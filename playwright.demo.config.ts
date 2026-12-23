// อัด GIF เดโมของ README (สัปดาห์ 4 วัน 6) · ใช้ server และ fixture ชุดเดียวกับ E2E (playwright.config.ts)
// แยก config เพราะ: อัดวิดีโอทุกครั้ง (E2E อัดไม่ได้ ช้าและกินที่) · ไม่ให้ `pnpm e2e` / CI รันไฟล์นี้
// รัน: pnpm demo:gif

import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  testMatch: '**/*.record.ts',
  // ใช้แค่แอป · ไม่ต้อง build Storybook
  webServer: Array.isArray(base.webServer) ? base.webServer[0] : base.webServer,
  outputDir: 'test-results/demo',
  reporter: [['list']],
  use: { ...base.use, trace: 'off', screenshot: 'off' },
  // ตั้งใน project ไม่ใช่ use ด้านบน: devices['Desktop Chrome'] ใน project ทับ viewport ของ use (ได้ 1280×720 + แถบเทาใต้ภาพ)
  // วิดีโอขนาดเดียวกับ viewport → ภาพไม่ถูกย่อ · GIF ย่ออีกทีตอนแปลง (scripts/demo-gif.mjs)
  projects: base.projects!.map((p) => ({
    ...p,
    use: {
      ...p.use,
      viewport: { width: 1280, height: 800 },
      video: { mode: 'on', size: { width: 1280, height: 800 } },
    },
  })),
})
