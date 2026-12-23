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
//   เซลล์ที่ active (ลูกศร)                → ref ใน useGridNavigation (ไม่ใช่ state: กดลูกศรแล้วไม่ต้อง render ใหม่) วัน 6
//
// วัน 6 (accessibility): ตารางเป็น role="grid" เลื่อนด้วยลูกศร เป็นจุดหยุด Tab จุดเดียว (hooks/useGridNavigation.ts)
//   ส่ง handle (gridHandle) ให้หน้าเรียก focus แถวที่ต้องการได้ หลังปิด drawer / dialog ปฏิเสธ (ดู useReturnFocus)
//   หัวคอลัมน์: Shift + ←/→ ปรับความกว้าง (ที่จับลากใช้ได้แค่เมาส์ ค้างมาจากวัน 2)
//
// สัปดาห์ 3 วัน 1 (Profiler): แถวเป็น memo (ProposalRow) · เลือก 1 แถว / URL เปลี่ยนระหว่างรอผลค้นหา / ลากปรับความกว้าง
//   เดิม render ทุกเซลล์ของทุกแถว (50 แถว × 13 คอลัมน์ ~5,900 component) ตอนนี้ render เฉพาะแถวที่ค่าของแถวนั้นเปลี่ยน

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
  FlexRender,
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
import {
  memo,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from 'react'
import { DensityToggle } from '../../components/DensityToggle'
import { useFocusRescue } from '../../hooks/useFocusRescue'
import { useGridNavigation, type GridHandle } from '../../hooks/useGridNavigation'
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
  type RowActions,
} from './proposalColumns'
import { useTablePrefs } from '../../stores/tablePrefs'
import { PAGE_SIZES, parseSort, toSort, type ProposalSearch, type ProposalSort } from './search'

type Features = typeof proposalTableFeatures
type ProposalColumn = Column<Features, OrderProposal, unknown>
type ProposalRowModel = Row<Features, OrderProposal>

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
  /** หน้าใช้ย้าย focus เข้าตาราง (หลังปิด drawer / dialog) · ตารางรู้ตำแหน่ง active จึงหาแถวที่มาแทนได้ */
  gridHandle?: Ref<GridHandle>
}

// options ที่ไม่เปลี่ยนเลย อยู่นอก component (reference เดิมทุก render)
const getRowId = (p: OrderProposal) => p.id
const columnPinning: ColumnPinningState = { start: [...PINNED_START], end: [] }
// เลือกได้เฉพาะแถวที่ state machine ยอมให้อนุมัติ (กฎเดียวกับปุ่มอนุมัติของแถว และกับเซิร์ฟเวอร์)
const canSelectRow = (row: Row<Features, OrderProposal>) => canTransition(row.original.status, 'approve')

export const GRID_ID = 'proposal-grid'
const RESIZE_HINT_ID = 'proposal-grid-resize-hint'
/** Shift + ลูกศร 1 ครั้ง ปรับกี่ px */
export const RESIZE_STEP = 10
/** ซ่อนจากตาแต่ screen reader ยังอ่าน (แบบเดียวกับ visuallyHidden ของ MUI ซึ่งอยู่ใน @mui/utils ที่ไม่ได้ติดตั้งตรง) */
const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const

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
  gridHandle,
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
  const pinnedColumns = table.getStartVisibleLeafColumns()
  const lastPinnedId = pinnedColumns.at(-1)?.id

  // ---------- คีย์บอร์ด (วัน 6) ----------
  const gridRef = useRef<HTMLTableElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const grid = useGridNavigation(gridRef)

  // focus() เลื่อนกล่องให้เห็นเซลล์เอง แต่ไม่รู้ว่าหัวตาราง (sticky) กับคอลัมน์ปักหมุดบังอยู่
  // → กดลูกศรลงจนสุดจอ เซลล์ที่ focus อยู่ใต้หัวตาราง มองไม่เห็นว่าอยู่แถวไหน
  // scroll-padding บอกเบราว์เซอร์ให้เว้นที่ส่วนนั้นตอนเลื่อนหา element (ความสูงหัวตารางขึ้นกับ density จึงวัดจริง)
  useLayoutEffect(() => {
    const head = gridRef.current?.tHead
    if (containerRef.current && head) containerRef.current.style.scrollPaddingTop = `${head.offsetHeight}px`
  })
  const pinnedWidth = pinnedColumns.reduce((sum, c) => sum + c.getSize(), 0)
  // สิ่งที่เซลล์ของทุกแถวขึ้นกับ นอกจากข้อมูลของแถว: คอลัมน์ไหนแสดง ลำดับ และระยะ left ของคอลัมน์ที่ปักหมุด
  // (ความกว้างไม่อยู่ในนี้: อยู่ที่ <col> ไม่ได้อยู่ที่เซลล์ → ลากปรับความกว้างแล้วแถวไม่ต้อง render)
  const cellLayout = table
    .getVisibleLeafColumns()
    .map((c) => (c.getIsPinned() ? `${c.id}@${c.getStart('start')}` : c.id))
    .join(',')

  useImperativeHandle(gridHandle, () => ({ focus: grid.focus }), [grid])

  // กด "อนุมัติ 10 รายการ" → ปุ่มเป็น disabled ระหว่างรอ → Chrome ย้าย focus ไป <body> (เจอในเบราว์เซอร์ jsdom ไม่ย้าย)
  // → ส่งกลับเข้าตารางที่เดิม: ผลอนุมัติ screen reader อ่านเองจาก role="alert" ของ BulkResultAlert ไม่ต้องย้าย focus ไปหา
  const toolbarRef = useRef<HTMLDivElement>(null)
  useFocusRescue(toolbarRef, grid.activeTarget)

  // Shift + ←/→ ที่หัวคอลัมน์ = ปรับความกว้าง · ทำก่อน grid (preventDefault แล้ว grid ไม่เลื่อนเซลล์)
  const [announcement, setAnnouncement] = useState('')
  function onHeaderKeyDown(e: KeyboardEvent, column: ProposalColumn) {
    if (!e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !column.getCanResize()) return
    e.preventDefault()
    const { minSize = 0, maxSize = Infinity, header } = column.columnDef
    const size = Math.min(
      maxSize,
      Math.max(minSize, column.getSize() + (e.key === 'ArrowRight' ? 1 : -1) * RESIZE_STEP),
    )
    // ผ่าน onColumnSizingChange เหมือนการลาก → บันทึกลง localStorage ด้วย effect เดิม
    table.setColumnSizing((old) => ({ ...old, [column.id]: size }))
    setAnnouncement(`${typeof header === 'string' ? header : column.id} กว้าง ${size} พิกเซล`)
  }

  return (
    <>
      <Stack
        ref={toolbarRef}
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
      <TableContainer
        ref={containerRef}
        sx={{ maxHeight: 600, opacity: stale ? 0.5 : 1, transition: 'opacity 150ms', scrollPaddingLeft: pinnedWidth }}
        aria-busy={stale}
      >
        {/* DOM ต้องกว้างเท่ากับที่ตารางคำนวณไว้พอดี ไม่อย่างนั้นระยะของคอลัมน์ที่ปักหมุด (left) จะไม่ตรงกับตำแหน่งจริง
            → table-layout: fixed + ความกว้างรวมเป็น px + ความกว้างแต่ละคอลัมน์ที่ <col>
            ทำไม <col> ไม่ใช่ width ที่ th/td: ลองใส่ที่ th/td แล้ว Chrome ให้คอลัมน์เลือกแถวกว้าง 28px แทน 48px
            และขยายคอลัมน์อื่น 1.22% ทุกคอลัมน์ (วัดในเบราว์เซอร์ · jsdom ไม่คำนวณ layout จึง test ไม่เห็น)
            ใส่ <colgroup> แล้วตรงทุกคอลัมน์ (ตาม CSS 2.1 §17.5.2.1: fixed layout อ่านความกว้างจาก col ก่อน แล้วค่อยแถวแรก) */}
        {/* role="grid": บอก screen reader ว่าเป็นตารางที่โต้ตอบได้ (ลูกศรเลื่อนเซลล์) ไม่ใช่ตารางอ่านอย่างเดียว
            · aria-rowcount/aria-rowindex: แถวนี้คือแถวที่เท่าไรของทั้งหมด (ไม่ใช่ของหน้านี้)
            · aria-multiselectable + aria-selected ที่แถว: อ่านว่า "เลือกแล้ว" ที่แถว ไม่ต้องหา checkbox */}
        <Table
          ref={gridRef}
          id={GRID_ID}
          role="grid"
          aria-label="รายการใบเสนอสั่งของ"
          aria-rowcount={total + 1}
          aria-multiselectable={canSelect || undefined}
          onKeyDown={grid.onKeyDown}
          onFocus={grid.onFocus}
          size={density === 'compact' ? 'small' : 'medium'}
          stickyHeader
          sx={{
            tableLayout: 'fixed',
            width: table.getTotalSize(),
            '& td:focus-visible, & th:focus-visible': {
              outline: 2,
              outlineColor: 'primary.main',
              outlineOffset: -2,
            },
            ...TABLE_CELL_SX,
            ...(density === 'compact' ? BODY_CELL_SX.compact : BODY_CELL_SX.comfortable),
          }}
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
              <TableRow key={group.id} data-row-key="header" aria-rowindex={1}>
                {group.headers.map((header) => {
                  const column = header.column
                  const sorted = column.getIsSorted()
                  // คำใบ้ปรับความกว้าง ผูกกับสิ่งที่ได้ focus: ปุ่มเรียง (ถ้าเรียงได้) หรือตัวหัวคอลัมน์
                  const hint = column.getCanResize() ? RESIZE_HINT_ID : undefined
                  return (
                    // sortDirection → MUI ใส่ aria-sort ให้ th: screen reader อ่านว่าเรียงคอลัมน์นี้อยู่
                    <TableCell
                      key={header.id}
                      align={column.columnDef.meta?.align}
                      sortDirection={sorted}
                      padding={column.id === 'select' ? 'checkbox' : 'normal'}
                      {...pinnedProps(column, lastPinnedId)}
                      data-col={column.id}
                      aria-describedby={column.getCanSort() ? undefined : hint}
                      onKeyDown={(e) => onHeaderKeyDown(e, column)}
                    >
                      {column.getCanSort() ? (
                        // TableSortLabel เป็นปุ่ม → เลื่อนมาด้วยลูกศรแล้วกด Enter/Space ได้
                        <TableSortLabel
                          aria-describedby={hint}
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
            {table.getRowModel().rows.map((row, i) => (
              <ProposalRow
                key={row.id}
                row={row}
                rowIndex={pagination.pageIndex * pagination.pageSize + i + 2}
                selected={row.getIsSelected()}
                selectable={canSelect && row.getCanSelect()}
                pending={meta.pendingIds.has(row.id)}
                actions={meta.actions}
                cellLayout={cellLayout}
                lastPinnedId={lastPinnedId}
              />
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Box component="span" id={RESIZE_HINT_ID} hidden>
        กด Shift พร้อมลูกศรซ้ายหรือขวาเพื่อปรับความกว้างคอลัมน์
      </Box>
      <Box role="status" sx={visuallyHidden}>
        {announcement}
      </Box>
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

interface ProposalRowProps {
  row: ProposalRowModel
  /** aria-rowindex: ลำดับของแถวนี้ในข้อมูลทั้งหมด (หัวตาราง = 1) */
  rowIndex: number
  selected: boolean
  /** แสดง aria-selected หรือไม่ (ผู้ใช้เลือกแถวได้ และแถวนี้อนุมัติได้) */
  selectable: boolean
  // 3 ตัวด้านล่างไม่ได้ใช้ในฟังก์ชันนี้ตรงๆ: เซลล์อ่านผ่าน table (table.options.meta, row.getVisibleCells())
  // แต่ memo เทียบแค่ props → อะไรที่แถวอ่านจากที่อื่นต้องส่งเป็น prop ด้วย ไม่อย่างนั้นค่าเปลี่ยนแล้วแถวไม่ render ตาม
  // (ลองเอา pending ออก → test 7 ตัวใน decision.test กับ bulk.test ล้ม: วงกลม "กำลังบันทึก" ไม่ขึ้นตอนที่ข้อมูลของแถวยังไม่เปลี่ยน)
  pending: boolean
  actions: RowActions | null
  cellLayout: string
  lastPinnedId?: string
}

/**
 * แถวของตาราง · memo: render เฉพาะเมื่อ prop เปลี่ยน (เทียบแบบ Object.is ทีละตัว)
 * - row: TanStack Table สร้าง Row ชุดใหม่เมื่อ data เปลี่ยนเท่านั้น (state อื่นเช่นที่เลือกไม่ทำให้ Row ใหม่)
 *   data มาจาก query → ระหว่างรอผลค้นหา (keepPreviousData) ยังเป็น reference เดิม แถวจึงไม่ render
 * - ไม่ส่ง table เป็น prop: useTable ของ v9 คืน object ใหม่ทุก render (memo จะไม่มีวันข้าม)
 *   เซลล์ได้ table ตัวจริง (ตัวเดิมตลอด) จาก cell.getContext() อยู่แล้ว · ใช้ FlexRender ที่ import ตรง ไม่ใช่ table.FlexRender
 * - density (ขนาดเซลล์): CSS ของ <Table> (BODY_CELL_SX) · เปลี่ยน density แล้วแถวไม่ต้อง render ใหม่
 *   (เดิม TableCell อ่าน size จาก context ของ <Table> → แถวทั้ง 50 render ตาม)
 */
const ProposalRow = memo(function ProposalRow({ row, rowIndex, selected, selectable, lastPinnedId }: ProposalRowProps) {
  return (
    <TableRow
      hover
      selected={selected}
      data-row-key={row.id}
      aria-rowindex={rowIndex}
      aria-selected={selectable ? selected : undefined}
    >
      {row.getVisibleCells().map((cell) => (
        // <td> ธรรมดา ไม่ใช่ TableCell ของ MUI: style อยู่ที่ <Table> ครั้งเดียว (BODY_CELL_SX) · ดูเหตุผลที่ BODY_CELL_SX
        <td
          key={cell.id}
          // ตาม HTML-AAM <td> ใน table role="grid" เป็น gridcell เอง (Chrome ทำ) แต่ aria-query ที่ Testing Library ใช้
          // ยังแปลงเป็น cell · ใส่ตรงๆ ไม่ต้องพึ่งว่าเครื่องมือแต่ละตัวอ่าน HTML-AAM ครบไหม
          role="gridcell"
          data-col={cell.column.id}
          data-align={cell.column.columnDef.meta?.align}
          {...pinnedProps(cell.column, lastPinnedId)}
        >
          <FlexRender cell={cell} />
        </td>
      ))}
    </TableRow>
  )
})

const isPageSize = (n: number): n is ProposalSearch['pageSize'] => (PAGE_SIZES as readonly number[]).includes(n)

/**
 * การปักหมุด · ตารางคำนวณตัวเลขให้ (getStart) แต่ไม่ใส่ CSS ให้ (headless) เราต้องใส่เอง
 *   - ความกว้างมาจาก <col> แล้ว เซลล์แค่ตัดข้อความที่ยาวเกิน (ไม่ให้เนื้อหาดันคอลัมน์)
 *   - ปักหมุด = position: sticky + left เท่ากับผลรวมความกว้างของคอลัมน์ที่ปักหมุดก่อนหน้า + พื้นหลังทึบ (ไม่งั้นเห็นคอลัมน์ที่เลื่อนผ่านข้างใต้)
 *   - z-index: หัวตารางที่ปักหมุด (3) > หัวตารางปกติ (2, stickyHeader ของ MUI) > เซลล์ที่ปักหมุด (1) > เซลล์ปกติ
 *
 * สัปดาห์ 4 ติดตามงาน (A4): กฎทั้งหมดอยู่ที่ <Table> ครั้งเดียว · เซลล์บอกแค่ว่าตัวเองปักหมุดไหม (data-*) + left (inline)
 *   จำเป็นเพราะเซลล์ข้อมูลเป็น <td> ธรรมดา (ใส่ sx ไม่ได้) · ย้ายแค่ขั้นนี้อย่างเดียววัดแล้วไม่เร็วขึ้น (18.6 → 18.5ms)
 *   selector ระดับตาราง (.css-x td[data-pinned]) เจาะจงกว่า class ของ TableCell → ทับ style ของ MUI ได้เหมือน sx เดิม
 */
const TABLE_CELL_SX = {
  '& th, & td': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  '& [data-pinned]': { position: 'sticky', bgcolor: 'background.paper' },
  '& th[data-pinned]': { zIndex: 3 },
  '& td[data-pinned]': { zIndex: 1 },
  // แถวที่ hover / เลือกไว้ มีสีพื้นที่ tr · เซลล์ที่ปักหมุดมีพื้นทึบของตัวเองจึงต้องซ้อนสีเดียวกันลงไป
  '& tr:hover > [data-pinned], & tr.Mui-selected > [data-pinned]': {
    backgroundImage: (t: Theme) => `linear-gradient(${t.palette.action.hover}, ${t.palette.action.hover})`,
  },
  '& [data-last-pinned]': { boxShadow: (t: Theme) => `inset -1px 0 0 ${t.palette.divider}` },
} satisfies SxProps<Theme>

/**
 * style ของเซลล์ข้อมูล (สัปดาห์ 4 ติดตามงาน A4) · เลียนแบบ TableCell ของ MUI (body) จากค่าใน theme แบบเดียวกับที่ MUI คำนวณ
 *   ทำไมไม่ใช้ TableCell: ตอนข้อมูลชุดใหม่มาถึง แต่ละเซลล์ = TableCell + Styled(td) + Insertion ของ emotion
 *   50 แถว × 13 เซลล์ ≈ 2,000 component ที่ทำแค่ใส่ class · วัดแล้ว commit 19.2 → 14.3ms (−25%) · component −32%
 *   หัวตารางยังเป็น TableCell (13 ช่อง · ต้องใช้ sortDirection → aria-sort และ stickyHeader)
 * ราคา: ถ้าแก้ MuiTableCell ใน theme ต้องแก้ที่นี่ด้วย (ตอนนี้ theme แก้แค่ head) · ตรวจหน้าตาด้วยการเทียบภาพก่อน/หลัง
 * ค่าจาก TableCell.js ของ MUI: root + variant body + size small/medium + padding checkbox + align right
 */
function bodyCellSx(compact: boolean): SxProps<Theme> {
  return {
    '& tbody td': (t: Theme) => ({
      ...t.typography.body2,
      display: 'table-cell',
      verticalAlign: 'inherit',
      borderBottom: `1px solid ${
        t.palette.mode === 'light'
          ? t.lighten(t.alpha(t.palette.divider, 1), 0.88)
          : t.darken(t.alpha(t.palette.divider, 1), 0.68)
      }`,
      textAlign: 'left',
      padding: compact ? '6px 16px' : '16px',
      color: t.palette.text.primary,
    }),
    // ช่องเลือก = padding="checkbox" · ขนาด small ของ MUI ตัด padding ของ checkbox ด้วย (& > *)
    '& tbody td[data-col="select"]': compact
      ? { width: 24, padding: '0 12px 0 16px', '& > *': { padding: 0 } }
      : { width: 48, padding: '0 0 0 4px' },
    '& tbody td[data-align="right"]': { textAlign: 'right', flexDirection: 'row-reverse' },
  }
}
const BODY_CELL_SX = { compact: bodyCellSx(true), comfortable: bodyCellSx(false) }

function pinnedProps(column: ProposalColumn, lastPinnedId: string | undefined) {
  if (column.getIsPinned() !== 'start') return {}
  return {
    'data-pinned': true,
    'data-last-pinned': column.id === lastPinnedId || undefined,
    style: { left: column.getStart('start') },
  }
}

/**
 * ที่จับสำหรับลากปรับความกว้าง (ขอบขวาของหัวคอลัมน์) · ใช้ได้กับเมาส์และนิ้วเท่านั้น
 * - handler ของตาราง ติดตาม mousemove/touchmove ที่ document ให้เอง (ลากออกนอกหัวคอลัมน์ได้)
 * - ดับเบิลคลิก: กลับเป็นความกว้างเริ่มต้น
 * - aria-hidden และไม่อยู่ในลำดับ Tab: ครั้งแรกทำเป็น role="separator" ที่กดลูกศรได้ แต่ test พบว่า aria-label ของมัน
 *   ไปต่อท้ายชื่อหัวคอลัมน์ (screen reader อ่าน "สถานะ ความกว้างคอลัมน์ สถานะ") และเพิ่มจุดหยุด Tab อีก 11 จุดก่อนถึงแถวแรก
 * - วัน 6: คีย์บอร์ดใช้ Shift + ←/→ ที่หัวคอลัมน์แทน (onHeaderKeyDown) · ที่จับนี้ยังเป็นของเมาส์อย่างเดียว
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
