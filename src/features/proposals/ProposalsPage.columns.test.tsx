// สัปดาห์ 2 วัน 2: ปักหมุด SKU · ซ่อน/แสดงคอลัมน์ · ปรับความกว้าง · จำค่าไว้ใน localStorage

import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loginAs, logout, renderRoute } from '../../test/utils'
import { COLUMN_PREFS_KEY } from './columnPrefs'

const findTable = () => screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
const headerTexts = () =>
  within(screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' }))
    .getAllByRole('columnheader')
    .map((h) => h.textContent)
const header = (label: string) =>
  within(screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' }))
    .getAllByRole('columnheader')
    .find((h) => h.textContent?.startsWith(label))!
/** ความกว้างที่ตารางสั่ง (อยู่ที่ <col> · jsdom ไม่คำนวณ layout จึงอ่านได้แค่ค่าที่สั่ง ความกว้างจริงวัดในเบราว์เซอร์ ดู notes) */
const colWidth = (columnId: string) =>
  document.querySelector<HTMLElement>(`col[data-column="${columnId}"]`)?.style.width
/**
 * จำนวนเซลล์ของแต่ละแถวในตัวตาราง (ไม่นับหัว) · ต้องเท่ากับจำนวนหัวคอลัมน์เสมอ
 * สัปดาห์ 3 วัน 1: แถวเป็น memo → ถ้าแถวไม่ render ตามตอนซ่อนคอลัมน์ หัวหายแต่เซลล์ยังอยู่ (ข้อมูลเลื่อนไปอยู่ใต้หัวผิดคอลัมน์)
 * test เดิมดูแค่หัวคอลัมน์ จึงไม่เห็น (mutation M4 ใน notes วันนี้รอด)
 */
const bodyCellCounts = () =>
  within(screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('gridcell').length)
const stored = () => JSON.parse(localStorage.getItem(COLUMN_PREFS_KEY) ?? 'null')
const columnButton = () => screen.getByRole('button', { name: /^คอลัมน์/ })

/** ลากที่จับขอบขวาของหัวคอลัมน์ไปทางขวา dx px (ทีละ step px) แบบที่เมาส์จริงทำ: down → move หลายครั้ง → up */
function drag(columnId: string, dx: number, steps = 1) {
  const handle = screen.getByTestId(`resize-${columnId}`)
  fireEvent.mouseDown(handle, { clientX: 500 })
  for (let i = 1; i <= steps; i++) fireEvent.mouseMove(document, { clientX: 500 + (dx * i) / steps })
  fireEvent.mouseUp(document, { clientX: 500 + dx })
}

beforeEach(() => {
  localStorage.removeItem(COLUMN_PREFS_KEY)
  loginAs('viewer')
})
afterEach(() => {
  logout()
  localStorage.removeItem(COLUMN_PREFS_KEY)
  vi.restoreAllMocks()
})

describe('ปักหมุด SKU', () => {
  it('SKU อยู่ซ้ายสุด (ถัดจากช่องเลือกของ approver) และติดอยู่กับที่ตอนเลื่อนแนวนอน', async () => {
    await renderRoute('/proposals')
    await findTable()
    expect(headerTexts()[0]).toBe('SKU')
    const sku = getComputedStyle(header('SKU'))
    expect(sku.position).toBe('sticky')
    expect(sku.left).toBe('0px')
    // หัวตารางทุกช่อง sticky อยู่แล้ว (stickyHeader ของ MUI) → ตรวจแค่หัวไม่พิสูจน์ว่าปักหมุด · ต้องดูเซลล์ข้อมูลด้วย
    // (สัปดาห์ 4 ติดตามงาน A4: ลบ position: sticky ของคอลัมน์ที่ปักหมุดออก แล้ว test เดิมยังผ่าน)
    const firstSkuCell = getComputedStyle(document.querySelector('tbody td[data-col="sku"]')!)
    expect(firstSkuCell.position).toBe('sticky')
    expect(firstSkuCell.left).toBe('0px')
    expect(getComputedStyle(document.querySelector('tbody td[data-col="id"]')!).position).not.toBe('sticky')
  })

  it('approver: ช่องเลือก 48px อยู่ก่อน → SKU เริ่มที่ 48px', async () => {
    loginAs('approver')
    await renderRoute('/proposals')
    await findTable()
    expect(headerTexts().slice(0, 2)).toEqual(['', 'SKU'])
    expect(getComputedStyle(header('SKU')).left).toBe('48px')
  })
})

describe('ซ่อน/แสดงคอลัมน์', () => {
  it('ซ่อนจากเมนู → หัวคอลัมน์หาย · จำไว้หลังเปิดหน้าใหม่ · คืนค่าเริ่มต้นได้', async () => {
    const user = userEvent.setup()
    const first = await renderRoute('/proposals')
    await findTable()

    await user.click(columnButton())
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'สินค้า' }))
    expect(screen.getByRole('menuitemcheckbox', { name: 'สินค้า' })).toHaveAttribute('aria-checked', 'false')
    await user.keyboard('{Escape}')

    expect(headerTexts()).not.toContain('สินค้า')
    expect(new Set(bodyCellCounts())).toEqual(new Set([headerTexts().length]))
    expect(columnButton()).toHaveTextContent('คอลัมน์ (ซ่อน 1)')
    expect(stored()).toEqual({ version: 1, visibility: { productName: false }, sizing: {} })

    // เปิดหน้าใหม่ (เหมือน refresh): ยังซ่อนอยู่
    first.unmount()
    await renderRoute('/proposals')
    await findTable()
    expect(headerTexts()).not.toContain('สินค้า')

    await user.click(columnButton())
    await user.click(screen.getByRole('menuitem', { name: /คืนค่าเริ่มต้น/ }))
    expect(headerTexts()).toContain('สินค้า')
    expect(new Set(bodyCellCounts())).toEqual(new Set([headerTexts().length]))
    expect(stored()).toEqual({ version: 1, visibility: {}, sizing: {} })
  })

  it('เมนูไม่มี SKU / ช่องเลือก / การดำเนินการ (มาจากกฎ ไม่ใช่ความชอบ) · บอกว่าคอลัมน์ไหนเรียงอยู่', async () => {
    loginAs('approver')
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    await user.click(columnButton())

    const items = screen.getAllByRole('menuitemcheckbox')
    const names = items.map((i) => within(i).getByText(/./, { selector: '.MuiListItemText-primary' }).textContent)
    expect(names).toEqual([
      'ID',
      'สินค้า',
      'สาขา',
      'คงเหลือ',
      'กำลังมา',
      'คาดการณ์/วัน',
      'ระบบแนะนำ',
      'แก้เป็น',
      'สร้างเมื่อ',
      'สถานะ',
    ])
    expect(screen.getByRole('menuitemcheckbox', { name: /สร้างเมื่อ/ })).toHaveTextContent('เรียงอยู่')
  })

  it('ค่าที่เก็บไว้สั่งซ่อน SKU หรือการดำเนินการ (แก้มือ / แอปรุ่นเก่า) → ไม่ทำตาม', async () => {
    loginAs('approver')
    localStorage.setItem(
      COLUMN_PREFS_KEY,
      JSON.stringify({ version: 1, visibility: { sku: false, actions: false, onOrder: false }, sizing: {} }),
    )
    await renderRoute('/proposals')
    await findTable()
    expect(headerTexts()).toContain('SKU')
    expect(headerTexts()).toContain('การดำเนินการ')
    expect(headerTexts()).not.toContain('กำลังมา') // ค่าที่ถูกต้องยังใช้ได้
  })

  it('JSON เสีย → ใช้ค่าเริ่มต้น หน้าไม่พัง', async () => {
    localStorage.setItem(COLUMN_PREFS_KEY, '{not json')
    await renderRoute('/proposals')
    await findTable()
    expect(headerTexts()).toContain('สินค้า')
  })
})

describe('ปรับความกว้าง', () => {
  it('ลากขอบหัวคอลัมน์ → กว้างขึ้นตามระยะที่ลาก · จำไว้ · ดับเบิลคลิกกลับเป็นค่าเริ่มต้น', async () => {
    const first = await renderRoute('/proposals')
    await findTable()
    expect(colWidth('productName')).toBe('220px')

    drag('productName', 60)
    expect(colWidth('productName')).toBe('280px')
    expect(stored().sizing).toEqual({ productName: 280 })

    first.unmount()
    await renderRoute('/proposals')
    await findTable()
    expect(colWidth('productName')).toBe('280px')

    fireEvent.doubleClick(screen.getByTestId('resize-productName'))
    expect(colWidth('productName')).toBe('220px')
  })

  it('ลากไม่ต่ำกว่า minSize (60px) และคอลัมน์ที่ปักหมุดถัดไปขยับตาม', async () => {
    loginAs('approver')
    await renderRoute('/proposals')
    await findTable()
    drag('productName', -1000)
    expect(colWidth('productName')).toBe('60px')

    // ความกว้างของ SKU เปลี่ยน → ไม่มีคอลัมน์ปักหมุดถัดจาก SKU แต่ตาราง (ความกว้างรวม) ต้องเปลี่ยนตาม
    const before = getComputedStyle(screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })).width
    drag('sku', 40)
    expect(colWidth('sku')).toBe('170px')
    expect(getComputedStyle(screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })).width).toBe(
      `${parseFloat(before) + 40}px`,
    )
  })

  it('ระหว่างลากไม่เขียน localStorage · เขียนครั้งเดียวตอนปล่อยเมาส์', async () => {
    await renderRoute('/proposals')
    await findTable()
    const setItem = vi.spyOn(Storage.prototype, 'setItem')

    drag('productName', 90, 30) // ลาก 30 จังหวะ

    const writes = setItem.mock.calls.filter(([key]) => key === COLUMN_PREFS_KEY)
    expect(writes).toHaveLength(1)
    expect(stored().sizing).toEqual({ productName: 310 })
  })
})
