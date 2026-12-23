// สัปดาห์ 2 วัน 3: หน้า All exceptions (50,000 แถว, virtualization, กรอง/เรียงฝั่ง client)
//
// jsdom ไม่คำนวณ layout: ทุก element สูง 0 → virtualizer คิดว่าจอสูง 0 แล้ววาด 0 แถว
// จึงต้องบอกความสูงของกล่องที่เลื่อนเอง (clientHeight) · ตำแหน่งที่เลื่อน (scrollTop) jsdom เก็บค่าให้ แต่ไม่ยิง event เอง
// สิ่งที่ test ตรงนี้ "ไม่" ได้พิสูจน์: เลื่อนลื่นหรือไม่ แถวสูงเท่าที่บอกไว้จริงหรือไม่ → วัดในเบราว์เซอร์ (notes วันนี้)

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getDb } from '../../mocks/db'
import { server } from '../../mocks/node'
import { currentSearch, loginAs, logout, renderRoute } from '../../test/utils'
import { ROW_HEIGHTS } from '../../stores/tablePrefs'
import { OVERSCAN, ROW_HEIGHT } from './ExceptionTable'

const VIEWPORT = 600

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute('role') === 'region' ? VIEWPORT : 0
    },
  })
})
// ค่าจริงของ jsdom อยู่ที่ Element.prototype → ลบตัวที่ทับไว้ที่ HTMLElement.prototype ก็กลับเป็นค่าเดิม
afterAll(() => delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight)

beforeEach(() => loginAs('viewer'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

const TOTAL = 50_000
const findScroller = () => screen.findByRole('region', { name: /ตาราง exception/ })
const table = () => screen.getByRole('table', { name: 'รายการ exception' })
/** แถวข้อมูลที่อยู่ใน DOM ตอนนี้ (ไม่รวมหัวตาราง และแถวเว้นที่ที่ซ่อนจาก screen reader) */
const dataRows = () => within(table()).getAllByRole('row').slice(1)
const rowIndexes = () => dataRows().map((r) => Number(r.getAttribute('aria-rowindex')))

function column(label: string) {
  const headers = within(table()).getAllByRole('columnheader')
  const index = headers.findIndex((h) => h.textContent?.startsWith(label))
  if (index < 0) throw new Error(`ไม่พบคอลัมน์ ${label}`)
  return dataRows().map((r) => r.querySelectorAll('td')[index]?.textContent ?? '')
}

async function waitForRows() {
  await findScroller()
  await waitFor(() => expect(dataRows().length).toBeGreaterThan(0))
}

function spyExceptionRequests() {
  const calls: string[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/exceptions')) calls.push(url.search)
  })
  return calls
}

describe('virtualization', () => {
  it('มี 50,000 แถว แต่ DOM มีแค่แถวที่เห็น + overscan', async () => {
    await renderRoute('/exceptions')
    // ถ้า virtualizer อ่านกล่องที่เลื่อนไม่ได้ (ref ยังเป็น null ตอน mount) จะได้ 0 แถว → waitFor ล้ม
    // (เคยเกิดจริงตอนเรียก useVirtualizer ใน component ลูก ดู ExceptionTable.tsx)
    await waitForRows()

    const visible = Math.ceil(VIEWPORT / ROW_HEIGHT) // 17
    expect(dataRows()).toHaveLength(visible + OVERSCAN) // บนสุด: ไม่มี overscan ด้านบน
    expect(dataRows().length).toBeLessThan(50) // เกณฑ์ของสัปดาห์ 2
    // screen reader รู้จำนวนจริง: แถวหัวตาราง 1 + ข้อมูล 50,000
    expect(table()).toHaveAttribute('aria-rowcount', String(TOTAL + 1))
    expect(rowIndexes()[0]).toBe(2)
    expect(screen.getByRole('status')).toHaveTextContent('ทั้งหมด 50,000 รายการ')
  })

  it('เลื่อนไปกลางตาราง: วาดแถวรอบตำแหน่งนั้น และจำนวนแถวใน DOM ยังน้อยเท่าเดิม', async () => {
    await renderRoute('/exceptions')
    await waitForRows()
    const scroller = await findScroller()

    scroller.scrollTop = 25_000 * ROW_HEIGHT
    fireEvent.scroll(scroller)

    await waitFor(() => expect(rowIndexes()).toContain(25_000 + 2))
    const indexes = rowIndexes()
    expect(indexes[0]).toBe(25_000 - OVERSCAN + 2)
    expect(indexes.length).toBeLessThan(50)
    // แถวที่วาดเรียงต่อกันไม่ขาด (aria-rowindex ต่อเนื่อง)
    expect(indexes.every((n, i) => i === 0 || n === indexes[i - 1]! + 1)).toBe(true)
    // แถวเว้นที่ด้านบนสูงเท่ากับแถวที่ไม่ได้วาดพอดี → แถวที่วาดอยู่ตรงตำแหน่งที่ควรอยู่
    const spacer = within(table())
      .getAllByRole('row', { hidden: true })
      .find((r) => r.getAttribute('aria-hidden'))
    expect(spacer).toHaveStyle({ height: `${(25_000 - OVERSCAN) * ROW_HEIGHT}px` })
  })

  it('เปลี่ยนความหนาแน่นระหว่างอยู่แถว 10,000: ยังอยู่แถวเดิม · แถวเว้นที่คำนวณด้วยความสูงใหม่ (สัปดาห์ 2 วัน 5)', async () => {
    const user = userEvent.setup()
    await renderRoute('/exceptions')
    await waitForRows()
    const scroller = await findScroller()
    scroller.scrollTop = 10_000 * ROW_HEIGHT
    fireEvent.scroll(scroller)
    await waitFor(() => expect(rowIndexes()).toContain(10_000 + 2))

    await user.click(screen.getByRole('button', { name: 'โปร่ง' }))
    const TALL = ROW_HEIGHTS.comfortable
    // ไม่แปลงตำแหน่ง: scrollTop เดิม 360,000 px ÷ 52 = แถว 6,923 (ผู้ใช้หลุดไปอีกที่)
    expect(scroller.scrollTop).toBe(10_000 * TALL)
    fireEvent.scroll(scroller)
    await waitFor(() => expect(rowIndexes()[0]).toBe(10_000 - OVERSCAN + 2))
    const spacer = within(table())
      .getAllByRole('row', { hidden: true })
      .find((r) => r.getAttribute('aria-hidden'))
    expect(spacer).toHaveStyle({ height: `${(10_000 - OVERSCAN) * TALL}px` })
    // จอสูงเท่าเดิม แถวสูงขึ้น → วาดน้อยลง: ceil(600 / 52) = 12 แถว + overscan บนล่าง
    expect(dataRows()).toHaveLength(Math.ceil(VIEWPORT / TALL) + 2 * OVERSCAN)
  })

  it('render=all (โหมดวัดผล): ทุกแถวที่ผ่านตัวกรองอยู่ใน DOM', async () => {
    // กรองให้เหลือน้อยก่อน ไม่อย่างนั้น jsdom ต้องสร้าง 50,000 แถว
    const expected = getDb().exceptions.filter(
      (e) => e.severity === 'HIGH' && e.type === 'OVERSTOCK' && e.status === 'RESOLVED',
    ).length
    await renderRoute('/exceptions?render=all&severity=["HIGH"]&type=["OVERSTOCK"]&status=["RESOLVED"]')
    await waitForRows()

    expect(dataRows()).toHaveLength(expected)
    expect(expected).toBeGreaterThan(50) // ให้แน่ใจว่ามากกว่าที่ virtual จะวาด จึงพิสูจน์ได้ว่าไม่ได้ virtual
  })
})

describe('กรองและเรียงฝั่ง client', () => {
  it('กรองตามความรุนแรง: อยู่ใน URL ไม่ยิง request ใหม่ และจำนวนตรงกับข้อมูลจริง', async () => {
    const calls = spyExceptionRequests()
    const user = userEvent.setup()
    const { router } = await renderRoute('/exceptions')
    await waitForRows()
    expect(calls).toEqual(['?all=true'])

    await user.click(screen.getByRole('button', { name: 'สูง' }))

    const high = getDb().exceptions.filter((e) => e.severity === 'HIGH').length
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(`แสดง ${high.toLocaleString()} จาก 50,000 รายการ`),
    )
    expect(new Set(column('ความรุนแรง'))).toEqual(new Set(['สูง']))
    expect(table()).toHaveAttribute('aria-rowcount', String(high + 1))
    expect(currentSearch(router).severity).toEqual(['HIGH'])
    expect(calls).toEqual(['?all=true']) // ตัวกรองไม่อยู่ใน query key → ไม่โหลดใหม่
  })

  it('ค้นหา: ค้นใน SKU และรายละเอียด แต่ไม่ค้นใน ID', async () => {
    const user = userEvent.setup()
    await renderRoute('/exceptions')
    await waitForRows()

    const sku = getDb().exceptions[0]!.sku
    const expected = getDb().exceptions.filter((e) => e.sku.includes(sku) || e.message.includes(sku)).length
    await user.type(screen.getByRole('searchbox', { name: 'ค้นหา SKU หรือรายละเอียด' }), `${sku}{Enter}`)
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(`แสดง ${expected} จาก 50,000 รายการ`))
    expect(new Set(column('SKU'))).toEqual(new Set([sku]))

    // "EXC-0001" อยู่แค่ใน ID → ถ้าค้นทุกคอลัมน์ (ค่าเริ่มต้นของตาราง) จะเจอ 10 แถว
    const box = screen.getByRole('searchbox', { name: 'ค้นหา SKU หรือรายละเอียด' })
    await user.clear(box)
    await user.type(box, 'EXC-0001{Enter}')
    expect(await screen.findByText('ไม่พบ exception ที่ตรงกับตัวกรอง')).toBeInTheDocument()
  })

  it('เรียงความรุนแรงตามความหมาย (สูง → กลาง → ต่ำ) ไม่ใช่ตามตัวอักษรของรหัส', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/exceptions')
    await waitForRows()

    await user.click(within(table()).getByRole('button', { name: 'ความรุนแรง' }))
    await waitFor(() => expect(currentSearch(router).sort).toBe('severity:desc'))
    await waitFor(() => expect(column('ความรุนแรง')[0]).toBe('สูง'))

    // ข้ามไปท้ายตาราง: ต้องเป็น "ต่ำ" (ถ้าเรียงตามรหัส HIGH < LOW < MEDIUM ท้ายสุดจะเป็น "กลาง")
    const scroller = await findScroller()
    scroller.scrollTop = TOTAL * ROW_HEIGHT
    fireEvent.scroll(scroller)
    await waitFor(() => expect(rowIndexes()).toContain(TOTAL + 1))
    expect(column('ความรุนแรง').at(-1)).toBe('ต่ำ')
  })

  it('เปลี่ยนการเรียงหรือตัวกรอง: กลับไปบนสุด · กด back: กลับไปแถวเดิม', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/exceptions')
    await waitForRows()
    const scroller = await findScroller()

    scroller.scrollTop = 10_000 * ROW_HEIGHT
    fireEvent.scroll(scroller) // jsdom ไม่ยิง scroll event เองเมื่อตั้ง scrollTop · router ใช้ event นี้รู้ว่ากล่องไหนถูกเลื่อน
    await waitFor(() => expect(rowIndexes()).toContain(10_000 + 2))

    // เปลี่ยนการเรียง → URL ใหม่ → router รีเซ็ตกล่องนี้ (scrollToTopSelectors) ไม่ใช่ยกตำแหน่งเดิมตามมา
    await user.click(within(table()).getByRole('button', { name: 'SKU' }))
    await waitFor(() => expect(currentSearch(router).sort).toBe('sku:asc'))
    await waitFor(() => expect(scroller.scrollTop).toBe(0))
    fireEvent.scroll(scroller)
    await waitFor(() => expect(rowIndexes()[0]).toBe(2))
    const skus = column('SKU')
    expect(skus).toEqual([...skus].sort())

    // back → router คืนตำแหน่งที่จำไว้ของ URL ก่อนหน้า
    router.history.back()
    await waitFor(() => expect(currentSearch(router).sort).toBe('createdAt:desc'))
    await waitFor(() => expect(scroller.scrollTop).toBe(10_000 * ROW_HEIGHT))
  })

  it('กล่องตารางโฟกัสได้ด้วยคีย์บอร์ด (เลื่อนด้วย PageDown / ลูกศรได้)', async () => {
    await renderRoute('/exceptions')
    await waitForRows()
    expect(await findScroller()).toHaveAttribute('tabindex', '0')
  })
})
