import { Chip, type ChipProps } from '@mui/material'
import type { ProposalStatus } from '../domain/types'
import { STATUS_LABEL } from './statusLabel'

const COLOR: Record<ProposalStatus, ChipProps['color']> = {
  DRAFT: 'default',
  PENDING_APPROVAL: 'warning',
  APPROVED: 'success',
  REJECTED: 'error',
}

export function StatusChip({ status }: { status: ProposalStatus }) {
  // ใช้ข้อความกำกับเสมอ ไม่สื่อด้วยสีอย่างเดียว (คนตาบอดสีแยกได้)
  return <Chip size="small" label={STATUS_LABEL[status]} color={COLOR[status]} variant="outlined" />
}
