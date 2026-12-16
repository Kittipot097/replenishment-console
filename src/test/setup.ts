import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setMockConfig } from '../mocks/config'
import { resetDb } from '../mocks/db'
import { server } from '../mocks/node'

// findBy* / waitFor รอได้นานสุดเท่าไร (ค่าเริ่มต้น 1000ms)
// ขยายเป็น 3 วินาที เพราะเคยเจอ test ล้มแบบสุ่ม 1 ครั้ง ซึ่งน่าจะเกิดตอนเครื่องทำงานหนัก (ยังทำให้ล้มซ้ำไม่ได้ ดู docs/notes/week1-day2.md)
// test ที่ผ่านยังจบเร็วเท่าเดิม เพราะ waitFor หยุดรอทันทีที่เงื่อนไขเป็นจริง
configure({ asyncUtilTimeout: 3000 })

// jsdom ไม่มี scrollTo · router (scrollRestoration) เรียกทุกครั้งที่เปลี่ยนหน้า ทำให้ log เต็มไปด้วย "Not implemented"
// จนหา output ที่สำคัญไม่เจอ (เจอตอนทบทวนวันที่ 6)
window.scrollTo = () => {}
// jsdom ไม่มี element.scrollTo ด้วย · router เรียกกับกล่องที่ต้องกลับบนสุดเมื่อเปลี่ยน URL (scrollToTopSelectors ใน router.tsx)
// ต่างจาก window.scrollTo ข้างบน: ตัวนี้ต้องทำงานจริง (ตั้ง scrollTop) เพราะ test ของหน้า exceptions ตรวจผลของมัน
Element.prototype.scrollTo = function (this: Element, options?: ScrollToOptions | number, y?: number) {
  const top = typeof options === 'number' ? y : options?.top
  const left = typeof options === 'number' ? options : options?.left
  if (top !== undefined) this.scrollTop = top
  if (left !== undefined) this.scrollLeft = left
} as Element['scrollTo']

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
