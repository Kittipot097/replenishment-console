// test นี้ "ยืนยันว่า bug มีอยู่จริง" ในวิธี A และไม่มีใน B, C
// ถ้าวันหนึ่ง A แสดงผลถูก แปลว่า demo พัง (เช่น mock เปลี่ยน) ไม่ใช่ว่า A ถูกแก้แล้ว

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { createGate, loginAs, logout, renderRoute } from '../../test/utils'

beforeEach(() => loginAs('viewer'))
afterEach(() => logout())

const shownTerm = (column: string) => within(screen.getByLabelText(column)).getByTestId('shown-term').textContent

it('คำเก่าตอบทีหลัง: A แสดงผลของคำเก่า (bug) · B และ C แสดงผลของคำล่าสุด', async () => {
  const user = userEvent.setup()
  const gate = createGate()
  server.use(
    http.get('*/api/proposals', async ({ request }) => {
      const term = new URL(request.url).searchParams.get('search') ?? ''
      if (term === 'S') await gate.promise // คำที่พิมพ์ก่อนตอบช้า
      return HttpResponse.json({ items: [], page: 1, pageSize: 5, total: term.length })
    }),
  )

  await renderRoute('/race-lab')
  const input = await screen.findByRole('textbox', { name: 'คำค้น (ไม่มี debounce)' })

  await user.type(input, 'SK') // ยิง "S" (ค้าง) แล้วยิง "SK" (ตอบทันที)
  await waitFor(() => {
    expect(shownTerm('A. useEffect ไม่มี cleanup')).toBe('"SK"')
    expect(shownTerm('B. useEffect + AbortController')).toBe('"SK"')
    expect(shownTerm('C. useQuery')).toBe('"SK"')
  })

  gate.open() // "S" ตอบกลับมาทีหลังสุด
  await waitFor(() => expect(shownTerm('A. useEffect ไม่มี cleanup')).toBe('"S"'))
  expect(within(screen.getByLabelText('A. useEffect ไม่มี cleanup')).getByText('❌ ไม่ตรงกับคำล่าสุด')).toBeInTheDocument()

  expect(shownTerm('B. useEffect + AbortController')).toBe('"SK"')
  expect(shownTerm('C. useQuery')).toBe('"SK"')
})
