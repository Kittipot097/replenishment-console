// search params ของหน้า /proposals คือ "สัญญา" ของ URL
// URL เป็นข้อมูลที่ผู้ใช้พิมพ์ แก้ หรือส่งต่อกันได้ จึงต้องตรวจทุกครั้ง: ค่าที่ผิดต้องตกกลับเป็นค่าเริ่มต้น หน้าจอห้ามพัง
// เช่น ?page=-5&pageSize=7&status=["NOPE"] → page 1, pageSize 50, status []

import { z } from 'zod'
import type { ProposalFilters } from '../../api/queryKeys'
import type { OrderProposal } from '../../domain/types'

export const PAGE_SIZES = [25, 50, 100] as const
export const PROPOSAL_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'] as const

/**
 * คอลัมน์ที่เรียงได้ = คอลัมน์ที่ "เซิร์ฟเวอร์" เรียงให้ได้ (ดู SORTABLE ใน src/mocks/handlers/proposals.ts)
 * ไม่ใส่ productName / onOrder / forecastDaily เพราะเซิร์ฟเวอร์ไม่รองรับ: ถ้าให้กดได้ หัวคอลัมน์จะบอกว่าเรียงแล้วแต่ข้อมูลไม่เรียง
 * ไม่ใส่ status แม้เซิร์ฟเวอร์รองรับ: เซิร์ฟเวอร์เรียงตามรหัส (APPROVED < DRAFT < PENDING_APPROVAL < REJECTED)
 * ซึ่งไม่ตรงกับป้ายภาษาไทยที่ผู้ใช้เห็น และไม่ตรงกับลำดับของงานด้วย
 * `satisfies` → ถ้าพิมพ์ชื่อฟิลด์ผิดหรือ OrderProposal เปลี่ยนชื่อฟิลด์ TypeScript จะฟ้องที่บรรทัดนี้
 */
export const SORT_FIELDS = [
  'createdAt',
  'sku',
  'locationId',
  'onHand',
  'suggestedQty',
  'finalQty',
] as const satisfies readonly (keyof OrderProposal)[]
export type SortField = (typeof SORT_FIELDS)[number]

/** รูปแบบเดียวกับที่ API รับ (`sort=onHand:asc`) จึงส่งต่อได้ตรงๆ และอ่านใน URL ได้ */
const sortSchema = z.templateLiteral([z.enum(SORT_FIELDS), ':', z.enum(['asc', 'desc'])])
export type ProposalSort = z.output<typeof sortSchema> // 'createdAt:asc' | 'createdAt:desc' | 'sku:asc' | ...
export const DEFAULT_SORT: ProposalSort = 'createdAt:desc'

export function parseSort(sort: ProposalSort): { id: SortField; desc: boolean } {
  const [id, dir] = sort.split(':') as [SortField, 'asc' | 'desc']
  return { id, desc: dir === 'desc' }
}

/** id มาจาก table (เป็น string ธรรมดา) จึงต้องตรวจก่อน · ไม่ใช่คอลัมน์ที่เรียงได้ → null */
export function toSort(id: string, desc: boolean): ProposalSort | null {
  const parsed = sortSchema.safeParse(`${id}:${desc ? 'desc' : 'asc'}`)
  return parsed.success ? parsed.data : null
}

// .default() → ไม่ส่งมาก็ได้ (ทำให้ <Link search={{}}> ได้โดยไม่ต้องใส่ครบทุกค่า)
// .catch()   → ส่งมาผิดรูปก็ไม่ throw แต่ใช้ค่าเริ่มต้นแทน
export const proposalSearchSchema = z.object({
  page: z.number().int().min(1).default(1).catch(1),
  // Zod 4: z.literal รับหลายค่าได้ (เดิมต้องเขียน z.union ของ literal ทีละตัว)
  pageSize: z.literal(PAGE_SIZES).default(50).catch(50),
  search: z.string().trim().max(100).default('').catch(''),
  status: z.array(z.enum(PROPOSAL_STATUSES)).default([]).catch([]),
  locationId: z.string().default('').catch(''),
  // ?sort=nope:asc หรือ ?sort=productName:asc (เซิร์ฟเวอร์เรียงไม่ได้) → ใช้ค่าเริ่มต้น
  sort: sortSchema.default(DEFAULT_SORT).catch(DEFAULT_SORT),
})

export type ProposalSearch = z.output<typeof proposalSearchSchema>

/** ค่าเหล่านี้ไม่ต้องโชว์ใน URL (ใช้กับ stripSearchParams) ให้ URL สั้นและอ่านง่าย */
export const DEFAULT_PROPOSAL_SEARCH: ProposalSearch = proposalSearchSchema.parse({})

/** แปลงจาก URL ไปเป็นฟิลเตอร์ของ API · ตัดค่าว่างทิ้ง เพื่อให้ query key เหมือนกันไม่ว่าจะว่างแบบไหน */
export function toProposalFilters(s: ProposalSearch): ProposalFilters {
  return {
    page: s.page,
    pageSize: s.pageSize,
    ...(s.search && { search: s.search }),
    ...(s.status.length > 0 && { status: [...s.status].sort() }),
    ...(s.locationId && { locationId: s.locationId }),
    // ส่งเสมอ แม้เป็นค่าเริ่มต้น: หัวตารางแสดงลูกศรที่ "สร้างเมื่อ" จึงต้องไม่พึ่งค่าเริ่มต้นของเซิร์ฟเวอร์ที่อาจเปลี่ยนเองได้
    sort: s.sort,
  }
}

export const hasActiveFilters = (s: ProposalSearch) => Boolean(s.search || s.status.length || s.locationId)
