import { http } from 'msw'
import { getDb } from '../db'
import { ok, route } from '../http'

// ข้อมูลอ้างอิงที่แทบไม่เปลี่ยน (สาขา 50 + DC 3) ใช้เติม dropdown ของฟิลเตอร์
export const locationHandlers = [
  http.get(
    '/api/locations',
    route({}, () => ok(getDb().locations)),
  ),
]
