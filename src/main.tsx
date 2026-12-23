import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { RouterProvider } from '@tanstack/react-router'
import { AppProviders } from './AppProviders.tsx'
import { createQueryClient } from './api/queryClient.ts'
import { createAppRouter } from './router.tsx'

// สร้างครั้งเดียวต่อการเปิดแอป · cache ทั้งหมดอยู่ใน object นี้
const queryClient = createQueryClient()
const router = createAppRouter({ queryClient })

async function enableMocking() {
  // dynamic import ทำให้โค้ด mock แยกเป็น chunk ของตัวเอง ไม่ปนกับโค้ดแอป
  // VITE_ENABLE_MOCKS=true ใช้ตอน build ไป preview deploy ที่ยังไม่มี backend จริง
  if (!import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS !== 'true') return
  const { worker } = await import('./mocks/browser')
  await worker.start({ onUnhandledFrame: 'bypass' })
}

enableMocking().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppProviders queryClient={queryClient}>
        <RouterProvider router={router} />
      </AppProviders>
    </StrictMode>,
  )
})
