import type { ProposalStatus } from '../domain/types'

/** ชื่อสถานะที่ผู้ใช้เห็น · ใช้ที่เดียวทั้งแอป (chip, ข้อความแจ้งเตือน, ปุ่มกรอง) */
export const STATUS_LABEL: Record<ProposalStatus, string> = {
  DRAFT: 'ร่าง',
  PENDING_APPROVAL: 'รออนุมัติ',
  APPROVED: 'อนุมัติแล้ว',
  REJECTED: 'ถูกปฏิเสธ',
}
