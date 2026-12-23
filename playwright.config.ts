// E2E (สัปดาห์ 4 วัน 2) · เบราว์เซอร์จริง + production build จริง + MSW ใน service worker (ไม่มี backend)
//
// ต่างจาก Vitest (jsdom): มี layout, สีจริง, focus จริง, service worker จริง · jsdom ไม่มีของพวกนี้
// (เรื่องที่สัปดาห์ 2–3 ต้องไปตรวจด้วยมือในเบราว์เซอร์ เช่น color-contrast, ปุ่มที่ focus แล้วมองไม่เห็น)
//
// เบราว์เซอร์: ในเครื่องใช้ Google Chrome ที่ติดตั้งอยู่ (channel: 'chrome') ไม่ต้องดาวน์โหลด chromium ของ Playwright
//   บน CI ใช้ chromium ของ Playwright (`pnpm exec playwright install --with-deps chromium` บนเครื่องของ GitHub)
//   → ภาพ snapshot ต่างกันตาม OS/เบราว์เซอร์/font จึงแยกไฟล์ตาม {platform} (ดู notes วัน 2 ข้อ 2.4)

import { defineConfig, devices } from '@playwright/test'

const PORT = 4180
const CI = !!process.env.CI

export default defineConfig({
  testDir: 'e2e',
  // ไม่ใช้ .spec.ts: Vitest เก็บ *.spec.ts / *.test.ts ทุกที่ไปรันเองด้วย
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: CI,
  // ไม่ retry: test ที่ผ่านเพราะลองรอบสองคือ test ที่ล้มแบบสุ่ม ต้องรู้ ไม่ใช่ซ่อน
  retries: 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    viewport: { width: 1366, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}-{projectName}-{platform}{ext}',
  expect: {
    // threshold = สีต่างกันแค่ไหนถึงนับว่า pixel ต่าง (pixelmatch, 0–1) · ค่าเริ่มต้น 0.2 หลวมจนฟ้า #257de0 กับเขียว #00b894
    // นับเป็นสีเดียวกัน → เปลี่ยนสีกราฟทั้งเส้นแล้ว test ไม่ล้ม (notes วัน 2 ข้อ 4.3) · 0.05 จับได้ และยังไม่สนใจสีที่ตาแยกไม่ออก
    // ขอบหยักของเส้น (anti-aliasing) pixelmatch แยกจัดการเองไม่นับอยู่แล้ว
    // maxDiffPixels = ยอมให้ต่างได้กี่ pixel · เดิม maxDiffPixelRatio 0.002 (0.2% ≈ 3,500 pixel ของภาพทั้งหน้า)
    // เปลี่ยนเมนูด้านบนทั้งแถบจากตัวพิมพ์ใหญ่เป็นเล็ก = 2,462 pixel → ผ่าน (สัปดาห์ 4 วัน 4) · วัดสัญญาณรบกวนจริงได้ 0 pixel (5 รอบ)
    // 100 = เผื่อ Chrome ในเครื่องอัปเดตตัวเองแล้ววาดตัวอักษรต่างไปเล็กน้อย
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', threshold: 0.05, maxDiffPixels: 100 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(CI ? {} : { channel: 'chrome' }) } }],
  webServer: [
    {
      command: 'pnpm e2e:serve',
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
    // สัปดาห์ 4 วัน 4: Storybook ที่ build แล้ว · ตรวจทุก story ในเบราว์เซอร์จริง (สีตรวจได้ ต่างจาก jsdom)
    {
      // root = storybook-static: Vite 8 ไม่ยอมให้มี vite preview สองตัวจาก root เดียวกัน (ตัวแรกคือแอปที่ 4180)
      command: 'pnpm storybook:build && vite preview storybook-static --outDir . --port 6007 --strictPort',
      url: 'http://localhost:6007/index.json',
      reuseExistingServer: !CI,
      timeout: 180_000,
    },
  ],
})
