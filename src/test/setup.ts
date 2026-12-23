// ต้องเป็นบรรทัดแรก: ติดตั้ง hook ที่นับการ render ก่อน react-dom โหลด (React อ่าน hook ครั้งเดียวตอนโหลด) · สัปดาห์ 3 วัน 1
import './renderCounter'
import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setMockConfig } from '../mocks/config'
import { resetDb } from '../mocks/db'
import { server } from '../mocks/node'
import { useProposalWorkspace } from '../features/proposals/proposalWorkspace'
import { TABLE_PREFS_KEY, useTablePrefs } from '../stores/tablePrefs'
// ?raw: Vite อ่านไฟล์เป็นข้อความ (ไม่ต้องเพิ่ม type ของ node ให้โค้ดแอปเพื่อใช้ fs)
import indexHtml from '../../index.html?raw'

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

// jsdom เริ่มจาก document เปล่า ไม่ใช่ index.html ของเรา → axe ฟ้อง html-has-lang + document-title ทุกหน้า
// ทั้งที่ของจริงมี · คัดลอกจาก index.html (ไม่พิมพ์ค่าซ้ำ): ถ้าใครลบ lang ออกจาก index.html, test axe ล้มด้วย (วัน 6)
document.documentElement.lang = indexHtml.match(/<html[^>]*\slang="([^"]+)"/)?.[1] ?? ''
document.title = indexHtml.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''

// test ต้องเร็วและไม่สุ่ม: ปิด latency และ error สุ่ม
setMockConfig({ latency: '0', errorRate: 0 })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  // Testing Library ล้าง DOM เองเฉพาะเมื่อเปิด `globals: true` ใน Vitest เราไม่ได้เปิด จึงต้องเรียกเอง
  // ถ้าไม่เรียก หน้าจาก test ก่อนจะค้างอยู่ใน DOM แล้วไปโผล่ใน test ถัดไป
  cleanup()
  server.resetHandlers()
  resetDb()
  // store ของ Zustand เป็นตัวแปรระดับ module: Vitest แยก module ต่อ "ไฟล์" test ไม่ใช่ต่อ test
  // ไม่ล้าง = แถวที่เลือก / drawer / density ของ test ก่อนค้างมาถึง test ถัดไปในไฟล์เดียวกัน (สัปดาห์ 2 วัน 5)
  useProposalWorkspace.getState().reset()
  useTablePrefs.setState(useTablePrefs.getInitialState(), true)
  localStorage.removeItem(TABLE_PREFS_KEY) // setState ข้างบน persist เขียนลง localStorage ด้วย
})
afterAll(() => server.close())
