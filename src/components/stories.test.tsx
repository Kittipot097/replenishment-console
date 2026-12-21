// ทุก story ของ design system render ได้ ไม่มี violation ของ axe และแสดงสิ่งที่ story นั้นบอกว่าแสดง (สัปดาห์ 4 วัน 4)
//
// portable stories: ใช้ story ตัวเดียวกับใน Storybook มา render ใน Vitest (jsdom) พร้อม decorator ของ .storybook/preview
// → แก้ component แล้ว story พังรู้ใน `pnpm test` ไม่ต้องรอใครเปิด Storybook · และไม่ต้องดาวน์โหลดเบราว์เซอร์ใน CI
// สีตรวจไม่ได้ใน jsdom (axe ปิด color-contrast) · Storybook ในเบราว์เซอร์ตรวจสีในแท็บ Accessibility

import { composeStories, setProjectAnnotations } from '@storybook/react-vite'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it } from 'vitest'
import preview from '../../.storybook/preview'
import { axeViolations } from '../test/axe'
import * as DataTableStories from './DataTable.stories'
import * as EmptyStateStories from './EmptyState.stories'
import * as ErrorStateStories from './ErrorState.stories'
import * as FilterBarStories from './FilterBar.stories'
import * as StatusChipStories from './StatusChip.stories'

beforeAll(() => {
  setProjectAnnotations(preview)
})

const ALL = {
  DataTable: composeStories(DataTableStories),
  EmptyState: composeStories(EmptyStateStories),
  ErrorState: composeStories(ErrorStateStories),
  FilterBar: composeStories(FilterBarStories),
  StatusChip: composeStories(StatusChipStories),
}

describe.each(Object.entries(ALL))('%s', (_name, stories) => {
  it.each(Object.entries(stories))('%s: render ได้ และ axe ไม่มี violation', async (_story, Story) => {
    const { container } = render(<Story />)
    expect(container).not.toBeEmptyDOMElement()
    expect(await axeViolations(container)).toEqual([])
  })
})

// สถานะทั้ง 4 ของ DataTable (เกณฑ์ผ่านสัปดาห์ 4) · ตรวจว่าแต่ละ story แสดงสิ่งที่ชื่อบอกจริง
describe('DataTable: 4 สถานะ', () => {
  const { Success, Loading, Empty, Error, RefreshFailed } = ALL.DataTable

  it('success: ทุกแถวและทุกคอลัมน์ · null แสดงเป็นข้อความ ไม่ใช่ 0', () => {
    render(<Success />)
    const table = screen.getByRole('table', { name: 'ใบเสนอตัวอย่าง' })
    expect(within(table).getAllByRole('row')).toHaveLength(4)
    expect(within(table).getByText('ยังไม่ได้นับ')).toBeInTheDocument()
  })

  it('loading: หัวตารางอยู่ · ไม่มีข้อมูล · บอก screen reader ว่ากำลังโหลด', () => {
    render(<Loading />)
    const table = screen.getByRole('table', { name: 'ใบเสนอตัวอย่าง' })
    expect(table).toHaveAttribute('aria-busy', 'true')
    expect(within(table).getAllByRole('columnheader')).toHaveLength(5)
    expect(within(table).queryByText('PRP-000101')).not.toBeInTheDocument()
  })

  it('empty: ไม่มีตาราง · บอกเหตุผลผ่าน role=status พร้อมทางออก', () => {
    render(<Empty />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('ไม่พบรายการที่ตรงกับตัวกรอง')
    expect(screen.getByRole('button', { name: 'ล้างตัวกรอง' })).toBeInTheDocument()
  })

  it('error: ไม่มีตารางว่าง · บอกว่าเกิดอะไรขึ้น ลองใหม่ได้ มีรหัสอ้างอิง', () => {
    render(<Error />)
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('ระบบขัดข้องชั่วคราว')
    expect(alert).toHaveTextContent('req_b2c4')
    expect(within(alert).getByRole('button', { name: 'ลองใหม่' })).toBeInTheDocument()
  })

  it('รีเฟรชไม่ได้: ข้อมูลเก่ายังอยู่ + แถบเตือน', () => {
    render(<RefreshFailed />)
    expect(screen.getByRole('alert')).toHaveTextContent('ข้อมูลอาจไม่ใช่ล่าสุด')
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4)
  })
})

describe('FilterBar', () => {
  it('ไม่มีตัวกรอง: ปุ่มล้างอยู่แต่กดไม่ได้ · กรองอยู่ 2 ตัว: บอกจำนวน', () => {
    const { unmount } = render(<ALL.FilterBar.NoFilters />)
    expect(screen.getByRole('button', { name: 'ล้างตัวกรอง' })).toBeDisabled()
    unmount()
    render(<ALL.FilterBar.TwoActive />)
    expect(screen.getByRole('button', { name: 'ล้างตัวกรอง (2)' })).toBeEnabled()
  })
})

describe('ErrorState', () => {
  it('ปุ่มคัดลอกรหัสอ้างอิง: ชื่อขึ้นต้นด้วยคำที่เห็นบนจอ ทั้งก่อนและหลังกด (WCAG 2.5.3)', async () => {
    const user = userEvent.setup() // มี clipboard จำลองให้ (jsdom ไม่มี navigator.clipboard)
    render(<ALL.ErrorState.ServerError />)
    const button = screen.getByRole('button', { name: 'คัดลอก รหัสอ้างอิง req_7f3a9c' })
    expect(button).toHaveTextContent('คัดลอก')
    await user.click(button)
    expect(screen.getByRole('button', { name: 'คัดลอกแล้ว รหัสอ้างอิง req_7f3a9c' })).toHaveTextContent('คัดลอกแล้ว')
  })

  it('403 และ 409 ไม่มีปุ่มลองใหม่ (ลองซ้ำก็ได้ผลเดิม) · 5xx / เน็ต / 429 มี', () => {
    const withRetry = ['ServerError', 'Network', 'RateLimited'] as const
    const without = ['Forbidden', 'Conflict'] as const
    for (const name of withRetry) {
      const Story = ALL.ErrorState[name]
      const { unmount } = render(<Story />)
      expect(screen.getByRole('button', { name: 'ลองใหม่' }), name).toBeInTheDocument()
      unmount()
    }
    for (const name of without) {
      const Story = ALL.ErrorState[name]
      const { unmount } = render(<Story />)
      expect(screen.queryByRole('button', { name: 'ลองใหม่' }), name).not.toBeInTheDocument()
      unmount()
    }
  })
})
