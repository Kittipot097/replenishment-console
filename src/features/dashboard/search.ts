// search params ของ /dashboard (สัปดาห์ 3 วัน 3) · ใช้ zod/mini เพราะอยู่ใน route config (chunk หลัก · สัปดาห์ 3 วัน 2)

import * as z from 'zod/mini'
import { withDefault } from '../../lib/withDefault'

export const GRANULARITIES = ['day', 'week'] as const
export type Granularity = (typeof GRANULARITIES)[number]
export const SKU_PATTERN = /^SKU-\d{6}$/

export const dashboardSearchSchema = z.object({
  // ค่าเริ่มต้นเป็นคู่ที่มีในข้อมูล mock เสมอ (สินค้าตัวแรก × สาขาแรก) ให้เปิดหน้าแล้วเห็นกราฟทันที
  sku: withDefault(z.string().check(z.trim(), z.toUpperCase(), z.regex(SKU_PATTERN)), 'SKU-000001'),
  locationId: withDefault(z.string().check(z.minLength(1), z.maxLength(20)), 'ST-001'),
  granularity: withDefault(z.enum(GRANULARITIES), 'day'),
})

export type DashboardSearch = z.output<typeof dashboardSearchSchema>
export const DEFAULT_DASHBOARD_SEARCH: DashboardSearch = dashboardSearchSchema.parse({})
