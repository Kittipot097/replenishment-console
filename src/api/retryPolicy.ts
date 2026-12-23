// นโยบาย retry ของทั้งแอป (สัปดาห์ 1 วัน 4)
//
// หลักคิด: ลองใหม่เฉพาะ error ที่ "ลองอีกทีอาจผ่าน" (ชั่วคราว) ไม่ลองกับ error ที่ "ลองกี่ทีก็เหมือนเดิม"
//
//   ชนิด error                          retry?   เหตุผล
//   NetworkError (ส่งไม่ถึงเซิร์ฟเวอร์)       ✅       เน็ตหลุดแป๊บเดียวเป็นเรื่องปกติ
//   5xx                                ✅       เซิร์ฟเวอร์ล่มชั่วคราว / deploy อยู่ / ฐานข้อมูลช้า
//   429 Too Many Requests              ✅       แต่ต้องรอตาม Retry-After ที่เซิร์ฟเวอร์บอก
//   408 Request Timeout                ✅       ชั่วคราวเหมือน 5xx
//   4xx อื่นๆ (400, 401, 403, 404, 409) ❌       request ผิดหรือไม่มีสิทธิ์ ส่งซ้ำก็ได้คำตอบเดิม และทำให้ผู้ใช้รอ error นานขึ้นฟรีๆ
//   อื่นๆ (บั๊ก, parse ผิด)                 ❌       ผลเหมือนเดิมทุกครั้ง
//
// TanStack Query เรียก retry(failureCount, error) โดย failureCount เริ่มที่ 0 (= ล้มครั้งแรก ยังไม่เคย retry)
// MAX_RETRIES = 2 → รวมทั้งหมดไม่เกิน 3 request (ค่าเริ่มต้นของไลบรารีคือ retry 3 ครั้งทุก error = 4 request)

import { isApiError, isNetworkError } from './client'

export const MAX_RETRIES = 2
/** ถ้าเซิร์ฟเวอร์บอกให้รอนานกว่านี้ ไม่รอ ให้แสดง error แล้วให้ผู้ใช้ตัดสินใจเอง */
export const MAX_RETRY_DELAY_MS = 30_000

export function isTransientError(error: unknown): boolean {
  if (isNetworkError(error)) return true
  if (!isApiError(error)) return false
  return error.status >= 500 || error.status === 429 || error.status === 408
}

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false
  if (!isTransientError(error)) return false
  if (isApiError(error) && error.retryAfterMs !== null && error.retryAfterMs > MAX_RETRY_DELAY_MS) return false
  return true
}

/**
 * เวลารอก่อน retry ครั้งถัดไป
 * - มี Retry-After → เชื่อเซิร์ฟเวอร์
 * - ไม่มี → exponential backoff (1s, 2s, 4s, ...) แบบมี jitter: สุ่มในช่วงครึ่งบนของแต่ละขั้น (0.5–1s, 1–2s, ...)
 *   jitter กันไม่ให้ client หลายพันเครื่องที่ล้มพร้อมกัน (เช่น ตอนเซิร์ฟเวอร์ restart) กลับมายิงพร้อมกันเป๊ะอีกรอบ
 */
export function retryDelay(failureCount: number, error: unknown, random: () => number = Math.random): number {
  if (isApiError(error) && error.retryAfterMs !== null) return error.retryAfterMs
  const base = Math.min(1000 * 2 ** failureCount, MAX_RETRY_DELAY_MS)
  return base / 2 + random() * (base / 2)
}
