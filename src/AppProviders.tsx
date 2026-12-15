import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import type { ReactNode } from 'react'

const theme = createTheme({
  typography: {
    fontFamily: ['system-ui', '-apple-system', '"Segoe UI"', '"Noto Sans Thai"', 'sans-serif'].join(','),
  },
})

/**
 * รับ queryClient จากข้างนอก ไม่สร้างเองข้างใน
 * - แอปจริงสร้างครั้งเดียวใน main.tsx (ถ้าสร้างใน component, cache จะหายทุกครั้งที่ component ถูกสร้างใหม่)
 * - test สร้างใหม่ทุก test เพื่อไม่ให้ cache ของ test หนึ่งรั่วไปอีก test
 */
export function AppProviders({ queryClient, children }: { queryClient: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
      {/* Devtools ถูกตัดออกเองใน production build (ไลบรารีเช็ก NODE_ENV) */}
      <ReactQueryDevtools buttonPosition="bottom-right" />
    </QueryClientProvider>
  )
}
