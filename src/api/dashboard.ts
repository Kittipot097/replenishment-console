// ข้อมูลของหน้า Dashboard (สัปดาห์ 3 วัน 3)

import { queryOptions } from '@tanstack/react-query'
import type { ExceptionType, ForecastPoint, ProposalStatus, Severity } from '../domain/types'
import { apiFetch } from './client'
import { dashboardKeys } from './queryKeys'

export interface DashboardSummary {
  proposalsByStatus: Record<ProposalStatus, number>
  /**
   * exception ที่ยังไม่ resolve แยกตามประเภทและความรุนแรง
   * Partial: ประเภทที่ไม่มี exception เปิดอยู่เลย เซิร์ฟเวอร์ไม่ส่ง key นั้นมา (= 0 ไม่ใช่ "ไม่รู้")
   */
  exceptionsByType: Partial<Record<ExceptionType, Record<Severity, number>>>
  openExceptions: number
}

export const dashboardSummaryQuery = () =>
  queryOptions({
    queryKey: dashboardKeys.summary(),
    queryFn: ({ signal }) => apiFetch<DashboardSummary>('/api/dashboard/summary', { signal }),
  })

/**
 * ประวัติรายวันของคู่ SKU × สาขา (90 วันล่าสุด)
 * ไม่ใช้ granularity=week ของเซิร์ฟเวอร์: มันรวม actual เฉพาะวันที่มีข้อมูล แต่รวม forecast ทุกวัน
 * สัปดาห์ที่ขาดข้อมูล (และสัปดาห์ที่ไม่ครบ 7 วันที่หัวท้ายช่วง) จึงดูเหมือนขายต่ำกว่าคาด · เหตุผลใน docs/notes/week3-day3.md
 */
export const forecastHistoryQuery = (sku: string, locationId: string) =>
  queryOptions({
    queryKey: dashboardKeys.forecast(sku, locationId),
    queryFn: ({ signal }) =>
      apiFetch<ForecastPoint[]>(
        `/api/dashboard/forecast?${new URLSearchParams({ sku, locationId, granularity: 'day' })}`,
        { signal },
      ),
  })
