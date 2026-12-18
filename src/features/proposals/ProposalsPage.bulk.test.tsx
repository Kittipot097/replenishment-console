// สัปดาห์ 2 วัน 2: เลือกหลายแถว + อนุมัติที่เลือก
// สิ่งที่ต้องการพิสูจน์:
//   1) ยิง request เดียว (bulk-approve) ไม่ใช่ทีละแถว
//   2) สำเร็จบางส่วน → บอกรายการที่ล้มพร้อมเหตุผล และยังเลือกรายการที่ล้มไว้
//   3) ที่เลือกอยู่ข้ามหน้า แต่ล้างเมื่อเปลี่ยนตัวกรอง (รวมถึงกด back)
//   4) ทำ "ฟิลเตอร์ → เลือก 10 แถว → อนุมัติ" ได้ด้วยคีย์บอร์ดอย่างเดียว (เกณฑ์ผ่านของสัปดาห์ 2)

import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { columnTexts, createGate, loginAs, logout, renderRoute } from '../../test/utils'

const PENDING_ONLY = '/proposals?status=%5B%22PENDING_APPROVAL%22%5D'
const BULK = '*/api/proposals/bulk-approve'

const findTable = () => screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
const checkbox = (id: string) => screen.getByRole('checkbox', { name: `เลือก ${id}` })
const selectAllOnPage = () => screen.getByRole('checkbox', { name: 'เลือกทุกแถวที่อนุมัติได้ในหน้านี้' })
const selectionStatus = () => screen.getByText(/^(ยังไม่ได้เลือก|เลือกแล้ว)/).textContent
const bulkButton = () => screen.getByRole('button', { name: /^(อนุมัติ [\d,]+ รายการ|กำลังอนุมัติ…)$/ })
const rowOf = (id: string) => checkbox(id).closest('tr')!
const statusOf = (id: string) => {
  const table = screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
  return columnTexts(table, 'สถานะ')[columnTexts(table, 'ID').indexOf(id)]
}

/** id ของแถวที่เลือกได้ (= อนุมัติได้) ในหน้าที่แสดงอยู่ · `filter` ใช้เลือกเฉพาะ id ที่ลงท้าย/ไม่ลงท้ายด้วย 7 */
function selectableIds(n: number, filter: (id: string) => boolean = () => true) {
  const ids = screen
    .getAllByRole('checkbox', { name: /^เลือก PRP-/ })
    .filter((c) => !(c as HTMLInputElement).disabled)
    .map((c) => c.getAttribute('aria-label')!.replace('เลือก ', ''))
    .filter(filter)
  expect(ids.length).toBeGreaterThanOrEqual(n)
  return ids.slice(0, n)
}
// mock: id ที่ลงท้ายด้วย 7 ล้มด้วย LOCKED เสมอ (docs/API.md)
const willSucceed = (id: string) => !id.endsWith('7')
const willLock = (id: string) => id.endsWith('7')

function spyBulk() {
  const calls = { bulk: [] as string[][], single: 0 }
  server.events.on('request:start', async ({ request }) => {
    const path = new URL(request.url).pathname
    if (path === '/api/proposals/bulk-approve')
      calls.bulk.push(((await request.clone().json()) as { ids: string[] }).ids)
    if (/\/api\/proposals\/[^/]+\/approve$/.test(path)) calls.single++
  })
  return calls
}

async function waitForFreshData() {
  await waitFor(async () => expect((await findTable()).closest('[aria-busy]')).toHaveAttribute('aria-busy', 'false'))
}

beforeEach(() => loginAs('approver'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('เลือกแถว', () => {
  it('เลือกได้เฉพาะแถวที่อนุมัติได้ · ผู้ที่อนุมัติไม่ได้ไม่เห็นช่องเลือกเลย', async () => {
    await renderRoute('/proposals')
    const table = await findTable()

    const ids = columnTexts(table, 'ID')
    const statuses = columnTexts(table, 'สถานะ')
    expect(new Set(statuses).size).toBeGreaterThan(1) // หน้าแรกมีหลายสถานะปนกัน (ไม่อย่างนั้น test นี้ไม่ได้พิสูจน์อะไร)
    ids.forEach((id, i) => {
      if (statuses[i] === 'รออนุมัติ') expect(checkbox(id)).toBeEnabled()
      else expect(checkbox(id)).toBeDisabled()
    })
    expect(selectionStatus()).toBe('ยังไม่ได้เลือก')
    expect(bulkButton()).toBeDisabled()
  })

  it.each(['planner', 'viewer'] as const)('%s: ไม่มีคอลัมน์เลือกแถวและไม่มีปุ่มอนุมัติที่เลือก', async (role) => {
    loginAs(role)
    await renderRoute('/proposals')
    await findTable()
    expect(screen.queryByRole('checkbox', { name: /^เลือก/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/^(ยังไม่ได้เลือก|เลือกแล้ว)/)).not.toBeInTheDocument()
  })

  it('ช่องบนหัวตาราง: เลือกทุกแถวที่อนุมัติได้ในหน้านี้ · เลือกไว้บางแถว = ขีดกลาง', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    const all = screen
      .getAllByRole('checkbox', { name: /^เลือก PRP-/ })
      .filter((c) => !(c as HTMLInputElement).disabled).length

    await user.click(checkbox(selectableIds(1)[0]))
    expect(selectAllOnPage()).toHaveAttribute('data-indeterminate', 'true')

    await user.click(selectAllOnPage())
    expect(selectionStatus()).toBe(`เลือกแล้ว ${all} รายการ`)
    expect(selectAllOnPage()).toBeChecked()

    await user.click(selectAllOnPage())
    expect(selectionStatus()).toBe('ยังไม่ได้เลือก')
  })

  it('Shift+คลิก: เลือกเป็นช่วงจากแถวที่คลิกล่าสุด (ข้ามแถวที่อนุมัติไม่ได้)', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    const table = await findTable()
    const [first, , , , fifth] = selectableIds(5)

    await user.click(checkbox(first))
    await user.keyboard('{Shift>}')
    await user.click(checkbox(fifth))
    await user.keyboard('{/Shift}')

    // ช่วงบนจอจากแถวแรกถึงแถวที่ห้า อาจมีแถวสถานะอื่นคั่น → ต้องเลือกเฉพาะแถวที่รออนุมัติในช่วงนั้น = 5 แถว
    const ids = columnTexts(table, 'ID')
    const range = ids.slice(ids.indexOf(first), ids.indexOf(fifth) + 1)
    expect(range.length).toBeGreaterThan(5) // มีแถวที่อนุมัติไม่ได้คั่นอยู่จริง
    expect(selectionStatus()).toBe('เลือกแล้ว 5 รายการ')
    for (const id of range)
      expect((checkbox(id) as HTMLInputElement).checked).toBe(!(checkbox(id) as HTMLInputElement).disabled)
  })

  it('เปลี่ยนหน้า: ยังเลือกไว้ และบอกว่าอยู่หน้าอื่นกี่รายการ', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await findTable()
    const onPage1 = selectableIds(2)
    for (const id of onPage1) await user.click(checkbox(id))

    await user.click(screen.getByRole('button', { name: 'หน้าถัดไป' }))
    await waitForFreshData()
    expect(selectionStatus()).toBe('เลือกแล้ว 2 รายการ (อยู่หน้าอื่น 2)')

    const [onPage2] = selectableIds(1)
    await user.click(checkbox(onPage2))
    expect(selectionStatus()).toBe('เลือกแล้ว 3 รายการ (อยู่หน้าอื่น 2)')
    expect(bulkButton()).toHaveTextContent('อนุมัติ 3 รายการ')
  })

  it('เปลี่ยนตัวกรอง: ล้างที่เลือก · กด back กลับตัวกรองเดิมแล้วก็ไม่โผล่กลับมา', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    await findTable()
    for (const id of selectableIds(2)) await user.click(checkbox(id))
    expect(selectionStatus()).toBe('เลือกแล้ว 2 รายการ')

    await user.click(screen.getByRole('button', { name: 'รออนุมัติ' }))
    await waitForFreshData()
    expect(selectionStatus()).toBe('ยังไม่ได้เลือก')

    await act(() => router.history.back())
    await waitForFreshData()
    expect(selectionStatus()).toBe('ยังไม่ได้เลือก')
  })
})

describe('อนุมัติที่เลือก', () => {
  it('ยิง request เดียวพร้อมทุก id · สำเร็จทั้งหมด → แจ้งจำนวน + ล้างที่เลือก + สถานะเปลี่ยน', async () => {
    const user = userEvent.setup()
    const calls = spyBulk()
    await renderRoute('/proposals')
    await findTable()
    const ids = selectableIds(3, willSucceed)
    for (const id of ids) await user.click(checkbox(id))

    await user.click(bulkButton())

    expect(await screen.findByText('อนุมัติแล้ว 3 รายการ')).toBeInTheDocument()
    expect(calls.bulk).toEqual([ids])
    expect(calls.single).toBe(0)
    expect(selectionStatus()).toBe('ยังไม่ได้เลือก')
    for (const id of ids) expect(statusOf(id)).toBe('อนุมัติแล้ว')
  })

  it('สำเร็จบางส่วน: บอกรายการที่ล้มพร้อมเหตุผล · รายการที่ล้มยังเลือกไว้', async () => {
    const user = userEvent.setup()
    // กรองเฉพาะรออนุมัติ + 100 แถว เพื่อให้มีแถวที่ id ลงท้ายด้วย 7 แน่ๆ
    await renderRoute(`${PENDING_ONLY}&pageSize=100`)
    await findTable()
    const ok = selectableIds(2, willSucceed)
    const [locked] = selectableIds(1, willLock)
    for (const id of [...ok, locked]) await user.click(checkbox(id))

    await user.click(bulkButton())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('อนุมัติแล้ว 2 จาก 3 รายการ · ไม่สำเร็จ 1 รายการ')
    expect(within(alert).getByRole('listitem')).toHaveTextContent(`${locked}: ถูกล็อกโดยระบบจัดซื้อ`)
    // แถวที่สำเร็จหลุดจากตัวกรอง "รออนุมัติ" หลังโหลดใหม่ · แถวที่ล้มยังอยู่และยังเลือกไว้
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: `เลือก ${ok[0]}` })).not.toBeInTheDocument())
    expect(checkbox(locked)).toBeChecked()
    expect(selectionStatus()).toBe('เลือกแล้ว 1 รายการ')
  })

  it('ระหว่างรอ: ไม่เปลี่ยนสถานะล่วงหน้า (ไม่ optimistic) · แสดงกำลังบันทึก · ปิดปุ่มของแถวนั้น', async () => {
    const user = userEvent.setup()
    const gate = createGate()
    server.use(
      http.post(
        BULK,
        async () => {
          await gate.promise
          return undefined // ไปที่ handler จริง
        },
        { once: true },
      ),
    )
    await renderRoute('/proposals')
    await findTable()
    const ids = selectableIds(2, willSucceed)
    for (const id of ids) await user.click(checkbox(id))
    await user.click(bulkButton())

    expect(bulkButton()).toHaveTextContent('กำลังอนุมัติ…')
    expect(bulkButton()).toBeDisabled()
    for (const id of ids) {
      expect(statusOf(id)).toBe('รออนุมัติ')
      expect(within(rowOf(id)).getByRole('progressbar', { name: `กำลังบันทึก ${id}` })).toBeInTheDocument()
      expect(within(rowOf(id)).getByRole('button', { name: `อนุมัติ ${id}` })).toBeDisabled()
    }

    gate.open()
    expect(await screen.findByText('อนุมัติแล้ว 2 รายการ')).toBeInTheDocument()
    await waitFor(() => expect(statusOf(ids[0])).toBe('อนุมัติแล้ว'))
  })

  it('ทั้ง request ล้ม: ไม่เปลี่ยนอะไร ยังเลือกไว้ · กดลองใหม่ส่งชุดเดิม', async () => {
    const user = userEvent.setup()
    const calls = spyBulk()
    server.use(
      http.post(
        BULK,
        () =>
          HttpResponse.json(
            { error: { code: 'INTERNAL', message: 'boom', requestId: 'req_bulk' } },
            { status: 500, headers: { 'x-request-id': 'req_bulk' } },
          ),
        { once: true },
      ),
    )
    await renderRoute('/proposals')
    await findTable()
    const ids = selectableIds(2, willSucceed)
    for (const id of ids) await user.click(checkbox(id))
    await user.click(bulkButton())

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('อนุมัติ 2 รายการไม่สำเร็จ')
    expect(alert).toHaveTextContent('req_bulk')
    expect(selectionStatus()).toBe('เลือกแล้ว 2 รายการ')
    for (const id of ids) expect(statusOf(id)).toBe('รออนุมัติ')

    await user.click(within(alert).getByRole('button', { name: 'ลองใหม่' }))
    expect(await screen.findByText('อนุมัติแล้ว 2 รายการ')).toBeInTheDocument()
    expect(calls.bulk).toEqual([ids, ids])
  })

  it('อนุมัติทีละแถวยังค้าง แต่อนุมัติที่เลือกเสร็จก่อน → ยังไม่โหลด list ใหม่ (แถวที่ค้างไม่กระพริบกลับเป็นรออนุมัติ)', async () => {
    const user = userEvent.setup()
    const single = createGate()
    let listGets = 0
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'GET' && new URL(request.url).pathname === '/api/proposals') listGets++
    })
    server.use(
      http.post(
        '*/api/proposals/:id/approve',
        async () => {
          await single.promise
          return undefined
        },
        { once: true },
      ),
    )
    await renderRoute('/proposals')
    await findTable()
    const [a, b] = selectableIds(2, willSucceed)

    // a: อนุมัติทีละแถว (ค้างไว้ที่ประตู) → optimistic เป็น "อนุมัติแล้ว"
    await user.click(within(rowOf(a)).getByRole('button', { name: `อนุมัติ ${a}` }))
    expect(statusOf(a)).toBe('อนุมัติแล้ว')
    // b: อนุมัติที่เลือก → เสร็จก่อน a
    await user.click(checkbox(b))
    await user.click(bulkButton())
    await screen.findByText('อนุมัติแล้ว 1 รายการ')
    const getsAfterBulk = listGets

    // ถ้าโหลด list ตอนนี้ เซิร์ฟเวอร์ยังไม่ได้อนุมัติ a → a กระพริบกลับเป็น "รออนุมัติ"
    expect(statusOf(a)).toBe('อนุมัติแล้ว')
    single.open()
    await waitFor(() => expect(listGets).toBe(getsAfterBulk + 1)) // โหลดครั้งเดียวหลังคำสั่งสุดท้ายเสร็จ
    expect(statusOf(a)).toBe('อนุมัติแล้ว')
  })

  it('กดอนุมัติทีละแถวกับแถวที่เลือกไว้ → เอาออกจากที่เลือก (ไม่ส่งซ้ำตอนอนุมัติที่เลือก)', async () => {
    const user = userEvent.setup()
    const calls = spyBulk()
    await renderRoute('/proposals')
    await findTable()
    const [a, b] = selectableIds(2, willSucceed)
    await user.click(checkbox(a))
    await user.click(checkbox(b))

    await user.click(within(rowOf(a)).getByRole('button', { name: `อนุมัติ ${a}` }))
    expect(selectionStatus()).toBe('เลือกแล้ว 1 รายการ')

    await user.click(bulkButton())
    await screen.findByText('อนุมัติแล้ว 1 รายการ')
    expect(calls.bulk).toEqual([[b]])
    expect(calls.single).toBe(1)
  })
})

describe('คีย์บอร์ดอย่างเดียว (เกณฑ์ผ่านสัปดาห์ 2)', () => {
  /** กด Tab (หรือ Shift+Tab) จนกว่า focus จะอยู่ที่ element ที่ต้องการ · คืนจำนวนครั้งที่กด */
  async function tabTo(user: ReturnType<typeof userEvent.setup>, match: (el: Element) => boolean, backward = false) {
    const trail: string[] = []
    for (let presses = 1; presses <= 300; presses++) {
      await user.tab({ shift: backward })
      const a = document.activeElement
      trail.push(`${a?.tagName}:${a?.getAttribute('aria-label') ?? a?.textContent?.slice(0, 20)}`)
      if (document.activeElement && match(document.activeElement)) return presses
    }
    throw new Error('กด Tab 300 ครั้งแล้วยังไม่ถึง · DEBUG ' + trail.slice(0, 40).join(' | '))
  }
  const isRowCheckbox = (el: Element) => /^เลือก PRP-/.test(el.getAttribute('aria-label') ?? '')

  it('ฟิลเตอร์ "รออนุมัติ" → เลือก 10 แถว → อนุมัติ โดยไม่ใช้เมาส์', async () => {
    const user = userEvent.setup()
    const calls = spyBulk()
    await renderRoute('/proposals')
    await findTable()
    // นับแยก: Tab (เทียบกับวัน 2 ที่นับเฉพาะ Tab) กับปุ่มอื่น (ลูกศร Space Enter)
    const tabs = { filter: 0, toGrid: 0, toApprove: 0 }
    let otherKeys = 0

    // 1) ฟิลเตอร์: กลุ่มปุ่มสถานะนับเป็นจุดหยุด Tab "จุดเดียว" (roving tabindex ของ MUI ToggleButtonGroup)
    //    Tab เข้ากลุ่ม → ลูกศรขวาไปที่ "รออนุมัติ" → Space
    //    (ครั้งแรกเขียน test ให้กด Tab ไปหาปุ่ม "รออนุมัติ" ตรงๆ แล้วไม่เจอ เพราะ Tab ออกจากกลุ่มไปเลย)
    tabs.filter = await tabTo(user, (el) => el.closest('[aria-label="กรองตามสถานะ"]') !== null)
    while (document.activeElement?.textContent !== 'รออนุมัติ') {
      await user.keyboard('{ArrowRight}')
      otherKeys++
    }
    await user.keyboard(' ')
    otherKeys++
    await waitForFreshData()
    expect(screen.getByRole('button', { name: 'รออนุมัติ' })).toHaveAttribute('aria-pressed', 'true')

    // 2) เลือก 10 แถว (วัน 6: ตารางเป็น grid)
    //    Tab ครั้งเดียวเข้าตาราง → อยู่ที่ช่องเลือกของแถวแรก (เซลล์ที่มีปุ่มเดียว focus ปุ่มเลย) → Space · ↓ · Space …
    tabs.toGrid = await tabTo(user, isRowCheckbox)
    const chosen: string[] = []
    for (let i = 0; i < 10; i++) {
      if (i > 0) {
        await user.keyboard('{ArrowDown}')
        otherKeys++
      }
      expect(isRowCheckbox(document.activeElement!)).toBe(true) // ↓ ยังอยู่คอลัมน์เดิม
      chosen.push(document.activeElement!.getAttribute('aria-label')!)
      await user.keyboard(' ')
      otherKeys++
    }
    expect(selectionStatus()).toBe('เลือกแล้ว 10 รายการ')
    expect(new Set(chosen).size).toBe(10)

    // 3) อนุมัติ: ปุ่มอยู่เหนือตาราง → Shift+Tab ย้อนขึ้นไป (ทั้งตารางเป็นจุดหยุดเดียว จึงออกได้ในครั้งเดียว) แล้วกด Enter
    tabs.toApprove = await tabTo(user, (el) => el.textContent === 'อนุมัติ 10 รายการ', true)
    await user.keyboard('{Enter}')
    otherKeys++

    // สำเร็จทั้งหมด หรือบางส่วน (ถ้ามี id ลงท้ายด้วย 7 อยู่ใน 10 แถวนั้น)
    await screen.findByText(/^อนุมัติแล้ว \d+ (จาก 10 )?รายการ/)
    expect(calls.bulk).toHaveLength(1)
    expect(calls.bulk[0]).toEqual(chosen.map((label) => label.replace('เลือก ', '')))
    // วัน 2 (ทุกปุ่มในตารางอยู่ในลำดับ Tab) นับเฉพาะ Tab ได้ 86: ฟิลเตอร์ 6 · เลือก 10 แถว 43 · ย้อนไปปุ่มอนุมัติ 37
    // วัน 6 (grid): ตัวเลขจริงใน notes week2-day6
    // ย้อนกลับขึ้นไปต้องใช้ Tab ไม่กี่ครั้ง: ถ้าปุ่มในตาราง (อนุมัติ/ปฏิเสธ/ID ของทุกแถว) กลับเข้าลำดับ Tab ตัวเลขนี้จะเป็นหลักสิบ
    expect(tabs.toApprove).toBeLessThanOrEqual(5)
    console.info(`[keyboard-flow] tabs=${JSON.stringify(tabs)} otherKeys=${otherKeys}`)
  })
})
