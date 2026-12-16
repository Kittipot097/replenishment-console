// สัปดาห์ 1 วัน 1–4: หน้า Proposals
// วัน 1: useQuery + 4 สถานะ
// วัน 2: page / pageSize / ฟิลเตอร์อยู่ใน URL (URL คือ state เพียงที่เดียว ไม่มี useState ซ้ำ) + keepPreviousData
// วัน 3: ค้นหาระหว่างพิมพ์ (debounce) · ไม่มีโค้ดกัน race condition ในไฟล์นี้เลย เพราะ query key + signal จัดการให้ (ดู docs/notes/week1-day3.md)
// วัน 4: โหลดไม่ได้เลย → throwOnError ส่งไปให้ QueryBoundary ที่ครอบเฉพาะส่วนผลลัพธ์ · ฟิลเตอร์และเมนูยังใช้ได้
// วัน 5: ปุ่มอนุมัติ / ปฏิเสธแบบ optimistic (logic อยู่ใน useProposalDecision.ts)
// สัปดาห์ 2 วัน 1: ตารางใช้ TanStack Table (คอลัมน์อยู่ใน proposalColumns.tsx) · เรียงฝั่ง server ด้วย ?sort= ใน URL

import {
  Box,
  LinearProgress,
  Paper,
  Skeleton,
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
  Button,
} from '@mui/material'
import { hashKey, keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import {
  functionalUpdate,
  useTable,
  type ColumnFiltersState,
  type PaginationState,
  type SortingState,
} from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { proposalListQuery } from '../../api/proposals'
import { proposalKeys } from '../../api/queryKeys'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { QueryBoundary } from '../../components/QueryBoundary'
import type { OrderProposal, Paginated } from '../../domain/types'
import { useCan } from '../session/session'
import { proposalColumns, proposalTableFeatures, type ProposalTableMeta, type RowActions } from './proposalColumns'
import { DecisionFailureSnackbar } from './DecisionFailureSnackbar'
import { ErrorLab } from './ErrorLab'
import { ProposalFilterBar } from './ProposalFilterBar'
import { QueryLab } from './QueryLab'
import { RejectDialog } from './RejectDialog'
import {
  hasActiveFilters,
  PAGE_SIZES,
  parseSort,
  toProposalFilters,
  toSort,
  type ProposalSearch,
  type ProposalSort,
} from './search'
import { useProposalDecision } from './useProposalDecision'

// getRouteApi: ใช้ hook ของ route '/proposals' แบบ type-safe โดยไม่ต้อง import ไฟล์ route (ไม่เกิด import วน)
const routeApi = getRouteApi('/proposals')

export function ProposalsPage() {
  const search = routeApi.useSearch()
  const navigate = routeApi.useNavigate()

  // เฉพาะไว้ทดลอง: ปรับ staleTime ของหน้านี้จาก QueryLab
  const [staleTime, setStaleTime] = useState(0)

  /**
   * เปลี่ยน search params = navigate ไป URL ใหม่ (push เข้า history จึงกด back ได้)
   * เปลี่ยนฟิลเตอร์หรือขนาดหน้า → กลับไปหน้า 1 เสมอ (หน้า 37 ของฟิลเตอร์เดิมอาจไม่มีในฟิลเตอร์ใหม่)
   */
  function updateSearch(patch: Partial<ProposalSearch>, { replace = false }: { replace?: boolean } = {}) {
    const keepPage = Object.keys(patch).length === 1 && 'page' in patch
    void navigate({ search: (prev) => ({ ...prev, ...patch, ...(!keepPage && { page: 1 }) }), replace })
  }
  // ล้างเฉพาะตัวกรอง ค่าอื่นกลับเป็นค่าเริ่มต้น (stripSearchParams เอาออกจาก URL ให้)
  // แต่เก็บการเรียงไว้: การเรียงไม่ใช่ตัวกรอง ผู้ใช้กด "ล้างตัวกรอง" ไม่ได้ขอให้ลำดับเปลี่ยน
  const resetFilters = () => void navigate({ search: (prev) => ({ sort: prev.sort }) })

  // อยู่นอก QueryBoundary: ถ้าส่วนผลลัพธ์ถูก boundary แทนที่ ข้อความแจ้งว่าอนุมัติไม่สำเร็จยังไม่หาย
  const decision = useProposalDecision()
  const canApprove = useCan('proposal:approve')
  const canReject = useCan('proposal:reject')
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const actions: RowActions | null =
    canApprove || canReject
      ? {
          canApprove,
          canReject,
          onApprove: (id) => decision.decide({ id, action: 'approve' }),
          onReject: setRejectingId,
        }
      : null

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        ใบเสนอสั่งของ (Proposals)
      </Typography>

      <ProposalFilterBar value={search} onChange={updateSearch} onReset={resetFilters} />

      {import.meta.env.DEV && <ErrorLab />}

      {/* boundary ครอบเฉพาะส่วนผลลัพธ์ ไม่ครอบทั้งหน้า: ถ้าโหลดไม่ได้ ผู้ใช้ยังเปลี่ยนฟิลเตอร์หรือกด back ได้
          resetKeys = query key → ผู้ใช้เปลี่ยนฟิลเตอร์หรือหน้า = ข้อมูลชุดใหม่ ลองโหลดใหม่เองโดยไม่ต้องกดปุ่ม */}
      <QueryBoundary resetKeys={[hashKey(proposalKeys.list(toProposalFilters(search)))]}>
        <ProposalsResults
          search={search}
          staleTime={staleTime}
          onStaleTimeChange={setStaleTime}
          onPageChange={(page) => updateSearch({ page })}
          onPageSizeChange={(pageSize) => updateSearch({ pageSize })}
          onSortChange={(sort) => updateSearch({ sort })}
          onResetFilters={resetFilters}
          tableMeta={{ actions, pendingIds: decision.pendingIds }}
        />
      </QueryBoundary>

      <RejectDialog
        proposalId={rejectingId}
        onCancel={() => setRejectingId(null)}
        onConfirm={(reason) => {
          if (rejectingId) decision.decide({ id: rejectingId, action: 'reject', reason })
          setRejectingId(null)
        }}
      />
      <DecisionFailureSnackbar
        failures={decision.failures}
        onRetry={decision.decide}
        onClose={decision.dismissFailures}
      />
    </Stack>
  )
}

interface ResultsProps extends Omit<BodyProps, 'query'> {
  staleTime: number
  onStaleTimeChange: (ms: number) => void
}

/** ส่วนที่ใช้ข้อมูลจาก useQuery ทั้งหมด ต้องอยู่ "ใน" QueryBoundary เพราะ throwOnError จะ throw ระหว่าง render ของ component นี้ */
function ProposalsResults({ search, staleTime, onStaleTimeChange, ...bodyProps }: ResultsProps) {
  const query = useQuery({
    ...proposalListQuery(toProposalFilters(search)),
    staleTime,
    // เปลี่ยนหน้าหรือฟิลเตอร์ = key ใหม่ = ยังไม่มีข้อมูล ถ้าไม่ใส่ตัวนี้ตารางจะหายไปเป็น skeleton ทุกครั้ง (กระพริบ)
    // keepPreviousData: แสดงข้อมูลของ key ก่อนหน้าไว้ระหว่างรอ และตั้ง isPlaceholderData = true
    placeholderData: keepPreviousData,
    // throw ไปให้ boundary เฉพาะเมื่อ key นี้ "ไม่มีข้อมูลจริงเลย" (โหลดครั้งแรกล้ม)
    // ถ้ามีข้อมูลแล้วแต่รีเฟรชเบื้องหลังล้ม ไม่ throw → แสดงข้อมูลเดิม + แถบเตือน (ข้อ 4 ของ ProposalsBody)
    // throw หลัง retry ครบแล้วเท่านั้น (ระหว่าง retry ยัง isPending และแสดง skeleton)
    throwOnError: (_error, q) => q.state.data === undefined,
  })

  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.total / search.pageSize)) : null

  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {query.data && totalPages
          ? `พบ ${query.data.total.toLocaleString()} รายการ · หน้า ${search.page} จาก ${totalPages.toLocaleString()}`
          : ' '}
      </Typography>
      <QueryLab query={query} staleTime={staleTime} onStaleTimeChange={onStaleTimeChange} />
      <ProposalsBody query={query} search={search} {...bodyProps} />
    </Stack>
  )
}

interface BodyProps {
  query: UseQueryResult<Paginated<OrderProposal>>
  search: ProposalSearch
  tableMeta: ProposalTableMeta
  onPageChange: (page: number) => void
  onPageSizeChange: (size: ProposalSearch['pageSize']) => void
  onSortChange: (sort: ProposalSort) => void
  onResetFilters: () => void
}

/** 4 สถานะ: loading, error, empty, success */
function ProposalsBody({
  query,
  search,
  tableMeta,
  onPageChange,
  onPageSizeChange,
  onSortChange,
  onResetFilters,
}: BodyProps) {
  // 1) loading ครั้งแรก: ยังไม่มีข้อมูลใน cache เลย (ครั้งต่อไปจะมี placeholder จาก keepPreviousData)
  if (query.isPending) return <TableSkeleton />

  // 2) error และไม่มีข้อมูลให้แสดง · ปกติไม่มาถึงตรงนี้ เพราะ throwOnError ส่งไปให้ QueryBoundary แล้ว
  //    เหลือไว้เป็นทางสำรอง (ถ้าใครเอา throwOnError ออก) และให้ TypeScript รู้ว่าด้านล่าง data ไม่ใช่ undefined
  if (!query.data) return <ErrorState error={query.error} onRetry={() => query.refetch()} />

  const { items, total } = query.data

  // 3) empty: แยก 3 กรณี เพราะสิ่งที่ผู้ใช้ควรทำต่อไม่เหมือนกัน
  if (items.length === 0) {
    if (total > 0) {
      // URL บอกหน้าที่เกินจำนวนหน้าที่มี (เช่น ลิงก์เก่า หรือพิมพ์ page=999 เอง)
      return (
        <EmptyState title="หน้านี้ไม่มีข้อมูล">
          <Button onClick={() => onPageChange(1)}>ไปหน้าแรก</Button>
        </EmptyState>
      )
    }
    if (hasActiveFilters(search)) {
      return (
        <EmptyState title="ไม่พบรายการที่ตรงกับตัวกรอง">
          <Button onClick={onResetFilters}>ล้างตัวกรอง</Button>
        </EmptyState>
      )
    }
    return <EmptyState title="ไม่มีใบเสนอสั่งของ">ระบบจะสร้างรายการใหม่ทุกคืน</EmptyState>
  }

  // 4) success
  return (
    <Stack spacing={1}>
      {query.isError && <ErrorState compact error={query.error} onRetry={() => query.refetch()} />}
      <Paper variant="outlined">
        {/* แถบบางๆ บอกว่ากำลังโหลด โดยไม่ซ่อนข้อมูลเดิม */}
        <Box sx={{ height: 4 }}>{query.isFetching && <LinearProgress aria-label="กำลังโหลดข้อมูล" />}</Box>
        <ProposalTable
          rows={items}
          total={total}
          search={search}
          stale={query.isPlaceholderData}
          meta={tableMeta}
          onSortChange={onSortChange}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      </Paper>
    </Stack>
  )
}

interface TableProps {
  rows: OrderProposal[]
  total: number
  search: ProposalSearch
  stale: boolean
  meta: ProposalTableMeta
  onSortChange: (sort: ProposalSort) => void
  onPageChange: (page: number) => void
  onPageSizeChange: (size: ProposalSearch['pageSize']) => void
}

// options ที่ไม่เปลี่ยนเลย อยู่นอก component (reference เดิมทุก render)
const getRowId = (p: OrderProposal) => p.id
const defaultColumn = { enableSorting: false } as const

/**
 * ตาราง "ควบคุมจากภายนอก" (controlled) ทั้งหมด: state ทุกชิ้นมาจาก URL และทุกการเปลี่ยนแปลงกลับไปที่ URL
 *   URL → state ของตาราง → หัวคอลัมน์ / ปุ่มเปลี่ยนหน้าแสดงผล
 *   ผู้ใช้คลิก → onXxxChange(updater) → navigate → URL ใหม่ → query key ใหม่ → เซิร์ฟเวอร์ส่งข้อมูลที่เรียง/กรอง/ตัดหน้าแล้ว
 * ตารางไม่เคยเรียงหรือกรองข้อมูลเอง (manual* + ไม่ได้ลงทะเบียน row model ฝั่ง client)
 */
function ProposalTable({ rows, total, search, stale, meta, onSortChange, onPageChange, onPageSizeChange }: TableProps) {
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
  const hasActions = meta.actions !== null
  const columnVisibility = useMemo(() => ({ actions: hasActions }), [hasActions])

  const table = useTable({
    features: proposalTableFeatures,
    columns: proposalColumns,
    data: rows, // มาจาก query โดยตรง (structural sharing ทำให้ reference คงที่ถ้าข้อมูลไม่เปลี่ยน) ห้าม copy ลง useState
    getRowId,
    defaultColumn,
    meta,

    // บอกตารางว่าเซิร์ฟเวอร์ทำให้แล้ว: ข้อมูลที่ได้มาคือผลลัพธ์สุดท้าย ห้ามเรียง/กรอง/ตัดหน้าซ้ำ
    // manualPagination ยังปิดการรีเซ็ตกลับหน้าแรกอัตโนมัติด้วย (ถ้าไม่ใส่ เปลี่ยนหน้าแล้วจะเด้งกลับหน้า 1 ดู notes วันนี้)
    manualSorting: true,
    manualFiltering: true,
    manualPagination: true,
    rowCount: total, // ไม่มีค่านี้ ตารางจะนับจำนวนหน้าจาก rows ที่มีอยู่ (= 1 หน้าเสมอ)

    // API เรียงได้ทีละคอลัมน์ และต้องมีการเรียงเสมอ → คลิกสลับ มาก↔น้อย ไม่มีสถานะ "ไม่เรียง"
    enableMultiSort: false,
    enableSortingRemoval: false,

    state: { sorting, pagination, columnFilters, columnVisibility },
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
  })

  return (
    <>
      {/* stale = กำลังแสดงข้อมูลของหน้าก่อนระหว่างรอหน้าใหม่ → ทำให้จางลงและบอก screen reader ว่ากำลังโหลด */}
      <TableContainer sx={{ maxHeight: 600, opacity: stale ? 0.5 : 1, transition: 'opacity 150ms' }} aria-busy={stale}>
        <Table size="small" stickyHeader aria-label="รายการใบเสนอสั่งของ">
          <TableHead>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const column = header.column
                  const sorted = column.getIsSorted()
                  return (
                    // sortDirection → MUI ใส่ aria-sort ให้ th: screen reader อ่านว่าเรียงคอลัมน์นี้อยู่
                    <TableCell key={header.id} align={column.columnDef.meta?.align} sortDirection={sorted}>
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
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableHead>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} hover>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} align={cell.column.columnDef.meta?.align}>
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

function TableSkeleton() {
  return (
    <Paper variant="outlined" sx={{ p: 2 }} role="status" aria-label="กำลังโหลดใบเสนอสั่งของ">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} height={32} />
      ))}
    </Paper>
  )
}
