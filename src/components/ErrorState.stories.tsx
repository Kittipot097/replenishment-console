import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { ApiError, NetworkError } from '../api/client'
import { ErrorState } from './ErrorState'

const meta = {
  title: 'Design system/ErrorState',
  component: ErrorState,
  args: { onRetry: fn() },
} satisfies Meta<typeof ErrorState>
export default meta
type Story = StoryObj<typeof meta>

const api = (status: number, code: string, message: string, retryAfterMs: number | null = null) =>
  new ApiError(status, { code: code as never, message, requestId: 'req_7f3a9c' }, 'req_7f3a9c', retryAfterMs)

/** 5xx: ลองใหม่ได้ · มีรหัสอ้างอิงให้แจ้งทีม */
export const ServerError: Story = { args: { error: api(500, 'INTERNAL', 'boom') } }

/** ส่งไม่ถึงเซิร์ฟเวอร์ */
export const Network: Story = { args: { error: new NetworkError(new TypeError('Failed to fetch')) } }

/** 429: บอกว่าต้องรอนานแค่ไหน (จาก Retry-After) */
export const RateLimited: Story = { args: { error: api(429, 'RATE_LIMITED', 'เรียกถี่เกินไป', 2000) } }

/** 403: ลองใหม่ไม่ช่วย → ไม่มีปุ่มลองใหม่ */
export const Forbidden: Story = { args: { error: api(403, 'FORBIDDEN', 'บทบาท viewer ไม่มีสิทธิ์ proposal:approve') } }

/** 409: มีคนทำไปก่อน */
export const Conflict: Story = { args: { error: api(409, 'INVALID_TRANSITION', 'ทำ approve ไม่ได้') } }

/** แบบแถบเล็ก: ยังมีข้อมูลเก่าแสดงอยู่ แต่รีเฟรชไม่สำเร็จ */
export const CompactStale: Story = {
  args: { error: api(503, 'UNAVAILABLE', 'down'), compact: true, title: 'ข้อมูลอาจไม่ใช่ล่าสุด' },
}

/** หัวข้อเฉพาะงาน + ปุ่มปิด (ใช้ในข้อความแจ้งเตือนหลังกดอนุมัติ) */
export const WithContextAndClose: Story = {
  args: { error: api(500, 'INTERNAL', 'boom'), title: 'อนุมัติ PRP-000123 ไม่สำเร็จ', onClose: fn() },
}

/** บั๊กของเราเอง (ไม่ใช่ ApiError / NetworkError) */
export const Unexpected: Story = {
  args: { error: new TypeError("Cannot read properties of undefined (reading 'map')") },
}
