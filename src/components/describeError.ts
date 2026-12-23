import { isApiError, isNetworkError } from '../api/client'

export interface ErrorDescription {
  title: string
  detail: string
  /** แสดงปุ่ม "ลองใหม่" หรือไม่ · false เมื่อกดซ้ำก็ได้ผลเดิม (เช่น ไม่มีสิทธิ์) */
  retryable: boolean
}

/**
 * แปลง error เป็นข้อความที่ผู้ใช้อ่านเข้าใจ (ไม่โชว์ stack trace หรือ "HTTP 500" เปล่าๆ)
 * แยก 3 กลุ่มให้ชัด เพราะสิ่งที่ผู้ใช้ควรทำต่างกัน:
 *   ApiError     = เซิร์ฟเวอร์ตอบมาแล้วว่าไม่ได้ → บอกเหตุผลตาม status
 *   NetworkError = ส่งไม่ถึงเซิร์ฟเวอร์ → ให้ตรวจอินเทอร์เน็ต
 *   อื่นๆ          = บั๊กในโค้ดของเราเอง → ไม่โทษผู้ใช้หรือเน็ต
 */
export function describeError(error: unknown): ErrorDescription {
  if (isApiError(error)) {
    switch (error.status) {
      case 401:
        // สัปดาห์ 3 วัน 5: apiFetch ต่ออายุ token เองแล้ว · 401 ที่มาถึงตรงนี้ = refresh ไม่ผ่าน (session จบ กำลังพาไปหน้า login)
        return { title: 'เซสชันหมดอายุ', detail: 'กรุณาเข้าสู่ระบบใหม่', retryable: false }
      case 403:
        return { title: 'ไม่มีสิทธิ์เข้าถึง', detail: error.message, retryable: false }
      case 404:
        return { title: 'ไม่พบข้อมูล', detail: error.message, retryable: false }
      case 409:
        // INVALID_TRANSITION / VERSION_CONFLICT: มีคนเปลี่ยนรายการนี้ไปก่อน ลองซ้ำก็ไม่ผ่าน ต้องดูข้อมูลล่าสุดก่อน
        return {
          title: 'ข้อมูลเปลี่ยนไปแล้ว',
          detail: 'มีคนดำเนินการกับรายการนี้ไปก่อน ระบบโหลดข้อมูลล่าสุดให้แล้ว',
          retryable: false,
        }
      case 429: {
        const seconds = error.retryAfterMs === null ? null : Math.ceil(error.retryAfterMs / 1000)
        return {
          title: 'เรียกข้อมูลถี่เกินไป',
          detail: seconds ? `รอประมาณ ${seconds} วินาทีแล้วลองใหม่` : 'รอสักครู่แล้วลองใหม่',
          retryable: true,
        }
      }
    }
    if (error.status >= 500) {
      return { title: 'ระบบขัดข้องชั่วคราว', detail: 'ข้อมูลของคุณไม่ได้หาย ลองใหม่อีกครั้ง', retryable: true }
    }
    return { title: 'ข้อมูลไม่ถูกต้อง', detail: error.message, retryable: false }
  }
  if (isNetworkError(error)) {
    return { title: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้', detail: 'ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', retryable: true }
  }
  // บั๊ก: render พัง, ข้อมูลจาก API ไม่ตรงกับ type ที่คาด ฯลฯ · ลองใหม่อาจไม่ช่วย แต่ไม่เสียหาย และดีกว่าให้ผู้ใช้ติดอยู่
  return {
    title: 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
    detail: 'ลองใหม่อีกครั้ง ถ้ายังเกิดซ้ำให้แจ้งทีมงานพร้อมเวลาที่เกิด',
    retryable: true,
  }
}
