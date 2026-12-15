import { isApiError } from '../api/client'

/** แปลง error เป็นข้อความที่ผู้ใช้อ่านเข้าใจ (ไม่โชว์ stack trace หรือ "HTTP 500" เปล่าๆ) */
export function describeError(error: unknown): { title: string; detail: string; retryable: boolean } {
  if (isApiError(error)) {
    switch (error.status) {
      case 401:
        return { title: 'เซสชันหมดอายุ', detail: 'กรุณาเข้าสู่ระบบใหม่', retryable: false }
      case 403:
        return { title: 'ไม่มีสิทธิ์เข้าถึง', detail: error.message, retryable: false }
      case 404:
        return { title: 'ไม่พบข้อมูล', detail: error.message, retryable: false }
      case 429:
        return { title: 'เรียกข้อมูลถี่เกินไป', detail: 'รอสักครู่แล้วลองใหม่', retryable: true }
    }
    if (error.status >= 500) {
      return { title: 'ระบบขัดข้องชั่วคราว', detail: 'ข้อมูลของคุณไม่ได้หาย ลองใหม่อีกครั้ง', retryable: true }
    }
    return { title: 'ข้อมูลไม่ถูกต้อง', detail: error.message, retryable: false }
  }
  // fetch throw TypeError เมื่อเชื่อมต่อไม่ได้เลย (offline, DNS, CORS)
  return { title: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้', detail: 'ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', retryable: true }
}
