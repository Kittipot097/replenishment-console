// สวิตช์สำหรับฝึก (docs/API.md) อ่านใหม่ทุกครั้งที่ handler ทำงาน
// จึงเปลี่ยนค่าใน DevTools Console ได้ทันทีโดยไม่ต้อง reload เช่น
//   localStorage.setItem('mock.latency', 'slow')
//   localStorage.setItem('mock.errorRate', '0.5')
//   localStorage.setItem('mock.tokenTtlSec', '20')
//   localStorage.setItem('mock.searchRace', 'true')

export type LatencyMode = '0' | 'random' | 'slow'

export interface MockConfig {
  latency: LatencyMode
  errorRate: number
  tokenTtlSec: number
  /**
   * จำลอง race condition ของการค้นหา (สัปดาห์ 1 วัน 3): คำค้นยิ่งสั้นยิ่งตอบช้า
   * พิมพ์ "S" → "SK" → "SKU" request ของคำที่พิมพ์ก่อนจะกลับมาทีหลัง ทับผลของคำล่าสุดได้ถ้าโค้ดไม่ป้องกัน
   */
  searchRace: boolean
}

export const DEFAULT_CONFIG: MockConfig = {
  latency: 'random',
  errorRate: 0,
  tokenTtlSec: 15 * 60,
  searchRace: false,
}

/** ใช้ใน test (Node ไม่มี localStorage จริง) */
let override: Partial<MockConfig> | null = null
export function setMockConfig(c: Partial<MockConfig> | null) {
  override = c
}

function read(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null
  } catch {
    return null
  }
}

export function getMockConfig(): MockConfig {
  const latency = read('mock.latency')
  const errorRate = Number(read('mock.errorRate'))
  const ttl = Number(read('mock.tokenTtlSec'))
  return {
    latency: latency === '0' || latency === 'random' || latency === 'slow' ? latency : DEFAULT_CONFIG.latency,
    errorRate: Number.isFinite(errorRate) && errorRate >= 0 && errorRate <= 1 ? errorRate : DEFAULT_CONFIG.errorRate,
    tokenTtlSec: Number.isFinite(ttl) && ttl > 0 ? ttl : DEFAULT_CONFIG.tokenTtlSec,
    searchRace: read('mock.searchRace') === 'true',
    ...override,
  }
}
