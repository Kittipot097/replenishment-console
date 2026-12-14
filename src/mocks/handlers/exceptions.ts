import { http } from 'msw'
import type { ExceptionStatus } from '../../domain/types'
import { getDb } from '../db'
import { apiError, multi, ok, parseListQuery, route, sortAndPaginate } from '../http'

const SORTABLE = ['createdAt', 'severity', 'type', 'status', 'sku', 'locationId'] as const

type IdParams = { id: string }

function statusHandler(from: ExceptionStatus[], to: ExceptionStatus) {
  return route<IdParams>({ permission: 'exception:act' }, ({ params }) => {
    const e = getDb().exceptionById.get(params.id)
    if (!e) return apiError(404, 'NOT_FOUND', `ไม่พบ exception ${params.id}`)
    if (!from.includes(e.status)) {
      return apiError(409, 'INVALID_TRANSITION', `เปลี่ยนเป็น ${to} ไม่ได้ เพราะสถานะตอนนี้คือ ${e.status}`)
    }
    e.status = to
    return ok(e)
  })
}

export const exceptionHandlers = [
  http.get(
    '/api/exceptions',
    route({ permission: 'exception:read' }, ({ url }) => {
      const all = getDb().exceptions
      // ?all=true → ส่งทั้ง 50,000 แถว ไว้ฝึก virtualization (สัปดาห์ 2 วัน 3)
      if (url.searchParams.get('all') === 'true') {
        return ok({ items: all, page: 1, pageSize: all.length, total: all.length })
      }
      const q = parseListQuery(url, 'createdAt:desc')
      const types = multi(url, 'type')
      const severities = multi(url, 'severity')
      const statuses = multi(url, 'status')
      const locations = multi(url, 'locationId')
      const rows = all.filter(
        (e) =>
          (types.length === 0 || types.includes(e.type)) &&
          (severities.length === 0 || severities.includes(e.severity)) &&
          (statuses.length === 0 || statuses.includes(e.status)) &&
          (locations.length === 0 || locations.includes(e.locationId)) &&
          (!q.search || e.sku.toLowerCase().includes(q.search) || e.message.toLowerCase().includes(q.search)),
      )
      return ok(sortAndPaginate(rows, q, SORTABLE))
    }),
  ),
  http.post('/api/exceptions/:id/acknowledge', statusHandler(['OPEN'], 'ACKNOWLEDGED')),
  http.post('/api/exceptions/:id/resolve', statusHandler(['OPEN', 'ACKNOWLEDGED'], 'RESOLVED')),
]
