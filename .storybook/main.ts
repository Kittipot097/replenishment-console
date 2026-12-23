// Storybook (สัปดาห์ 4 วัน 4) · ใช้ vite.config.ts ของแอป → alias, plugin, env เหมือนแอปจริง
import type { StorybookConfig } from '@storybook/react-vite'

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-a11y', '@storybook/addon-docs'],
  framework: '@storybook/react-vite',
  // ไม่ส่งข้อมูลการใช้งาน (telemetry) ออกนอกเครื่อง · ค่าเริ่มต้นของ Storybook เปิดไว้
  core: { disableTelemetry: true },
  // ข้อจำกัดที่รู้อยู่ (สัปดาห์ 4 วัน 4): Storybook อ่าน type ของ props ด้วย TypeScript API ของรุ่น 6 · โปรเจกต์ใช้ TS 7
  // → ไม่มีชนิดและคำอธิบายของ props ที่อ่านจาก type (แท็บ Controls ยังแสดงค่าที่อนุมานจาก args ของ story ได้)
  //   ทางแก้ของ Storybook คือติดตั้ง TS 6 คู่กับ TS 7
  // ซึ่งเปลี่ยนแพ็กเกจ `typescript` ของทั้งโปรเจกต์ → ยังไม่ทำ (notes วัน 4 ข้อ 4.3) · ลอง reactDocgen: 'react-docgen' แล้วไม่ช่วย
}

export default config
