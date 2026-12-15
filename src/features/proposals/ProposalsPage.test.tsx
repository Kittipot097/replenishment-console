// integration test: render หน้าจริง + MSW ตอบที่ชั้น network
// ทดสอบตามที่ผู้ใช้เห็น (role, ข้อความ) ไม่ทดสอบ state ภายในหรือ hook โดยตรง (INTERVIEW ข้อ 21)

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { proposalKeys } from '../../api/queryKeys'
import { server } from '../../mocks/node'
import { loginAs, logout, renderRoute } from '../../test/utils'

const serverError = () =>
  HttpResponse.json(
    { error: { code: 'INTERNAL', message: 'boom', requestId: 'req_test1' } },
    { status: 500, headers: { 'x-request-id': 'req_test1' } },
  )

beforeEach(() => loginAs('viewer'))
afterEach(() => logout())

describe('ProposalsPage', () => {
  it('loading: ระหว่างรอข้อมูลครั้งแรกแสดง skeleton', async () => {
    // handler ที่ไม่ตอบจนกว่าจะสั่ง → ทดสอบสถานะ loading ได้แน่นอน ไม่ขึ้นกับจังหวะเวลา
    let release!: () => void
    const gate = new Promise<void>((r) => (release = r))
    server.use(
      http.get('*/api/proposals', async () => {
        await gate
        return HttpResponse.json({ items: [], page: 1, pageSize: 50, total: 0 })
      }),
    )
    await renderRoute('/proposals')
    expect(await screen.findByRole('status', { name: 'กำลังโหลดใบเสนอสั่งของ' })).toBeInTheDocument()
    release()
    expect(await screen.findByText('ไม่มีใบเสนอสั่งของ')).toBeInTheDocument()
  })

  it('success: แสดงแถว proposal', async () => {
    await renderRoute('/proposals')

    const table = await screen.findByRole('table', { name: 'รายการใบเสนอสั่งของ' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(51) // หัวตาราง 1 + ข้อมูล 50
    expect(rows[1]).toHaveTextContent(/PRP-\d{6}/)
    expect(screen.getByText(/พบ 20,000 รายการ · หน้า 1 จาก 400/)).toBeInTheDocument()
  })

  it('error → ข้อความที่อ่านเข้าใจ + รหัสอ้างอิง · กดลองใหม่แล้วได้ข้อมูล', async () => {
    server.use(http.get('*/api/proposals', serverError, { once: true }))
    const user = userEvent.setup()
    await renderRoute('/proposals')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('ระบบขัดข้องชั่วคราว')
    expect(alert).toHaveTextContent('req_test1')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    // handler ที่ override ใช้ได้ครั้งเดียว (once) ครั้งถัดไปจึงไปที่ handler ปกติ
    await user.click(within(alert).getByRole('button', { name: 'ลองใหม่' }))
    expect(await screen.findByRole('table', { name: 'รายการใบเสนอสั่งของ' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('403 ไม่มีปุ่มลองใหม่ เพราะลองซ้ำก็ไม่ผ่าน', async () => {
    server.use(
      http.get('*/api/proposals', () =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'ไม่มีสิทธิ์', requestId: 'req_x' } }, { status: 403 }),
      ),
    )
    await renderRoute('/proposals')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('ไม่มีสิทธิ์เข้าถึง')
    expect(within(alert).queryByRole('button', { name: 'ลองใหม่' })).not.toBeInTheDocument()
  })

  it('empty → แสดง empty state', async () => {
    server.use(http.get('*/api/proposals', () => HttpResponse.json({ items: [], page: 1, pageSize: 50, total: 0 })))
    await renderRoute('/proposals')

    expect(await screen.findByText('ไม่มีใบเสนอสั่งของ')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('รีเฟรชเบื้องหลังล้มเหลว → ข้อมูลเดิมยังอยู่ พร้อมคำเตือน', async () => {
    const { queryClient } = await renderRoute('/proposals')
    await screen.findByRole('table', { name: 'รายการใบเสนอสั่งของ' })

    server.use(http.get('*/api/proposals', serverError))
    await queryClient.refetchQueries({ queryKey: proposalKeys.lists() })

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('ระบบขัดข้องชั่วคราว'))
    // ไม่ทิ้งข้อมูล 50 แถวที่ผู้ใช้กำลังดูอยู่
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(51)
  })

  it('ส่ง token ไปกับ request', async () => {
    let auth: string | null = null
    server.use(
      http.get('*/api/proposals', ({ request }) => {
        auth = request.headers.get('Authorization')
        return HttpResponse.json({ items: [], page: 1, pageSize: 50, total: 0 })
      }),
    )
    await renderRoute('/proposals')
    await screen.findByText('ไม่มีใบเสนอสั่งของ')
    expect(auth).toMatch(/^Bearer mock\.viewer\./)
  })
})
