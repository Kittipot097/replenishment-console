// สัปดาห์ 2 วัน 4: อ่านและบันทึก replenishment parameter ทีละคู่ SKU × สาขา

import { queryOptions } from '@tanstack/react-query'
import type { Paginated, ReplenishmentParameter } from '../domain/types'
import { apiFetch } from './client'
import { parameterKeys } from './queryKeys'

/** ค่าที่ผู้ใช้แก้ได้ (ที่เหลือเซิร์ฟเวอร์เป็นคนตั้ง) */
export type ParameterValues = Pick<
  ReplenishmentParameter,
  'minStock' | 'reorderPoint' | 'maxStock' | 'leadTimeDays' | 'safetyStockDays' | 'reviewCycle'
>

/**
 * API ไม่มี GET ทีละรายการ · ใช้ list ที่กรอง sku + locationId แล้วหาตัวที่ตรงเป๊ะ
 * (ตัวกรอง sku ของ API คือ "มีคำนี้อยู่" ไม่ใช่ "เท่ากับ")
 * null = คู่นี้ยังไม่มี parameter → ฟอร์มสร้างใหม่ (version 0)
 */
export async function fetchParameter(sku: string, locationId: string, signal?: AbortSignal) {
  const p = new URLSearchParams({ sku, locationId, page: '1', pageSize: '100' })
  const res = await apiFetch<Paginated<ReplenishmentParameter>>(`/api/parameters?${p}`, { signal })
  return res.items.find((x) => x.sku === sku && x.locationId === locationId) ?? null
}

export const parameterQuery = (sku: string, locationId: string) =>
  queryOptions({
    queryKey: parameterKeys.detail(sku, locationId),
    queryFn: ({ signal }) => fetchParameter(sku, locationId, signal),
  })

/** version = version ที่ผู้ใช้เริ่มแก้ (สร้างใหม่ = 0) · ไม่ตรงกับในระบบ → 409 VERSION_CONFLICT */
export function saveParameter(sku: string, locationId: string, values: ParameterValues, version: number) {
  return apiFetch<ReplenishmentParameter>(
    `/api/parameters/${encodeURIComponent(sku)}/${encodeURIComponent(locationId)}`,
    { method: 'PUT', body: { ...values, version } },
  )
}

export interface ParameterListItem {
  sku: string
  locationId: string
}

/** รายการตัวอย่างสำหรับหน้าเลือก (มี parameter แล้ว / ยังไม่มี) */
export const parameterSamplesQuery = (missing: boolean) =>
  queryOptions({
    queryKey: parameterKeys.list({ missing, pageSize: 5 }),
    queryFn: ({ signal }) =>
      apiFetch<Paginated<ParameterListItem>>(`/api/parameters?pageSize=5${missing ? '&missing=true' : ''}`, {
        signal,
      }),
  })
