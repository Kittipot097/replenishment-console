// ปุ่มที่ผู้ใช้ไม่มีสิทธิ์กด: ยังเห็น ยัง focus ได้ และบอกเหตุผล (สัปดาห์ 3 วัน 4)
//
// ทำไมไม่ใช้ `disabled`:
//   - <button disabled> หลุดจากลำดับ Tab → ผู้ใช้คีย์บอร์ด/screen reader ไม่เจอปุ่มเลย ไม่รู้ว่ามีการกระทำนี้อยู่
//     และไม่ได้ยินเหตุผล · คนที่ใช้เมาส์เห็นปุ่มเทาแต่ไม่รู้ว่าทำไม
//   - MUI ใส่ pointer-events: none ให้ปุ่ม disabled → tooltip ที่ห่อปุ่มไว้ไม่ทำงานด้วย
// aria-disabled="true" แทน: screen reader อ่านว่า "อนุมัติ, ปุ่ม, จางลง" แล้วอ่าน aria-describedby ต่อ (เหตุผล)
//
// แลกกับ: aria-disabled ไม่ได้หยุดอะไรเลย · ปุ่มยังรับ click / Enter / Space ตามปกติ ต้องกันใน onClick เอง
// (test "กด Enter ที่ปุ่มของ viewer → ไม่มี request" ใน ProposalDrawer.rbac.test.tsx คุมจุดนี้)
//
// เหตุผลแสดงเป็นข้อความบนจอ ไม่ใช่ tooltip: จอสัมผัสไม่มี hover และข้อความที่ต้องรอ hover ก่อนถึงจะเห็น คนส่วนใหญ่ไม่รู้ว่ามี
// ปุ่มหลายปุ่มมักมีเหตุผลเดียวกัน (อนุมัติ/ปฏิเสธ = approver ทั้งคู่) จึงให้คนเรียกวางข้อความเองแล้วส่ง id มา

import { Button, type ButtonProps } from '@mui/material'

interface Props extends Omit<ButtonProps, 'disabled'> {
  /** มีสิทธิ์ไหม (useCan) */
  allowed: boolean
  /** id ของข้อความเหตุผลที่แสดงอยู่บนจอ */
  reasonId: string
  /** disabled ด้วยเหตุอื่นที่ไม่ใช่สิทธิ์ เช่น กำลังบันทึก · ใช้ disabled ปกติได้ เพราะเป็นสภาวะชั่วคราว ไม่ต้องอธิบาย */
  busy?: boolean
}

// MUI ไม่เคยคิดว่าปุ่ม disabled จะได้ focus → style ของ Mui-disabled ล้าง box-shadow ที่เป็น focus ring ของปุ่ม contained
// และ ButtonBase ตั้ง outline: 0 ไว้ → focus อยู่ที่ปุ่มแต่มองไม่เห็นเลย (WCAG 2.4.7)
// axe ไม่ตรวจว่า focus มองเห็นไหม · เจอตอนกด Tab ในเบราว์เซอร์ แต่ jsdom อ่าน style ของ emotion ได้ → มี test แล้ว (notes วัน 4)
const FOCUS_RING = {
  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '2px' },
} as const

export function GuardedButton({ allowed, reasonId, busy = false, onClick, className, sx, ...props }: Props) {
  if (allowed) return <Button {...props} sx={sx} className={className} disabled={busy} onClick={onClick} />
  return (
    <Button
      {...props}
      aria-disabled="true"
      aria-describedby={reasonId}
      // หน้าตาเดียวกับปุ่ม disabled ของ MUI (สีจาง + ไม่ตอบสนองเมาส์) แต่ยังอยู่ในลำดับ Tab
      className={className ? `${className} Mui-disabled` : 'Mui-disabled'}
      sx={[FOCUS_RING, ...(Array.isArray(sx) ? sx : [sx])]}
      disableRipple
      onClick={(e) => e.preventDefault()}
    />
  )
}
