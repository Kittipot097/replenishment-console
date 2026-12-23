// theme กลางของแอป (สัปดาห์ 4 วัน 4: ย้ายจาก AppProviders.tsx) · แอปและ Storybook ใช้ตัวเดียวกัน
// เปลี่ยนค่าใดในนี้ = เปลี่ยนทุกหน้า · ภาพ snapshot ของ dashboard (e2e/visual.e2e.ts) จะล้ม → ดูภาพแล้ว pnpm e2e:update

import { createTheme } from '@mui/material'

/**
 * ความหมายของสถานะ → สีของ MUI · component ใช้ tone ไม่ใช้ชื่อสีตรงๆ
 * เปลี่ยนสีของ "รอดำเนินการ" ทั้งแอปได้ที่เดียว และหน้าใหม่ไม่ต้องเดาว่าสถานะแบบนี้ใช้สีอะไร
 */
export const TONE_COLOR = {
  neutral: 'default',
  info: 'info',
  pending: 'warning',
  success: 'success',
  danger: 'error',
} as const
export type Tone = keyof typeof TONE_COLOR

export const theme = createTheme({
  palette: {
    // สัปดาห์ 2 วัน 6 (axe ในเบราว์เซอร์): ค่าเริ่มต้น #1976d2 บนแถบเมนู #f5f5f5 = 4.22:1 (ต้อง 4.5)
    //   → #1565c0: 5.27 · ปุ่มทึบตัวอักษรขาว 5.75
    primary: { main: '#1565c0' },
    // MUI เลือกสีตัวอักษรบนพื้นสีให้ผ่าน 4.5 เอง (ค่าเริ่มต้น 3) · ชิปทึบ warning ได้ตัวอักษรดำ 6.75
    contrastThreshold: 4.5,
  },
  typography: {
    fontFamily: ['system-ui', '-apple-system', '"Segoe UI"', '"Noto Sans Thai"', 'sans-serif'].join(','),
  },
  components: {
    MuiButton: {
      // สัปดาห์ 4 วัน 4: ค่าเริ่มต้นของ MUI แปลงเป็นตัวพิมพ์ใหญ่ ("API PLAYGROUND") · อ่านยากกว่าและไม่ตรงกับที่เขียนไว้
      // ภาษาไทยไม่มีตัวพิมพ์ใหญ่ ปุ่มสองภาษาจึงดูไม่เข้ากัน · ชื่อที่ screen reader อ่านไม่เปลี่ยน (CSS ไม่แตะข้อความ)
      styleOverrides: { root: { textTransform: 'none' } },
    },
    MuiChip: {
      // สัปดาห์ 3 วัน 4 (axe ในเบราว์เซอร์): ชิป outlined ใช้สีหลักเป็นสีตัวอักษร · warning #ed6c02 บนขาว = 3.11
      // #b45309: ขาว 5.02 / แถบเทา 4.61 · ขอบคงสีส้ม (เส้นขอบต้องการแค่ 3:1)
      // info #0288d1 บนขาว = 3.86 (สัปดาห์ 4 วัน 4 · axe ใน Storybook เจอก่อนมีหน้าไหนใช้) → #036ba8: ขาว 5.72 / เทา 5.25
      variants: [
        { props: { variant: 'outlined', color: 'warning' }, style: { color: '#b45309' } },
        { props: { variant: 'outlined', color: 'info' }, style: { color: '#036ba8' } },
      ],
    },
    MuiTableCell: {
      // หัวตารางหนา: ตารางในแอปส่วนใหญ่ยาวเกินจอ หัวที่แยกจากเนื้อหาชัดช่วยให้รู้ว่าคอลัมน์ไหนคืออะไรตอนเลื่อน
      styleOverrides: { head: { fontWeight: 600 } },
    },
  },
})
