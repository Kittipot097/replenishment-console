// สัปดาห์ 1 วัน 3: ค้นหาระหว่างพิมพ์ + race condition
// เกณฑ์ผ่านของสัปดาห์ 1: "พิมพ์ค้นหาเร็วๆ แล้วผลลัพธ์ตรงกับคำล่าสุดเสมอ"

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { createGate, currentSearch, loginAs, logout, renderRoute } from '../../test/utils'

const searchBox = () => screen.getByRole('searchbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' })
const table = () => screen.findByRole('table', { name: 'รายการใบเสนอสั่งของ' })
const firstRowId = async () =>
  within(await table())
    .getAllByRole('row')[1]
    .querySelector('td')?.textContent

/** ดักคำค้นของทุก request ที่ไป /api/proposals */
function spySearchTerms() {
  const terms: string[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/proposals') terms.push(url.searchParams.get('search') ?? '')
  })
  return terms
}

/** ตอบ 1 แถวที่มี id บอกว่าเป็นผลของคำไหน → ดูจากตารางได้เลยว่าผลที่แสดงเป็นของคำอะไร */
const resultFor = (term: string) =>
  HttpResponse.json({
    items: [
      {
        id: `RESULT-FOR-${term || 'ALL'}`,
        sku: 'SKU-X',
        productName: term,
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
    page: 1,
    pageSize: 50,
    total: 1,
  })

beforeEach(() => loginAs('viewer'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('ค้นหาระหว่างพิมพ์ (debounce)', () => {
  it('พิมพ์เร็วๆ 8 ตัวอักษร → ยิง request ค้นหาครั้งเดียวด้วยคำสุดท้าย', async () => {
    const user = userEvent.setup()
    const terms = spySearchTerms()
    const { router } = await renderRoute('/proposals')
    await table()

    await user.type(searchBox(), 'SKU-0001') // userEvent พิมพ์ติดกันโดยไม่หน่วง (เร็วกว่า 300ms ต่อตัว)
    expect(currentSearch(router).search).toBe('') // ยังไม่ครบ 300ms

    await waitFor(() => expect(currentSearch(router).search).toBe('SKU-0001'))
    await waitFor(async () => expect(await firstRowId()).toMatch(/^PRP-/))
    expect(terms.filter(Boolean)).toEqual(['SKU-0001'])
  })

  it('กด Enter → ค้นหาทันที ไม่รอ debounce และไม่ยิงซ้ำตอนครบเวลา', async () => {
    const user = userEvent.setup()
    const terms = spySearchTerms()
    const { router } = await renderRoute('/proposals')
    await table()

    await user.type(searchBox(), 'SKU-0002{Enter}')
    expect(currentSearch(router).search).toBe('SKU-0002')

    await new Promise((r) => setTimeout(r, 400)) // เลยเวลา debounce ไปแล้ว
    expect(terms.filter(Boolean)).toEqual(['SKU-0002'])
  })

  it('เว้นวรรคท้ายคำไม่หายระหว่างพิมพ์ และไม่ยิง request ใหม่', async () => {
    const user = userEvent.setup()
    const terms = spySearchTerms()
    const { router } = await renderRoute('/proposals')
    await table()

    // หยุดพิมพ์หลังเว้นวรรค (เช่น กำลังจะพิมพ์คำที่สอง) → debounce ส่ง "Soft" (trim แล้ว) ไปที่ URL
    // ค่าใน URL ("Soft") ไม่เท่ากับข้อความในช่อง ("Soft ") ถ้าเทียบผิด ช่องจะถูกรีเซ็ตและเว้นวรรคหาย
    await user.type(searchBox(), 'Soft ')
    await waitFor(() => expect(currentSearch(router).search).toBe('Soft'))
    await new Promise((r) => setTimeout(r, 50))

    expect(searchBox()).toHaveValue('Soft ') // ถ้ายังใช้ key={value} แบบวันที่ 2 เว้นวรรคนี้จะหาย
    expect(terms.filter(Boolean)).toEqual(['Soft'])
  })

  it('history: พิมพ์ 2 ช่วง → back ครั้งเดียวกลับไปหน้าก่อนเริ่มค้นหา (ไม่ต้อง back ทีละช่วง)', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?page=3')
    await table()

    await user.type(searchBox(), 'SKU')
    await waitFor(() => expect(currentSearch(router).search).toBe('SKU')) // ครั้งแรกของรอบ → push
    await user.type(searchBox(), '-0001')
    await waitFor(() => expect(currentSearch(router).search).toBe('SKU-0001')) // ครั้งถัดไป → replace

    router.history.back()
    await waitFor(() => expect(currentSearch(router)).toMatchObject({ page: 3, search: '' }))
    await waitFor(() => expect(searchBox()).toHaveValue(''))
  })
})

describe('race condition', () => {
  it('ผลของคำเก่าที่กลับมาทีหลัง ไม่ทับผลของคำล่าสุด · และ request ของคำเก่าถูกยกเลิก', async () => {
    const user = userEvent.setup()
    const slowGate = createGate()
    let slowRequestAborted: boolean | null = null

    server.use(
      http.get('*/api/proposals', async ({ request }) => {
        const term = new URL(request.url).searchParams.get('search') ?? ''
        if (term === 'SKU') {
          // คำแรกตอบช้า: รอจนกว่า test จะสั่งเปิดประตู (หลังคำใหม่ตอบไปแล้ว)
          await slowGate.promise
          slowRequestAborted = request.signal.aborted
        }
        return resultFor(term)
      }),
    )

    await renderRoute('/proposals')
    await table()

    await user.type(searchBox(), 'SKU')
    await new Promise((r) => setTimeout(r, 350)) // ให้ "SKU" ถูกส่งไป (ค้างอยู่ที่ประตู)
    await user.type(searchBox(), '-0001')
    await waitFor(async () => expect(await firstRowId()).toBe('RESULT-FOR-SKU-0001'))

    // ตอนนี้ request ของ "SKU" ตอบกลับมาทีหลังสุด
    slowGate.open()
    await waitFor(() => expect(slowRequestAborted).not.toBeNull())

    expect(slowRequestAborted).toBe(true) // ยกเลิกไปแล้วตั้งแต่ key เปลี่ยน (เพราะ queryFn ส่ง signal ต่อให้ fetch)
    await new Promise((r) => setTimeout(r, 50))
    expect(await firstRowId()).toBe('RESULT-FOR-SKU-0001') // ยังเป็นผลของคำล่าสุด
  })
})
