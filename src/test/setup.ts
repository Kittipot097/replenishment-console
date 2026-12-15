import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setMockConfig } from '../mocks/config'
import { resetDb } from '../mocks/db'
import { server } from '../mocks/node'

// test ต้องเร็วและไม่สุ่ม: ปิด latency และ error สุ่ม
setMockConfig({ latency: '0', errorRate: 0 })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  // Testing Library ล้าง DOM เองเฉพาะเมื่อเปิด `globals: true` ใน Vitest เราไม่ได้เปิด จึงต้องเรียกเอง
  // ถ้าไม่เรียก หน้าจาก test ก่อนจะค้างอยู่ใน DOM แล้วไปโผล่ใน test ถัดไป
  cleanup()
  server.resetHandlers()
  resetDb()
})
afterAll(() => server.close())
