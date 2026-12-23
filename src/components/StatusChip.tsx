// ชิปสถานะกลาง (สัปดาห์ 4 วัน 4) · ไม่รู้จักใบเสนอหรือ exception · รับแค่ข้อความกับ tone
// เดิมรับ ProposalStatus ตรงๆ ใช้กับอย่างอื่นไม่ได้ → ตัวที่ผูกกับใบเสนออยู่ที่ features/proposals/ProposalStatusChip.tsx
//
// ข้อความกำกับเสมอ ไม่สื่อด้วยสีอย่างเดียว (คนตาบอดสีแยกได้ · ตัวอย่างใน Storybook ครบทุก tone)

import { Chip } from '@mui/material'
import { TONE_COLOR, type Tone } from '../theme'

export function StatusChip({ label, tone }: { label: string; tone: Tone }) {
  return <Chip size="small" label={label} color={TONE_COLOR[tone]} variant="outlined" />
}
