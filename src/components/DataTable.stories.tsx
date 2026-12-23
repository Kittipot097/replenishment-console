import { Button } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { ApiError } from '../api/client'
import { DataTable, type DataColumn } from './DataTable'
import { StatusChip } from './StatusChip'

interface Row {
  id: string
  sku: string
  location: string
  onHand: number | null
  pending: boolean
}

const NUMBER = new Intl.NumberFormat('th-TH')
const columns: DataColumn<Row>[] = [
  { key: 'id', header: 'ID', cell: (r) => r.id },
  { key: 'sku', header: 'SKU', cell: (r) => r.sku },
  { key: 'location', header: 'สาขา', cell: (r) => r.location },
  // null ≠ 0 (สัปดาห์ 3 วัน 3 · bug-3 ในแล็บ debugging)
  {
    key: 'onHand',
    header: 'คงเหลือ',
    align: 'right',
    cell: (r) => (r.onHand === null ? 'ยังไม่ได้นับ' : NUMBER.format(r.onHand)),
  },
  {
    key: 'status',
    header: 'สถานะ',
    cell: (r) => <StatusChip label={r.pending ? 'รออนุมัติ' : 'อนุมัติแล้ว'} tone={r.pending ? 'pending' : 'success'} />,
  },
]
const rows: Row[] = [
  { id: 'PRP-000101', sku: 'SKU-000001', location: 'ST-001', onHand: 42, pending: true },
  { id: 'PRP-000102', sku: 'SKU-000001', location: 'ST-007', onHand: null, pending: true },
  { id: 'PRP-000103', sku: 'SKU-000002', location: 'DC-01', onHand: 1250, pending: false },
]

const meta = {
  title: 'Design system/DataTable',
  component: DataTable<Row>,
  args: { label: 'ใบเสนอตัวอย่าง', columns, rows, getRowKey: (r: Row) => r.id, onRetry: fn() },
} satisfies Meta<typeof DataTable<Row>>
export default meta
type Story = StoryObj<typeof meta>

/** มีข้อมูล */
export const Success: Story = {}

/** กำลังโหลดครั้งแรก: หัวตาราง + แถว skeleton (aria-busy) · ความสูงใกล้ของจริง หน้าไม่กระโดดตอนข้อมูลมา */
export const Loading: Story = { args: { rows: undefined, skeletonRows: 3 } }

/** ไม่มีแถว: บอกเหตุผลและทางออก */
export const Empty: Story = {
  args: { rows: [], emptyTitle: 'ไม่พบรายการที่ตรงกับตัวกรอง', emptyAction: <Button>ล้างตัวกรอง</Button> },
}

/** โหลดไม่ได้และไม่มีข้อมูลเก่า: ไม่แสดงตารางว่าง · บอกว่าเกิดอะไรขึ้น + ลองใหม่ */
export const Error: Story = {
  args: {
    rows: undefined,
    error: new ApiError(503, { code: 'UNAVAILABLE', message: 'down', requestId: 'req_b2c4' }, 'req_b2c4'),
  },
}

/** มีข้อมูลเก่าแต่รีเฟรชไม่ได้: ข้อมูลเก่ายังมีประโยชน์ แสดงต่อพร้อมแถบเตือน */
export const RefreshFailed: Story = {
  args: { error: new ApiError(503, { code: 'UNAVAILABLE', message: 'down', requestId: 'req_b2c5' }, 'req_b2c5') },
}
