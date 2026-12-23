// สัปดาห์ 2 วัน 1: TanStack Table + เรียง/กรอง/แบ่งหน้าฝั่ง server
// ทดสอบจากสิ่งที่ผู้ใช้เห็น (หัวคอลัมน์ aria-sort, ค่าในตาราง, URL) ไม่ได้ทดสอบ state ภายในของตาราง

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { currentSearch, loginAs, logout, renderRoute } from '../../test/utils'

const findTable = () => screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })

/** หัวคอลัมน์ตามป้ายที่เห็น (textContent อาจมี "(กรองอยู่)" ต่อท้าย จึงเทียบแค่ส่วนต้น) */
function header(label: string) {
  const headers = within(screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })).getAllByRole('columnheader')
  const found = headers.find((h) => h.textContent?.startsWith(label))
  if (!found) throw new Error(`ไม่พบคอลัมน์ ${label}`)
  return found
}

/** ค่าที่แสดงในคอลัมน์นั้นของทุกแถว ตามลำดับบนจอ */
function columnValues(label: string) {
  const table = screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
  const index = within(table).getAllByRole('columnheader').indexOf(header(label))
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelectorAll('td')[index]?.textContent ?? '')
}

/** รอจนตารางแสดงข้อมูลชุดใหม่จริง (ไม่ใช่ข้อมูลหน้าก่อนที่ keepPreviousData แสดงไว้ระหว่างรอ) */
async function waitForFreshData() {
  await waitFor(async () => expect((await findTable()).closest('[aria-busy]')).toHaveAttribute('aria-busy', 'false'))
}

function spyProposalRequests() {
  const calls: URLSearchParams[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/proposals') calls.push(url.searchParams)
  })
  return calls
}

const num = (s: string) => Number(s.replace(/,/g, ''))
const isSorted = <T,>(xs: T[], cmp: (a: T, b: T) => number) => xs.every((x, i) => i === 0 || cmp(xs[i - 1], x) <= 0)

beforeEach(() => loginAs('viewer'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('ตาราง Proposals: เรียงฝั่ง server', () => {
  it('ค่าเริ่มต้น: เรียงตาม "สร้างเมื่อ" ใหม่ไปเก่า และส่ง sort ไปกับ request', async () => {
    const calls = spyProposalRequests()
    await renderRoute('/proposals')
    await findTable()

    expect(header('สร้างเมื่อ')).toHaveAttribute('aria-sort', 'descending')
    expect(header('คงเหลือ')).not.toHaveAttribute('aria-sort')
    expect(calls.at(-1)?.get('sort')).toBe('createdAt:desc')
  })

  it('กดเรียงได้เฉพาะคอลัมน์ที่เซิร์ฟเวอร์เรียงให้', async () => {
    await renderRoute('/proposals')
    const table = await findTable()

    const sortable = within(table)
      .getAllByRole('columnheader')
      .filter((h) => within(h).queryByRole('button'))
      .map((h) => h.textContent)
    expect(sortable).toEqual(['SKU', 'สาขา', 'คงเหลือ', 'ระบบแนะนำ', 'แก้เป็น', 'สร้างเมื่อ'])
  })

  // "สัญญา" ระหว่างหน้าเว็บกับเซิร์ฟเวอร์: ทุกคอลัมน์ที่กดได้ ข้อมูลที่กลับมาต้องเรียงตามนั้นจริง
  // ถ้าวันหนึ่งเซิร์ฟเวอร์เลิกรองรับคอลัมน์ไหน test นี้จะล้ม (หัวคอลัมน์บอกว่าเรียงแล้วแต่ข้อมูลไม่เรียง)
  it.each([
    // [ป้าย, sort ที่คาดหลังคลิกครั้งแรก, ตัวเทียบค่าที่แสดง]
    ['SKU', 'sku:asc', (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)],
    ['สาขา', 'locationId:asc', (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)],
    ['คงเหลือ', 'onHand:desc', (a: string, b: string) => num(b) - num(a)],
    ['ระบบแนะนำ', 'suggestedQty:desc', (a: string, b: string) => num(b) - num(a)],
    // null ("—") อยู่ท้ายเสมอทั้งสองทิศทาง (กติกาของเซิร์ฟเวอร์)
    ['แก้เป็น', 'finalQty:desc', (a: string, b: string) => (a === '—' ? 1 : b === '—' ? -1 : num(b) - num(a))],
  ] as const)('คลิก "%s" → URL และ request เป็น %s และค่าในคอลัมน์เรียงตามนั้น', async (label, sort, cmp) => {
    const user = userEvent.setup()
    const calls = spyProposalRequests()
    const { router } = await renderRoute('/proposals')
    await findTable()

    await user.click(within(header(label)).getByRole('button'))

    await waitFor(() => expect(currentSearch(router).sort).toBe(sort))
    await waitForFreshData()
    expect(calls.at(-1)?.get('sort')).toBe(sort)
    expect(header(label)).toHaveAttribute('aria-sort', sort.endsWith('desc') ? 'descending' : 'ascending')
    expect(header('สร้างเมื่อ')).not.toHaveAttribute('aria-sort')
    const values = columnValues(label)
    expect(values.length).toBeGreaterThan(1)
    expect(isSorted([...values], cmp)).toBe(true)
  })

  it('คลิกซ้ำสลับทิศทาง และไม่มีสถานะ "ไม่เรียง" (API ต้องมีการเรียงเสมอ)', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    await findTable()
    const sortButton = () => within(header('คงเหลือ')).getByRole('button')

    await user.click(sortButton())
    await waitFor(() => expect(currentSearch(router).sort).toBe('onHand:desc'))
    await user.click(sortButton())
    await waitFor(() => expect(currentSearch(router).sort).toBe('onHand:asc'))
    await user.click(sortButton())
    await waitFor(() => expect(currentSearch(router).sort).toBe('onHand:desc'))
  })

  it('ใช้คีย์บอร์ดได้: Tab ไปที่หัวคอลัมน์แล้วกด Enter', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    await findTable()
    const sortButton = within(header('SKU')).getByRole('button')

    sortButton.focus()
    await user.keyboard('{Enter}')

    await waitFor(() => expect(currentSearch(router).sort).toBe('sku:asc'))
  })

  it('เปลี่ยนการเรียง → กลับไปหน้า 1 · กด back → การเรียงเดิมกลับมา', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?page=3')
    await findTable()

    await user.click(within(header('คงเหลือ')).getByRole('button'))
    await waitFor(() => expect(currentSearch(router)).toMatchObject({ page: 1, sort: 'onHand:desc' }))

    router.history.back()
    await waitFor(() => expect(currentSearch(router)).toMatchObject({ page: 3, sort: 'createdAt:desc' }))
    await waitFor(() => expect(header('สร้างเมื่อ')).toHaveAttribute('aria-sort', 'descending'))
  })

  it('URL ที่มี sort ผิด → ใช้ค่าเริ่มต้น หน้าจอไม่พัง', async () => {
    const calls = spyProposalRequests()
    const { router } = await renderRoute('/proposals?sort=%22productName%3Aasc%22')
    await findTable()

    expect(currentSearch(router).sort).toBe('createdAt:desc')
    expect(calls.at(-1)?.get('sort')).toBe('createdAt:desc')
  })
})

describe('ตาราง Proposals: ตัวกรองและการแบ่งหน้า', () => {
  it('หัวคอลัมน์บอกว่ากรองอยู่ ตามตัวกรองใน URL', async () => {
    await renderRoute('/proposals?status=%5B%22DRAFT%22%5D')
    await findTable()

    expect(header('สถานะ')).toHaveTextContent('(กรองอยู่)')
    expect(header('สาขา')).not.toHaveTextContent('(กรองอยู่)')
  })

  it('"ล้างตัวกรอง" ล้างเฉพาะตัวกรอง การเรียงยังอยู่', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?status=%5B%22DRAFT%22%5D&sort=%22onHand%3Aasc%22')
    await findTable()

    // สัปดาห์ 4 วัน 4 (FilterBar กลาง): ปุ่มบอกว่ามีตัวกรองที่มีผลอยู่กี่ตัว · การเรียงไม่นับ
    await user.click(screen.getByRole('button', { name: 'ล้างตัวกรอง (1)' }))

    await waitFor(() => expect(currentSearch(router)).toMatchObject({ status: [], sort: 'onHand:asc' }))
    // ไม่มีอะไรให้ล้างแล้ว: ปุ่มยังอยู่ที่เดิม (layout ไม่กระโดด) แต่กดไม่ได้
    expect(screen.getByRole('button', { name: 'ล้างตัวกรอง' })).toBeDisabled()
  })

  // กัน bug: ถ้าไม่มี manualPagination ตารางจะรีเซ็ตกลับหน้าแรกเองทุกครั้งที่ข้อมูลเปลี่ยน
  // (autoResetPageIndex) → กดหน้าถัดไป ข้อมูลหน้า 2 มาถึง แล้ว URL เด้งกลับ page 1
  it('กดหน้าถัดไป → อยู่หน้า 2 ต่อไปหลังข้อมูลหน้า 2 มาถึงแล้ว', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    await findTable()

    await user.click(screen.getByRole('button', { name: 'หน้าถัดไป' }))
    await waitFor(() => expect(screen.getByText(/^51–100 จาก/)).toBeInTheDocument())
    await waitForFreshData()

    expect(currentSearch(router).page).toBe(2)
    expect(router.state.location.href).toBe('/proposals?page=2')
  })

  it('เปลี่ยนจำนวนแถวต่อหน้า → กลับไปหน้า 1 (เหมือนเปลี่ยนฟิลเตอร์)', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?page=3')
    await findTable()

    await user.click(screen.getByRole('combobox', { name: /แถวต่อหน้า/ }))
    await user.click(await screen.findByRole('option', { name: '100' }))

    await waitFor(() => expect(currentSearch(router)).toMatchObject({ page: 1, pageSize: 100 }))
  })
})
