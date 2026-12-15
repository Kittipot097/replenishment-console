import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement } from 'react'
import { setAccessToken } from '../api/client'
import type { Role } from '../domain/types'
import { issueTokens } from '../mocks/auth'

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

/** login แบบลัด: ออก token ด้วยฟังก์ชันเดียวกับที่ mock API ใช้ ไม่ต้องยิง /api/auth/login */
export function loginAs(role: Role) {
  setAccessToken(issueTokens(role).accessToken)
}
