import { Chip, type ChipProps } from '@mui/material'
import type { ProposalStatus } from '../domain/types'

const STATUS: Record<ProposalStatus, { label: string; color: ChipProps['color'] }> = {
  DRAFT: { label: 'ร่าง', color: 'default' },
  PENDING_APPROVAL: { label: 'รออนุมัติ', color: 'warning' },
  APPROVED: { label: 'อนุมัติแล้ว', color: 'success' },
  REJECTED: { label: 'ถูกปฏิเสธ', color: 'error' },
}

export function StatusChip({ status }: { status: ProposalStatus }) {
  const s = STATUS[status]
  // ใช้ข้อความกำกับเสมอ ไม่สื่อด้วยสีอย่างเดียว (คนตาบอดสีแยกได้)
  return <Chip size="small" label={s.label} color={s.color} variant="outlined" />
}
