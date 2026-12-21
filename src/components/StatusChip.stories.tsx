import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { STATUS_LABEL, STATUS_TONE } from './statusLabel'
import { StatusChip } from './StatusChip'

const meta = { title: 'Design system/StatusChip', component: StatusChip } satisfies Meta<typeof StatusChip>
export default meta
type Story = StoryObj<typeof meta>

export const Pending: Story = { args: { label: 'รออนุมัติ', tone: 'pending' } }

/** ทุก tone · ข้อความกำกับเสมอ แยกได้โดยไม่ต้องเห็นสี */
export const AllTones: Story = {
  args: { label: '', tone: 'neutral' },
  render: () => (
    <Stack direction="row" spacing={1}>
      <StatusChip label="ปกติ (neutral)" tone="neutral" />
      <StatusChip label="ข้อมูล (info)" tone="info" />
      <StatusChip label="รอดำเนินการ (pending)" tone="pending" />
      <StatusChip label="สำเร็จ (success)" tone="success" />
      <StatusChip label="ผิดพลาด (danger)" tone="danger" />
    </Stack>
  ),
}

/** สถานะของใบเสนอทั้งหมด (map ใน statusLabel.ts) */
export const ProposalStatuses: Story = {
  args: { label: '', tone: 'neutral' },
  render: () => (
    <Stack direction="row" spacing={1}>
      {(Object.keys(STATUS_LABEL) as (keyof typeof STATUS_LABEL)[]).map((s) => (
        <StatusChip key={s} label={STATUS_LABEL[s]} tone={STATUS_TONE[s]} />
      ))}
    </Stack>
  ),
}
