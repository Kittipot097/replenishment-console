// แถบตัวกรองกลาง (สัปดาห์ 4 วัน 4) · layout + ปุ่ม "ล้างตัวกรอง" · ตัวกรองแต่ละตัวยังเป็นของแต่ละหน้า (ส่งมาเป็น children)
//
// รวมพฤติกรรมที่เคยต่างกัน: Proposals ซ่อนปุ่มเมื่อไม่มีตัวกรอง · Exceptions แสดงแบบกดไม่ได้
// → แสดงเสมอ (layout ไม่กระโดดตอนเลือกตัวกรองตัวแรก) · กดไม่ได้เมื่อไม่มีอะไรให้ล้าง
// → บอกจำนวนบนปุ่ม: ตัวกรองบางตัวอยู่นอกจอหรือดูไม่ออกว่าเลือกไว้ (เช่น สาขาใน select) ผู้ใช้รู้ว่ามีกี่ตัวที่ยังมีผล

import { Button, Stack } from '@mui/material'
import type { ReactNode } from 'react'

interface Props {
  /** ชื่อของกลุ่มที่ screen reader อ่าน เช่น "ตัวกรองใบเสนอ" */
  label: string
  /** ตัวกรองที่มีผลอยู่กี่ตัว (นับตามมิติ: ค้นหา, สถานะ, สาขา…) */
  activeCount: number
  onReset: () => void
  children: ReactNode
}

export function FilterBar({ label, activeCount, onReset, children }: Props) {
  return (
    <Stack
      role="group"
      aria-label={label}
      direction="row"
      spacing={1.5}
      useFlexGap
      sx={{ flexWrap: 'wrap', alignItems: 'center' }}
    >
      {children}
      <Button size="small" onClick={onReset} disabled={activeCount === 0}>
        {activeCount === 0 ? 'ล้างตัวกรอง' : `ล้างตัวกรอง (${activeCount})`}
      </Button>
    </Stack>
  )
}
