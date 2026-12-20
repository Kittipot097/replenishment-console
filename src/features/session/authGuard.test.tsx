// route guard (สัปดาห์ 3 วัน 4): routes/_authenticated.tsx + routes/login.tsx + การ subscribe session ใน __root.tsx

import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { currentSearch, loginAs, logout, renderRoute } from '../../test/utils'
// โหลด module ของหน้าไว้ก่อน (เหตุผลเดียวกับ accessibility.test.tsx): ครั้งแรก Vite ต้องแปลงไฟล์ทั้งต้นไม้
import '../proposals/ProposalsPage'

afterEach(() => {
  logout()
  server.events.removeAllListeners('request:start')
})

const grid = () => screen.queryByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
const loginHeading = () => screen.findByRole('heading', { name: 'เข้าสู่ระบบ (mock)' })

/** request ที่ไปถึง /api/* โดยไม่มี token (ยกเว้น login) · หน้าที่ต้อง login ไม่ควรยิงสักครั้ง */
function recordUnauthenticated() {
  const paths: string[] = []
  const listener = ({ request }: { request: Request }) => {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith('/api/') && pathname !== '/api/auth/login' && !request.headers.has('Authorization'))
      paths.push(`${request.method} ${pathname}`)
  }
  server.events.on('request:start', listener)
  return paths
}

describe('ยังไม่ login', () => {
  it('เปิดหน้าที่ต้อง login → ไปหน้า login พร้อมจำหน้าเดิม (รวม search) · ไม่มี request ออกไปโดยไม่มี token', async () => {
    const unauthenticated = recordUnauthenticated()
    const { router } = await renderRoute('/proposals?search=SKU-0001&page=2')

    await loginHeading()
    expect(router.state.location.pathname).toBe('/login')
    expect(currentSearch(router).redirect).toBe('/proposals?search=SKU-0001&page=2')
    expect(screen.queryByRole('navigation', { name: 'เมนูหลัก' })).not.toBeInTheDocument()
    expect(unauthenticated).toEqual([])
  })

  it('login แล้วกลับไปหน้าเดิมพร้อมฟิลเตอร์เดิม · ไม่มี /login ค้างใน history', async () => {
    const user = userEvent.setup()
    const { router } = await renderRoute('/proposals?search=SKU-0001&page=2')
    await loginHeading()

    await user.click(screen.getByRole('button', { name: 'approver' }))

    await waitFor(() => expect(grid()).toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/proposals')
    expect(currentSearch(router)).toMatchObject({ search: 'SKU-0001', page: 2 })
    // redirect จาก beforeLoad ทั้งสองทาง router ใช้ replace เอง: history มีแค่หน้าที่ตั้งใจเปิด กด back ไม่วนกลับมาหน้า login
    // เก็บ test นี้ไว้กันคนเปลี่ยนไป navigate() เองใน component ซึ่งค่าเริ่มต้นเป็น push
    expect(router.history.length).toBe(1)
  })

  it('หน้า API Playground ไม่ต้อง login (อยู่นอก _authenticated)', async () => {
    const { router } = await renderRoute('/playground')
    expect(router.state.location.pathname).toBe('/playground')
    expect(screen.queryByRole('heading', { name: 'เข้าสู่ระบบ (mock)' })).not.toBeInTheDocument()
  })
})

describe('หน้า /login', () => {
  it('login อยู่แล้วเปิด /login → ไปหน้าใน redirect ทันที', async () => {
    loginAs('viewer')
    const { router } = await renderRoute('/login?redirect=%2Fexceptions')
    await waitFor(() => expect(router.state.location.pathname).toBe('/exceptions'))
  })

  it.each(['https://evil.example/login', '//evil.example', '/..//evil.example'])(
    'redirect=%s → ไม่ออกนอกแอป ไปหน้าแรกแทน',
    async (target) => {
      const user = userEvent.setup()
      const { router } = await renderRoute(`/login?redirect=${encodeURIComponent(target)}`)
      await user.click(await screen.findByRole('button', { name: 'viewer' }))
      // หน้าแรก (/) redirect ต่อไป /proposals
      await waitFor(() => expect(router.state.location.pathname).toBe('/proposals'))
      expect(router.state.location.href).not.toContain('evil')
    },
  )
})

describe('session หมดระหว่างอยู่ในหน้า', () => {
  it('ถอดหน้าออกใน render เดียวกับที่ session หาย (ไม่รอ router) แล้วพาไป login พร้อมจำหน้าเดิม', async () => {
    loginAs('approver')
    const { router } = await renderRoute('/proposals?search=SKU-0001')
    await waitFor(() => expect(grid()).toBeInTheDocument())

    act(() => logout())
    // act แบบ sync: React render เสร็จแล้ว แต่ router.invalidate() (async) ยังไม่ทันพาไปไหน
    // → ตารางหายได้เพราะ layout เช็ก user ตอน render เท่านั้น (ถ้าพึ่ง beforeLoad อย่างเดียว ตารางยังอยู่ตรงนี้)
    expect(grid()).not.toBeInTheDocument()

    await loginHeading()
    expect(router.state.location.pathname).toBe('/login')
    expect(currentSearch(router).redirect).toBe('/proposals?search=SKU-0001')
  })

  it('กดออกจากระบบ (ล้าง cache ด้วย) → ไม่มี query ไหนยิงซ้ำโดยไม่มี token', async () => {
    const user = userEvent.setup()
    loginAs('approver')
    await renderRoute('/proposals')
    await waitFor(() => expect(grid()).toBeInTheDocument())
    const unauthenticated = recordUnauthenticated()

    await user.click(screen.getByRole('button', { name: 'ออกจากระบบ' }))

    await loginHeading()
    expect(unauthenticated).toEqual([])
  })
})
