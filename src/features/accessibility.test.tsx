// สัปดาห์ 2 วัน 6: รัน axe ทุกหน้าหลัก ในสภาพที่ผู้ใช้เห็นจริง (โหลดข้อมูลเสร็จ, drawer/dialog เปิด)
// รันกับทั้ง document ไม่ใช่แค่ container ของ render: drawer / dialog / เมนูของ MUI อยู่ใน portal นอก container
// ไม่ตรวจ: color-contrast (jsdom ไม่มีสีจริง → ตรวจในเบราว์เซอร์) · ลำดับ focus (test คีย์บอร์ดของแต่ละหน้า)

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import type { Role } from '../domain/types'
import { getDb } from '../mocks/db'
import { axeViolations } from '../test/axe'
import { loginAs, logout, renderRoute } from '../test/utils'
// โหลด module ของหน้า Dashboard (Recharts + d3 หลายร้อยไฟล์) ตอนเก็บ test ไม่ใช่ตอน render
// ไม่อย่างนั้นครั้งแรกที่ router โหลด route นี้ Vite ต้องแปลงไฟล์ทั้งหมดก่อน เกิน 3 วินาทีที่ renderRoute รอ
// (ล้มเฉพาะตอนรัน test ทั้งชุดพร้อมกัน · สัปดาห์ 3 วัน 3)
import '../features/dashboard/DashboardPage'

afterEach(() => logout())

async function openProposals(role: Role = 'approver') {
  loginAs(role)
  await renderRoute('/proposals')
  return screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
}

describe('axe: ไม่มี violation', () => {
  it.each(['approver', 'viewer'] as const)('Proposals (%s)', async (role) => {
    await openProposals(role)
    expect(await axeViolations()).toEqual([])
  })

  it('Proposals + drawer รายละเอียดเปิดอยู่', async () => {
    const user = userEvent.setup()
    const grid = await openProposals()
    await user.click(within(grid).getAllByRole('button', { name: /^ดูรายละเอียด/ })[0]!)
    const dialog = await screen.findByRole('dialog', { name: /^SKU-/ })
    await within(dialog).findByRole('table', { name: /ขายจริงเทียบคาดการณ์/ })
    expect(await axeViolations()).toEqual([])
  })

  // สัปดาห์ 3 วัน 4: ปุ่มที่กดไม่ได้ (aria-disabled) + aria-describedby ต้องชี้ไปที่ element ที่มีอยู่จริง
  it('Proposals + drawer ของ viewer (ปุ่มอนุมัติ/ปฏิเสธกดไม่ได้พร้อมเหตุผล)', async () => {
    const user = userEvent.setup()
    const grid = await openProposals('viewer')
    const pendingRow = within(grid)
      .getAllByRole('row')
      .find((r) => within(r).queryByText('รออนุมัติ'))!
    await user.click(within(pendingRow).getByRole('button', { name: /^ดูรายละเอียด/ }))
    const dialog = await screen.findByRole('dialog', { name: /^SKU-/ })
    expect(await within(dialog).findByRole('button', { name: 'อนุมัติ' })).toHaveAttribute('aria-disabled', 'true')
    expect(await axeViolations()).toEqual([])
  })

  it('หน้า login (ยังไม่ login เปิดหน้าที่ต้อง login → ถูกพามาที่นี่)', async () => {
    await renderRoute('/proposals')
    await screen.findByRole('heading', { name: 'เข้าสู่ระบบ (mock)' })
    expect(await axeViolations()).toEqual([])
  })

  it('Proposals + dialog ปฏิเสธเปิดอยู่', async () => {
    const user = userEvent.setup()
    const grid = await openProposals()
    await user.click(within(grid).getAllByRole('button', { name: /^ปฏิเสธ PRP-/ })[0]!)
    await screen.findByRole('dialog', { name: /^ปฏิเสธ/ })
    expect(await axeViolations()).toEqual([])
  })

  it('Exceptions (ตาราง virtual 50,000 แถว)', async () => {
    // jsdom สูง 0 ทุก element → virtualizer ไม่วาดแถว · บอกความสูงของกล่องที่เลื่อนเอง (แบบเดียวกับ ExceptionsPage.test)
    const restore = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
    Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('role') === 'region' ? 600 : 0
      },
    })
    onTestFinished(() => {
      if (restore) Object.defineProperty(HTMLElement.prototype, 'clientHeight', restore)
      else delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight
    })
    loginAs('approver')
    await renderRoute('/exceptions')
    const scroller = await screen.findByRole('region', { name: /ตาราง exception/ })
    await waitFor(() => expect(within(scroller).getAllByRole('row').length).toBeGreaterThan(1))
    expect(await axeViolations()).toEqual([])
  })

  it('ค้นหา parameter', async () => {
    loginAs('planner')
    await renderRoute('/parameters')
    await screen.findByRole('heading', { level: 1 })
    expect(await axeViolations()).toEqual([])
  })

  it('ฟอร์มแก้ parameter (มี error ที่ช่อง)', async () => {
    const user = userEvent.setup()
    const p = getDb().parameters.values().next().value!
    loginAs('planner')
    await renderRoute(`/parameters/${p.sku}/${p.locationId}`)
    await screen.findByRole('form', { name: 'แก้ replenishment parameter' })
    // ช่องที่มี error ต้องยังผ่าน: aria-invalid + aria-describedby ชี้ไปที่ข้อความ error
    const min = screen.getByLabelText('สต๊อกขั้นต่ำ (minStock)')
    await user.clear(min)
    await user.tab()
    await screen.findByText(/^(กรอก|ต้อง)/)
    expect(await axeViolations()).toEqual([])
  })

  // สัปดาห์ 3 วัน 3 · กราฟ responsive ใน jsdom ไม่วาด SVG (กล่องกว้าง 0) จึงตรวจได้แค่ส่วนอื่นของหน้า + ตาราง · SVG ตรวจในเบราว์เซอร์
  it('Dashboard (เปิดตารางทั้งสองอัน)', async () => {
    const user = userEvent.setup()
    loginAs('viewer')
    await renderRoute('/dashboard')
    await screen.findByRole('table', { name: /^คาดการณ์เทียบยอดขายจริง/ })
    expect(await axeViolations()).toEqual([])
    for (const summary of screen.getAllByText('ดูเป็นตาราง')) await user.click(summary)
    expect(await axeViolations()).toEqual([])
  })
})
