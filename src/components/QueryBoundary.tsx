// Error Boundary สำหรับส่วนที่โหลดข้อมูลด้วย useQuery({ throwOnError })
//
// ทำไมต้องมี QueryErrorResetBoundary คู่กันด้วย:
//   query ที่ throw ไปให้ boundary แล้ว ยังมีสถานะ error ค้างอยู่ใน cache
//   ตอนกด "ลองใหม่" แล้ว component ถูก mount ใหม่ Query จะ "ไม่" ยิงใหม่เอง (กันไม่ให้วน mount → ล้ม → throw)
//   แล้ว throw error เดิมกลับมาทันที ปุ่มลองใหม่จึงดูเหมือนไม่ทำอะไร
//   reset() ของ QueryErrorResetBoundary คือการบอก Query ว่า "ผู้ใช้ขอลองใหม่แล้ว ยิงได้"
//   (อ่านได้ใน node_modules/@tanstack/react-query/build/modern/errorBoundaryUtils.js)

import { QueryErrorResetBoundary } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ErrorBoundary } from './ErrorBoundary'
import { ErrorState } from './ErrorState'

interface Props {
  children: ReactNode
  /** ค่าเปลี่ยน → ล้าง error และลองโหลดใหม่เอง เช่น ฟิลเตอร์ใน URL */
  resetKeys?: readonly unknown[]
}

export function QueryBoundary({ children, resetKeys }: Props) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          resetKeys={resetKeys}
          fallback={({ error, reset: retry }) => <ErrorState error={error} onRetry={retry} />}
        >
          {children}
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}
