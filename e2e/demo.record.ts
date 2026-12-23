// อัดวิดีโอเดโมสำหรับ README (สัปดาห์ 4 วัน 6) · ไม่ใช่ test: ไม่ได้ตรวจอะไรเพิ่มจาก flows.e2e.ts
// รัน: pnpm demo:gif (อัดด้วย playwright.demo.config.ts แล้วแปลงเป็น GIF ด้วย scripts/demo-gif.mjs)
//
// ทำไมอัดจาก Playwright ไม่ใช่อัดหน้าจอเอง: อัดซ้ำได้ทุกครั้งที่หน้าตาเปลี่ยน ได้ภาพเหมือนเดิม (mock ใช้ seed ตายตัว)
// ใช้ expect แค่เพื่อ "รอ" ให้หน้าพร้อมก่อนไปฉากต่อไป · ถ้าหน้าเปลี่ยนจนหาปุ่มไม่เจอ สคริปต์จะล้มแทนที่จะอัดภาพผิด

import { columnTexts, expect, proposalsGrid, test } from './fixtures'

// เร็วพอให้ GIF สั้น แต่ยังเห็นสถานะกำลังโหลด/กำลังบันทึกแวบหนึ่ง
test.use({ latency: '0' })

/** Playwright ไม่อัดเคอร์เซอร์ของเมาส์ · วาดจุดตามตำแหน่งเมาส์เองให้คนดูรู้ว่ากดตรงไหน */
async function showCursor(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const dot = document.createElement('div')
      dot.setAttribute('aria-hidden', 'true')
      Object.assign(dot.style, {
        position: 'fixed',
        width: '18px',
        height: '18px',
        margin: '-9px 0 0 -9px',
        borderRadius: '50%',
        background: 'rgba(229, 57, 53, 0.45)',
        border: '2px solid #c62828',
        pointerEvents: 'none',
        zIndex: '99999',
        left: '-40px',
        top: '-40px',
        transition: 'transform 120ms',
      })
      document.body.append(dot)
      addEventListener(
        'mousemove',
        (e) => Object.assign(dot.style, { left: `${e.clientX}px`, top: `${e.clientY}px` }),
        true,
      )
      addEventListener('mousedown', () => (dot.style.transform = 'scale(0.6)'), true)
      addEventListener('mouseup', () => (dot.style.transform = ''), true)
    })
  })
}

/** เลื่อนเมาส์ไปที่ element ก่อนกด (ภาพเห็นเคอร์เซอร์เคลื่อน ไม่ใช่วาร์ป) */
async function glideClick(page: import('@playwright/test').Page, locator: import('@playwright/test').Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('หา element ไม่เจอบนจอ')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 })
  await page.waitForTimeout(150)
  await locator.click()
}

const pause = (page: import('@playwright/test').Page, ms = 900) => page.waitForTimeout(ms)

test('demo', async ({ page, consoleGuard }) => {
  test.setTimeout(120_000)
  // ฉาก 4 ตั้งใจให้เซิร์ฟเวอร์ตอบ 500 (คำสั่งอนุมัติ และการโหลดรายการใหม่ที่ยิงตามมาก่อนปิด error)
  consoleGuard.allow(/Failed to load resource: the server responded with a status of 500/)
  await showCursor(page)

  // 1) เปิดลิงก์ที่ต้อง login → หน้า login → เลือกบทบาท → กลับมาที่หน้าเดิม
  await page.goto('/proposals')
  await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ (mock)' })).toBeVisible()
  await pause(page)
  await glideClick(page, page.getByRole('button', { name: 'approver' }))
  await expect(proposalsGrid(page)).toBeVisible()
  await pause(page)

  // 2) กรอง: สถานะรออนุมัติ + ค้นหา SKU (ฟิลเตอร์เข้า URL)
  await glideClick(page, page.getByRole('group', { name: 'กรองตามสถานะ' }).getByRole('button', { name: 'รออนุมัติ' }))
  const search = page.getByRole('searchbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' })
  await glideClick(page, search)
  await search.pressSequentially('SKU-0001', { delay: 90 })
  await expect(page).toHaveURL(/search=SKU-0001/)
  await expect.poll(async () => (await columnTexts(page, 'SKU')).every((s) => s.startsWith('SKU-0001'))).toBe(true)
  await pause(page)

  // 3) เลือก 3 แถว → อนุมัติที่เลือก → หายจากรายการ
  const ids = (await columnTexts(page, 'ID')).slice(0, 4)
  for (const id of ids.slice(0, 3)) await glideClick(page, page.getByRole('checkbox', { name: `เลือก ${id}` }))
  await pause(page, 500)
  await glideClick(page, page.getByRole('button', { name: 'อนุมัติ 3 รายการ' }))
  await expect(page.getByRole('status').filter({ hasText: 'อนุมัติแล้ว 3 รายการ' })).toBeVisible()
  await pause(page, 1500)

  // 4) อนุมัติทีละแถวแต่เซิร์ฟเวอร์ตอบ 500 → แถวกลับเป็น "รออนุมัติ" (rollback) + บอกว่าทำอะไรต่อได้
  const target = ids[3]
  await page.evaluate(() => localStorage.setItem('mock.forceError', '500'))
  await glideClick(page, page.getByRole('button', { name: `อนุมัติ ${target}` }))
  await expect(page.getByRole('alert').filter({ hasText: `อนุมัติ ${target} ไม่สำเร็จ` })).toBeVisible()
  await page.evaluate(() => localStorage.removeItem('mock.forceError'))
  await pause(page, 2500)
  await glideClick(page, page.getByRole('alert').getByRole('button', { name: 'ลองใหม่' }))
  await expect(page.getByRole('alert')).toBeHidden()
  await pause(page, 1200)

  // 5) Exceptions: 50,000 แถว เลื่อนได้ลื่นเพราะ DOM มีแค่แถวที่มองเห็น (virtualization)
  await glideClick(page, page.getByRole('navigation', { name: 'เมนูหลัก' }).getByRole('link', { name: 'Exceptions' }))
  const region = page.getByRole('region', { name: 'ตาราง exception (เลื่อนดูได้)' })
  await expect(page.getByRole('table', { name: 'รายการ exception' })).toBeVisible()
  await pause(page, 700)
  const box = await region.boundingBox()
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2, { steps: 10 })
  for (let i = 0; i < 24; i++) {
    await page.mouse.wheel(0, 900)
    await page.waitForTimeout(60)
  }
  await pause(page, 900)

  // 6) Dashboard: กราฟคาดการณ์เทียบยอดจริง + exception แยกตามชนิด
  await glideClick(page, page.getByRole('navigation', { name: 'เมนูหลัก' }).getByRole('link', { name: 'Dashboard' }))
  await expect(page.locator('.recharts-line-curve').first()).toBeVisible()
  await pause(page, 1200)
  const forecast = page
    .locator('.recharts-surface')
    .filter({ has: page.locator('.recharts-line-curve') })
    .first()
  await forecast.scrollIntoViewIfNeeded()
  await pause(page, 600)
  const c = await forecast.boundingBox()
  for (const x of [0.2, 0.45, 0.7, 0.9]) {
    await page.mouse.move(c!.x + c!.width * x, c!.y + c!.height * 0.5, { steps: 12 })
    await pause(page, 700)
  }
  await pause(page, 1200)
})
