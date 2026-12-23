import type { ProposalStatus } from '../domain/types'
import type { Tone } from '../theme'

/** ชื่อสถานะที่ผู้ใช้เห็น · ใช้ที่เดียวทั้งแอป (chip, ข้อความแจ้งเตือน, ปุ่มกรอง) */
export const STATUS_LABEL: Record<ProposalStatus, string> = {
  DRAFT: 'ร่าง',
  PENDING_APPROVAL: 'รออนุมัติ',
  APPROVED: 'อนุมัติแล้ว',
  REJECTED: 'ถูกปฏิเสธ',
}

/** สถานะของใบเสนอ → tone ของ design system (ไม่ใช่ชื่อสีของ MUI) · สัปดาห์ 4 วัน 4 */
export const STATUS_TONE: Record<ProposalStatus, Tone> = {
  DRAFT: 'neutral',
  PENDING_APPROVAL: 'pending',
  APPROVED: 'success',
  REJECTED: 'danger',
}
