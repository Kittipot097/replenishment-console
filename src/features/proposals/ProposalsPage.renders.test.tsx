// สัปดาห์ 3 วัน 1: render เท่าที่จำเป็น
// นับจำนวนครั้งที่ component render (src/test/renderCounter.ts) ไม่ได้วัดเวลา: เวลาใน jsdom ไม่ใช่ของจริงและแกว่งตามเครื่อง
// แต่ "ใคร render" เป็นค่าตายตัว · ตัวเลขเวลาจริงอยู่ใน docs/notes/week3-day1.md (วัดใน Chrome)
//
// กฎที่ test เหล่านี้ล็อกไว้:
//   1) พิมพ์ในช่องค้นหา (ยังไม่ครบ debounce) → render แค่ช่องค้นหา
//   2) URL เปลี่ยนแต่ข้อมูลยังเป็นชุดเดิม (keepPreviousData) → ไม่มีแถวไหน render · หน้า (ProposalsPage) ไม่ render
//   3) เลือก 1 แถว → แถวนั้นแถวเดียว render · หน้าไม่ render
//   4) ลากปรับความกว้างคอลัมน์ → ไม่มีแถวไหน render
//   5) เปิด dialog ปฏิเสธ (state ของหน้าเปลี่ยน) → ไม่มีแถวไหน render

import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { recordRenders } from '../../test/renderCounter'
import { columnTexts, createGate, currentSearch, loginAs, logout, renderRoute } from '../../test/utils'

const PENDING_ONLY = '/proposals?status=%5B%22PENDING_APPROVAL%22%5D'
const findGrid = () => screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
const searchBox = () => screen.getByRole('searchbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' })
const busy = (grid: HTMLElement) => grid.closest('[aria-busy]')!.getAttribute('aria-busy')

beforeEach(() => loginAs('approver'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

async function openPage() {
  const result = await renderRoute(PENDING_ONLY)
  const grid = await findGrid()
  await waitFor(() => expect(busy(grid)).toBe('false'))
  return { ...result, grid, rows: columnTexts(grid, 'ID').length }
}

describe('render เท่าที่จำเป็น', () => {
  it('พิมพ์ในช่องค้นหา (ก่อนครบ debounce) → render แค่ช่องค้นหา ไม่ใช่ทั้งหน้า', async () => {
    const user = userEvent.setup()
    await openPage()
    await user.click(searchBox())

    const rec = recordRenders()
    await user.keyboard('SKU') // 3 ตัวอักษร ห่างกันไม่ถึง 300ms → ยังไม่ส่งไป URL
    const r = rec.stop()

    expect(r.count('SearchBox')).toBe(3)
    expect(r.count('ProposalFilterBar')).toBe(0)
    expect(r.count('ProposalsPage')).toBe(0)
    expect(r.count('ProposalTable')).toBe(0)
  })

  it('URL เปลี่ยนแต่ยังแสดงข้อมูลชุดเดิม (รอผลค้นหา) → ไม่มีแถวไหน render และหน้าไม่ render', async () => {
    const user = userEvent.setup()
    const { router } = await openPage()
    // กั้นคำตอบของคำค้นใหม่ไว้ ให้เห็นจังหวะที่ URL เปลี่ยนแล้วแต่ตารางยังแสดงชุดเดิม (placeholder)
    const gate = createGate()
    server.use(
      http.get('*/api/proposals', async ({ request }) => {
        if (new URL(request.url).searchParams.get('search')) await gate.promise
        return undefined // ไปที่ handler จริง
      }),
    )
    await user.click(searchBox())

    const rec = recordRenders()
    await user.keyboard('SKU-00')
    await waitFor(() => expect(currentSearch(router).search).toBe('SKU-00'))
    await waitFor(async () => expect(busy(await findGrid())).toBe('true'))
    const r = rec.stop()

    expect(r.count('ProposalRow')).toBe(0)
    expect(r.count('ProposalsPage')).toBe(0)
    expect(r.count('ProposalDrawer')).toBe(0)
    expect(r.count('ProposalTable')).toBeGreaterThan(0) // ตารางยัง render (จางลง + aria-busy) แค่ไม่ลงไปถึงแถว

    // ข้อมูลใหม่มาถึง → แถวชุดใหม่ render (ต้อง render · ไม่อย่างนั้น memo ปิดกั้นข้อมูลจริง)
    const after = recordRenders()
    await act(async () => gate.open())
    await waitFor(async () => expect(busy(await findGrid())).toBe('false'))
    expect(after.stop().count('ProposalRow')).toBeGreaterThan(0)
  })

  it('เลือก 1 แถว → render แค่แถวนั้น · หน้าไม่ render', async () => {
    const user = userEvent.setup()
    const { grid, rows } = await openPage()
    expect(rows).toBe(50)
    const [first, second] = columnTexts(grid, 'ID')

    const rec = recordRenders()
    await user.click(screen.getByRole('checkbox', { name: `เลือก ${first}` }))
    const r = rec.stop()
    expect(screen.getByRole('checkbox', { name: `เลือก ${first}` })).toBeChecked()

    expect(r.count('ProposalRow')).toBe(1)
    expect(r.count('ProposalsPage')).toBe(0)
    expect(r.count('ProposalFilterBar')).toBe(0)

    // แถวที่ 2 ด้วยคีย์บอร์ด (ทางที่เกณฑ์ผ่านของสัปดาห์ 2 ใช้)
    const rec2 = recordRenders()
    screen.getByRole('checkbox', { name: `เลือก ${second}` }).focus()
    await user.keyboard(' ')
    expect(rec2.stop().count('ProposalRow')).toBe(1)
    expect(screen.getByText('เลือกแล้ว 2 รายการ')).toBeInTheDocument()
  })

  it('ลากปรับความกว้างคอลัมน์ → ไม่มีแถวไหน render (ความกว้างอยู่ที่ <col> ไม่ได้อยู่ที่เซลล์)', async () => {
    await openPage()
    const handle = screen.getByTestId('resize-productName')

    const rec = recordRenders()
    fireEvent.mouseDown(handle, { clientX: 500 })
    for (let i = 1; i <= 10; i++) fireEvent.mouseMove(document, { clientX: 500 + i * 5 })
    fireEvent.mouseUp(document, { clientX: 550 })
    const r = rec.stop()

    expect(document.querySelector<HTMLElement>('col[data-column="productName"]')?.style.width).toBe('270px')
    // ไม่ใช่ 10 รอบ: React รวม update บางครั้งเข้าด้วยกัน (วัดได้ 3) · พอรู้ว่าตาราง render จริง
    expect(r.count('ProposalTable')).toBeGreaterThan(0)
    expect(r.count('ProposalRow')).toBe(0)
  })

  it('เปิด dialog ปฏิเสธ (state ของหน้าเปลี่ยน) → ไม่มีแถวไหน render', async () => {
    const user = userEvent.setup()
    const { grid } = await openPage()
    const [first] = columnTexts(grid, 'ID')

    const rec = recordRenders()
    await user.click(screen.getByRole('button', { name: `ปฏิเสธ ${first}` }))
    await screen.findByRole('dialog')
    const r = rec.stop()

    expect(r.count('ProposalsPage')).toBeGreaterThan(0) // rejectingId เป็น state ของหน้า หน้าจึง render (ถูกต้อง)
    expect(r.count('ProposalRow')).toBe(0) // แต่ไม่มีอะไรของแถวเปลี่ยน
  })
})
