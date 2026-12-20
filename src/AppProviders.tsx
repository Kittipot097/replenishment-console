import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import type { ReactNode } from 'react'

// สัปดาห์ 2 วัน 6: แก้ตามผล axe ในเบราว์เซอร์จริง (color-contrast · jsdom ตรวจไม่ได้)
//   primary ค่าเริ่มต้น #1976d2 บนพื้นเทา: แถบเมนู #f5f5f5 = 4.22, แผงทดลอง #fafafa = 4.41 (เกณฑ์ข้อความปกติ 4.5:1)
//   → #1565c0 (blue 800 ของ MUI): 5.27 / 5.51 · ปุ่มทึบตัวอักษรขาว 5.75
//   contrastThreshold 4.5 (ค่าเริ่มต้น 3): MUI เลือกสีตัวอักษรบนพื้นสีให้ผ่าน 4.5 เอง
//   ชิป warning ขาวบน #ed6c02 = 3.11 → ได้ตัวอักษรดำ 6.75 (MUI แนะนำค่านี้ในหน้า accessibility ของ palette)
const theme = createTheme({
  palette: {
    primary: { main: '#1565c0' },
    contrastThreshold: 4.5,
  },
  typography: {
    fontFamily: ['system-ui', '-apple-system', '"Segoe UI"', '"Noto Sans Thai"', 'sans-serif'].join(','),
  },
  components: {
    MuiChip: {
      // สัปดาห์ 3 วัน 4 (axe ในเบราว์เซอร์): ชิป outlined ใช้สีหลักเป็นสีตัวอักษร · warning #ed6c02 บนขาว = 3.11 (ต้อง 4.5)
      // contrastThreshold ข้างบนช่วยแค่ชิปทึบ (เลือกสีตัวอักษรบนพื้นสี) · ชิป "รออนุมัติ" ในตารางตกเกณฑ์มาตั้งแต่สัปดาห์ 1
      // #b45309: ขาว 5.02 / แถบเทา #f5f5f5 4.61 · ขอบยังเป็นสีส้มเดิม (เส้นขอบต้องการแค่ 3:1 → 3.11 ผ่าน)
      // success #2e7d32 (5.13) กับ error #d32f2f (4.98) ผ่านอยู่แล้ว
      variants: [{ props: { variant: 'outlined', color: 'warning' }, style: { color: '#b45309' } }],
    },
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
