import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen, type RenderOptions } from '@testing-library/react'
import type { ReactElement } from 'react'
import type { Role } from '../domain/types'
import { setSession } from '../features/session/session'
import { issueTokens, USERS } from '../mocks/auth'
import { createAppRouter } from '../router'

/**
 * QueryClient สำหรับ test
 * - retry: false → ถ้าไม่ปิด test ที่จำลอง error จะรอ retry 3 ครั้ง (1s + 2s + 4s) จนช้าและอาจ timeout
 * - สร้างใหม่ทุก test → cache ไม่รั่วข้าม test
 */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  })
}

export function renderWithClient(ui: ReactElement, options?: RenderOptions) {
  const queryClient = createTestQueryClient()
  const result = render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>, options)
  return { ...result, queryClient }
}

/**
 * render แอปทั้งตัวผ่าน router จริง โดยเริ่มที่ URL ที่กำหนด
 * ใช้ memory history (ไม่แตะ URL จริงของ jsdom) และคืน router มาให้ test อ่าน URL หรือสั่ง back/forward ได้
 * ส่ง queryClient เองได้ เช่น test ของนโยบาย retry ที่ต้องใช้ค่าจริงของแอป (createQueryClient) แทน retry: false
 */
export async function renderRoute(
  url: string,
  { queryClient = createTestQueryClient() }: { queryClient?: QueryClient } = {},
) {
  const history = createMemoryHistory({ initialEntries: [url] })
  const router = createAppRouter({ queryClient, history })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  // รอให้ router โหลด route แรกเสร็จ (route component ถูกแยก chunk จึงโหลดแบบ async)
  await screen.findByRole('navigation', { name: 'เมนูหลัก' })
  return { ...result, queryClient, router }
}

/**
 * search ของ route ที่เปิดอยู่ (ผ่าน schema แล้ว มีค่าเริ่มต้นครบ)
 * ระวัง: router.state.location.search คือค่า "ใน URL" หลัง stripSearchParams ซึ่งค่าเริ่มต้นจะหายไป (undefined)
 */
export const currentSearch = (router: ReturnType<typeof createAppRouter>) =>
  router.state.matches.at(-1)?.search as Record<string, unknown>

/** login แบบลัด: ออก token ด้วยฟังก์ชันเดียวกับที่ mock API ใช้ ไม่ต้องยิง /api/auth/login */
export function loginAs(role: Role) {
  setSession({ user: USERS[role], accessToken: issueTokens(role).accessToken })
}

export function logout() {
  setSession(null)
}

/**
 * "ประตู": promise ที่รอจนกว่าจะสั่ง open() · ใช้ทำให้ handler ของ MSW ค้างไว้ แล้วกำหนดเองว่าใครตอบก่อน-หลัง
 * test ที่ต้องการจัดลำดับเวลาแบบนี้จะได้ผลแน่นอน ไม่ต้องพึ่ง setTimeout หรือเดาเวลา
 */
export function createGate() {
  let open!: () => void
  const promise = new Promise<void>((resolve) => (open = resolve))
  return { promise, open }
}
