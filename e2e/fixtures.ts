// ของที่ทุก E2E ใช้ร่วมกัน (สัปดาห์ 4 วัน 2)
//
// 1. ตั้งค่า mock ก่อนแอปโหลด (addInitScript รันก่อน script ของหน้าในทุกการโหลด รวม reload)
//    ค่าเริ่มต้น: latency "random" (200–1500ms ต่อ request) เหมือนที่ใช้ตอน dev · test ต้องรอเป็น ไม่ใช่ผ่านเพราะเร็ว
//    ภาพ snapshot / axe ใช้ "0" (ไม่มีอะไรต้องรอ ภาพนิ่งกว่า)
// 2. login ผ่านหน้า login จริง (token อยู่ใน memory · reload = ต้อง login ใหม่ เหมือนผู้ใช้)
// 3. error ใน console หรือ exception ที่ไม่มีใครจับ = test ล้ม · ผู้ใช้ไม่เห็น console แต่นั่นคือบั๊กที่ยังไม่มีใครรู้

import { test as base, expect, type Page } from '@playwright/test'

type Role = 'viewer' | 'planner' | 'approver'

interface Options {
  latency: '0' | 'random' | 'slow'
}

interface ConsoleGuard {
  /** error ที่ test นี้ตั้งใจให้เกิด เช่น ยิง API ให้ได้ 403 (Chrome log "Failed to load resource" ทุกครั้งที่ได้ 4xx/5xx) */
  allow(pattern: RegExp): void
}

export const test = base.extend<Options & { consoleGuard: ConsoleGuard }>({
  latency: ['random', { option: true }],

  page: async ({ page, latency }, use, testInfo) => {
    await page.addInitScript((value) => {
      localStorage.setItem('mock.latency', value)
      localStorage.setItem('mock.errorRate', '0')
    }, latency)
    // "[MSW] Mocking enabled." = worker.start() ใน main.tsx จบแล้ว (MSW พิมพ์ตอน enable() เสร็จ)
    // แยกสองอาการของข้อ 4.1 ได้: ไม่เคยขึ้น = แอปไม่ render เพราะรอ worker · ขึ้นแล้วแต่ request ค้าง = worker ส่งต่อแล้วหน้าเว็บไม่ตอบ
    let mswStarted = false
    page.on('console', (m) => {
      if (m.text().includes('Mocking enabled')) mswStarted = true
    })
    await use(page)
    // หลักฐานสำหรับอาการค้างที่ยังไม่รู้สาเหตุ (notes วัน 2 ข้อ 4.1): request ค้างไม่มีคำตอบ / แอปไม่ขึ้นเลย
    // ทั้งสองแบบผ่าน service worker ของ MSW → ถ้าล้ม แนบสถานะของ worker ไว้ดูครั้งหน้า
    if (testInfo.status !== testInfo.expectedStatus) {
      const sw = await page
        .evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration()
          return {
            controller: navigator.serviceWorker.controller?.state ?? null,
            active: reg?.active?.state ?? null,
            installing: reg?.installing?.state ?? null,
            waiting: reg?.waiting?.state ?? null,
            pending: performance
              .getEntriesByType('resource')
              .filter((e) => (e as PerformanceResourceTiming).responseEnd === 0)
              .map((e) => e.name),
          }
        })
        .catch((e: unknown) => ({ error: String(e) }))
      await testInfo.attach('service-worker.json', {
        body: JSON.stringify({ mswStarted, ...sw }, null, 2),
        contentType: 'application/json',
      })
    }
  },

  consoleGuard: [
    async ({ page }, use) => {
      const errors: string[] = []
      const allowed: RegExp[] = []
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      page.on('console', (m) => {
        // ใส่ URL ต้นทางด้วย: "Failed to load resource: 404" ไม่บอกว่าไฟล์ไหน (สัปดาห์ 4 วัน 4)
        if (m.type() === 'error') errors.push(`console.error: ${m.text()} @ ${m.location().url}`)
      })
      await use({ allow: (pattern) => allowed.push(pattern) })
      // อนุญาตเป็นรายข้อความที่ test ประกาศเอง ไม่ปิดทั้งหมด: error อื่นที่ไม่ได้คาดไว้ยังทำให้ล้ม
      const unexpected = errors.filter((e) => !allowed.some((p) => p.test(e)))
      expect(unexpected, 'มี error ใน console ระหว่าง test').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** เปิด path ที่ต้อง login → ถูกพาไปหน้า login → เลือกบทบาท → กลับมาที่ path เดิม (route guard ของสัปดาห์ 3 วัน 4) */
export async function openAs(page: Page, role: Role, path: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ (mock)' })).toBeVisible()
  await page.getByRole('button', { name: role }).click()
  await expect(page.getByRole('navigation', { name: 'เมนูหลัก' })).toBeVisible()
}

export const proposalsGrid = (page: Page) => page.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })

/** ข้อความในคอลัมน์ `label` ของทุกแถว · หาคอลัมน์จากหัวคอลัมน์ (เหมือน columnTexts ใน src/test/utils.tsx) */
export async function columnTexts(page: Page, label: string) {
  const grid = proposalsGrid(page)
  const headers = await grid.getByRole('columnheader').allTextContents()
  // ตารางยังไม่ขึ้น (กำลังโหลด) → ยังไม่มีอะไรให้อ่าน · คืนค่าว่างให้ expect.poll ลองใหม่
  // (poll ของ Playwright ไม่ลองใหม่ถ้า callback throw · ล้มทันที)
  if (headers.length === 0) return []
  const index = headers.findIndex((h) => h.startsWith(label))
  // มีหัวคอลัมน์แล้วแต่ไม่มีชื่อนี้ = test ใช้ชื่อผิด → ล้มทันทีดีกว่ารอจน timeout
  if (index < 0) throw new Error(`ไม่พบคอลัมน์ ${label} (มี: ${headers.join(', ')})`)
  const rows = grid.getByRole('row')
  const n = await rows.count()
  const texts: string[] = []
  for (let i = 1; i < n; i++) texts.push((await rows.nth(i).getByRole('gridcell').nth(index).textContent()) ?? '')
  return texts
}
