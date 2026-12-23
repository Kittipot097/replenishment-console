// axe ทุกหน้า ในเบราว์เซอร์จริง (สัปดาห์ 4 วัน 2)
//
// ต่างจาก accessibility.test.tsx (Vitest/jsdom): ตรวจ color-contrast ได้ (jsdom ไม่มีสีจริง ต้องปิดกฎนี้)
// สัปดาห์ 2–3 สี (เมนู 4.22:1, ชิปรออนุมัติ 3.11:1) เจอเพราะเปิด axe ด้วยมือใน Chrome · ตอนนี้ตรวจทุกครั้งที่รัน
// latency 0: ไม่มีอะไรต้องรอ หน้านิ่งตอนตรวจ

import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, openAs, proposalsGrid, test } from './fixtures'

test.use({ latency: '0' })

/** WCAG 2.2 ระดับ AA (รวม A) · ไม่รวม best-practice ของ axe ที่ไม่ใช่เกณฑ์ */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function violations(page: Page) {
  // ไม่มีส่วนไหนกำลังโหลดอยู่ (aria-busy) · ตรวจตอนที่หน้าเป็นแบบที่ผู้ใช้เห็นจริง
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  // รอ CSS transition จบก่อน: ปุ่ม "บันทึก" เปลี่ยนจากเทาเป็นน้ำเงินใน ~250ms หลังพิมพ์ · axe วัดกลางทางได้ contrast 1.19–4.46
  // สุ่มตามจังหวะ (notes วัน 2 ข้อ 4.2) · รอเฉพาะ transition: animation ที่วนไม่จบ (วงกลมหมุนตอนโหลด) จะทำให้รอตลอดไป
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => !(a instanceof CSSTransition) || a.playState !== 'running'),
  )
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  // ข้อความที่อ่านออกตอนล้ม: กฎ + element 3 ตัวแรก
  return violations.map(
    (v) =>
      `${v.id}: ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(' | ')}`,
  )
}

test('หน้า login (ยังไม่ login แล้วเปิดหน้าที่ต้อง login)', async ({ page }) => {
  await page.goto('/proposals')
  await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ (mock)' })).toBeVisible()
  expect(await violations(page)).toEqual([])
})

test('API Playground (ไม่ต้อง login)', async ({ page }) => {
  await page.goto('/playground')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(await violations(page)).toEqual([])
})

const PAGES: [name: string, path: string, ready: (page: Page) => Promise<void>][] = [
  ['Dashboard', '/dashboard', (p) => expect(p.locator('.recharts-line-curve').first()).toBeVisible()],
  [
    'Exceptions (50,000 แถว)',
    '/exceptions',
    (p) => expect(p.getByRole('table', { name: 'รายการ exception' })).toBeVisible(),
  ],
  ['ค้นหา parameter', '/parameters', (p) => expect(p.getByRole('form', { name: 'เลือก SKU และสาขา' })).toBeVisible()],
  ['Race Lab', '/race-lab', (p) => expect(p.getByRole('heading', { level: 1 })).toBeVisible()],
]

for (const [name, path, ready] of PAGES) {
  test(`${name} (approver)`, async ({ page }) => {
    await openAs(page, 'approver', path)
    await ready(page)
    expect(await violations(page)).toEqual([])
  })
}

// ทีละสถานะ + เปิด drawer ของแถวแรก: ชิปแต่ละสถานะมีสีของตัวเอง
//   - หน้าแรกที่ไม่กรองอาจไม่มีบางสถานะบนจอเลย → axe ไม่ได้ตรวจสีนั้น (ชิป "รออนุมัติ" 3.11:1 หลุดมาตั้งแต่สัปดาห์ 1 เพราะแบบนี้)
//   - ชิปในตารางอยู่ในกล่องที่เลื่อนได้ (สูง 600px) · axe ตัดสินสีไม่ได้ ("พื้นหลังถูกบังบางส่วน") จัดเป็น incomplete ไม่ใช่ violation
//     ลองคืนสีเดิมแล้วหน้าที่กรอง "รออนุมัติ" ไม่ล้มเลย (notes วัน 2 ข้อ 4.4) · ชิปตัวเดียวกันใน drawer ตรวจได้ → ตรวจตอน drawer เปิด
for (const status of ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED']) {
  test(`Proposals + drawer: สถานะ ${status} (approver)`, async ({ page }) => {
    await openAs(page, 'approver', `/proposals?status=${encodeURIComponent(JSON.stringify([status]))}`)
    await proposalsGrid(page)
      .getByRole('button', { name: /^ดูรายละเอียด / })
      .first()
      .click()
    const drawer = page.getByRole('dialog', { name: /^SKU-/ })
    await expect(drawer.getByRole('table', { name: /ขายจริงเทียบคาดการณ์/ })).toBeVisible()
    expect(await violations(page)).toEqual([])
  })
}

test('แก้ parameter (planner · ฟอร์มที่มี error ของช่องกรอก)', async ({ page }) => {
  await openAs(page, 'planner', '/parameters')
  await page.getByRole('list', { name: 'มี parameter แล้ว (ตัวอย่าง)' }).getByRole('link').first().click()
  const form = page.getByRole('form', { name: 'แก้ replenishment parameter' })
  await form.getByLabel('สต๊อกขั้นต่ำ (minStock)').fill('-1')
  await form.getByLabel('จุดสั่งซื้อ (reorderPoint)').focus() // ออกจากช่อง → แสดง error (mode onTouched)
  await expect(form.getByText(/./).and(form.locator('.Mui-error')).first()).toBeVisible()
  expect(await violations(page)).toEqual([])
})

test('drawer รายละเอียด (viewer · ปุ่มอนุมัติกดไม่ได้พร้อมเหตุผล)', async ({ page }) => {
  await openAs(page, 'viewer', `/proposals?status=${encodeURIComponent('["PENDING_APPROVAL"]')}`)
  await proposalsGrid(page)
    .getByRole('button', { name: /^ดูรายละเอียด / })
    .first()
    .click()
  const drawer = page.getByRole('dialog', { name: /^SKU-/ })
  await expect(drawer.getByRole('table', { name: /ขายจริงเทียบคาดการณ์/ })).toBeVisible()
  expect(await violations(page)).toEqual([])
})
