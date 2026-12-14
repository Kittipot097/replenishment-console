import { http } from 'msw'
import { validateParameter } from '../../domain/replenishment'
import type { ReplenishmentParameter } from '../../domain/types'
import { getDb, paramKey } from '../db'
import { apiError, ok, parseListQuery, readJson, route, sortAndPaginate } from '../http'

const SORTABLE = ['sku', 'locationId', 'updatedAt', 'leadTimeDays', 'maxStock'] as const

export interface MissingParameter {
  sku: string
  locationId: string
  productName: string
}

type KeyParams = { sku: string; locationId: string }

export const parameterHandlers = [
  http.get(
    '/api/parameters',
    route({ permission: 'parameter:read' }, ({ url }) => {
      const db = getDb()
      const q = parseListQuery(url, 'sku:asc')
      const locationId = url.searchParams.get('locationId')
      const sku = url.searchParams.get('sku')?.toUpperCase()

      // missing=true → คู่ SKU × Location ที่ยังไม่มี parameter (ประมาณ 245,000 คู่)
      // สร้างเฉพาะหน้าที่ขอ ไม่สร้างทั้งก้อน
      if (url.searchParams.get('missing') === 'true') {
        const start = (q.page - 1) * q.pageSize
        const items: MissingParameter[] = []
        let total = 0
        for (const product of db.products) {
          if (sku && !product.sku.includes(sku)) continue
          for (const location of db.locations) {
            if (locationId && location.id !== locationId) continue
            if (db.parameters.has(paramKey(product.sku, location.id))) continue
            if (total >= start && items.length < q.pageSize) {
              items.push({ sku: product.sku, locationId: location.id, productName: product.name })
            }
            total++
          }
        }
        return ok({ items, page: q.page, pageSize: q.pageSize, total })
      }

      const rows = [...db.parameters.values()].filter(
        (p) => (!locationId || p.locationId === locationId) && (!sku || p.sku.includes(sku)),
      )
      return ok(sortAndPaginate(rows, q, SORTABLE))
    }),
  ),

  http.put(
    '/api/parameters/:sku/:locationId',
    route<KeyParams>({ permission: 'parameter:edit' }, async ({ params, request, user }) => {
      const db = getDb()
      if (!db.productBySku.has(params.sku) || !db.locations.some((l) => l.id === params.locationId)) {
        return apiError(404, 'NOT_FOUND', 'ไม่พบ SKU หรือสาขานี้')
      }
      const body = await readJson<Partial<ReplenishmentParameter>>(request)
      if (!body || typeof body.version !== 'number') {
        return apiError(400, 'VALIDATION_FAILED', 'ต้องส่ง version (สร้างใหม่ใช้ 0)', { fields: { version: 'จำเป็น' } })
      }
      const key = paramKey(params.sku, params.locationId)
      const current = db.parameters.get(key)
      if (body.version !== (current?.version ?? 0)) {
        return apiError(409, 'VERSION_CONFLICT', 'มีคนแก้ parameter นี้ไปก่อนแล้ว กรุณาโหลดข้อมูลล่าสุด')
      }
      const next = {
        minStock: Number(body.minStock),
        reorderPoint: Number(body.reorderPoint),
        maxStock: Number(body.maxStock),
        leadTimeDays: Number(body.leadTimeDays),
        safetyStockDays: Number(body.safetyStockDays),
      }
      const fields = validateParameter(next)
      if (body.reviewCycle !== 'DAILY' && body.reviewCycle !== 'WEEKLY') fields.reviewCycle = 'ต้องเป็น DAILY หรือ WEEKLY'
      if (Object.keys(fields).length > 0) return apiError(400, 'VALIDATION_FAILED', 'ข้อมูลไม่ถูกต้อง', { fields })

      const saved: ReplenishmentParameter = {
        sku: params.sku,
        locationId: params.locationId,
        ...next,
        reviewCycle: body.reviewCycle!,
        updatedBy: user.id,
        updatedAt: new Date().toISOString(),
        version: (current?.version ?? 0) + 1,
      }
      db.parameters.set(key, saved)
      return ok(saved, current ? 200 : 201)
    }),
  ),
]
