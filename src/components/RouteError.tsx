// ด่านสุดท้ายของแต่ละ route: error ที่หลุดมาถึงตรงนี้คือ error ที่ไม่มีใครดักไว้ (ส่วนใหญ่เป็นบั๊ก)
// router ห่อทุก route ด้วย error boundary ของมันเองอยู่แล้ว ไฟล์นี้แค่เปลี่ยนหน้าตาจาก "Something went wrong!"
// เป็นข้อความภาษาไทยแบบเดียวกับที่อื่นในแอป · เมนูด้านบน (root layout) ยังอยู่ ผู้ใช้จึงไปหน้าอื่นต่อได้
// boundary นี้ล้างตัวเองเมื่อเปลี่ยน URL ด้วย (router ใช้ match เป็น reset key)

import { Stack } from '@mui/material'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { ErrorState } from './ErrorState'

export function RouteError({ error, reset }: ErrorComponentProps) {
  return (
    <Stack spacing={2}>
      <ErrorState error={error} onRetry={reset} />
      {import.meta.env.DEV && error instanceof Error && (
        // ตอน dev แสดงรายละเอียดช่วยไล่บั๊ก · production ไม่แสดง (ผู้ใช้อ่านไม่เข้าใจ และอาจเผยข้อมูลภายใน)
        <pre style={{ fontSize: 12, whiteSpace: 'pre-wrap', margin: 0 }}>{error.stack ?? error.message}</pre>
      )}
    </Stack>
  )
}
