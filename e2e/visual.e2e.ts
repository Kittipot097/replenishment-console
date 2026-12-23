// visual snapshot ของ dashboard (สัปดาห์ 4 วัน 2)
//
// กันอะไร: การเปลี่ยนที่ test อื่นมองไม่เห็นแต่ผู้ใช้เห็น เช่น theme เปลี่ยนสี, แกนกราฟหาย, ป้ายทับกัน, layout เลื่อน
// (สัปดาห์ 3 วัน 3 เจอ 5 เรื่องแบบนี้ด้วยตา ไม่มี test ไหนจับได้)
// ทำไมเฉพาะ dashboard: กราฟเป็น SVG ที่ jsdom วาดไม่ได้ · หน้าอื่นตรวจด้วย role/ข้อความได้อยู่แล้ว
//
// ข้อมูลนิ่ง: mock สร้างจาก seed ตายตัว · forecast ใช้ช่วงวันที่ตายตัว (2026-09-03 → 2026-12-01) · เขตเวลากำหนดใน config
// ภาพต้นแบบแยกตาม OS ({platform} ใน playwright.config.ts): font และการวาดตัวอักษรของ macOS กับ Linux ต่างกัน
// อัปเดตภาพเมื่อตั้งใจเปลี่ยนหน้าตา: pnpm e2e:update แล้วดูภาพใหม่ใน diff ก่อน commit
// pnpm e2e:update เขียนเฉพาะภาพที่ test "ล้ม" · เปลี่ยนเล็กน้อยไม่ถึงเกณฑ์ (maxDiffPixels) แล้วอยากเก็บภาพใหม่:
//   pnpm exec playwright test e2e/visual.e2e.ts --update-snapshots=all (สัปดาห์ 4 วัน 4 เจอ)

import { existsSync } from 'node:fs'
import { expect, openAs, test } from './fixtures'

test.use({ latency: '0' })

test('dashboard (viewer · SKU-000001 · รายวัน)', async ({ page }, testInfo) => {
  // ภาพต้นแบบแยกตามระบบ · บน CI ถ้ายังไม่มีภาพของระบบนั้น → ข้ามพร้อมบอกเหตุผล (เห็นใน report ว่า skipped)
  // ไม่ใช้ --update-snapshots=missing ใน CI: test จะ "ผ่าน" ด้วยการเขียนภาพใหม่ทุกรอบ = ไม่ได้เทียบอะไรเลย
  // สร้างภาพของ Linux: pnpm e2e:baseline:linux (Docker · image เดียวกับ job e2e) หรือ workflow "visual baseline (linux)"
  // ในเครื่องยังล้มถ้าไม่มีภาพ (ให้รู้ว่าต้องสร้าง)
  test.skip(
    !!process.env.CI && !process.env.VISUAL_BASELINE && !existsSync(testInfo.snapshotPath('dashboard.png')),
    `ยังไม่มีภาพต้นแบบของ ${process.platform} · pnpm e2e:baseline:linux หรือ workflow "visual baseline (linux)" แล้ว commit ภาพ`,
  )
  await openAs(page, 'viewer', '/dashboard')
  await expect(page.getByRole('heading', { name: 'ภาพรวม (Dashboard)' })).toBeVisible()
  await expect(page.locator('.recharts-line-curve').first()).toBeVisible()
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible()
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  // toHaveScreenshot ถ่ายซ้ำจนสองภาพติดกันเหมือนกัน → แอนิเมชันของ Recharts (JS ไม่ใช่ CSS) จบก่อนเทียบ
  await expect(page).toHaveScreenshot('dashboard.png', { fullPage: true })
})
