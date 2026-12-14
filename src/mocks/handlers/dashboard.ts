import { http } from 'msw'
import type { ExceptionType, ForecastPoint, ProposalStatus, Severity } from '../../domain/types'
import { forecastHistory, getDb } from '../db'
import { apiError, ok, route } from '../http'

export interface WeeklyForecastPoint extends ForecastPoint {
  /** จำนวนวันในสัปดาห์นั้นที่ actual เป็น null */
  missingDays: number
}

/** รวมรายวันเป็นรายสัปดาห์ (สัปดาห์เริ่มวันจันทร์ UTC)
 * - forecast / actual เป็น "ยอดไหล" → ใช้ผลรวม
 * - onHand เป็น "ยอดคงเหลือ" → ใช้ค่าวันสุดท้ายของสัปดาห์ ห้ามรวม
 * - actual = null ถ้าไม่มีข้อมูลเลยทั้งสัปดาห์ (ไม่ใช่ 0) */
export function toWeekly(points: ForecastPoint[]): WeeklyForecastPoint[] {
  const weeks = new Map<string, WeeklyForecastPoint>()
  for (const p of points) {
    const d = new Date(`${p.date}T00:00:00Z`)
    const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10)
    const w = weeks.get(monday) ?? { date: monday, forecast: 0, actual: null, onHand: 0, missingDays: 0 }
    w.forecast = Math.round((w.forecast + p.forecast) * 10) / 10
    if (p.actual === null) w.missingDays++
    else w.actual = (w.actual ?? 0) + p.actual
    w.onHand = p.onHand
    weeks.set(monday, w)
  }
  return [...weeks.values()]
}

export const dashboardHandlers = [
  http.get(
    '/api/dashboard/summary',
    route({ permission: 'dashboard:read' }, () => {
      const db = getDb()
      const proposalsByStatus: Record<ProposalStatus, number> = {
        DRAFT: 0,
        PENDING_APPROVAL: 0,
        APPROVED: 0,
        REJECTED: 0,
      }
      for (const p of db.proposals) proposalsByStatus[p.status]++

      const exceptionsByType = {} as Record<ExceptionType, Record<Severity, number>>
      let openExceptions = 0
      for (const e of db.exceptions) {
        if (e.status === 'RESOLVED') continue
        openExceptions++
        exceptionsByType[e.type] ??= { LOW: 0, MEDIUM: 0, HIGH: 0 }
        exceptionsByType[e.type][e.severity]++
      }
      return ok({ proposalsByStatus, exceptionsByType, openExceptions })
    }),
  ),

  http.get(
    '/api/dashboard/forecast',
    route({ permission: 'dashboard:read' }, ({ url }) => {
      const sku = url.searchParams.get('sku')
      const locationId = url.searchParams.get('locationId')
      if (!sku || !locationId) {
        return apiError(400, 'VALIDATION_FAILED', 'ต้องระบุ sku และ locationId', {
          fields: { ...(!sku && { sku: 'จำเป็น' }), ...(!locationId && { locationId: 'จำเป็น' }) },
        })
      }
      const from = url.searchParams.get('from') ?? '0000-01-01'
      const to = url.searchParams.get('to') ?? '9999-12-31'
      const daily = forecastHistory(sku, locationId).filter((p) => p.date >= from && p.date <= to)
      return ok(url.searchParams.get('granularity') === 'week' ? toWeekly(daily) : daily)
    }),
  ),
]
