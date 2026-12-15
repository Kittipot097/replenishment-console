import type { QueryClient } from '@tanstack/react-query'
import { createRouter, type RouterHistory } from '@tanstack/react-router'
import { RouteError } from './components/RouteError'
// สร้างอัตโนมัติโดย @tanstack/router-plugin จากไฟล์ใน src/routes/ ห้ามแก้เอง (commit ไว้เพื่อให้ tsc ใน CI หาเจอ)
import { routeTree } from './routeTree.gen'

export interface RouterContext {
  queryClient: QueryClient
}

/** factory เพื่อให้ test สร้าง router ของตัวเองได้ (ใช้ memory history และ QueryClient ใหม่) */
export function createAppRouter({ queryClient, history }: { queryClient: QueryClient; history?: RouterHistory }) {
  return createRouter({
    routeTree,
    history,
    context: { queryClient },
    // hover หรือ focus ที่ลิงก์ → โหลดโค้ดของ route นั้นไว้ก่อน
    defaultPreload: 'intent',
    // ให้ TanStack Query เป็นคนจัดการ cache ของข้อมูล router ไม่ต้อง cache loader ซ้ำ
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    // error ที่ไม่มีใครดักไว้ในแต่ละ route (วันที่ 4) · error ของการโหลดข้อมูลถูกดักก่อนด้วย QueryBoundary
    defaultErrorComponent: RouteError,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
