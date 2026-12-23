import { QueryClient, type DefaultOptions } from '@tanstack/react-query'
import { retryDelay, shouldRetry } from './retryPolicy'

/**
 * ค่าเริ่มต้นของ v5.108 (อ่านจาก source ใน node_modules/@tanstack/query-core):
 *   staleTime            0       → ข้อมูลถือว่า "เก่า" ทันทีที่ได้มา
 *   gcTime               5 นาที  → query ที่ไม่มี component ใช้แล้ว ถูกลบออกจาก cache หลังผ่านไป 5 นาที
 *   retry                3       → ทุก error ลองใหม่ 3 ครั้ง (ฝั่ง server เป็น 0) · รวมเป็น 4 request
 *   retryDelay           1s → 2s → 4s (เพิ่มเป็นสองเท่าทุกครั้ง สูงสุด 30s)
 *   refetchOnMount / refetchOnWindowFocus / refetchOnReconnect = true แต่ทำเฉพาะเมื่อข้อมูล stale
 *   mutation retry       0       → ไม่ลองซ้ำเอง (POST ซ้ำอาจสร้างข้อมูลซ้ำ) · วันที่ 5 จะตัดสินใจเรื่องนี้
 *
 * วันที่ 4 เปลี่ยน retry ให้แยกตามชนิด error (ดู retryPolicy.ts) ที่เหลือยังเป็นค่าเริ่มต้น
 *
 * @param overrides ใช้ใน test เช่น `{ queries: { retryDelay: 0 } }` เพื่อทดสอบนโยบาย retry จริงโดยไม่ต้องรอ
 */
export function createQueryClient(overrides: DefaultOptions = {}) {
  return new QueryClient({
    defaultOptions: {
      ...overrides,
      queries: {
        retry: shouldRetry,
        retryDelay: (failureCount, error) => retryDelay(failureCount, error),
        ...overrides.queries,
      },
    },
  })
}
