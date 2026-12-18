// สัปดาห์ 2 วัน 6: ตาราง Proposals ใช้ด้วยคีย์บอร์ด (role="grid") + focus ของ drawer
//
// สิ่งที่ต้องพิสูจน์:
//   1) ทั้งตารางเป็นจุดหยุด Tab จุดเดียว · ข้างในเลื่อนด้วยลูกศร · ออกแล้วกลับมาอยู่ที่เดิม
//   2) เซลล์หลายปุ่ม (อนุมัติ/ปฏิเสธ): Enter เข้า · ←/→ ระหว่างปุ่ม · Escape ออก
//   3) ปุ่มที่ถือ focus หายไป (อนุมัติ/ปฏิเสธแล้ว) → focus ยังอยู่ในตาราง ไม่หล่นไป <body>
//   4) drawer: เปิดแล้ว focus ที่หัวเรื่อง · อนุมัติใน drawer แล้ว focus ที่สถานะ · ปิดแล้วกลับแถวเดิม (หรือแถวที่มาแทน)
//   5) หัวคอลัมน์: Enter เรียง · Shift + ←/→ ปรับความกว้าง (บันทึกเหมือนการลาก)
//
// ทุก test เริ่มที่ "รออนุมัติ" อย่างเดียว: ทุกแถวมีช่องเลือก + ปุ่มอนุมัติ + ปฏิเสธ (ไม่อย่างนั้นเซลล์ต่างกันตามสถานะของข้อมูลสุ่ม)

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { currentSearch, loginAs, logout, renderRoute } from '../../test/utils'
import { COLUMN_PREFS_KEY } from './columnPrefs'
import { RESIZE_STEP } from './ProposalTable'

const PENDING_ONLY = '/proposals?status=%5B%22PENDING_APPROVAL%22%5D'

type User = ReturnType<typeof userEvent.setup>
const findGrid = () => screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
const active = () => document.activeElement as HTMLElement
const rowIds = (grid: HTMLElement) =>
  Array.from(grid.querySelectorAll<HTMLElement>('tbody tr')).map((tr) => tr.dataset.rowKey!)
const cellOf = (grid: HTMLElement, rowKey: string, col: string) =>
  grid.querySelector<HTMLElement>(`tr[data-row-key="${rowKey}"] [data-col="${col}"]`)!
/** focus อยู่ที่ไหน: "แถว/คอลัมน์" ของเซลล์ที่ครอบ element ที่ focus อยู่ + ชนิดของ element */
function where() {
  const el = active()
  const cell = el.closest<HTMLElement>('td, th')
  if (!cell) return `${el.tagName}`
  const row = cell.closest('tr')!.dataset.rowKey
  return `${row}/${cell.dataset.col}/${el === cell ? 'cell' : el.tagName.toLowerCase()}`
}

/** แถวแรกที่ยังมีปุ่มอนุมัติ (หน้าที่ไม่กรองมีหลายสถานะปนกัน) */
const firstActionable = (grid: HTMLElement) =>
  grid.querySelector('tr:has(button[aria-label^="อนุมัติ"])')!.getAttribute('data-row-key')!

/** Tab เข้าตาราง แล้วเลื่อนด้วยลูกศรลงไปที่เซลล์ปุ่มของแถว id (แบบที่ผู้ใช้ทำ ไม่ใช่ .focus() ตรงๆ) */
async function focusActions(user: User, grid: HTMLElement, id: string) {
  await tabIntoGrid(user)
  await user.keyboard('{End}' + '{ArrowDown}'.repeat(rowIds(grid).indexOf(id)))
  expect(where()).toBe(`${id}/actions/cell`)
}

/** เข้าตารางด้วย Tab จากปุ่มที่อยู่ก่อนตาราง (ปุ่มเมนูคอลัมน์) */
async function tabIntoGrid(user: User) {
  screen.getByRole('button', { name: 'คอลัมน์' }).focus()
  await user.tab()
}

beforeEach(() => loginAs('approver'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('จุดหยุด Tab จุดเดียว', () => {
  it('Tab เข้า = ช่องเลือกของแถวแรก · Tab อีกครั้ง = ออกจากตาราง · Shift+Tab กลับมา = ที่เดิม', async () => {
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const [first, second] = rowIds(grid)

    // ทั้งตารางมี tabindex=0 ที่เดียว (ปุ่มอนุมัติ/ปฏิเสธ/ID ทุกแถว = -1)
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
    expect(within(grid).getAllByRole('button', { name: /^อนุมัติ PRP-/ })[0]).toHaveAttribute('tabindex', '-1')

    await tabIntoGrid(user)
    expect(where()).toBe(`${first}/select/input`)

    await user.keyboard('{ArrowDown}{ArrowRight}{ArrowRight}')
    expect(where()).toBe(`${second}/id/button`)

    await user.tab()
    expect(grid.contains(active())).toBe(false) // ออกไปแล้ว (ไปที่ตัวเลือกจำนวนแถวต่อหน้า)
    await user.tab({ shift: true })
    expect(where()).toBe(`${second}/id/button`)
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1)
  })
})

describe('ลูกศร / Home / End', () => {
  it('เลื่อนทีละเซลล์ · เซลล์ไม่มีปุ่ม = focus ตัวเซลล์ · ปุ่มเดียว = focus ปุ่ม · ขอบตารางไม่วน', async () => {
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const ids = rowIds(grid)
    const [first, second] = ids
    const last = ids.at(-1)
    await tabIntoGrid(user)

    await user.keyboard('{ArrowRight}')
    expect(where()).toBe(`${first}/sku/cell`) // ข้อความ: focus เซลล์ screen reader อ่านค่า
    await user.keyboard('{ArrowRight}')
    expect(where()).toBe(`${first}/id/button`) // ปุ่มเดียว: focus ปุ่มเลย กด Enter ได้ทันที
    await user.keyboard('{ArrowDown}')
    expect(where()).toBe(`${second}/id/button`)
    await user.keyboard('{End}')
    expect(where()).toBe(`${second}/actions/cell`) // 2 ปุ่ม: focus เซลล์
    await user.keyboard('{Home}{ArrowLeft}')
    expect(where()).toBe(`${second}/select/input`)

    await user.keyboard('{Control>}{Home}{/Control}')
    expect(where()).toBe('header/select/input')
    expect(active()).toHaveAccessibleName('เลือกทุกแถวที่อนุมัติได้ในหน้านี้')
    await user.keyboard('{ArrowUp}')
    expect(where()).toBe('header/select/input')

    await user.keyboard('{Control>}{End}{/Control}')
    expect(where()).toBe(`${last}/actions/cell`)
    await user.keyboard('{ArrowDown}{ArrowRight}')
    expect(where()).toBe(`${last}/actions/cell`)
  })

  it('aria: grid บอกจำนวนแถวทั้งหมด · แถวบอกลำดับจริง (ไม่ใช่ลำดับในหน้า) · แถวที่เลือกมี aria-selected', async () => {
    const user = userEvent.setup()
    await renderRoute(`${PENDING_ONLY}&page=2&pageSize=25`)
    const grid = await findGrid()
    const total = Number(
      screen
        .getByText(/^พบ [\d,]+ รายการ/)
        .textContent!.match(/พบ ([\d,]+)/)![1]!
        .replace(/,/g, ''),
    )
    expect(grid).toHaveAttribute('aria-rowcount', String(total + 1))
    expect(grid).toHaveAttribute('aria-multiselectable', 'true')
    const rows = grid.querySelectorAll('tbody tr')
    expect(rows[0]).toHaveAttribute('aria-rowindex', '27') // หัวตาราง 1 + หน้าแรก 25 + แถวแรกของหน้า 2
    expect(rows[0]).toHaveAttribute('aria-selected', 'false')

    await tabIntoGrid(user)
    await user.keyboard(' ')
    expect(rows[0]).toHaveAttribute('aria-selected', 'true')
  })
})

describe('เซลล์หลายปุ่ม', () => {
  it('Enter = เข้าไปที่ปุ่มแรก · ←/→ ระหว่างปุ่ม (ไม่หลุดออกจากเซลล์) · Escape = กลับมาที่เซลล์', async () => {
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const [first] = rowIds(grid)
    await tabIntoGrid(user)
    await user.keyboard('{End}{Enter}')
    expect(active()).toHaveAccessibleName(`อนุมัติ ${first}`)
    await user.keyboard('{ArrowRight}')
    expect(active()).toHaveAccessibleName(`ปฏิเสธ ${first}`)
    await user.keyboard('{ArrowRight}')
    expect(active()).toHaveAccessibleName(`ปฏิเสธ ${first}`)
    await user.keyboard('{ArrowLeft}')
    expect(active()).toHaveAccessibleName(`อนุมัติ ${first}`)
    await user.keyboard('{Escape}')
    expect(where()).toBe(`${first}/actions/cell`)
    // ระหว่างอยู่ในเซลล์ tabindex=0 ยังอยู่ที่เซลล์ (Tab ออกจากปุ่ม = ออกจากตาราง ไม่ไปปุ่มของแถวถัดไป)
    expect(cellOf(grid, first!, 'actions')).toHaveAttribute('tabindex', '0')
  })

  it('กดอนุมัติด้วยคีย์บอร์ด → ปุ่มหายไป แต่ focus ยังอยู่ที่เซลล์เดิม (ไม่หล่นไป body) · ↓ ไปแถวถัดไปต่อได้', async () => {
    // ไม่กรองสถานะ: แถวที่อนุมัติแล้วยังอยู่ในรายการ (กรณีแถวหายไปด้วยอยู่ใน test ถัดไป)
    const user = userEvent.setup()
    await renderRoute('/proposals')
    const grid = await findGrid()
    const ids = rowIds(grid)
    const id = firstActionable(grid)
    const below = ids[ids.indexOf(id) + 1]
    await focusActions(user, grid, id)
    await user.keyboard('{Enter}{Enter}') // เข้าเซลล์ → ปุ่มอนุมัติ → กด

    await waitFor(() => expect(cellOf(grid, id, 'status')).toHaveTextContent('อนุมัติแล้ว'))
    expect(within(cellOf(grid, id, 'actions')).queryAllByRole('button')).toHaveLength(0)
    expect(active()).not.toBe(document.body)
    expect(where()).toBe(`${id}/actions/cell`)
    await user.keyboard('{ArrowDown}')
    expect(where()).toBe(`${below}/actions/cell`)
  })

  it('อนุมัติแล้วแถวหลุดจากตัวกรอง "รออนุมัติ" (ทั้งแถวหายไป) → focus แถวที่ขึ้นมาแทนตำแหน่งเดิม', async () => {
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const [first] = rowIds(grid)
    await tabIntoGrid(user)
    await user.keyboard('{End}{Enter}{Enter}')

    await waitFor(() => expect(grid.querySelector(`tr[data-row-key="${first}"]`)).toBeNull())
    expect(where()).toBe(`${rowIds(grid)[0]}/actions/cell`)
  })

  it('ปฏิเสธด้วยคีย์บอร์ด: เซลล์ → ปฏิเสธ → พิมพ์เหตุผล → ยืนยัน → focus กลับมาในตาราง', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    const grid = await findGrid()
    const id = firstActionable(grid)
    await focusActions(user, grid, id)
    await user.keyboard('{Enter}{ArrowRight}{Enter}')
    const dialog = await screen.findByRole('dialog', { name: `ปฏิเสธ ${id}` })
    expect(within(dialog).getByRole('textbox', { name: 'เหตุผล' })).toHaveFocus()
    await user.keyboard('สต๊อกยังพอ')
    await user.tab() // ยกเลิก
    await user.tab() // ปฏิเสธ
    await user.keyboard('{Enter}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(cellOf(grid, id, 'status')).toHaveTextContent('ถูกปฏิเสธ'))
    expect(where()).toBe(`${id}/actions/cell`)
  })
})

describe('แถบเครื่องมือเหนือตาราง', () => {
  it('Enter ที่ "อนุมัติ N รายการ" → ปุ่ม disabled ระหว่างรอ → focus กลับเข้าตารางที่เดิม (ไม่ค้างที่ปุ่ม disabled)', async () => {
    // เจอในเบราว์เซอร์: Chrome ย้าย focus จากปุ่มที่ถูก disabled ไป <body> 2ms "หลัง" render
    // ใน jsdom focus ไปถึง body ก่อน layout effect → test นี้จับได้ว่าไม่มีการกู้ (M14) แต่จับจังหวะแบบ Chrome ไม่ได้ (M1)
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const [first, second] = rowIds(grid)
    await tabIntoGrid(user)
    await user.keyboard(' {ArrowDown} ')
    await user.tab({ shift: true }) // คอลัมน์
    await user.tab({ shift: true }) // density
    await user.tab({ shift: true }) // ยกเลิกการเลือก
    await user.tab({ shift: true }) // อนุมัติ 2 รายการ
    expect(active()).toHaveTextContent('อนุมัติ 2 รายการ')
    await user.keyboard('{Enter}')

    await screen.findByText(/^อนุมัติแล้ว 2 รายการ/)
    expect(active()).not.toBeDisabled()
    expect(grid.contains(active())).toBe(true)
    // แถวที่อนุมัติหลุดจากตัวกรอง → อยู่ที่แถวที่มาแทนตำแหน่งเดิม (คอลัมน์เลือก)
    expect(where()).toMatch(/\/select\/input$/)
    expect([first, second]).not.toContain(where().split('/')[0])
  })
})

describe('drawer', () => {
  it('Enter ที่ ID → focus หัวเรื่อง · Escape → กลับปุ่ม ID ของแถวเดิม', async () => {
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const [, second] = rowIds(grid)
    await tabIntoGrid(user)
    await user.keyboard('{ArrowDown}{ArrowRight}{ArrowRight}{Enter}')

    const dialog = await screen.findByRole('dialog')
    expect(active()).toBe(within(dialog).getByRole('heading', { level: 2 }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(where()).toBe(`${second}/id/button`)
  })

  it('อนุมัติใน drawer → focus ไปที่บรรทัดสถานะทันที (ไม่ต้องรอ FocusTrap) · Escape ปิดได้เลย', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    const grid = await findGrid()
    const id = firstActionable(grid)
    await focusActions(user, grid, id)
    await user.keyboard('{Home}{ArrowRight}{ArrowRight}{Enter}')
    const dialog = await screen.findByRole('dialog', { name: /^SKU-/ })
    const approve = await within(dialog).findByRole('button', { name: 'อนุมัติ' })
    approve.focus()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(within(dialog).queryByRole('button', { name: 'อนุมัติ' })).not.toBeInTheDocument())
    // วัน 5 ตรงนี้ต้อง waitFor ให้ FocusTrap ดึง focus กลับจาก body มาที่กรอบ drawer (ทุก 50ms)
    expect(active()).not.toBe(document.body)
    expect(active()).toHaveTextContent('อนุมัติแล้ว')
    expect(dialog.contains(active())).toBe(true)

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(where()).toBe(`${id}/id/button`)
  })

  it('แถวที่เปิดหลุดจากตัวกรองระหว่างเปิด (อนุมัติแล้ว ≠ รออนุมัติ) → ปิดแล้ว focus แถวที่มาแทนตำแหน่งเดิม', async () => {
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const [, second, third] = rowIds(grid)
    await tabIntoGrid(user)
    await user.keyboard('{ArrowDown}{ArrowRight}{ArrowRight}{Enter}')
    const dialog = await screen.findByRole('dialog', { name: /^SKU-/ })
    within(dialog).getByRole('button', { name: 'อนุมัติ' }).focus()
    await user.keyboard('{Enter}')

    // บันทึกเสร็จ → invalidate → โหลดรายการใหม่ (ตัวกรองรออนุมัติ) → แถวนั้นไม่อยู่แล้ว
    await waitFor(() => expect(grid.querySelector(`tr[data-row-key="${second}"]`)).toBeNull())
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    // MUI คืน focus ให้ปุ่มที่กดเปิด ซึ่งไม่อยู่แล้ว → body · ตารางคืนให้แถวที่อยู่ตำแหน่งเดิมแทน
    expect(where()).toBe(`${third}/id/button`)
  })
})

describe('หัวคอลัมน์', () => {
  it('↑ ไปหัวคอลัมน์ SKU → Enter เรียง (focus ยังอยู่ที่ปุ่มเรียง)', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute(PENDING_ONLY)
    await findGrid()
    const before = currentSearch(router).sort
    await tabIntoGrid(user)
    await user.keyboard('{ArrowRight}{ArrowUp}')
    expect(where()).toBe('header/sku/span') // TableSortLabel = <span role="button">
    await user.keyboard('{Enter}')
    await waitFor(() => expect(currentSearch(router).sort).not.toBe(before))
    expect(where()).toBe('header/sku/span')
  })

  it('Shift + →/← ปรับความกว้าง · อ่านค่าใหม่ให้ screen reader · บันทึกเหมือนการลาก · ไม่เลื่อนเซลล์', async () => {
    const user = userEvent.setup()
    await renderRoute(PENDING_ONLY)
    const grid = await findGrid()
    const col = () => grid.querySelector<HTMLElement>('col[data-column="productName"]')!
    const before = parseInt(col().style.width)
    await tabIntoGrid(user)
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowUp}')
    expect(where()).toBe('header/productName/cell') // เรียงไม่ได้ = ไม่มีปุ่ม focus ตัวหัวคอลัมน์
    expect(active()).toHaveAccessibleDescription(/Shift/)

    await user.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}')
    expect(parseInt(col().style.width)).toBe(before + 2 * RESIZE_STEP)
    expect(where()).toBe('header/productName/cell')
    expect(screen.getByText(`สินค้า กว้าง ${before + 2 * RESIZE_STEP} พิกเซล`)).toHaveAttribute('role', 'status')
    expect(JSON.parse(localStorage.getItem(COLUMN_PREFS_KEY)!).sizing).toEqual({
      productName: before + 2 * RESIZE_STEP,
    })

    // บีบได้ไม่เกิน minSize (60 จาก defaultProposalColumn)
    for (let i = 0; i < 30; i++) await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
    expect(parseInt(col().style.width)).toBe(60)
  })
})
