import '@testing-library/jest-dom/vitest'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setMockConfig } from '../mocks/config'
import { resetDb } from '../mocks/db'
import { server } from '../mocks/node'

// test ต้องเร็วและไม่สุ่ม: ปิด latency และ error สุ่ม
setMockConfig({ latency: '0', errorRate: 0 })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  server.resetHandlers()
  resetDb()
})
afterAll(() => server.close())
