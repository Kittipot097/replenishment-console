// Query key factory: รวม key ทั้งหมดไว้ที่เดียว
// ทำไมต้องมี:
//  1. key คือ "ที่อยู่" ของข้อมูลใน cache · ถ้าแต่ละไฟล์พิมพ์ key เอง จะพิมพ์ผิดหรือไม่ตรงกันได้ง่าย
//     (สัปดาห์ 4 วัน 3 bug ข้อ 1 คือ "query key ผิดทำให้ cache ปนกัน")
//  2. key เรียงเป็นลำดับชั้นจากกว้างไปแคบ ทำให้ invalidate ทีละกลุ่มได้ เพราะ TanStack Query จับคู่ key แบบ prefix
//
//   proposalKeys.all                → ['proposals']                       ทุกอย่างของ proposal
//   proposalKeys.lists()            → ['proposals', 'list']               ทุกหน้าและทุกฟิลเตอร์
//   proposalKeys.list({ page: 2 })  → ['proposals', 'list', { page: 2 }]  เฉพาะหน้า/ฟิลเตอร์นั้น
//   proposalKeys.detail('PRP-1')    → ['proposals', 'detail', 'PRP-1']
//
// เช่น approve แล้วต้องการให้ทุก list โหลดใหม่ แต่ไม่แตะ detail ของรายการอื่น:
//   queryClient.invalidateQueries({ queryKey: proposalKeys.lists() })

import type { ProposalStatus } from '../domain/types'

export interface ProposalFilters {
  page: number
  pageSize: number
  status?: ProposalStatus[]
  locationId?: string
  search?: string
  sort?: string
}

export const proposalKeys = {
  all: ['proposals'] as const,
  lists: () => [...proposalKeys.all, 'list'] as const,
  // ฟิลเตอร์ทั้ง object อยู่ใน key → ฟิลเตอร์เปลี่ยน = key เปลี่ยน = เป็นอีก query หนึ่ง
  // TanStack Query hash object แบบไม่สนลำดับ key ข้างใน จึงได้ cache เดียวกันไม่ว่าจะเรียงฟิลด์อย่างไร
  list: (filters: ProposalFilters) => [...proposalKeys.lists(), filters] as const,
  details: () => [...proposalKeys.all, 'detail'] as const,
  detail: (id: string) => [...proposalKeys.details(), id] as const,
}

/**
 * mutation key ของคำสั่งที่เปลี่ยน proposal (แยกจาก query key: อยู่คนละ cache กัน ชื่อซ้ำกันได้)
 * ทุกคำสั่งอยู่ใต้ prefix เดียวกัน → isMutating({ mutationKey: proposalMutationKeys.all }) นับได้ทุกชนิดพร้อมกัน
 * ใช้ตัดสินว่า "คำสั่งสุดท้ายเสร็จแล้วหรือยัง" ก่อนโหลด list ใหม่ (ดู invalidateAfterLastWrite)
 */
export const proposalMutationKeys = {
  all: [...proposalKeys.all, 'write'] as const,
  decide: () => [...proposalMutationKeys.all, 'decide'] as const,
  bulkApprove: () => [...proposalMutationKeys.all, 'bulk-approve'] as const,
}

/**
 * exception (สัปดาห์ 2 วัน 3) · หน้า "All exceptions" โหลดทั้ง 50,000 แถวครั้งเดียวแล้วกรอง/เรียงฝั่ง client
 * ตัวกรองจึง "ไม่อยู่ใน key": เปลี่ยนตัวกรองแล้วต้องไม่ยิง request ใหม่ (ต่างจาก proposalKeys.list ที่ตัวกรองคือส่วนหนึ่งของ key)
 */
export const exceptionKeys = {
  all: ['exceptions'] as const,
  everything: () => [...exceptionKeys.all, 'everything'] as const,
}

/** parameter (สัปดาห์ 2 วัน 4) · หนึ่งรายการต่อคู่ SKU × สาขา */
export const parameterKeys = {
  all: ['parameters'] as const,
  lists: () => [...parameterKeys.all, 'list'] as const,
  list: (filters: { missing: boolean; pageSize: number }) => [...parameterKeys.lists(), filters] as const,
  details: () => [...parameterKeys.all, 'detail'] as const,
  detail: (sku: string, locationId: string) => [...parameterKeys.details(), sku, locationId] as const,
}

/**
 * dashboard (สัปดาห์ 3 วัน 3)
 * forecast ขอ "รายวัน" เสมอ แล้วรวมเป็นรายสัปดาห์ในเครื่อง (features/dashboard/chartData.ts)
 * → granularity ไม่อยู่ใน key: สลับรายวัน/รายสัปดาห์แล้วไม่ยิง request ใหม่
 */
export const dashboardKeys = {
  all: ['dashboard'] as const,
  summary: () => [...dashboardKeys.all, 'summary'] as const,
  forecast: (sku: string, locationId: string) => [...dashboardKeys.all, 'forecast', { sku, locationId }] as const,
}
