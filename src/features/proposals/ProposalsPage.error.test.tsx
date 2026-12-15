// สัปดาห์ 1 วัน 4: error + retry ทั้งเส้นทาง
// API ตอบ error → ApiError / NetworkError → นโยบาย retry → throwOnError → QueryBoundary → ปุ่มลองใหม่
//
// test ไฟล์นี้ใช้ createQueryClient() ของแอปจริง (ไม่ใช่ retry: false แบบ test อื่น) เพื่อทดสอบนโยบาย retry จริง
// แค่ตั้ง retryDelay: 0 ให้ไม่ต้องรอ 1s + 2s

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '../../api/queryClient'
import { server } from '../../mocks/node'
import { loginAs, logout, renderRoute } from '../../test/utils'

const appQueryClient = () => createQueryClient({ queries: { retryDelay: 0, gcTime: Infinity } })

let seq = 0
/** ตอบ error ทุกครั้ง โดยแต่ละครั้งมี request id ไม่ซ้ำ (จะได้รู้ว่าหน้าจอแสดง id ของ request ไหน) */
function failWith(status: number, headers: Record<string, string> = {}) {
  return () => {
    const requestId = `req_e${++seq}`
    return HttpResponse.json(
      { error: { code: status >= 500 ? 'INTERNAL' : 'NOT_FOUND', message: `จำลอง ${status}`, requestId } },
      { status, headers: { 'x-request-id': requestId, ...headers } },
    )
  }
}

/** นับ request ที่ไปถึง /api/proposals */
function countProposalRequests() {
  const counter = { count: 0 }
  server.events.on('request:start', ({ request }) => {
    if (new URL(request.url).pathname === '/api/proposals') counter.count++
  })
  return counter
}

const table = () => screen.findByRole('table', { name: 'รายการใบเสนอสั่งของ' })
const searchBox = () => screen.getByRole('searchbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' })

beforeEach(() => loginAs('viewer'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('retry แยกตามชนิด error', () => {
  it('500 → ลองใหม่ 2 ครั้ง (รวม 3 request) แล้วแสดง error พร้อม id ของ request สุดท้าย', async () => {
    server.use(http.get('*/api/proposals', failWith(500)))
    const requests = countProposalRequests()
    seq = 0
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('ระบบขัดข้องชั่วคราว')
    expect(alert).toHaveTextContent('req_e3')
    expect(requests.count).toBe(3)
  })

  it('404 → ไม่ retry (request เดียว) และไม่มีปุ่มลองใหม่', async () => {
    server.use(http.get('*/api/proposals', failWith(404)))
    const requests = countProposalRequests()
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('ไม่พบข้อมูล')
    expect(within(alert).queryByRole('button', { name: 'ลองใหม่' })).not.toBeInTheDocument()
    expect(requests.count).toBe(1)
  })

  it('ส่งไม่ถึงเซิร์ฟเวอร์ → retry แล้วบอกให้ตรวจอินเทอร์เน็ต (ไม่มีรหัสอ้างอิง เพราะเซิร์ฟเวอร์ไม่เคยได้รับ)', async () => {
    server.use(http.get('*/api/proposals', () => HttpResponse.error()))
    const requests = countProposalRequests()
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
    expect(alert).not.toHaveTextContent('รหัสอ้างอิง')
    expect(requests.count).toBe(3)
  })

  it('429 → รอตาม Retry-After แล้วลองใหม่ · ครั้งที่สองผ่าน ผู้ใช้ไม่เห็น error เลย', async () => {
    server.use(http.get('*/api/proposals', failWith(429, { 'Retry-After': '0' }), { once: true }))
    const requests = countProposalRequests()
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    await table()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(requests.count).toBe(2)
  })
})

describe('Error Boundary (QueryBoundary)', () => {
  it('แสดง error แทนเฉพาะส่วนผลลัพธ์ · ช่องค้นหาและเมนูยังใช้ได้', async () => {
    server.use(http.get('*/api/proposals', failWith(500)))
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    await screen.findByRole('alert')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    // ทั้งส่วนที่อยู่ใน boundary ถูกแทนที่ (รวมแผง Query lab) ไม่ใช่แค่ตาราง → ยืนยันว่ามาจาก throwOnError
    expect(screen.queryByLabelText('Query lab')).not.toBeInTheDocument()
    expect(searchBox()).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'เมนูหลัก' })).toBeInTheDocument()
  })

  it('กดลองใหม่ → ยิง request ใหม่จริง แล้วได้ตาราง', async () => {
    // ล้ม 3 ครั้งแรก (ครั้งแรก + retry 2) แล้วกลับเป็นปกติ
    const failing = failWith(503)
    let calls = 0
    server.use(http.get('*/api/proposals', () => (++calls <= 3 ? failing() : undefined)))
    const requests = countProposalRequests()
    const user = userEvent.setup()
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    const alert = await screen.findByRole('alert')
    expect(requests.count).toBe(3)

    // ถ้าไม่ reset QueryErrorResetBoundary ตรงนี้ Query จะไม่ยิงใหม่ แล้ว throw error เดิมกลับมาทันที
    await user.click(within(alert).getByRole('button', { name: 'ลองใหม่' }))
    await table()
    expect(requests.count).toBe(4)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('เปลี่ยนคำค้นตอนที่ error อยู่ → ล้าง error แล้วโหลดชุดใหม่เอง ไม่ต้องกดลองใหม่', async () => {
    server.use(
      http.get('*/api/proposals', ({ request }) =>
        new URL(request.url).searchParams.get('search') ? undefined : failWith(500)(),
      ),
    )
    const user = userEvent.setup()
    await renderRoute('/proposals', { queryClient: appQueryClient() })
    await screen.findByRole('alert')

    await user.type(searchBox(), 'SKU-0001{Enter}')
    await table()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('บั๊กตอน render (API ตอบรูปแบบที่ไม่คาด) → ไม่โทษเน็ต ไม่ retry', async () => {
    // React log error ที่ boundary จับได้ลง console.error · ปิดไว้ไม่ให้รก output (และยืนยันว่ามีการ log จริง)
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    server.use(http.get('*/api/proposals', () => HttpResponse.json({ items: null, page: 1, pageSize: 50, total: 3 })))
    const requests = countProposalRequests()
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('เกิดข้อผิดพลาดที่ไม่คาดคิด')
    expect(alert).not.toHaveTextContent('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้')
    expect(requests.count).toBe(1)
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('รีเฟรชเบื้องหลังล้ม (มีข้อมูลแล้ว) → ไม่ throw · ตารางเดิมยังอยู่พร้อมแถบเตือน', async () => {
    const { queryClient } = await renderRoute('/proposals', { queryClient: appQueryClient() })
    await table()

    server.use(http.get('*/api/proposals', failWith(500)))
    await queryClient.refetchQueries({ queryKey: ['proposals'] })

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('ระบบขัดข้องชั่วคราว'))
    expect(screen.getByRole('table', { name: 'รายการใบเสนอสั่งของ' })).toBeInTheDocument()
  })
})

describe('error ที่หลุดถึงระดับ route', () => {
  it('บั๊กนอก QueryBoundary (แถบฟิลเตอร์) → หน้า error ภาษาไทยของ route · เมนูด้านบนยังอยู่', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const consoleWarn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    // รายชื่อสาขาควรเป็น array แต่ได้ object → .map ของ dropdown สาขาพัง
    server.use(http.get('*/api/locations', () => HttpResponse.json({ unexpected: true })))
    await renderRoute('/proposals', { queryClient: appQueryClient() })

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('เกิดข้อผิดพลาดที่ไม่คาดคิด')
    expect(screen.queryByText('Something went wrong!')).not.toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'เมนูหลัก' })).toBeInTheDocument()
    consoleError.mockRestore()
    consoleWarn.mockRestore()
  })
})
