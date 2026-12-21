// flow หลัก 3 เส้น (สัปดาห์ 4 วัน 2) · หนึ่งเส้นต่อหนึ่งบทบาท
// เลือกเส้นที่ jsdom พิสูจน์ไม่ได้หรือพิสูจน์ได้ไม่ครบ: service worker จริง, layout จริง (pointer-events), focus ring จริง, dialog กันออกจากหน้า

import { columnTexts, expect, openAs, proposalsGrid, test } from './fixtures'

test('approver: กรองใบที่รออนุมัติของ SKU หนึ่ง → เลือก 3 แถว → อนุมัติที่เลือก → หายจากรายการ', async ({ page }) => {
  await openAs(page, 'approver', '/proposals')
  await expect(proposalsGrid(page)).toBeVisible()

  await page.getByRole('group', { name: 'กรองตามสถานะ' }).getByRole('button', { name: 'รออนุมัติ' }).click()
  await page.getByRole('searchbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' }).fill('SKU-0001')
  await expect(page).toHaveURL(/search=SKU-0001/)
  // ระหว่างโหลด ตารางยังแสดงผลชุดเดิม (keepPreviousData) → รอจนข้อมูลบนจอตรงกับฟิลเตอร์จริง
  await expect
    .poll(async () => {
      const skus = await columnTexts(page, 'SKU')
      const statuses = await columnTexts(page, 'สถานะ')
      return skus.length > 3 && skus.every((s) => s.startsWith('SKU-0001')) && statuses.every((s) => s === 'รออนุมัติ')
    })
    .toBe(true)

  const ids = (await columnTexts(page, 'ID')).slice(0, 3)
  for (const id of ids) await page.getByRole('checkbox', { name: `เลือก ${id}` }).check()
  await expect(page.getByRole('status').filter({ hasText: 'เลือกแล้ว 3 รายการ' })).toBeVisible()

  await page.getByRole('button', { name: 'อนุมัติ 3 รายการ' }).click()

  await expect(page.getByRole('status').filter({ hasText: 'อนุมัติแล้ว 3 รายการ' })).toBeVisible()
  // อนุมัติแล้ว = ไม่ตรงกับฟิลเตอร์ "รออนุมัติ" → โหลดใหม่แล้วหายจากรายการ
  await expect.poll(async () => (await columnTexts(page, 'ID')).filter((id) => ids.includes(id))).toEqual([])
  await expect(page.getByRole('status').filter({ hasText: 'ยังไม่ได้เลือก' })).toBeVisible()
})

test('planner: เปิด parameter จากรายการตัวอย่าง → แก้จุดสั่งซื้อ → จะออกโดยไม่บันทึกถูกถาม → บันทึก → กลับมาดูค่ายังอยู่', async ({
  page,
}) => {
  await openAs(page, 'planner', '/parameters')
  const samples = page.getByRole('list', { name: 'มี parameter แล้ว (ตัวอย่าง)' })
  const first = samples.getByRole('link').first()
  const href = await first.getAttribute('href')
  await first.click()

  const form = page.getByRole('form', { name: 'แก้ replenishment parameter' })
  const min = Number(await form.getByLabel('สต๊อกขั้นต่ำ (minStock)').inputValue())
  const max = Number(await form.getByLabel('สต๊อกสูงสุด (maxStock)').inputValue())
  const reorder = form.getByLabel('จุดสั่งซื้อ (reorderPoint)')
  const before = Number(await reorder.inputValue())
  // ค่าใหม่ต้องผ่านกฎ min ≤ จุดสั่งซื้อ ≤ max และต่างจากเดิม
  const next = before === min ? min + 1 : min
  expect(next).toBeLessThanOrEqual(max)
  await reorder.fill(String(next))

  // ยังไม่บันทึกแล้วกดเมนูไปหน้าอื่น → ถูกถาม · "อยู่ต่อ" ได้ focus ก่อน (Enter โดยไม่ตั้งใจแล้วไม่เสียงาน)
  await page.getByRole('navigation', { name: 'เมนูหลัก' }).getByRole('link', { name: 'Proposals' }).click()
  const dialog = page.getByRole('dialog', { name: 'ออกจากหน้านี้โดยไม่บันทึก?' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'อยู่ต่อ' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(reorder).toHaveValue(String(next))

  await form.getByRole('button', { name: 'บันทึก' }).click()
  await expect(page.getByRole('status').filter({ hasText: /^บันทึกแล้ว \(เวอร์ชัน \d+\)$/ })).toBeVisible()

  // บันทึกแล้วออกได้โดยไม่ถูกถาม · กลับมาที่เดิม (back) ค่าใหม่ยังอยู่
  await page.getByRole('navigation', { name: 'เมนูหลัก' }).getByRole('link', { name: 'Proposals' }).click()
  await expect(proposalsGrid(page)).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(href!)
  await expect(
    page.getByRole('form', { name: 'แก้ replenishment parameter' }).getByLabel('จุดสั่งซื้อ (reorderPoint)'),
  ).toHaveValue(String(next))
})

test('viewer: ลิงก์ที่มีฟิลเตอร์ → login → กลับมาพร้อมฟิลเตอร์ · ปุ่มอนุมัติกดไม่ได้ทุกทาง · ยิง API ตรงได้ 403', async ({
  page,
  consoleGuard,
}) => {
  // ท้าย test ตั้งใจยิง API ให้ได้ 403 · Chrome log ทุก response ที่เป็น 4xx/5xx
  consoleGuard.allow(/Failed to load resource: the server responded with a status of 403/)
  const approveRequests: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/api\/proposals\/[^/]+\/approve$/.test(r.url())) approveRequests.push(r.url())
  })

  await openAs(page, 'viewer', `/proposals?status=${encodeURIComponent('["PENDING_APPROVAL"]')}`)
  await expect(page).toHaveURL(/\/proposals\?status=/)
  await expect(
    page.getByRole('group', { name: 'กรองตามสถานะ' }).getByRole('button', { name: 'รออนุมัติ' }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => new Set(await columnTexts(page, 'สถานะ'))).toEqual(new Set(['รออนุมัติ']))

  await proposalsGrid(page)
    .getByRole('button', { name: /^ดูรายละเอียด / })
    .first()
    .click()
  const drawer = page.getByRole('dialog', { name: /^SKU-/ })
  const approve = drawer.getByRole('button', { name: 'อนุมัติ' })
  await expect(approve).toHaveAttribute('aria-disabled', 'true')
  await expect(approve).toHaveAccessibleDescription('อนุมัติหรือปฏิเสธใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer')

  // keyboard: Tab มาถึงได้ และมองเห็น focus ring (สัปดาห์ 3 วัน 4 เจอว่า style ของ Mui-disabled ลบทิ้ง)
  // ต้องกด Tab จริง: approve.focus() เป็น focus จากโค้ด เบราว์เซอร์ไม่ถือว่าเป็น :focus-visible (ไม่มี ring ให้ตรวจ)
  for (let i = 0; i < 10 && !(await approve.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await expect(approve).toBeFocused()
  await expect(approve).toHaveCSS('outline-style', 'solid')
  // เมาส์: pointer-events: none → คลิกทะลุไปโดนสิ่งที่อยู่ข้างหลัง (force = ข้ามการรอให้กดได้ของ Playwright)
  await approve.click({ force: true })
  await page.waitForTimeout(300)
  expect(approveRequests).toEqual([])

  // ข้ามหน้าจอ ยิง API ตรงด้วย token ของ viewer (แบบคนเปิด DevTools) → 403
  const direct = await page.evaluate(async () => {
    const json = { 'Content-Type': 'application/json' }
    const login = await fetch('/api/auth/login', { method: 'POST', headers: json, body: '{"username":"viewer"}' })
    const { accessToken } = (await login.json()) as { accessToken: string }
    const auth = { Authorization: `Bearer ${accessToken}` }
    const list = await fetch('/api/proposals?status=PENDING_APPROVAL&pageSize=1', { headers: auth })
    const { items } = (await list.json()) as { items: { id: string }[] }
    const res = await fetch(`/api/proposals/${items[0]!.id}/approve`, { method: 'POST', headers: auth })
    return { status: res.status, code: ((await res.json()) as { error: { code: string } }).error.code }
  })
  expect(direct).toEqual({ status: 403, code: 'FORBIDDEN' })
})
