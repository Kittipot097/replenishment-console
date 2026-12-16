// ฟังก์ชันดึงข้อมูล + queryOptions ของ proposal
// ใช้ queryOptions() ของ v5 รวม key + fn + ตัวเลือกไว้ด้วยกัน แล้วเอาไปใช้ซ้ำได้ทั้ง
// useQuery(...), queryClient.prefetchQuery(...), queryClient.getQueryData(...) โดย type ตามไปด้วยอัตโนมัติ

import { queryOptions } from '@tanstack/react-query'
import type { OrderProposal, Paginated } from '../domain/types'
import { apiFetch } from './client'
import { proposalKeys, type ProposalFilters } from './queryKeys'

export function toSearchParams(f: ProposalFilters): URLSearchParams {
  const p = new URLSearchParams({ page: String(f.page), pageSize: String(f.pageSize) })
  if (f.status?.length) p.set('status', f.status.join(','))
  if (f.locationId) p.set('locationId', f.locationId)
  if (f.search) p.set('search', f.search)
  if (f.sort) p.set('sort', f.sort)
  return p
}

export function fetchProposals(filters: ProposalFilters, signal?: AbortSignal) {
  return apiFetch<Paginated<OrderProposal>>(`/api/proposals?${toSearchParams(filters)}`, { signal })
}

export const proposalListQuery = (filters: ProposalFilters) =>
  queryOptions({
    queryKey: proposalKeys.list(filters),
    // queryFn ได้ { queryKey, signal } · ส่ง signal ต่อ เพื่อให้ request ที่ไม่มีใครใช้แล้วถูกยกเลิกได้
    queryFn: ({ signal }) => fetchProposals(filters, signal),
  })

// ---------- คำสั่งเปลี่ยนสถานะ (สัปดาห์ 1 วัน 5) ----------

export type Decision = { id: string; action: 'approve' } | { id: string; action: 'reject'; reason: string }

/** อนุมัติ / ปฏิเสธ · เซิร์ฟเวอร์ตอบ proposal ฉบับล่าสุดกลับมา (status และ version ใหม่) */
export function decideProposal(d: Decision) {
  return apiFetch<OrderProposal>(`/api/proposals/${encodeURIComponent(d.id)}/${d.action}`, {
    method: 'POST',
    body: d.action === 'reject' ? { reason: d.reason } : undefined,
  })
}

// ---------- อนุมัติหลายรายการ (สัปดาห์ 2 วัน 2) ----------

export interface BulkApproveResult {
  succeeded: string[]
  /** HTTP 200 แม้บางรายการล้ม · ต้องอ่าน failed ทุกครั้ง ไม่ใช่ดูแค่ว่า request สำเร็จหรือไม่ */
  failed: { id: string; error: { code: string; message: string } }[]
}

export function bulkApprove(ids: string[]) {
  return apiFetch<BulkApproveResult>('/api/proposals/bulk-approve', { method: 'POST', body: { ids } })
}
