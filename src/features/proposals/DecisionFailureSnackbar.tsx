// แจ้งเมื่ออนุมัติ / ปฏิเสธไม่สำเร็จ: บอก 3 อย่างที่ผู้ใช้ต้องรู้
//   1) อะไรไม่สำเร็จ (รายการไหน ทำอะไร)  2) ตอนนี้หน้าจอเป็นอย่างไร (ย้อนสถานะกลับแล้ว)  3) ทำอะไรต่อได้ (ลองใหม่ / รหัสอ้างอิง)
// ไม่ปิดเองอัตโนมัติ: ข้อความ error ที่หายไปเองก่อนอ่านจบ คนที่อ่านช้าหรือใช้ screen reader จะพลาด
// ล้มหลายแถว → รวมเป็นข้อความเดียว (ทดลองเปิด error 50% แล้วกด 8 แถว ล้ม 4 แถว ถ้าแสดงแค่แถวล่าสุด ผู้ใช้จะไม่รู้อีก 3 แถว)

import { Alert, AlertTitle, Button, Snackbar, Stack } from '@mui/material'
import { isApiError } from '../../api/client'
import type { Decision } from '../../api/proposals'
import { ErrorState } from '../../components/ErrorState'
import { describeError } from '../../components/describeError'
import { STATUS_LABEL } from '../../components/statusLabel'
import type { DecisionFailure } from './useProposalDecision'

const ACTION_LABEL: Record<Decision['action'], string> = { approve: 'อนุมัติ', reject: 'ปฏิเสธ' }

interface Props {
  failures: DecisionFailure[]
  onRetry: (d: Decision) => void
  onClose: () => void
}

export function DecisionFailureSnackbar({ failures, onRetry, onClose }: Props) {
  return (
    <Snackbar open={failures.length > 0} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
      {/* Snackbar ต้องมีลูกเสมอ (ใช้ ref ทำ transition) จึงใส่ div ว่างตอนปิด */}
      <div style={{ width: 'min(560px, calc(100vw - 32px))' }}>
        {failures.length === 1 && <SingleFailure failure={failures[0]} onRetry={onRetry} onClose={onClose} />}
        {failures.length > 1 && <ManyFailures failures={failures} onRetry={onRetry} onClose={onClose} />}
      </div>
    </Snackbar>
  )
}

function SingleFailure({ failure, onRetry, onClose }: { failure: DecisionFailure } & Omit<Props, 'failures'>) {
  return (
    <ErrorState
      error={failure.error}
      title={`${ACTION_LABEL[failure.decision.action]} ${failure.decision.id} ไม่สำเร็จ`}
      onRetry={() => onRetry(failure.decision)}
      onClose={onClose}
    >
      {failure.revertedTo && <span>สถานะกลับเป็น “{STATUS_LABEL[failure.revertedTo]}” แล้ว</span>}
    </ErrorState>
  )
}

function ManyFailures({ failures, onRetry, onClose }: Props) {
  const retryable = failures.filter((f) => describeError(f.error).retryable)
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Stack direction="row" spacing={0.5}>
          {retryable.length > 0 && (
            <Button
              color="inherit"
              size="small"
              sx={{ whiteSpace: 'nowrap' }}
              onClick={() => retryable.forEach((f) => onRetry(f.decision))}
            >
              ลองใหม่ ({retryable.length})
            </Button>
          )}
          <Button color="inherit" size="small" onClick={onClose}>
            ปิด
          </Button>
        </Stack>
      }
    >
      <AlertTitle>ไม่สำเร็จ {failures.length} รายการ · สถานะกลับเป็นเดิมแล้ว</AlertTitle>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {failures.map(({ decision, error }) => (
          <li key={decision.id}>
            {ACTION_LABEL[decision.action]} {decision.id}: {describeError(error).title}
            {isApiError(error) && error.requestId && <code style={{ marginLeft: 6 }}>{error.requestId}</code>}
          </li>
        ))}
      </ul>
    </Alert>
  )
}
