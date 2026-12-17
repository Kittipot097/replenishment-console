// สัปดาห์ 2 วัน 5: client state ใน Zustand ผ่านหน้าจอจริง
//   ที่เลือก + drawer อยู่ข้ามการออกจากหน้า · ล้างเมื่อเปลี่ยนผู้ใช้ · drawer แสดงสถานะเดียวกับตาราง
//   density ใช้ร่วมกันทุกตาราง และอยู่ข้าม refresh
// กฎของ store เอง (scope, reset) อยู่ใน workspaceContract.ts ซึ่งรันกับทั้ง Zustand และ Redux Toolkit

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { TABLE_PREFS_KEY } from '../../stores/tablePrefs'
import { createGate, loginAs, logout, renderRoute } from '../../test/utils'

const findTable = () => screen.findByRole('table', { name: 'รายการใบเสนอสั่งของ' })
const checkbox = (id: string) => screen.getByRole('checkbox', { name: `เลือก ${id}` })
const selectionStatus = () => screen.getByText(/^(ยังไม่ได้เลือก|เลือกแล้ว)/).textContent
const detailsButton = (id: string) => screen.getByRole('button', { name: `ดูรายละเอียด ${id}` })
const statusInTable = (id: string) => {
  const row = detailsButton(id).closest('tr')!
  return within(row).getAllByRole('cell').at(-2)!.textContent
}

/** id ของแถวที่เลือกได้ (= รออนุมัติ) n แถวแรก */
function selectableIds(n: number) {
  const ids = screen
    .getAllByRole('checkbox', { name: /^เลือก PRP-/ })
    .filter((c) => !(c as HTMLInputElement).disabled)
    .map((c) => c.getAttribute('aria-label')!.replace('เลือก ', ''))
  expect(ids.length).toBeGreaterThanOrEqual(n)
  return ids.slice(0, n)
}

beforeEach(() => loginAs('approver'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('drawer รายละเอียด', () => {
  it('กด ID → drawer ชื่อตาม SKU · โหลดรายละเอียดจาก API (parameter + ประวัติ) · กดปิดแล้วหาย', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    const [id] = selectableIds(1)

    await user.click(detailsButton(id!))
    const dialog = await screen.findByRole('dialog', { name: /^SKU-\d{6} · / })
    expect(within(dialog).getByText(new RegExp(`^${id}`))).toBeInTheDocument()
    expect(within(dialog).getByRole('table', { name: /ขายจริงเทียบคาดการณ์/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: /(แก้|สร้าง) parameter/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/parameters\/SKU-\d{6}\//),
    )

    await user.click(within(dialog).getByRole('button', { name: 'ปิด' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('ระหว่างรอเซิร์ฟเวอร์ (optimistic): drawer เปลี่ยนเป็นอนุมัติแล้วทันทีพร้อมตัวบอกกำลังบันทึก', async () => {
    // mutation M3: ไม่แก้ cache ของ detail ตอน optimistic → test ข้างล่างยังผ่าน (invalidate หลังตอบโหลดค่าจริงมาให้)
    // ต้องกั้น response ไว้ถึงจะเห็นว่าระหว่างรอ drawer ยังเป็น "รออนุมัติ" ทั้งที่ตารางเปลี่ยนแล้ว
    const gate = createGate()
    server.use(
      http.post('*/api/proposals/:id/approve', async () => {
        await gate.promise
        return undefined
      }),
    )
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    const [id] = selectableIds(1)
    await user.click(detailsButton(id!))
    const dialog = await screen.findByRole('dialog', { name: /^SKU-/ })
    await user.click(await within(dialog).findByRole('button', { name: 'อนุมัติ' }))

    await waitFor(() => expect(within(dialog).getByText('อนุมัติแล้ว')).toBeInTheDocument())
    expect(within(dialog).getByRole('progressbar', { name: `กำลังบันทึก ${id}` })).toBeInTheDocument()
    gate.open()
    await waitFor(() => expect(within(dialog).queryByRole('progressbar')).not.toBeInTheDocument())
    expect(within(dialog).getByText('อนุมัติแล้ว')).toBeInTheDocument()
  })

  it('อนุมัติใน drawer → สถานะเปลี่ยนทั้งใน drawer และในตาราง (cache เดียวกัน ไม่มีสำเนาใน store)', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    const [id] = selectableIds(1)

    await user.click(detailsButton(id!))
    const dialog = await screen.findByRole('dialog', { name: /^SKU-/ })
    await user.click(await within(dialog).findByRole('button', { name: 'อนุมัติ' }))

    await waitFor(() => expect(within(dialog).getByText('อนุมัติแล้ว')).toBeInTheDocument())
    expect(within(dialog).queryByRole('button', { name: 'อนุมัติ' })).not.toBeInTheDocument()

    // ปุ่มอนุมัติหายไปพร้อม focus → focus หล่นไป <body> ซึ่งอยู่นอก Modal (Escape ไม่ทำงาน)
    // FocusTrap ของ MUI ดึงกลับเข้า drawer ทุก 50ms · ผู้ใช้จริงไม่ทันเห็น แต่ test กดเร็วกว่านั้น จึงต้องรอ
    // focus ไปอยู่ที่กรอบ drawer ไม่ใช่จุดที่มีความหมาย → งานของวัน 6 (จัด focus ของ drawer)
    await waitFor(() => expect(document.activeElement).not.toBe(document.body))
    // drawer เป็น modal: ส่วนอื่นของหน้าถูก aria-hidden → ต้องปิดก่อนถึงจะหาแถวในตารางด้วย role ได้
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(statusInTable(id!)).toBe('อนุมัติแล้ว'))
  })
})

describe('อยู่ข้ามการออกจากหน้า (เหตุผลที่ย้ายจาก useState มา store)', () => {
  it('เลือก 2 แถว + เปิด drawer → ไปหน้า Exceptions → back: ยังเลือกไว้และ drawer ยังเปิด', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    await findTable()
    const [a, b] = selectableIds(2)
    await user.click(checkbox(a!))
    await user.click(checkbox(b!))
    await user.click(detailsButton(a!))
    await screen.findByRole('dialog', { name: /^SKU-/ })

    // ปิด drawer ด้วย Escape ไม่ได้ (จะเปลี่ยน state) → ออกจากหน้าด้วย router ตรงๆ เหมือนกด back/ลิงก์
    await act(() => router.navigate({ to: '/exceptions' }))
    await waitFor(() => expect(screen.queryByRole('table', { name: 'รายการใบเสนอสั่งของ' })).not.toBeInTheDocument())

    await act(() => router.history.back())
    // drawer เปิดอยู่ = ส่วนอื่นถูก aria-hidden → หา dialog ก่อน แล้วปิดค่อยดูตาราง
    expect(await screen.findByRole('dialog', { name: /^SKU-/ })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await findTable()
    expect(selectionStatus()).toBe('เลือกแล้ว 2 รายการ')
  })

  it('logout แล้ว login ใหม่ → ที่เลือกและ drawer ของ session ก่อนหายหมด', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    const [a] = selectableIds(1)
    await user.click(checkbox(a!))
    await user.click(detailsButton(a!))
    await screen.findByRole('dialog', { name: /^SKU-/ })

    // logout: user approver → null = เปลี่ยนผู้ใช้ → store ล้าง (กรณี A → B ตรงๆ และ refresh token อยู่ใน workspaceContract)
    act(() => logout())
    act(() => loginAs('approver'))
    await findTable()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(selectionStatus()).toBe('ยังไม่ได้เลือก')
  })
})

describe('density', () => {
  it('เลือก "โปร่ง" ที่หน้า Proposals → ตารางใช้ขนาดปกติ · หน้า Exceptions เป็นแบบเดียวกัน · เก็บใน localStorage', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    const grid = await findTable()
    const firstCell = () => within(grid).getAllByRole('cell')[0]!
    expect(firstCell()).toHaveClass('MuiTableCell-sizeSmall')

    await user.click(screen.getByRole('button', { name: 'โปร่ง' }))
    expect(firstCell()).toHaveClass('MuiTableCell-sizeMedium')
    expect(screen.getByRole('button', { name: 'โปร่ง' })).toHaveAttribute('aria-pressed', 'true')
    expect(JSON.parse(localStorage.getItem(TABLE_PREFS_KEY)!)).toMatchObject({ state: { density: 'comfortable' } })

    await act(() => router.navigate({ to: '/exceptions' }))
    expect(await screen.findByRole('button', { name: 'โปร่ง' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('กดปุ่มที่เลือกอยู่แล้วซ้ำ → ยังเป็นค่าเดิม (ToggleButtonGroup ส่ง null มา ต้องไม่รับ)', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    await user.click(screen.getByRole('button', { name: 'แน่น' }))
    expect(screen.getByRole('button', { name: 'แน่น' })).toHaveAttribute('aria-pressed', 'true')
  })
})
