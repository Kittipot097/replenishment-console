// ใช้ใน Vitest: ดัก fetch ที่ชั้น network แทนการ mock module (INTERVIEW.md ข้อ 21)
import { setupServer } from 'msw/node'
import { handlers } from './handlers'

export const server = setupServer(...handlers)
