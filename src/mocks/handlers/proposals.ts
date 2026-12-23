import { delay, http } from 'msw'
import { canTransition, PROPOSAL_TRANSITIONS, requiresReason, type ProposalAction } from '../../domain/replenishment'
import type { OrderProposal, User } from '../../domain/types'
import { getMockConfig } from '../config'
import { forecastHistory, getDb, paramKey } from '../db'
import { apiError, multi, ok, parseListQuery, readJson, route, sortAndPaginate } from '../http'

// ฝั่งแอปเปิดให้กดเรียงเฉพาะ SORT_FIELDS ใน src/features/proposals/search.ts (ไม่รวม status)
// ถ้าตัดคอลัมน์ออกจากที่นี่ test "สัญญา" ใน ProposalsPage.table.test.tsx จะล้ม
const SORTABLE = ['createdAt', 'sku', 'locationId', 'onHand', 'suggestedQty', 'finalQty', 'status'] as const

type IdParams = { id: string }

function find(id: string) {
  return getDb().proposalById.get(id)
}

function transition(p: OrderProposal, action: ProposalAction, _user: User) {
  p.status = PROPOSAL_TRANSITIONS[action].to
  p.version += 1
}

/** ห่อ submit / approve / reject ที่มีรูปแบบเดียวกัน */
function transitionHandler(action: 'submit' | 'approve' | 'reject') {
  const permission =
    action === 'submit' ? 'proposal:submit' : action === 'approve' ? 'proposal:approve' : 'proposal:reject'
  return route<IdParams>({ permission }, async ({ params, request, user }) => {
    const p = find(params.id)
    if (!p) return apiError(404, 'NOT_FOUND', `ไม่พบ proposal ${params.id}`)
    if (!canTransition(p.status, action)) {
      // 409 เพราะสถานะปัจจุบันไม่อนุญาต เช่น มีคนอนุมัติไปก่อนแล้ว
      return apiError(409, 'INVALID_TRANSITION', `ทำ ${action} ไม่ได้ เพราะสถานะตอนนี้คือ ${p.status}`)
    }
    if (action === 'reject') {
      const body = await readJson<{ reason?: string }>(request)
      const reason = body?.reason?.trim()
      if (!reason)
        return apiError(400, 'VALIDATION_FAILED', 'ต้องระบุเหตุผล', { fields: { reason: 'ต้องระบุเหตุผลเมื่อ reject' } })
      p.reason = reason
    }
    transition(p, action, user)
    return ok(p)
  })
}

export const proposalHandlers = [
  http.get(
    '/api/proposals',
    route({ permission: 'proposal:read' }, async ({ url }) => {
      const q = parseListQuery(url, 'createdAt:desc')
      if (getMockConfig().searchRace && q.search) {
        // 1 ตัวอักษร = 1.6s, 2 = 1.3s, ... 5 ตัวขึ้นไป = 0.4s
        await delay(Math.max(400, 1900 - q.search.length * 300))
      }
      const statuses = multi(url, 'status')
      const locations = multi(url, 'locationId')
      const categories = multi(url, 'category')
      const rows = getDb().proposals.filter(
        (p) =>
          (statuses.length === 0 || statuses.includes(p.status)) &&
          (locations.length === 0 || locations.includes(p.locationId)) &&
          (categories.length === 0 || categories.includes(p.category)) &&
          (!q.search || p.sku.toLowerCase().includes(q.search) || p.productName.toLowerCase().includes(q.search)),
      )
      return ok(sortAndPaginate(rows, q, SORTABLE))
    }),
  ),

  // ต้องประกาศก่อน /:id/... ไม่จำเป็นเพราะจำนวน segment ต่างกัน แต่เรียงไว้ให้อ่านง่าย
  http.post(
    '/api/proposals/bulk-approve',
    route({ permission: 'proposal:approve' }, async ({ request, user }) => {
      const body = await readJson<{ ids?: unknown }>(request)
      if (!Array.isArray(body?.ids) || !body.ids.every((x) => typeof x === 'string')) {
        return apiError(400, 'VALIDATION_FAILED', 'ids ต้องเป็น array ของ string', { fields: { ids: 'จำเป็น' } })
      }
      const succeeded: string[] = []
      const failed: { id: string; error: { code: string; message: string } }[] = []
      for (const id of body.ids as string[]) {
        const p = find(id)
        if (!p) failed.push({ id, error: { code: 'NOT_FOUND', message: 'ไม่พบรายการ' } })
        else if (!canTransition(p.status, 'approve'))
          failed.push({ id, error: { code: 'INVALID_TRANSITION', message: `สถานะตอนนี้คือ ${p.status}` } })
        // กฎตายตัวไว้ฝึกแสดงผลสำเร็จบางส่วน: id ที่ลงท้ายด้วย 7 ล้มเสมอ
        else if (id.endsWith('7'))
          failed.push({ id, error: { code: 'LOCKED', message: 'รายการถูกล็อกโดยระบบจัดซื้อ (จำลอง)' } })
        else {
          transition(p, 'approve', user)
          succeeded.push(id)
        }
      }
      return ok({ succeeded, failed })
    }),
  ),

  http.get(
    '/api/proposals/:id',
    route<IdParams>({ permission: 'proposal:read' }, ({ params }) => {
      const p = find(params.id)
      if (!p) return apiError(404, 'NOT_FOUND', `ไม่พบ proposal ${params.id}`)
      const db = getDb()
      return ok({
        ...p,
        product: db.productBySku.get(p.sku),
        parameter: db.parameters.get(paramKey(p.sku, p.locationId)) ?? null,
        history: forecastHistory(p.sku, p.locationId).slice(-30),
      })
    }),
  ),

  http.patch(
    '/api/proposals/:id',
    route<IdParams>({ permission: 'proposal:edit' }, async ({ params, request, user }) => {
      const p = find(params.id)
      if (!p) return apiError(404, 'NOT_FOUND', `ไม่พบ proposal ${params.id}`)
      const body = await readJson<{ finalQty?: unknown; reason?: unknown; version?: unknown }>(request)
      if (typeof body?.version !== 'number') {
        return apiError(400, 'VALIDATION_FAILED', 'ต้องส่ง version', { fields: { version: 'จำเป็น' } })
      }
      if (body.version !== p.version) {
        return apiError(409, 'VERSION_CONFLICT', 'มีคนแก้รายการนี้ไปก่อนแล้ว กรุณาโหลดข้อมูลล่าสุด')
      }
      if (!canTransition(p.status, 'edit')) {
        return apiError(409, 'INVALID_TRANSITION', `แก้ไม่ได้ เพราะสถานะตอนนี้คือ ${p.status}`)
      }
      const caseSize = getDb().productBySku.get(p.sku)?.caseSize ?? 1
      const finalQty = body.finalQty
      const reason = typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : null
      const fields: Record<string, string> = {}
      if (finalQty !== null && (typeof finalQty !== 'number' || !Number.isInteger(finalQty) || finalQty < 0)) {
        fields.finalQty = 'ต้องเป็นจำนวนเต็มที่ไม่ติดลบ'
      } else if (typeof finalQty === 'number' && finalQty % caseSize !== 0) {
        fields.finalQty = `ต้องเป็นจำนวนเต็มเท่าของ caseSize (${caseSize})`
      } else if (requiresReason(p.suggestedQty, finalQty as number | null) && !reason) {
        fields.reason = 'ต่างจากค่าที่ระบบแนะนำเกิน 30% ต้องระบุเหตุผล'
      }
      if (Object.keys(fields).length > 0) return apiError(400, 'VALIDATION_FAILED', 'ข้อมูลไม่ถูกต้อง', { fields })

      p.finalQty = finalQty as number | null
      p.reason = reason
      transition(p, 'edit', user)
      return ok(p)
    }),
  ),

  http.post('/api/proposals/:id/submit', transitionHandler('submit')),
  http.post('/api/proposals/:id/approve', transitionHandler('approve')),
  http.post('/api/proposals/:id/reject', transitionHandler('reject')),
]
