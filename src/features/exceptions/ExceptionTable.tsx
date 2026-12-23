// สัปดาห์ 2 วัน 3: ตาราง exception 50,000 แถวที่วาดลง DOM เฉพาะแถวที่มองเห็น (TanStack Virtual)
//
// แบ่งงานกัน 2 ไลบรารี (ทั้งคู่ headless ไม่วาดอะไรเอง):
//   TanStack Table   → ข้อมูล 50,000 แถว ผ่านตัวกรองแล้วเหลือกี่แถว เรียงแบบไหน    (rows = table.getRowModel().rows)
//   TanStack Virtual → เลื่อนอยู่ตรงไหน ควรวาดแถวที่เท่าไรถึงเท่าไร แต่ละแถวอยู่ที่ y เท่าไร (getVirtualItems())
// ตัวเชื่อมคือ index: virtual item ที่ index 12,345 → rows[12345]
//
// วิธีวาด: ยังเป็น <table> จริง (screen reader อ่านเป็นตาราง คอลัมน์ตรงกันเองโดยไม่ต้องคำนวณ)
// แล้วใส่ "แถวเว้นที่" สูงเท่ากับแถวที่ไม่ได้วาด ไว้บนและล่าง เพื่อให้ scrollbar ยาวเท่ากับ 50,000 แถวจริง
//
//   ┌ thead (sticky) ────────────┐
//   │ tr เว้นที่ สูง = start ของแถวแรกที่วาด │  ← แถว 0 ถึง 1,229 ไม่อยู่ใน DOM
//   │ tr 1,230 … tr 1,262        │  ← ~16 แถวที่เห็น + overscan บนล่าง
//   │ tr เว้นที่ สูง = ที่เหลือ         │  ← แถว 1,263 ถึง 49,999 ไม่อยู่ใน DOM
//   └────────────────────────────┘
//
// อีกแบบที่ตัวอย่างของ TanStack ใช้: display: grid + ทุกแถว position: absolute + transform
// ไม่ใช้เพราะต้องกำหนดความกว้างทุกเซลล์เอง (ตารางจริงจัดคอลัมน์ให้) และเลิกเป็น layout ของตาราง

import { Box, Stack, TableCell, TableRow, TableSortLabel, Typography } from '@mui/material'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import {
  FlexRender,
  functionalUpdate,
  useTable,
  type ColumnFiltersState,
  type Row,
  type SortingState,
} from '@tanstack/react-table'
import { useVirtualizer, type Virtualizer } from '@tanstack/react-virtual'
import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import { DensityToggle } from '../../components/DensityToggle'
import type { ReplenishmentException } from '../../domain/types'
import { ROW_HEIGHTS, useTablePrefs } from '../../stores/tablePrefs'
import { defaultExceptionColumn, exceptionColumns, exceptionTableFeatures } from './exceptionColumns'
import { parseExceptionSort, toExceptionSort, type ExceptionSearch, type ExceptionSort } from './search'

/**
 * ความสูงของทุกแถว (px) · บังคับให้เท่ากันทุกแถว (ข้อความไม่ตัดบรรทัด ตัดด้วย … แทน)
 * จึงบอก virtualizer ได้ตรงๆ ไม่ต้องวัดแถวจริง (measureElement) · ถ้าค่านี้ไม่ตรงกับความสูงจริง
 * scrollbar จะยาวผิด และแถวกระโดดตอนเลื่อน (วัดใน notes วัน 3)
 * สัปดาห์ 2 วัน 5: ผู้ใช้เลือกความหนาแน่นได้ → ความสูงมาจาก store (ROW_HEIGHTS) · ค่านี้คือค่าเริ่มต้น (แน่น)
 */
export const ROW_HEIGHT = ROW_HEIGHTS.compact
/** วาดเกินจอบนล่างข้างละกี่แถว: เลื่อนเร็วแล้วไม่เห็นช่องว่างก่อนแถวใหม่โผล่ (มากไป = วาดเยอะเกินจำเป็นทุกเฟรม) */
export const OVERSCAN = 8
const VIEWPORT_HEIGHT = 600
export const SCROLL_ID = 'exceptions-table'

type ExceptionRow = Row<typeof exceptionTableFeatures, ReplenishmentException>

export interface ExceptionTableProps {
  rows: ReplenishmentException[]
  search: ExceptionSearch
  onSortChange: (sort: ExceptionSort) => void
}

export function ExceptionTable({ rows, search, onSortChange }: ExceptionTableProps) {
  const sorting = useMemo<SortingState>(() => [parseExceptionSort(search.sort)], [search.sort])
  const columnFilters = useMemo<ColumnFiltersState>(
    () =>
      [
        { id: 'severity', value: search.severity },
        { id: 'type', value: search.type },
        { id: 'status', value: search.status },
      ].filter((f) => f.value.length > 0), // ห้ามส่ง [] (= ไม่มีแถวผ่าน) ดู filterFn_oneOf
    [search.severity, search.type, search.status],
  )

  const table = useTable({
    features: exceptionTableFeatures,
    columns: exceptionColumns,
    data: rows, // อ้างอิงเดิมจาก cache ของ query → ตารางไม่คำนวณใหม่ถ้าข้อมูลไม่เปลี่ยน
    getRowId: (r) => r.id,
    defaultColumn: defaultExceptionColumn,
    state: { sorting, columnFilters, globalFilter: search.search },
    // ค้นเฉพาะ SKU และข้อความ (ค่าเริ่มต้นของตารางคือทุกคอลัมน์ที่เป็น string ซึ่งรวม id, วันที่ ISO ด้วย)
    globalFilterFn: 'includesString',
    getColumnCanGlobalFilter: (column) => column.id === 'sku' || column.id === 'message',
    enableMultiSort: false,
    enableSortingRemoval: false,
    onSortingChange: (updater) => {
      const next = functionalUpdate(updater, sorting)[0]
      const sort = next && toExceptionSort(next.id, next.desc)
      if (sort) onSortChange(sort)
    },
  })

  const visibleRows = table.getRowModel().rows
  const scrollRef = useRef<HTMLDivElement>(null)
  const rowHeight = ROW_HEIGHTS[useTablePrefs((s) => s.density)]
  const columns = table.getVisibleLeafColumns()

  // ต้องเรียกใน component เดียวกับกล่องที่เลื่อน (ไม่ใช่ใน VirtualRows ที่เป็นลูก):
  // React ผูก ref ของ element "หลัง" รัน layout effect ของ component ลูกข้างใน
  // virtualizer อ่าน scroll element ใน layout effect ตอน mount → ถ้าอยู่ในลูก ได้ null ทุกครั้ง แล้วไม่วาดแถวเลย
  // (เจอในเบราว์เซอร์: scrollbar ยาว 1.8 ล้าน px ถูกต้อง แต่ไม่มีแถวสักแถว · test ใน ExceptionsPage.test.tsx ตอนนี้จับได้)
  // lint เตือน incompatible-library: virtualizer เป็น object ที่เปลี่ยนค่าข้างในเอง React Compiler จึง memo component นี้ไม่ได้
  // โปรเจกต์นี้ยังไม่เปิด React Compiler (คำเตือนไม่มีผลตอนนี้) · ถ้าเปิดเมื่อไร compiler จะข้าม component นี้ให้เอง
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: visibleRows.length,
    getScrollElement: () => scrollRef.current,
    // โหมด render=all ต้องปิด: ไม่อย่างนั้น virtualizer ยังสั่ง render ตารางใหม่ทุกครั้งที่เลื่อน
    // (วัดแล้ว 7,497 แถว: 60 → 52fps) ตัวเลข "ก่อนทำ virtualization" จะแย่เกินจริงเพราะงานที่ไม่เกี่ยวกัน
    enabled: search.render === 'virtual',
    estimateSize: () => rowHeight,
    overscan: OVERSCAN,
    // key = id ของแถว ไม่ใช่ index: เรียงใหม่แล้ว React ย้าย <tr> เดิมแทนการเขียนทับเนื้อหาทุกแถว
    getItemKey: (index) => visibleRows[index]!.id,
    // หัวตาราง sticky บังแถวบนสุดไว้ 1 แถว · บอก virtualizer เพื่อให้ scrollToIndex ไม่เลื่อนแถวไปซ่อนใต้หัวตาราง
    scrollPaddingStart: rowHeight,
  })

  // เปลี่ยนความหนาแน่นระหว่างเลื่อนอยู่ที่แถว 10,000
  // 1) virtualizer จำขนาดของแถวไว้ และ estimateSize ไม่อยู่ใน deps ของ memo ใน virtual-core
  //    → ต้องสั่ง measure() ให้ล้างขนาดเก่า (ตอนนี้ไม่สั่งก็ยังถูก เพราะ getItemKey ด้านบนเป็นฟังก์ชันใหม่ทุก render
  //    ซึ่งบังเอิญทำให้คำนวณใหม่ทุกครั้ง · ใครแก้ให้ getItemKey คงที่แล้ว spacer จะยาวผิด ดู mutation ใน notes W2D5)
  // 2) scrollTop เป็น px: 10,000 × 36 = 360,000 px ในโหมดโปร่งคือแถว 6,923 → ผู้ใช้หลุดไปอีกที่
  //    → จำแถวบนสุดด้วยความสูงเดิม แล้วเลื่อนไปแถวเดิมด้วยความสูงใหม่
  // layout effect: ทำก่อนเบราว์เซอร์วาด ผู้ใช้ไม่เห็นเฟรมที่อยู่ผิดแถว
  // ไม่ชนกับ router (วัน 3): router คืนตำแหน่งเฉพาะตอนเปลี่ยน URL · เปลี่ยนความหนาแน่นไม่เปลี่ยน URL
  const prevRowHeight = useRef(rowHeight)
  useLayoutEffect(() => {
    const before = prevRowHeight.current
    if (before === rowHeight) return
    prevRowHeight.current = rowHeight
    virtualizer.measure()
    const el = scrollRef.current
    if (el) el.scrollTop = Math.round(el.scrollTop / before) * rowHeight
  }, [rowHeight, virtualizer])

  return (
    <>
      {/* role="status": เปลี่ยนตัวกรองแล้ว screen reader อ่านจำนวนใหม่ให้ (คนที่มองไม่เห็นตารางรู้ว่าตัวกรองได้ผล) */}
      <Stack direction="row" sx={{ px: 1.5, py: 1, alignItems: 'center' }}>
        <Typography role="status" variant="body2" color="text.secondary">
          {visibleRows.length === rows.length
            ? `ทั้งหมด ${rows.length.toLocaleString()} รายการ`
            : `แสดง ${visibleRows.length.toLocaleString()} จาก ${rows.length.toLocaleString()} รายการ`}
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <DensityToggle />
      </Stack>
      <TableContainer
        ref={scrollRef}
        // กล่องที่เลื่อนได้ต้องโฟกัสได้ ไม่อย่างนั้นคนใช้คีย์บอร์ดเลื่อนดูแถวไม่ได้เลย (axe: scrollable-region-focusable)
        tabIndex={0}
        // ตำแหน่งที่เลื่อนอยู่เป็นของ router (scroll restoration ใน router.tsx) ไม่ใช่ของ component นี้:
        //   เปลี่ยน URL (เรียง/กรอง) → กลับบนสุด · กด back → กลับไปแถวเดิมของ URL ก่อนหน้า
        // id คงที่: ถ้าไม่ใส่ router จำตำแหน่งด้วย selector แบบ "div:nth-child(4) > …"
        // ซึ่งหาไม่เจอถ้าโครงหน้าตอนกลับมาไม่เหมือนตอนออก (เช่น ตอนกลับมามีแถบเตือน "โหลดข้อมูลล่าสุดไม่ได้" โผล่ด้านบน)
        // flow ที่มี test ตอนนี้โครงหน้าเหมือนเดิมทุกครั้ง จึงยังไม่มี test ที่ล้มถ้าเอาออก (mutation M3 ใน notes)
        // (ลองเขียน effect ตั้ง scrollTop = 0 เองก่อน แล้ว router เขียนค่าเดิมทับทีหลัง ดู notes วันนี้)
        data-scroll-restoration-id={SCROLL_ID}
        data-scroll-to-top-on-navigate
        role="region"
        aria-label="ตาราง exception (เลื่อนดูได้)"
        sx={{
          height: VIEWPORT_HEIGHT,
          overflow: 'auto',
          '&:focus-visible': { outline: 2, outlineColor: 'primary.main' },
        }}
      >
        <Table
          size="small"
          stickyHeader
          aria-label="รายการ exception"
          // DOM มีไม่กี่สิบแถว → บอก screen reader ว่าทั้งตารางมีกี่แถว และแต่ละแถวคือแถวที่เท่าไร (aria-rowindex)
          // ไม่อย่างนั้นจะอ่านว่า "ตาราง 30 แถว" ทั้งที่มี 50,000
          aria-rowcount={visibleRows.length + 1}
          sx={{
            tableLayout: 'fixed',
            minWidth: columns.reduce((sum, c) => sum + c.getSize(), 0),
            // ใส่สไตล์ที่ตาราง ไม่ใช่ sx ของแต่ละเซลล์: sx ต่อเซลล์ = emotion คำนวณ class ทีละเซลล์ (หลายแสนครั้งในโหมด render=all)
            '& tbody tr': { height: rowHeight },
            '& tbody td': { py: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
          }}
        >
          <colgroup>
            {columns.map((c) => (
              // คอลัมน์ grow ไม่กำหนดความกว้าง → ได้พื้นที่ที่เหลือทั้งหมด
              <col key={c.id} style={c.columnDef.meta?.grow ? undefined : { width: c.getSize() }} />
            ))}
          </colgroup>
          <TableHead>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} aria-rowindex={1}>
                {group.headers.map((header) => {
                  const column = header.column
                  const sorted = column.getIsSorted()
                  return (
                    <TableCell key={header.id} sortDirection={sorted} sx={{ whiteSpace: 'nowrap' }}>
                      {column.getCanSort() ? (
                        <TableSortLabel
                          active={sorted !== false}
                          direction={sorted || column.getFirstSortDir()}
                          onClick={column.getToggleSortingHandler()}
                        >
                          <table.FlexRender header={header} />
                        </TableSortLabel>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableHead>
          <TableBody>
            {search.render === 'all' ? (
              visibleRows.map((row, index) => <ExceptionRowView key={row.id} row={row} index={index} />)
            ) : (
              <VirtualRows rows={visibleRows} virtualizer={virtualizer} columnCount={columns.length} />
            )}
          </TableBody>
        </Table>
        {visibleRows.length === 0 && (
          <Typography sx={{ p: 4, textAlign: 'center' }} color="text.secondary">
            ไม่พบ exception ที่ตรงกับตัวกรอง
          </Typography>
        )}
      </TableContainer>
    </>
  )
}

function VirtualRows({
  rows,
  virtualizer,
  columnCount,
}: {
  rows: ExceptionRow[]
  virtualizer: Virtualizer<HTMLDivElement, Element>
  columnCount: number
}) {
  const items = virtualizer.getVirtualItems()
  const top = items[0]?.start ?? 0
  const bottom = virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0)

  return (
    <>
      {top > 0 && <Spacer height={top} columnCount={columnCount} />}
      {items.map((item) => (
        <ExceptionRowView key={item.key} row={rows[item.index]!} index={item.index} />
      ))}
      {bottom > 0 && <Spacer height={bottom} columnCount={columnCount} />}
    </>
  )
}

/** แถวเว้นที่: ไม่ใช่ข้อมูล จึงซ่อนจาก screen reader (ไม่อย่างนั้นอ่านเป็นแถวว่าง) */
function Spacer({ height, columnCount }: { height: number; columnCount: number }) {
  return (
    <tr aria-hidden style={{ height }}>
      <td colSpan={columnCount} style={{ padding: 0, border: 0 }} />
    </tr>
  )
}

/**
 * memo: เลื่อน 1 แถว = virtualizer render ใหม่ทั้งชุด (~30 แถว) แต่มีแถวใหม่จริงแค่แถวเดียว
 * row object ของ TanStack Table คงเดิมตราบที่ row model ไม่คำนวณใหม่ → แถวเดิมข้ามการ render ได้ (วัดใน notes)
 */
const ExceptionRowView = memo(function ExceptionRowView({ row, index }: { row: ExceptionRow; index: number }) {
  return (
    <TableRow hover aria-rowindex={index + 2} data-index={index}>
      {row.getVisibleCells().map((cell) => (
        // title: ข้อความที่ถูกตัดด้วย … ยังอ่านเต็มได้เมื่อชี้เมาส์
        <TableCell key={cell.id} title={cell.column.id === 'message' ? row.original.message : undefined}>
          <FlexRender cell={cell} />
        </TableCell>
      ))}
    </TableRow>
  )
})
