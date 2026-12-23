import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router'
import { render, screen, within, type RenderOptions } from '@testing-library/react'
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
  // รอ <main> ไม่ใช่เมนู: ตั้งแต่สัปดาห์ 3 วัน 4 เมนูแสดงเฉพาะตอน login แล้ว · ทั้งสองอยู่ใน root layout เหมือนกัน
  await screen.findByRole('main')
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
  const { accessToken, refreshToken } = issueTokens(role)
  setSession({ user: USERS[role], accessToken, refreshToken })
}

/**
 * login ด้วย access token ที่หมดอายุไปแล้ว แต่ refresh token ยังดี (สัปดาห์ 3 วัน 5)
 * = สภาพของคนที่เปิดแอปค้างไว้นานกว่าอายุ token · request แรกจะได้ 401 แล้ว client ต้อง refresh เอง
 */
export function loginWithExpiredToken(role: Role) {
  setSession({
    user: USERS[role],
    accessToken: `mock.${role}.${Date.now() - 1}`,
    refreshToken: issueTokens(role).refreshToken,
  })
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

/** ตำแหน่งของคอลัมน์จากข้อความบนหัวคอลัมน์ (ที่ผู้ใช้เห็น) ไม่ใช่ td ตัวที่ n */
function columnIndex(table: HTMLElement, label: string) {
  const index = within(table)
    .getAllByRole('columnheader')
    .findIndex((h) => h.textContent?.startsWith(label))
  if (index < 0) throw new Error(`ไม่พบคอลัมน์ ${label}`)
  return index
}

/**
 * แถวของใบเสนอ id นี้ · หาจากปุ่ม "ดูรายละเอียด <id>" ที่ผู้ใช้เห็น ไม่ใช่ `data-row-key` หรือ `.closest('tr')`
 * (สัปดาห์ 4 วัน 1)
 */
export function rowOf(table: HTMLElement, id: string) {
  const row = within(table)
    .getAllByRole('row')
    .find((r) => within(r).queryByRole('button', { name: `ดูรายละเอียด ${id}` }))
  if (!row) throw new Error(`ไม่พบแถวของ ${id}`)
  return row
}

/** ข้อความใน cell ของแถวนี้ ที่อยู่ใต้หัวคอลัมน์ `label` */
export function cellText(table: HTMLElement, row: HTMLElement, label: string) {
  return within(row).getAllByRole('gridcell')[columnIndex(table, label)]?.textContent ?? ''
}

/**
 * ข้อความในคอลัมน์ `label` ของทุกแถว ตามลำดับบนจอ
 * หาตำแหน่งจากหัวคอลัมน์ ไม่ใช่ td ตัวที่ n: ลำดับคอลัมน์เปลี่ยนได้ (ปักหมุด SKU, คอลัมน์เลือกแถว, ผู้ใช้ซ่อนคอลัมน์)
 * (สัปดาห์ 2 วัน 2: ปักหมุด SKU แล้ว test 3 ตัวที่อ่าน td แรกเป็น ID ล้มพร้อมกัน)
 */
export function columnTexts(table: HTMLElement, label: string) {
  const index = columnIndex(table, label)
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelectorAll('td')[index]?.textContent ?? '')
}
