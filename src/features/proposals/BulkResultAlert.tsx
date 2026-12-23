// ผลของ "อนุมัติที่เลือก" (สัปดาห์ 2 วัน 2)
// สำเร็จบางส่วนเป็นเรื่องปกติของ endpoint นี้ → ต้องบอก 3 อย่าง: สำเร็จกี่รายการ · รายการไหนไม่สำเร็จเพราะอะไร · ทำอะไรต่อได้
// ไม่ปิดเอง (เหมือน DecisionFailureSnackbar): รายการที่ล้มอาจยาว คนอ่านช้าหรือใช้ screen reader ต้องอ่านจบได้

import { Alert, AlertTitle, Button } from '@mui/material'
import type { BulkApproveResult } from '../../api/proposals'
import { ErrorState } from '../../components/ErrorState'
import type { BulkOutcome } from './useBulkApprove'

/** ข้อความของเซิร์ฟเวอร์บางอันเป็นภาษาเครื่อง ("สถานะตอนนี้คือ APPROVED") → แปลงตาม code ที่รู้จัก นอกนั้นใช้ข้อความเดิม */
const REASON: Record<string, string> = {
  LOCKED: 'ถูกล็อกโดยระบบจัดซื้อ',
  INVALID_TRANSITION: 'สถานะเปลี่ยนไปแล้ว (อาจมีคนดำเนินการก่อน)',
  NOT_FOUND: 'ไม่พบรายการ',
}
const reasonOf = (f: BulkApproveResult['failed'][number]) => REASON[f.error.code] ?? f.error.message

interface Props {
  outcome: BulkOutcome | null
  onRetry: (ids: string[]) => void
  onClose: () => void
}

export function BulkResultAlert({ outcome, onRetry, onClose }: Props) {
  if (!outcome) return null

  // ทั้ง request ล้ม: ไม่รู้ว่าแถวไหนสำเร็จ → ลองใหม่ด้วยชุดเดิมทั้งชุด (แถวที่สำเร็จไปแล้วจะกลับมาเป็น INVALID_TRANSITION ไม่อนุมัติซ้ำ)
  if (outcome.kind === 'error') {
    return (
      <ErrorState
        error={outcome.error}
        title={`อนุมัติ ${outcome.ids.length.toLocaleString()} รายการไม่สำเร็จ`}
        onRetry={() => onRetry(outcome.ids)}
        onClose={onClose}
      >
        ยังเลือกรายการเดิมไว้ ไม่มีรายการใดเปลี่ยนสถานะ
      </ErrorState>
    )
  }

  const { succeeded, failed } = outcome.result
  const close = (
    <Button color="inherit" size="small" onClick={onClose}>
      ปิด
    </Button>
  )

  if (failed.length === 0) {
    // สำเร็จทั้งหมด: role="status" (สุภาพ ไม่ขัดจังหวะ screen reader) ไม่ใช่ role="alert"
    return (
      <Alert severity="success" role="status" action={close}>
        อนุมัติแล้ว {succeeded.length.toLocaleString()} รายการ
      </Alert>
    )
  }

  return (
    <Alert severity={succeeded.length > 0 ? 'warning' : 'error'} role="alert" action={close}>
      <AlertTitle>
        อนุมัติแล้ว {succeeded.length.toLocaleString()} จาก {outcome.ids.length.toLocaleString()} รายการ · ไม่สำเร็จ{' '}
        {failed.length.toLocaleString()} รายการ
      </AlertTitle>
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {failed.map((f) => (
          <li key={f.id}>
            {f.id}: {reasonOf(f)}
          </li>
        ))}
      </ul>
    </Alert>
  )
}
