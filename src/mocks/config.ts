// สวิตช์สำหรับฝึก (docs/API.md) อ่านใหม่ทุกครั้งที่ handler ทำงาน
// จึงเปลี่ยนค่าใน DevTools Console ได้ทันทีโดยไม่ต้อง reload เช่น
//   localStorage.setItem('mock.latency', 'slow')
//   localStorage.setItem('mock.errorRate', '0.5')
//   localStorage.setItem('mock.tokenTtlSec', '20')
//   localStorage.setItem('mock.refreshTtlSec', '60')
//   localStorage.setItem('mock.searchRace', 'true')
//   localStorage.setItem('mock.forceError', '503')   ← ลบออกด้วย removeItem เพื่อปิด
//   localStorage.setItem('mock.roleChanges', '{"approver":"viewer"}')   ← เปลี่ยนบทบาทที่เซิร์ฟเวอร์ระหว่างใช้งาน

import type { Role } from '../domain/types'

export type LatencyMode = '0' | 'random' | 'slow'

/** error ที่บังคับให้เกิดทุกครั้ง · 'network' = ส่งไม่ถึงเซิร์ฟเวอร์ (fetch throw TypeError) */
export const FORCED_ERRORS = ['400', '403', '404', '429', '500', '503', 'network'] as const
export type ForcedError = (typeof FORCED_ERRORS)[number]

export interface MockConfig {
  latency: LatencyMode
  errorRate: number
  tokenTtlSec: number
  /**
   * อายุของ refresh token (สัปดาห์ 3 วัน 5) · ทุกครั้งที่ refresh ได้ refresh token ใบใหม่ที่นับใหม่ (rotation)
   * จึงหมดเฉพาะเมื่อไม่ได้ใช้แอปนานเกินค่านี้ = "ไม่ได้ใช้นานจนต้อง login ใหม่" (idle timeout)
   */
  refreshTtlSec: number
  /**
   * จำลอง race condition ของการค้นหา (สัปดาห์ 1 วัน 3): คำค้นยิ่งสั้นยิ่งตอบช้า
   * พิมพ์ "S" → "SK" → "SKU" request ของคำที่พิมพ์ก่อนจะกลับมาทีหลัง ทับผลของคำล่าสุดได้ถ้าโค้ดไม่ป้องกัน
   */
  searchRace: boolean
  /**
   * บังคับให้ทุก endpoint ที่ต้อง login ตอบ error ชนิดนี้ (สัปดาห์ 1 วัน 4) · null = ปิด
   * ไม่มีผลกับ /api/auth/* จึงยัง login ได้ตามปกติ
   */
  forceError: ForcedError | null
  /**
   * เปลี่ยนบทบาทของบัญชีที่เซิร์ฟเวอร์ (สัปดาห์ 4 ติดตามงาน A4) · key = ชื่อที่ใช้ login · value = บทบาทตอนนี้
   * มีผลทันทีกับ token ที่ออกไปแล้ว (เหมือนแอดมินเปลี่ยนสิทธิ์ระหว่างที่ผู้ใช้ยังเปิดหน้าอยู่) · {} = ไม่เปลี่ยน
   */
  roleChanges: Partial<Record<Role, Role>>
}

export const DEFAULT_CONFIG: MockConfig = {
  latency: 'random',
  errorRate: 0,
  tokenTtlSec: 15 * 60,
  refreshTtlSec: 24 * 60 * 60,
  searchRace: false,
  forceError: null,
  roleChanges: {},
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
  const refreshTtl = Number(read('mock.refreshTtlSec'))
  return {
    latency: latency === '0' || latency === 'random' || latency === 'slow' ? latency : DEFAULT_CONFIG.latency,
    errorRate: Number.isFinite(errorRate) && errorRate >= 0 && errorRate <= 1 ? errorRate : DEFAULT_CONFIG.errorRate,
    tokenTtlSec: Number.isFinite(ttl) && ttl > 0 ? ttl : DEFAULT_CONFIG.tokenTtlSec,
    refreshTtlSec: Number.isFinite(refreshTtl) && refreshTtl > 0 ? refreshTtl : DEFAULT_CONFIG.refreshTtlSec,
    searchRace: read('mock.searchRace') === 'true',
    forceError: FORCED_ERRORS.find((e) => e === read('mock.forceError')) ?? null,
    roleChanges: parseRoleChanges(read('mock.roleChanges')),
    ...override,
  }
}

const ROLES: readonly Role[] = ['viewer', 'planner', 'approver']
const asRole = (v: unknown) => ROLES.find((r) => r === v)

/** JSON ที่พิมพ์เองใน Console ผิดได้ → ข้ามคู่ที่ไม่ใช่บทบาท ไม่ throw (mock ต้องไม่ทำให้แอปพัง) */
function parseRoleChanges(raw: string | null): Partial<Record<Role, Role>> {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw ?? '{}')
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null) return {}
  const changes: Partial<Record<Role, Role>> = {}
  for (const [account, role] of Object.entries(parsed)) {
    const from = asRole(account)
    const to = asRole(role)
    if (from && to) changes[from] = to
  }
  return changes
}
