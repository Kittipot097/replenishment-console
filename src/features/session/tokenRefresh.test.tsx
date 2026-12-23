// ต่ออายุ token ในแอปจริง (สัปดาห์ 3 วัน 5): หน้าเปิดแล้วยิงหลาย query พร้อมกัน ทุกตัวได้ 401 ชนกัน

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { currentSearch, loginWithExpiredToken, logout, renderRoute } from '../../test/utils'
import '../proposals/ProposalsPage'

afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

const grid = () => screen.queryByRole('grid', { name: 'รายการใบเสนอสั่งของ' })

function recordStatuses() {
  const responses: { path: string; status: number }[] = []
  server.events.on('response:mocked', ({ request, response }) => {
    responses.push({ path: new URL(request.url).pathname, status: response.status })
  })
  return {
    unauthorized: () => responses.filter((r) => r.status === 401 && r.path !== '/api/auth/refresh').length,
    refreshes: () => responses.filter((r) => r.path === '/api/auth/refresh').length,
  }
}

describe('เปิดหน้าด้วย token ที่หมดอายุแล้ว', () => {
  it('หลาย query ได้ 401 พร้อมกัน → refresh ครั้งเดียว แล้วหน้าโหลดได้ตามปกติ', async () => {
    const statuses = recordStatuses()
    loginWithExpiredToken('approver')
    await renderRoute('/proposals')

    await waitFor(() => expect(grid()).toBeInTheDocument())
    // test นี้พิสูจน์ "ชนกัน" ได้ก็ต่อเมื่อมีมากกว่าหนึ่ง request ที่ได้ 401 จริง
    expect(statuses.unauthorized()).toBeGreaterThanOrEqual(2)
    expect(statuses.refreshes()).toBe(1)
    expect(screen.queryByText(/เซสชันหมดอายุ/)).not.toBeInTheDocument()
  })

  it('refresh ไม่ผ่าน → ไปหน้า login พร้อมบอกว่าเซสชันหมดอายุ และจำหน้าเดิม · login แล้วกลับไปที่เดิม ข้อความหายไป', async () => {
    const user = userEvent.setup()
    server.use(
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'x', requestId: 'r' } }, { status: 401 }),
      ),
    )
    loginWithExpiredToken('approver')
    const { router } = await renderRoute('/proposals?search=SKU-0001')

    expect(await screen.findByRole('alert')).toHaveTextContent('เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง')
    expect(router.state.location.pathname).toBe('/login')
    expect(currentSearch(router).redirect).toBe('/proposals?search=SKU-0001')

    server.resetHandlers()
    await user.click(screen.getByRole('button', { name: 'approver' }))
    await waitFor(() => expect(grid()).toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/proposals')
    expect(screen.queryByText(/เซสชันหมดอายุ/)).not.toBeInTheDocument()
  })

  it('กดออกจากระบบเอง → หน้า login ไม่ขึ้นว่าหมดอายุ', async () => {
    const user = userEvent.setup()
    loginWithExpiredToken('approver')
    await renderRoute('/proposals')
    await waitFor(() => expect(grid()).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'ออกจากระบบ' }))
    await screen.findByRole('heading', { name: 'เข้าสู่ระบบ (mock)' })
    expect(screen.queryByText(/เซสชันหมดอายุ/)).not.toBeInTheDocument()
  })
})
