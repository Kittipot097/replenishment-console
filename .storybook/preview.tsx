// ทุก story อยู่ใน theme เดียวกับแอป (src/theme.ts) · ไม่อย่างนั้นสีและตัวอักษรใน Storybook ไม่ตรงกับที่ผู้ใช้เห็น
// ไฟล์นี้ใช้ทั้งใน Storybook และใน test (setProjectAnnotations ใน stories.test.tsx) → decorator ชุดเดียวกัน
import { CssBaseline, ThemeProvider } from '@mui/material'
import type { Preview } from '@storybook/react-vite'
import '../src/index.css'
import { theme } from '../src/theme'

const preview: Preview = {
  decorators: [
    (Story) => (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Story />
      </ThemeProvider>
    ),
  ],
  parameters: {
    layout: 'padded',
    // addon-a11y: axe ในแท็บ Accessibility ของทุก story · 'error' = violation แสดงเป็นความผิดพลาด ไม่ใช่แค่ข้อมูล
    a11y: { test: 'error' },
  },
}

export default preview
