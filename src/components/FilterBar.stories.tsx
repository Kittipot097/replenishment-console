import { ToggleButton, ToggleButtonGroup } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { fn } from 'storybook/test'
import { FilterBar } from './FilterBar'
import { SearchBox } from './SearchBox'

const meta = {
  title: 'Design system/FilterBar',
  component: FilterBar,
  args: { label: 'ตัวกรองตัวอย่าง', onReset: fn(), activeCount: 0, children: null },
} satisfies Meta<typeof FilterBar>
export default meta
type Story = StoryObj<typeof meta>

const STATUSES = ['ร่าง', 'รออนุมัติ', 'อนุมัติแล้ว'] as const

function Demo({ initialSearch = '', initialStatus = [] as string[] }) {
  const [search, setSearch] = useState(initialSearch)
  const [status, setStatus] = useState<string[]>(initialStatus)
  const activeCount = [search, status.length].filter(Boolean).length
  return (
    <FilterBar
      label="ตัวกรองตัวอย่าง"
      activeCount={activeCount}
      onReset={() => {
        setSearch('')
        setStatus([])
      }}
    >
      <SearchBox label="ค้นหา SKU" value={search} onCommit={(v) => setSearch(v)} />
      <ToggleButtonGroup
        size="small"
        value={status}
        onChange={(_, v: string[]) => setStatus(v)}
        aria-label="กรองตามสถานะ"
      >
        {STATUSES.map((s) => (
          <ToggleButton key={s} value={s}>
            {s}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </FilterBar>
  )
}

/** ยังไม่กรอง: ปุ่มล้างอยู่ที่เดิมแต่กดไม่ได้ (layout ไม่กระโดดตอนเลือกตัวกรองตัวแรก) */
export const NoFilters: Story = { render: () => <Demo /> }

/** กรองอยู่ 2 ตัว: ปุ่มบอกจำนวน */
export const TwoActive: Story = { render: () => <Demo initialSearch="SKU-0001" initialStatus={['รออนุมัติ']} /> }
