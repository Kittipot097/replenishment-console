// สัปดาห์ 1 วัน 2: URL เป็น state ของหน้า
// เกณฑ์ผ่านของสัปดาห์ 1: "กด back/forward ในเบราว์เซอร์แล้วฟิลเตอร์กับหน้าที่อยู่กลับมาถูกต้อง"

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { currentSearch, loginAs, logout, renderRoute } from '../../test/utils'

/** ดัก request ที่หน้ายิงไป /api/proposals เพื่อตรวจว่า URL ของหน้าแปลงเป็น query ของ API ถูกต้อง */
function spyProposalRequests() {
  const calls: URLSearchParams[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/proposals') calls.push(url.searchParams)
  })
  return calls
}

const table = () => screen.findByRole('table', { name: 'รายการใบเสนอสั่งของ' })
const firstRowId = async () =>
  within(await table())
    .getAllByRole('row')[1]
    .querySelector('td')?.textContent

beforeEach(() => loginAs('viewer'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('Proposals: state ใน URL', () => {
  it('เปิดลิงก์ที่มีฟิลเตอร์ → API ได้ query ตรงกับ URL', async () => {
    const calls = spyProposalRequests()
    await renderRoute('/proposals?page=2&pageSize=25&status=%5B%22PENDING_APPROVAL%22%5D&locationId=%22DC-01%22')
    await table()

    const last = calls.at(-1)!
    expect(Object.fromEntries(last)).toMatchObject({
      page: '2',
      pageSize: '25',
      status: 'PENDING_APPROVAL',
      locationId: 'DC-01',
    })
    expect(screen.getByRole('button', { name: 'รออนุมัติ' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText(/^26–50 จาก/)).toBeInTheDocument()
  })

  it('กดหน้าถัดไป → URL เปลี่ยน · กด back → กลับมาหน้าเดิม · forward → ไปหน้า 2 อีกครั้ง', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    const page1First = await firstRowId()

    await user.click(screen.getByRole('button', { name: 'หน้าถัดไป' }))
    await waitFor(() => expect(currentSearch(router)).toMatchObject({ page: 2 }))
    await waitFor(async () => expect(await firstRowId()).not.toBe(page1First))
    const page2First = await firstRowId()

    router.history.back()
    await waitFor(() => expect(currentSearch(router).page).toBe(1))
    await waitFor(async () => expect(await firstRowId()).toBe(page1First))

    router.history.forward()
    await waitFor(async () => expect(await firstRowId()).toBe(page2First))
  })

  it('เปลี่ยนฟิลเตอร์ → กลับไปหน้า 1 เสมอ', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?page=5')
    await table()

    await user.click(screen.getByRole('button', { name: 'อนุมัติแล้ว' }))

    await waitFor(() => expect(currentSearch(router)).toMatchObject({ page: 1, status: ['APPROVED'] }))
  })

  it('ค้นหาเมื่อกด Enter เท่านั้น · ค่าในช่องค้นหาตามมาเมื่อกด back', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals')
    await table()
    const box = screen.getByRole('textbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' })

    await user.type(box, 'SKU-0001')
    expect(currentSearch(router).search).toBe('') // ยังไม่กด Enter → URL ยังไม่เปลี่ยน

    await user.keyboard('{Enter}')
    await waitFor(() => expect(currentSearch(router).search).toBe('SKU-0001'))
    await waitFor(async () => expect(await firstRowId()).toMatch(/^PRP-/))

    router.history.back()
    // ช่องค้นหาถูกสร้างใหม่ตาม key = ค่าใน URL จึงว่างตาม โดยไม่ต้องมี useEffect
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' })).toHaveValue(''))
  })

  it('ค่าที่ผิดใน URL ตกกลับเป็นค่าเริ่มต้น หน้าจอไม่พัง', async () => {
    const calls = spyProposalRequests()
    const { router } = await renderRoute('/proposals?page=-5&pageSize=7&status=%5B%22NOPE%22%5D')
    await table()

    expect(currentSearch(router)).toMatchObject({ page: 1, pageSize: 50, status: [] })
    expect(Object.fromEntries(calls.at(-1)!)).toEqual({ page: '1', pageSize: '50' })
  })

  it('ค่าเริ่มต้นไม่ปรากฏใน URL (stripSearchParams)', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?page=3')
    await table()

    await user.click(screen.getByRole('button', { name: 'หน้าก่อนหน้า' }))
    await waitFor(() => expect(router.state.location.href).toBe('/proposals?page=2'))
    await user.click(screen.getByRole('button', { name: 'หน้าก่อนหน้า' }))
    await waitFor(() => expect(router.state.location.href).toBe('/proposals'))
  })

  it('page เกินจำนวนหน้า → empty state พร้อมปุ่มไปหน้าแรก', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?page=9999')

    await user.click(await screen.findByRole('button', { name: 'ไปหน้าแรก' }))
    await waitFor(() => expect(currentSearch(router).page).toBe(1))
    expect(await table()).toBeInTheDocument()
  })

  it('ฟิลเตอร์แล้วไม่เจอ → ปุ่มล้างตัวกรอง', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?search=%22zzzz-not-found%22')

    expect(await screen.findByText('ไม่พบรายการที่ตรงกับตัวกรอง')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'ล้างตัวกรอง' })[0])
    await waitFor(() => expect(router.state.location.href).toBe('/proposals'))
  })
})

describe('Proposals: keepPreviousData', () => {
  it('ระหว่างรอหน้าใหม่ ข้อมูลหน้าเดิมยังแสดงอยู่ (จางลง + aria-busy) ไม่กลับไปเป็น skeleton', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    const page1First = await firstRowId()

    // ทำให้ request ของหน้าถัดไปค้างไว้ จนกว่าจะสั่งให้ตอบ
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    server.use(
      http.get('*/api/proposals', async ({ request }) => {
        await gate
        const page = Number(new URL(request.url).searchParams.get('page'))
        return HttpResponse.json({
          items: [
            {
              id: `PRP-PAGE-${page}`,
              sku: 'SKU-X',
              productName: 'x',
              category: 'DRY',
              locationId: 'DC-01',
              onHand: 0,
              onOrder: 0,
              forecastDaily: 0,
              suggestedQty: 0,
              finalQty: null,
              status: 'DRAFT',
              reason: null,
              createdAt: '2026-12-01',
              version: 1,
            },
          ],
          page,
          pageSize: 50,
          total: 20_000,
        })
      }),
    )

    await user.click(screen.getByRole('button', { name: 'หน้าถัดไป' }))

    // ยังเห็นข้อมูลหน้า 1 และไม่มี skeleton
    await waitFor(() => expect(screen.getByRole('table').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'true'))
    expect(await firstRowId()).toBe(page1First)
    expect(screen.queryByRole('status', { name: 'กำลังโหลดใบเสนอสั่งของ' })).not.toBeInTheDocument()

    release()
    await waitFor(async () => expect(await firstRowId()).toBe('PRP-PAGE-2'))
    expect(screen.getByRole('table').closest('[aria-busy]')).toHaveAttribute('aria-busy', 'false')
  })
})
