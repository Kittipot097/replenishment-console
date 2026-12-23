import { Button } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EmptyState } from './EmptyState'

const meta = { title: 'Design system/EmptyState', component: EmptyState } satisfies Meta<typeof EmptyState>
export default meta
type Story = StoryObj<typeof meta>

/** ไม่มีข้อมูลเลย: บอกเหตุผลว่าทำไม */
export const NoData: Story = { args: { title: 'ไม่มีใบเสนอสั่งของ', children: 'ระบบจะสร้างรายการใหม่ทุกคืน' } }

/** กรองแล้วไม่เจอ: บอกทางออก */
export const NoMatch: Story = {
  args: { title: 'ไม่พบรายการที่ตรงกับตัวกรอง', children: <Button>ล้างตัวกรอง</Button> },
}

/** หน้าเกินจำนวนที่มี (ลิงก์เก่า) */
export const PageOutOfRange: Story = {
  args: { title: 'หน้านี้ไม่มีข้อมูล', children: <Button>ไปหน้าแรก</Button> },
}
