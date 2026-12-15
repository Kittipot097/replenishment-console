// search params ของหน้า /proposals คือ "สัญญา" ของ URL
// URL เป็นข้อมูลที่ผู้ใช้พิมพ์ แก้ หรือส่งต่อกันได้ จึงต้องตรวจทุกครั้ง: ค่าที่ผิดต้องตกกลับเป็นค่าเริ่มต้น หน้าจอห้ามพัง
// เช่น ?page=-5&pageSize=7&status=["NOPE"] → page 1, pageSize 50, status []

import { z } from 'zod'
import type { ProposalFilters } from '../../api/queryKeys'

export const PAGE_SIZES = [25, 50, 100] as const
export const PROPOSAL_STATUSES = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'] as const

// .default() → ไม่ส่งมาก็ได้ (ทำให้ <Link search={{}}> ได้โดยไม่ต้องใส่ครบทุกค่า)
// .catch()   → ส่งมาผิดรูปก็ไม่ throw แต่ใช้ค่าเริ่มต้นแทน
export const proposalSearchSchema = z.object({
  page: z.number().int().min(1).default(1).catch(1),
  // Zod 4: z.literal รับหลายค่าได้ (เดิมต้องเขียน z.union ของ literal ทีละตัว)
  pageSize: z.literal(PAGE_SIZES).default(50).catch(50),
  search: z.string().trim().max(100).default('').catch(''),
  status: z.array(z.enum(PROPOSAL_STATUSES)).default([]).catch([]),
  locationId: z.string().default('').catch(''),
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
  }
}

export const hasActiveFilters = (s: ProposalSearch) => Boolean(s.search || s.status.length || s.locationId)
