// สัปดาห์ 2 วัน 1: นิยามคอลัมน์ของตาราง Proposals ด้วย TanStack Table v9
//
// แยกไว้นอก component เพราะ features และ columns ต้อง "คงที่" (reference เดิมทุก render)
// ถ้าสร้างใหม่ใน render ตารางจะคำนวณ row model ใหม่ทุกครั้ง และบางกรณีวน render ไม่จบ
// สิ่งที่เปลี่ยนตามผู้ใช้ (สิทธิ์ ปุ่ม แถวที่กำลังบันทึก) ส่งผ่าน `meta` ของตาราง ไม่ใช่สร้างคอลัมน์ใหม่

import { Button, CircularProgress, Stack } from '@mui/material'
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  metaHelper,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
} from '@tanstack/react-table'
import { StatusChip } from '../../components/StatusChip'
import { canTransition } from '../../domain/replenishment'
import type { OrderProposal } from '../../domain/types'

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
 * helper.columns([...]) เก็บ type ของแต่ละคอลัมน์ไว้แยกกัน:
 * accessor('onHand') → getValue() เป็น number · accessor('finalQty') → number | null
 * accessor('onHnad') (พิมพ์ผิด) → TypeScript ฟ้องทันที
 *
 * enableSorting: ปิดเป็นค่าเริ่มต้นที่ตาราง (defaultColumn ใน ProposalsPage) แล้วเปิดเฉพาะคอลัมน์ใน SORT_FIELDS
 * test ใน ProposalsPage.table.test.tsx ตรวจว่าทุกคอลัมน์ที่กดเรียงได้ เซิร์ฟเวอร์เรียงให้จริง
 */
export const proposalColumns = helper.columns([
  helper.accessor('id', { header: 'ID' }),
  helper.accessor('sku', { header: 'SKU', enableSorting: true }),
  helper.accessor('productName', { header: 'สินค้า' }),
  helper.accessor('locationId', { header: 'สาขา', enableSorting: true }),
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
    ...descFirst,
    cell: (info) => DATE.format(new Date(info.getValue())),
    enableSorting: true,
  }),
  helper.accessor('status', {
    header: 'สถานะ',
    cell: ({ row, table }) => (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <StatusChip status={row.original.status} />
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
