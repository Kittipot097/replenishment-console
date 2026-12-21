import { Paper, Typography } from '@mui/material'
import type { ReactNode } from 'react'

/**
 * ไม่มีข้อมูลให้แสดง · บอกว่าทำไม และทำอะไรต่อได้ (children: ข้อความหรือปุ่ม เช่น "ล้างตัวกรอง")
 * role="status": มักโผล่หลังผู้ใช้กรอง/ค้นหา · screen reader อ่านให้โดยไม่ย้าย focus (สัปดาห์ 4 วัน 4)
 */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Paper variant="outlined" role="status" sx={{ p: 4, textAlign: 'center' }}>
      <Typography variant="subtitle1" component="p">
        {title}
      </Typography>
      {children && (
        <Typography variant="body2" color="text.secondary" component="div" sx={{ mt: 1 }}>
          {children}
        </Typography>
      )}
    </Paper>
  )
}
