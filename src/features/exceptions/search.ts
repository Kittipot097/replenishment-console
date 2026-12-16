// search params ของหน้า /exceptions (สัปดาห์ 2 วัน 3)
// ต่างจาก /proposals: ข้อมูลทั้งหมดอยู่ในเครื่องแล้ว ตัวกรองและการเรียงทำฝั่ง client ไม่ยิง API
// แต่ยังเก็บไว้ใน URL เหมือนเดิม: กด back ได้ ส่งลิงก์ "exception HIGH ที่ยังเปิดอยู่" ให้คนอื่นได้

import { z } from 'zod'
import type { ExceptionStatus, ExceptionType, ReplenishmentException, Severity } from '../../domain/types'

export const EXCEPTION_TYPES = [
  'STOCKOUT_RISK',
  'OVERSTOCK',
  'MISSING_PARAMETER',
  'FORECAST_SPIKE',
  'SUPPLIER_DELAY',
] as const satisfies readonly ExceptionType[]
export const SEVERITIES = ['HIGH', 'MEDIUM', 'LOW'] as const satisfies readonly Severity[]
export const EXCEPTION_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const satisfies readonly ExceptionStatus[]

export const TYPE_LABEL: Record<ExceptionType, string> = {
  STOCKOUT_RISK: 'เสี่ยงของหมด',
  OVERSTOCK: 'สต๊อกเกิน',
  MISSING_PARAMETER: 'ไม่มี parameter',
  FORECAST_SPIKE: 'forecast พุ่ง',
  SUPPLIER_DELAY: 'ซัพพลายเออร์ส่งช้า',
}
export const SEVERITY_LABEL: Record<Severity, string> = { HIGH: 'สูง', MEDIUM: 'กลาง', LOW: 'ต่ำ' }
export const EXCEPTION_STATUS_LABEL: Record<ExceptionStatus, string> = {
  OPEN: 'เปิดอยู่',
  ACKNOWLEDGED: 'รับทราบแล้ว',
  RESOLVED: 'แก้แล้ว',
}

/**
 * เรียงได้ทุกคอลัมน์ที่มีค่าเทียบกันได้ เพราะข้อมูลอยู่ในเครื่องครบ (หน้า proposals เรียงได้เฉพาะที่เซิร์ฟเวอร์รองรับ)
 * message ไม่ใส่: เรียงประโยคตามตัวอักษรไม่มีความหมายกับงาน
 */
export const EXCEPTION_SORT_FIELDS = [
  'createdAt',
  'severity',
  'type',
  'sku',
  'locationId',
  'status',
  'id',
] as const satisfies readonly (keyof ReplenishmentException)[]
export type ExceptionSortField = (typeof EXCEPTION_SORT_FIELDS)[number]

const sortSchema = z.templateLiteral([z.enum(EXCEPTION_SORT_FIELDS), ':', z.enum(['asc', 'desc'])])
export type ExceptionSort = z.output<typeof sortSchema>
export const DEFAULT_EXCEPTION_SORT: ExceptionSort = 'createdAt:desc'

export function parseExceptionSort(sort: ExceptionSort): { id: ExceptionSortField; desc: boolean } {
  const [id, dir] = sort.split(':') as [ExceptionSortField, 'asc' | 'desc']
  return { id, desc: dir === 'desc' }
}

export function toExceptionSort(id: string, desc: boolean): ExceptionSort | null {
  const parsed = sortSchema.safeParse(`${id}:${desc ? 'desc' : 'asc'}`)
  return parsed.success ? parsed.data : null
}

/**
 * render: ไว้วัดผลเท่านั้น · 'all' = วาดทุกแถวลง DOM (แบบก่อนทำ virtualization) ใช้เทียบตัวเลขใน notes วันนี้
 * อยู่ใน URL เพื่อให้เปิด /exceptions?render=all ตรงๆ แล้ววัดตั้งแต่โหลดหน้า โดยไม่มีการคลิกปนในผลวัด
 */
export const RENDER_MODES = ['virtual', 'all'] as const

export const exceptionSearchSchema = z.object({
  search: z.string().trim().max(100).default('').catch(''),
  type: z.array(z.enum(EXCEPTION_TYPES)).default([]).catch([]),
  severity: z.array(z.enum(SEVERITIES)).default([]).catch([]),
  status: z.array(z.enum(EXCEPTION_STATUSES)).default([]).catch([]),
  sort: sortSchema.default(DEFAULT_EXCEPTION_SORT).catch(DEFAULT_EXCEPTION_SORT),
  render: z.enum(RENDER_MODES).default('virtual').catch('virtual'),
})

export type ExceptionSearch = z.output<typeof exceptionSearchSchema>
export const DEFAULT_EXCEPTION_SEARCH: ExceptionSearch = exceptionSearchSchema.parse({})

export const hasActiveExceptionFilters = (s: ExceptionSearch) =>
  Boolean(s.search || s.type.length || s.severity.length || s.status.length)
