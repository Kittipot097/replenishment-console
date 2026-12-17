// ตาราง Proposals (แยกออกจาก ProposalsPage.tsx ในสัปดาห์ 2 วัน 2)
// วัน 1: เรียง / กรอง / แบ่งหน้าฝั่ง server · state ทั้งหมดมาจาก URL
// วัน 2: เลือกหลายแถว + อนุมัติที่เลือก · ปักหมุด SKU · ซ่อน/แสดงคอลัมน์ · ลากปรับความกว้าง (จำไว้ใน localStorage)
//
// state ของตารางนี้อยู่คนละที่ ตามว่า "ใครเป็นเจ้าของ" และ "ต้องอยู่นานแค่ไหน":
//   sorting, pagination, columnFilters → URL            (แชร์ลิงก์ได้ กด back ได้)
//   rowSelection                       → Zustand (อยู่ข้ามการออกจากหน้า ผูกกับชุดตัวกรอง · ดู proposalWorkspace.ts) วัน 5
//   density                            → Zustand + localStorage (ใช้ร่วมกับตาราง exceptions · stores/tablePrefs.ts) วัน 5
//   columnVisibility, columnSizing     → localStorage     (ความชอบส่วนตัว อยู่ข้าม refresh · ดู columnPrefs.ts)
//   columnPinning                      → ค่าคงที่          (การออกแบบ ไม่ใช่ตัวเลือกของผู้ใช้)
//   columnResizing (ระหว่างลาก)          → ในตารางเอง       (ไม่มีใครอื่นต้องรู้ จึงไม่ควบคุมจากข้างนอก)

import {
  Box,
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Typography,
  type SxProps,
  type Theme,
} from '@mui/material'
import {
  functionalUpdate,
  useTable,
  type Column,
  type ColumnFiltersState,
  type ColumnPinningState,
  type ColumnVisibilityState,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
} from '@tanstack/react-table'
import { useEffect, useMemo, useRef, useState } from 'react'
import { DensityToggle } from '../../components/DensityToggle'
import { canTransition } from '../../domain/replenishment'
import type { OrderProposal } from '../../domain/types'
import { ColumnMenu } from './ColumnMenu'
import { loadColumnPrefs, saveColumnPrefs, type ColumnPrefs } from './columnPrefs'
import {
  COLUMN_RULES,
  defaultProposalColumn,
  PINNED_START,
  proposalColumns,
  proposalTableFeatures,
  type ProposalTableMeta,
} from './proposalColumns'
import { useTablePrefs } from '../../stores/tablePrefs'
import { PAGE_SIZES, parseSort, toSort, type ProposalSearch, type ProposalSort } from './search'

type Features = typeof proposalTableFeatures
type ProposalColumn = Column<Features, OrderProposal, unknown>

export interface ProposalTableProps {
  rows: OrderProposal[]
  total: number
  search: ProposalSearch
  stale: boolean
  meta: ProposalTableMeta
  selection: RowSelectionState
  onSelectionChange: (next: RowSelectionState) => void
  onBulkApprove: (ids: string[]) => void
  bulkPending: boolean
  onSortChange: (sort: ProposalSort) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: ProposalSearch['pageSize']) => void
}

// options ที่ไม่เปลี่ยนเลย อยู่นอก component (reference เดิมทุก render)
const getRowId = (p: OrderProposal) => p.id
const columnPinning: ColumnPinningState = { start: [...PINNED_START], end: [] }
// เลือกได้เฉพาะแถวที่ state machine ยอมให้อนุมัติ (กฎเดียวกับปุ่มอนุมัติของแถว และกับเซิร์ฟเวอร์)
const canSelectRow = (row: Row<Features, OrderProposal>) => canTransition(row.original.status, 'approve')

/**
 * ตาราง "ควบคุมจากภายนอก" (controlled): state ทุกชิ้นที่คนอื่นต้องรู้ส่งเข้ามา และทุกการเปลี่ยนแปลงส่งกลับออกไป
 * ตารางไม่เคยเรียงหรือกรองข้อมูลเอง (manual* + ไม่ได้ลงทะเบียน row model ฝั่ง client)
 */
export function ProposalTable({
  rows,
  total,
  search,
  stale,
  meta,
  selection,
  onSelectionChange,
  onBulkApprove,
  bulkPending,
  onSortChange,
  onPageChange,
  onPageSizeChange,
}: ProposalTableProps) {
  // ---------- state จาก URL (วัน 1) ----------
  // state ที่แปลงจาก URL ต้อง memo: เป็น object/array ใหม่ทุก render ถ้าไม่ memo
  const sorting = useMemo<SortingState>(() => [parseSort(search.sort)], [search.sort])
  const pagination = useMemo<PaginationState>(
    () => ({ pageIndex: search.page - 1, pageSize: search.pageSize }),
    [search.page, search.pageSize],
  )
  // ตารางรู้ว่ากรองอะไรอยู่ (ไว้แสดงในหัวคอลัมน์) แต่ไม่ได้กรองเอง ตัวกรองจริงทำที่ ProposalFilterBar → URL → API
  const columnFilters = useMemo<ColumnFiltersState>(
    () => [
      ...(search.status.length > 0 ? [{ id: 'status', value: search.status }] : []),
      ...(search.locationId ? [{ id: 'locationId', value: search.locationId }] : []),
    ],
    [search.status, search.locationId],
  )

  // ---------- ความชอบของผู้ใช้จาก localStorage (วัน 2) ----------
  const [prefs, setPrefs] = useState<ColumnPrefs>(() => loadColumnPrefs(COLUMN_RULES))

  // คอลัมน์ที่แสดงตาม "สิทธิ์" ทับความชอบเสมอ · ส่วน SKU (ห้ามซ่อน) loadColumnPrefs กรองทิ้งตั้งแต่ตอนอ่านแล้ว
  const canSelect = meta.actions?.canApprove ?? false
  const hasActions = meta.actions !== null
  const columnVisibility = useMemo<ColumnVisibilityState>(
    () => ({ ...prefs.visibility, select: canSelect, actions: hasActions }),
    [prefs.visibility, canSelect, hasActions],
  )

  const table = useTable({
    features: proposalTableFeatures,
    columns: proposalColumns,
    data: rows, // มาจาก query โดยตรง (structural sharing ทำให้ reference คงที่ถ้าข้อมูลไม่เปลี่ยน) ห้าม copy ลง useState
    getRowId, // id จริงของแถว (ไม่ใช่ index): ที่เลือกไว้ต้องยังเป็นแถวเดิมหลังเปลี่ยนหน้าหรือเรียงใหม่
    defaultColumn: defaultProposalColumn,
    meta,

    // บอกตารางว่าเซิร์ฟเวอร์ทำให้แล้ว: ข้อมูลที่ได้มาคือผลลัพธ์สุดท้าย ห้ามเรียง/กรอง/ตัดหน้าซ้ำ
    // manualPagination ยังปิดการรีเซ็ตกลับหน้าแรกอัตโนมัติด้วย (ถ้าไม่ใส่ เปลี่ยนหน้าแล้วจะเด้งกลับหน้า 1 ดู notes วัน 1)
    manualSorting: true,
    manualFiltering: true,
    manualPagination: true,
    rowCount: total, // ไม่มีค่านี้ ตารางจะนับจำนวนหน้าจาก rows ที่มีอยู่ (= 1 หน้าเสมอ)

    // API เรียงได้ทีละคอลัมน์ และต้องมีการเรียงเสมอ → คลิกสลับ มาก↔น้อย ไม่มีสถานะ "ไม่เรียง"
    enableMultiSort: false,
    enableSortingRemoval: false,

    enableRowSelection: canSelectRow,
    // onChange: ความกว้างเปลี่ยนตามเมาส์ทันที (ไม่ใช่แค่ตอนปล่อย) · ส่วนการบันทึกลง localStorage ทำตอนปล่อยเมาส์ (ดู effect ด้านล่าง)
    columnResizeMode: 'onChange',

    state: {
      sorting,
      pagination,
      columnFilters,
      columnVisibility,
      columnPinning,
      rowSelection: selection,
      columnSizing: prefs.sizing,
    },
    // callback ได้ "updater" ซึ่งอาจเป็นค่าใหม่หรือฟังก์ชันของค่าเดิม → functionalUpdate จัดการทั้งสองแบบ
    onSortingChange: (updater) => {
      const next = functionalUpdate(updater, sorting)[0]
      const sort = next && toSort(next.id, next.desc)
      if (sort) onSortChange(sort)
    },
    onPaginationChange: (updater) => {
      const next = functionalUpdate(updater, pagination)
      if (next.pageSize !== pagination.pageSize) {
        // ตารางจะคำนวณหน้าให้แถวบนสุดยังอยู่ แต่แอปนี้เลือกกลับหน้า 1 เหมือนการเปลี่ยนฟิลเตอร์ (updateSearch ทำให้)
        if (isPageSize(next.pageSize)) onPageSizeChange(next.pageSize)
      } else if (next.pageIndex !== pagination.pageIndex) {
        onPageChange(next.pageIndex + 1) // ตารางนับหน้าจาก 0 · URL นับจาก 1
      }
    },
    onRowSelectionChange: (updater) => onSelectionChange(functionalUpdate(updater, selection)),
    onColumnVisibilityChange: (updater) =>
      setPrefs((p) => {
        const next = functionalUpdate(updater, { ...p.visibility, ...columnVisibility })
        // เก็บเฉพาะคอลัมน์ที่ผู้ใช้เลือกเองได้ (select / actions มาจากสิทธิ์ ไม่ใช่ความชอบ)
        const visibility = Object.fromEntries(Object.entries(next).filter(([id]) => COLUMN_RULES.hideable.includes(id)))
        return { ...p, visibility }
      }),
    onColumnSizingChange: (updater) => setPrefs((p) => ({ ...p, sizing: functionalUpdate(updater, p.sizing) })),
  })

  // ---------- บันทึกความชอบ ----------
  // effect = ซิงก์กับระบบภายนอก (localStorage) หลัง render · ไม่บันทึกระหว่างลาก: ลาก 1 วินาทีมี ~60 ครั้ง ทุกครั้งคือ
  // JSON.stringify + เขียนดิสก์แบบ synchronous บน main thread · รอปล่อยเมาส์แล้วบันทึกครั้งเดียว (ดูตัวเลขใน notes วันนี้)
  const isResizing = table.state.columnResizing.isResizingColumn !== false
  const saved = useRef(prefs) // ค่าที่อ่านมาตอนเปิดหน้า = ตรงกับที่เก็บอยู่แล้ว ไม่ต้องเขียนซ้ำ
  useEffect(() => {
    if (isResizing || prefs === saved.current) return
    saveColumnPrefs(prefs)
    saved.current = prefs
  }, [prefs, isResizing])

  const density = useTablePrefs((s) => s.density)
  const selectedIds = Object.keys(selection)
  const lastPinnedId = table.getStartVisibleLeafColumns().at(-1)?.id

  return (
    <>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ px: 1.5, py: 1, alignItems: 'center', flexWrap: 'wrap', minHeight: 48 }}
      >
        {/* แถบนี้แสดงตลอด (ไม่ใช่โผล่มาตอนเลือกแถวแรก): ถ้าโผล่ทีหลัง ตารางจะเลื่อนลงใต้เมาส์พอดีตอนจะคลิกแถวถัดไป */}
        {canSelect && (
          <SelectionBar
            selectedIds={selectedIds}
            pageIds={rows.map((r) => r.id)}
            pending={bulkPending}
            onApprove={() => onBulkApprove(selectedIds)}
            onClear={() => onSelectionChange({})}
          />
        )}
        <Box sx={{ flexGrow: 1 }} />
        <DensityToggle />
        <ColumnMenu columns={table.getAllLeafColumns()} onReset={() => setPrefs({ visibility: {}, sizing: {} })} />
      </Stack>

      {/* stale = กำลังแสดงข้อมูลของหน้าก่อนระหว่างรอหน้าใหม่ → ทำให้จางลงและบอก screen reader ว่ากำลังโหลด */}
      <TableContainer sx={{ maxHeight: 600, opacity: stale ? 0.5 : 1, transition: 'opacity 150ms' }} aria-busy={stale}>
        {/* DOM ต้องกว้างเท่ากับที่ตารางคำนวณไว้พอดี ไม่อย่างนั้นระยะของคอลัมน์ที่ปักหมุด (left) จะไม่ตรงกับตำแหน่งจริง
            → table-layout: fixed + ความกว้างรวมเป็น px + ความกว้างแต่ละคอลัมน์ที่ <col>
            ทำไม <col> ไม่ใช่ width ที่ th/td: ลองใส่ที่ th/td แล้ว Chrome ให้คอลัมน์เลือกแถวกว้าง 28px แทน 48px
            และขยายคอลัมน์อื่น 1.22% ทุกคอลัมน์ (วัดในเบราว์เซอร์ · jsdom ไม่คำนวณ layout จึง test ไม่เห็น)
            ใส่ <colgroup> แล้วตรงทุกคอลัมน์ (ตาม CSS 2.1 §17.5.2.1: fixed layout อ่านความกว้างจาก col ก่อน แล้วค่อยแถวแรก) */}
        <Table
          size={density === 'compact' ? 'small' : 'medium'}
          stickyHeader
          aria-label="รายการใบเสนอสั่งของ"
          sx={{ tableLayout: 'fixed', width: table.getTotalSize() }}
        >
          <colgroup>
            {table
              .getHeaderGroups()
              .at(-1)
              ?.headers.map((header) => (
                <col key={header.id} data-column={header.column.id} style={{ width: header.getSize() }} />
              ))}
          </colgroup>
          <TableHead>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const column = header.column
                  const sorted = column.getIsSorted()
                  return (
                    // sortDirection → MUI ใส่ aria-sort ให้ th: screen reader อ่านว่าเรียงคอลัมน์นี้อยู่
                    <TableCell
                      key={header.id}
                      align={column.columnDef.meta?.align}
                      sortDirection={sorted}
                      padding={column.id === 'select' ? 'checkbox' : 'normal'}
                      sx={cellSx(column, { header: true, lastPinnedId })}
                    >
                      {column.getCanSort() ? (
                        // TableSortLabel เป็นปุ่ม → กด Tab มาแล้วกด Enter/Space ได้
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
                      {column.getIsFiltered() && (
                        <Typography component="span" variant="caption" color="primary" sx={{ ml: 0.5 }}>
                          (กรองอยู่)
                        </Typography>
                      )}
                      {column.getCanResize() && (
                        <ResizeHandle column={column} onMouseDown={header.getResizeHandler()} />
                      )}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableHead>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} hover selected={row.getIsSelected()}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell
                    key={cell.id}
                    align={cell.column.columnDef.meta?.align}
                    padding={cell.column.id === 'select' ? 'checkbox' : 'normal'}
                    sx={cellSx(cell.column, { header: false, lastPinnedId })}
                  >
                    <table.FlexRender cell={cell} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={table.getRowCount()}
        page={pagination.pageIndex}
        rowsPerPage={pagination.pageSize}
        rowsPerPageOptions={[...PAGE_SIZES]}
        onPageChange={(_, pageIndex) => table.setPageIndex(pageIndex)}
        onRowsPerPageChange={(e) => table.setPageSize(Number(e.target.value))}
        labelRowsPerPage="แถวต่อหน้า"
        labelDisplayedRows={({ from, to, count }) =>
          `${from.toLocaleString()}–${to.toLocaleString()} จาก ${count.toLocaleString()}`
        }
        getItemAriaLabel={(type) => (type === 'next' ? 'หน้าถัดไป' : type === 'previous' ? 'หน้าก่อนหน้า' : type)}
        showFirstButton={false}
      />
    </>
  )
}

const isPageSize = (n: number): n is ProposalSearch['pageSize'] => (PAGE_SIZES as readonly number[]).includes(n)

/**
 * การปักหมุด · ตารางคำนวณตัวเลขให้ (getStart) แต่ไม่ใส่ CSS ให้ (headless) เราต้องใส่เอง
 *   - ความกว้างมาจาก <col> แล้ว เซลล์แค่ตัดข้อความที่ยาวเกิน (ไม่ให้เนื้อหาดันคอลัมน์)
 *   - ปักหมุด = position: sticky + left เท่ากับผลรวมความกว้างของคอลัมน์ที่ปักหมุดก่อนหน้า + พื้นหลังทึบ (ไม่งั้นเห็นคอลัมน์ที่เลื่อนผ่านข้างใต้)
 *   - z-index: หัวตารางที่ปักหมุด (3) > หัวตารางปกติ (2, stickyHeader ของ MUI) > เซลล์ที่ปักหมุด (1) > เซลล์ปกติ
 */
function cellSx(
  column: ProposalColumn,
  { header, lastPinnedId }: { header: boolean; lastPinnedId?: string },
): SxProps<Theme> {
  const pinned = column.getIsPinned() === 'start'
  // sx แบบ array: MUI รวมให้ตามลำดับ และข้ามค่า false (เขียนเงื่อนไขได้โดยไม่ต้อง spread object)
  return [
    {
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    pinned && {
      position: 'sticky',
      left: column.getStart('start'),
      zIndex: header ? 3 : 1,
      bgcolor: 'background.paper',
      // แถวที่ hover / เลือกไว้ มีสีพื้นที่ tr · เซลล์ที่ปักหมุดมีพื้นทึบของตัวเองจึงต้องซ้อนสีเดียวกันลงไป
      'tr:hover > &, tr.Mui-selected > &': {
        backgroundImage: (t: Theme) => `linear-gradient(${t.palette.action.hover}, ${t.palette.action.hover})`,
      },
    },
    pinned && column.id === lastPinnedId && { boxShadow: (t: Theme) => `inset -1px 0 0 ${t.palette.divider}` },
  ]
}

/**
 * ที่จับสำหรับลากปรับความกว้าง (ขอบขวาของหัวคอลัมน์) · ใช้ได้กับเมาส์และนิ้วเท่านั้น
 * - handler ของตาราง ติดตาม mousemove/touchmove ที่ document ให้เอง (ลากออกนอกหัวคอลัมน์ได้)
 * - ดับเบิลคลิก: กลับเป็นความกว้างเริ่มต้น
 * - aria-hidden และไม่อยู่ในลำดับ Tab: ครั้งแรกทำเป็น role="separator" ที่กดลูกศรได้ แต่ test พบว่า aria-label ของมัน
 *   ไปต่อท้ายชื่อหัวคอลัมน์ (screen reader อ่าน "สถานะ ความกว้างคอลัมน์ สถานะ") และเพิ่มจุดหยุด Tab อีก 11 จุดก่อนถึงแถวแรก
 *   ปรับความกว้างด้วยคีย์บอร์ดย้ายไปทำวัน 6 (เลื่อนในตารางด้วยลูกศร) · ตอนนี้ "คืนค่าเริ่มต้น" ในเมนูคอลัมน์ใช้คีย์บอร์ดได้
 */
function ResizeHandle({ column, onMouseDown }: { column: ProposalColumn; onMouseDown: (event: unknown) => void }) {
  return (
    <Box
      aria-hidden
      data-testid={`resize-${column.id}`}
      data-resizing={column.getIsResizing()}
      onMouseDown={onMouseDown}
      onTouchStart={onMouseDown}
      onDoubleClick={() => column.resetSize()}
      sx={{
        position: 'absolute',
        top: 0,
        right: 0,
        width: 6,
        height: '100%',
        cursor: 'col-resize',
        userSelect: 'none',
        touchAction: 'none',
        '&:hover, &[data-resizing="true"]': { bgcolor: 'primary.main' },
      }}
    />
  )
}

/** จำนวนที่เลือก + ปุ่มอนุมัติที่เลือก · บอกด้วยว่าเลือกไว้นอกหน้านี้กี่รายการ (มองไม่เห็นแต่จะถูกอนุมัติด้วย) */
function SelectionBar({
  selectedIds,
  pageIds,
  pending,
  onApprove,
  onClear,
}: {
  selectedIds: string[]
  pageIds: string[]
  pending: boolean
  onApprove: () => void
  onClear: () => void
}) {
  const onPage = new Set(pageIds)
  const offPage = selectedIds.filter((id) => !onPage.has(id)).length
  const n = selectedIds.length
  return (
    <>
      {/* role="status": screen reader อ่านจำนวนใหม่ทุกครั้งที่เลือก/ยกเลิก โดยไม่ย้าย focus */}
      <Typography variant="body2" role="status" sx={{ minWidth: 120 }}>
        {n === 0 ? 'ยังไม่ได้เลือก' : `เลือกแล้ว ${n.toLocaleString()} รายการ`}
        {offPage > 0 && ` (อยู่หน้าอื่น ${offPage.toLocaleString()})`}
      </Typography>
      <Button size="small" variant="contained" color="success" disabled={n === 0 || pending} onClick={onApprove}>
        {pending ? 'กำลังอนุมัติ…' : `อนุมัติ ${n.toLocaleString()} รายการ`}
      </Button>
      <Button size="small" disabled={n === 0} onClick={onClear}>
        ยกเลิกการเลือก
      </Button>
    </>
  )
}
