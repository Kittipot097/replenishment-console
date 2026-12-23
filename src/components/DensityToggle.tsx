// ปุ่มเลือกความหนาแน่นของตาราง (สัปดาห์ 2 วัน 5) · ใช้ร่วมกันทุกตาราง อ่าน/เขียน store เดียวกัน
// เปลี่ยนที่หน้า Proposals แล้วไปหน้า Exceptions ก็เป็นแบบเดียวกัน และอยู่ข้าม refresh (persist)

import { ToggleButton, ToggleButtonGroup } from '@mui/material'
import { DENSITIES, DENSITY_LABEL, isDensity, useTablePrefs } from '../stores/tablePrefs'

export function DensityToggle() {
  // selector ทีละค่า: component นี้ render ใหม่เมื่อ density เปลี่ยนเท่านั้น
  // (setDensity เป็นฟังก์ชันที่สร้างครั้งเดียว reference ไม่เปลี่ยน)
  const density = useTablePrefs((s) => s.density)
  const setDensity = useTablePrefs((s) => s.setDensity)
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={density}
      aria-label="ความหนาแน่นของตาราง"
      // กดปุ่มที่เลือกอยู่แล้ว MUI ส่ง null มา (ยกเลิกการเลือก) → ไม่รับ ตารางต้องมีค่าเสมอ
      onChange={(_, value: unknown) => {
        if (isDensity(value)) setDensity(value)
      }}
    >
      {DENSITIES.map((d) => (
        <ToggleButton key={d} value={d} sx={{ px: 1.5, py: 0.25 }}>
          {DENSITY_LABEL[d]}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
