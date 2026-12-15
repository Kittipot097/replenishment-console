import { QueryClient } from '@tanstack/react-query'

/**
 * วันที่ 1 ตั้งใจใช้ค่าเริ่มต้นของไลบรารีทั้งหมด เพื่อให้เห็นพฤติกรรมจริงก่อนจะไปปรับ
 * ค่าเริ่มต้นของ v5.108 (อ่านจาก source ใน node_modules/@tanstack/query-core):
 *   staleTime            0       → ข้อมูลถือว่า "เก่า" ทันทีที่ได้มา
 *   gcTime               5 นาที  → query ที่ไม่มี component ใช้แล้ว ถูกลบออกจาก cache หลังผ่านไป 5 นาที
 *   retry                3       → ล้มแล้วลองใหม่อีก 3 ครั้ง (ฝั่ง server เป็น 0) · รวมเป็น 4 request
 *   retryDelay           1s → 2s → 4s (เพิ่มเป็นสองเท่าทุกครั้ง สูงสุด 30s)
 *   refetchOnMount / refetchOnWindowFocus / refetchOnReconnect = true แต่ทำเฉพาะเมื่อข้อมูล stale
 *
 * วันที่ 4 (Error + retry) จะมาตั้ง retry แยกตามชนิด error ที่ไฟล์นี้
 */
export function createQueryClient() {
  return new QueryClient()
}
