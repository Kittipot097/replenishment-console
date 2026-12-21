// สัปดาห์ 2 วัน 1: นิยามคอลัมน์ของตาราง Proposals ด้วย TanStack Table v9
// สัปดาห์ 2 วัน 2: คอลัมน์เลือกแถว · ความกว้างของแต่ละคอลัมน์ · คอลัมน์ไหนซ่อน/ปรับความกว้างได้
//
// แยกไว้นอก component เพราะ features และ columns ต้อง "คงที่" (reference เดิมทุก render)
// ถ้าสร้างใหม่ใน render ตารางจะคำนวณ row model ใหม่ทุกครั้ง และบางกรณีวน render ไม่จบ
// สิ่งที่เปลี่ยนตามผู้ใช้ (สิทธิ์ ปุ่ม แถวที่กำลังบันทึก) ส่งผ่าน `meta` ของตาราง ไม่ใช่สร้างคอลัมน์ใหม่

import { Button, Checkbox, CircularProgress, Link, Stack } from '@mui/material'
import {
  columnFilteringFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  metaHelper,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/react-table'
import { ProposalStatusChip } from './ProposalStatusChip'
import { canTransition } from '../../domain/replenishment'
import type { OrderProposal } from '../../domain/types'
import { preloadProposalDrawer } from './loadProposalDrawer'
import { useProposalWorkspace } from './proposalWorkspace'

/** ปุ่มของแต่ละแถว · null = ผู้ใช้ไม่มีสิทธิ์ทำอะไรเลย (ซ่อนคอลัมน์) */
export interface RowActions {
  canApprove: boolean
  canReject: boolean
  onApprove: (id: string) => void
  onReject: (id: string) => void
}

/** ข้อมูลที่ cell ต้องใช้แต่ไม่ได้อยู่ในแถว · อ่านใน cell ผ่าน `table.options.meta` */
export interface ProposalTableMeta {
  actions: RowActions | null
  pendingIds: ReadonlySet<string>
}

/** ข้อมูลประกอบคอลัมน์ที่ใช้ตอน render (ตารางไม่รู้จัก MUI จึงต้องบอกเองว่าคอลัมน์ไหนชิดขวา) */
export interface ProposalColumnMeta {
  align?: 'right'
}

/**
 * v9 ไม่รวมทุก feature ให้อัตโนมัติเหมือน v8: ลงทะเบียนเฉพาะที่ใช้ API และ state ของมัน
 * สังเกตว่า **ไม่มี** sortedRowModel / filteredRowModel / paginatedRowModel
 * → ตารางนี้ไม่มีความสามารถเรียง กรอง หรือตัดหน้าเองเลย ทำได้แค่ "ถือ state" แล้วส่งให้เราเอาไปยิง API
 * metaHelper = ช่องสำหรับ type เท่านั้น (ไม่มีผลตอน runtime) ทำให้ meta มี type เฉพาะตารางนี้ ไม่ต้อง declare module ทั้งแอป
 */
export const proposalTableFeatures = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
  // วัน 2: แต่ละ feature คือ state ชิ้นหนึ่ง + API ที่อ่าน/เขียน state นั้น ตารางยังไม่วาดอะไรให้เลย (headless)
  rowSelectionFeature, // state: { [rowId]: true }
  columnPinningFeature, // state: { start: [...ids], end: [...ids] } → เรียงลำดับคอลัมน์ + คำนวณระยะ sticky
  columnSizingFeature, // state: { [columnId]: px }
  columnResizingFeature, // state ชั่วคราวระหว่างลาก (ต้องมี columnSizingFeature ก่อน)
  tableMeta: metaHelper<ProposalTableMeta>(),
  columnMeta: metaHelper<ProposalColumnMeta>(),
})

const helper = createColumnHelper<typeof proposalTableFeatures, OrderProposal>()

const NUMBER = new Intl.NumberFormat('th-TH')
// ระบุเขตเวลาเอง: ไม่ให้วันที่ที่แสดงขึ้นกับเครื่องของผู้ใช้หรือเครื่อง CI (2025-01-01T20:00Z คือ 2 ม.ค. ที่กรุงเทพฯ)
const DATE = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' })

const right = { meta: { align: 'right' } } as const
// คลิกครั้งแรกที่ตัวเลขหรือวันที่ = มากไปน้อย (อยากเห็นค่าสูงสุด / ล่าสุดก่อน) · ตัวอักษร = A→Z
// ถ้าไม่ระบุ ตารางจะเดาจากค่าในแถวแรกๆ ที่โหลดมา ทำให้ทิศทางขึ้นกับข้อมูล (finalQty ที่เป็น null ทั้งหน้าก็เดาได้)
const descFirst = { sortDescFirst: true } as const

/**
 * ค่าเริ่มต้นของทุกคอลัมน์ (ส่งเป็น defaultColumn ของตาราง)
 * size เป็นตัวเลข px เสมอ (ไม่รับ '20%' หรือ 'auto') เพราะต้องเอาไปบวกกันหาตำแหน่งของคอลัมน์ที่ปักหมุด
 * min/max: กันลากจนคอลัมน์หาย หรือกว้างจนต้องเลื่อนหาคอลัมน์อื่น · ค่าที่จำไว้เกินช่วงนี้ getSize() บีบให้เอง
 */
export const defaultProposalColumn = { enableSorting: false, size: 110, minSize: 60, maxSize: 480 } as const

/** คอลัมน์ที่ปักหมุดไว้ซ้าย (ลำดับในนี้ = ลำดับบนจอ) */
export const PINNED_START = ['select', 'sku'] as const

/**
 * helper.columns([...]) เก็บ type ของแต่ละคอลัมน์ไว้แยกกัน:
 * accessor('onHand') → getValue() เป็น number · accessor('finalQty') → number | null
 * accessor('onHnad') (พิมพ์ผิด) → TypeScript ฟ้องทันที
 *
 * enableSorting: ปิดเป็นค่าเริ่มต้นที่ตาราง (defaultProposalColumn) แล้วเปิดเฉพาะคอลัมน์ใน SORT_FIELDS
 * test ใน ProposalsPage.table.test.tsx ตรวจว่าทุกคอลัมน์ที่กดเรียงได้ เซิร์ฟเวอร์เรียงให้จริง
 */
export const proposalColumns = helper.columns([
  // เลือกแถว: แสดงเฉพาะผู้ที่อนุมัติได้ (columnVisibility ใน ProposalTable) · เลือกได้เฉพาะแถวที่อนุมัติได้ (enableRowSelection)
  helper.display({
    id: 'select',
    // minSize ต้องใส่ด้วย: defaultColumn มี minSize 60 แล้ว getSize() บีบ 48 เป็น 60 ให้เงียบๆ (test ปักหมุดจับได้)
    size: 48,
    minSize: 48,
    enableHiding: false,
    enableResizing: false,
    header: ({ table }) => (
      <Checkbox
        size="small"
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected()}
        onChange={table.getToggleAllPageRowsSelectedHandler()}
        disabled={!table.getRowModel().rows.some((r) => r.getCanSelect())}
        slotProps={{ input: { 'aria-label': 'เลือกทุกแถวที่อนุมัติได้ในหน้านี้' } }}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        size="small"
        checked={row.getIsSelected()}
        // แถวที่อนุมัติไม่ได้: disabled (ไม่ใช่ซ่อน) ให้เห็นว่ามีช่องแต่เลือกไม่ได้ · ปุ่ม disabled ไม่อยู่ในลำดับ Tab
        disabled={!row.getCanSelect()}
        // ต้องใช้ handler ของตาราง ไม่ใช่ row.toggleSelected(e.target.checked):
        // handler อ่าน shiftKey จาก event แล้วเลือกเป็นช่วงจากแถวที่คลิกล่าสุด (React ส่ง click event ต้นทางมาใน nativeEvent)
        onChange={row.getToggleSelectedHandler()}
        slotProps={{ input: { 'aria-label': `เลือก ${row.original.id}` } }}
      />
    ),
  }),
  // ปักหมุดไว้ซ้าย (ProposalTable) จึงห้ามซ่อน ไม่อย่างนั้นเลื่อนแนวนอนแล้วไม่รู้ว่าแถวไหนเป็นสินค้าอะไร
  helper.accessor('sku', { header: 'SKU', enableSorting: true, enableHiding: false, size: 130 }),
  helper.accessor('id', {
    header: 'ID',
    size: 120,
    // เปิด drawer รายละเอียด · cell ไม่ใช่ component (เรียก hook ไม่ได้) แต่เรียก getState() ใน onClick ได้
    // ไม่ต้องส่ง callback ผ่าน meta หลายชั้น (หน้า → ตาราง → meta → cell) เพราะ store อยู่นอก React (วัน 5)
    cell: (info) => (
      <Link
        component="button"
        variant="body2"
        aria-haspopup="dialog"
        aria-label={`ดูรายละเอียด ${info.getValue()}`}
        onClick={() => useProposalWorkspace.getState().openDrawer(info.getValue())}
        // โค้ด drawer โหลดเมื่อจะใช้ (สัปดาห์ 3 วัน 2) · ชี้/แตะ/focus = กำลังจะคลิก → เริ่มโหลดเลย ครั้งที่สองขึ้นไปไม่ยิงซ้ำ
        onPointerEnter={preloadProposalDrawer}
        onFocus={preloadProposalDrawer}
      >
        {info.getValue()}
      </Link>
    ),
  }),
  helper.accessor('productName', { header: 'สินค้า', size: 220 }),
  helper.accessor('locationId', { header: 'สาขา', enableSorting: true, size: 100 }),
  helper.accessor('onHand', {
    header: 'คงเหลือ',
    ...descFirst,
    cell: (info) => NUMBER.format(info.getValue()),
    enableSorting: true,
    ...right,
  }),
  helper.accessor('onOrder', { header: 'กำลังมา', cell: (info) => NUMBER.format(info.getValue()), ...right }),
  helper.accessor('forecastDaily', {
    header: 'คาดการณ์/วัน',
    cell: (info) => NUMBER.format(info.getValue()),
    ...right,
  }),
  helper.accessor('suggestedQty', {
    header: 'ระบบแนะนำ',
    ...descFirst,
    cell: (info) => NUMBER.format(info.getValue()),
    enableSorting: true,
    ...right,
  }),
  helper.accessor('finalQty', {
    header: 'แก้เป็น',
    ...descFirst,
    // type เป็น number | null → TypeScript บังคับให้จัดการ null (ยังไม่แก้ ≠ แก้เป็น 0)
    cell: (info) => {
      const v = info.getValue()
      return v === null ? '—' : NUMBER.format(v)
    },
    enableSorting: true,
    ...right,
  }),
  helper.accessor('createdAt', {
    header: 'สร้างเมื่อ',
    size: 130,
    ...descFirst,
    cell: (info) => DATE.format(new Date(info.getValue())),
    enableSorting: true,
  }),
  helper.accessor('status', {
    header: 'สถานะ',
    size: 170,
    cell: ({ row, table }) => (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <ProposalStatusChip status={row.original.status} />
        {/* optimistic: สถานะที่เห็นยังไม่ได้รับการยืนยันจากเซิร์ฟเวอร์ ต้องบอกผู้ใช้ */}
        {table.options.meta?.pendingIds.has(row.original.id) && (
          <CircularProgress size={14} aria-label={`กำลังบันทึก ${row.original.id}`} />
        )}
      </Stack>
    ),
  }),
  // display column: ไม่มีข้อมูลของตัวเอง ใช้แสดงปุ่ม · ซ่อนด้วย columnVisibility เมื่อไม่มีสิทธิ์
  helper.display({
    id: 'actions',
    header: 'การดำเนินการ',
    size: 190,
    // แสดงตามสิทธิ์ ไม่ใช่ตามความชอบ → ผู้ใช้ซ่อนเองไม่ได้ · ปุ่มกว้างคงที่ ปรับความกว้างไม่มีประโยชน์
    enableHiding: false,
    enableResizing: false,
    cell: ({ row, table }) => {
      const meta = table.options.meta
      const actions = meta?.actions
      if (!actions) return null
      const p = row.original
      const pending = meta.pendingIds.has(p.id)
      return (
        <Stack direction="row" spacing={1}>
          {/* ใช้ state machine เดียวกับเซิร์ฟเวอร์ตัดสินว่าแสดงปุ่มไหน ไม่เขียนเงื่อนไขสถานะซ้ำ */}
          {actions.canApprove && canTransition(p.status, 'approve') && (
            <Button
              size="small"
              variant="outlined"
              color="success"
              disabled={pending}
              aria-label={`อนุมัติ ${p.id}`}
              onClick={() => actions.onApprove(p.id)}
            >
              อนุมัติ
            </Button>
          )}
          {actions.canReject && canTransition(p.status, 'reject') && (
            <Button
              size="small"
              color="error"
              disabled={pending}
              aria-label={`ปฏิเสธ ${p.id}`}
              onClick={() => actions.onReject(p.id)}
            >
              ปฏิเสธ
            </Button>
          )}
        </Stack>
      )
    },
  }),
])

/**
 * คอลัมน์ไหนผู้ใช้ซ่อน / ปรับความกว้างได้ (ใช้กรองค่าที่อ่านจาก localStorage ใน columnPrefs.ts)
 * id ของคอลัมน์ = id ที่ตั้งเอง หรือชื่อฟิลด์ของ accessor ('sku')
 */
type ColumnRuleFields = { id?: string; accessorKey?: string; enableHiding?: boolean; enableResizing?: boolean }
const defs = proposalColumns as readonly ColumnRuleFields[]
const idOf = (c: ColumnRuleFields) => c.id ?? c.accessorKey ?? ''
export const COLUMN_RULES = {
  hideable: defs.filter((c) => c.enableHiding !== false).map(idOf),
  resizable: defs.filter((c) => c.enableResizing !== false).map(idOf),
}
