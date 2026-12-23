import { StatusChip } from '../../components/StatusChip'
import { STATUS_LABEL, STATUS_TONE } from '../../components/statusLabel'
import type { ProposalStatus } from '../../domain/types'

export function ProposalStatusChip({ status }: { status: ProposalStatus }) {
  return <StatusChip label={STATUS_LABEL[status]} tone={STATUS_TONE[status]} />
}
