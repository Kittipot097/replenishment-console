// สัปดาห์ 1 วัน 1–4: หน้า Proposals
// วัน 1: useQuery + 4 สถานะ
// วัน 2: page / pageSize / ฟิลเตอร์อยู่ใน URL (URL คือ state เพียงที่เดียว ไม่มี useState ซ้ำ) + keepPreviousData
// วัน 3: ค้นหาระหว่างพิมพ์ (debounce) · ไม่มีโค้ดกัน race condition ในไฟล์นี้เลย เพราะ query key + signal จัดการให้ (ดู docs/notes/week1-day3.md)
// วัน 4: โหลดไม่ได้เลย → throwOnError ส่งไปให้ QueryBoundary ที่ครอบเฉพาะส่วนผลลัพธ์ · ฟิลเตอร์และเมนูยังใช้ได้
// วัน 5: ปุ่มอนุมัติ / ปฏิเสธแบบ optimistic (logic อยู่ใน useProposalDecision.ts)
// สัปดาห์ 2 วัน 1: ตารางใช้ TanStack Table (คอลัมน์อยู่ใน proposalColumns.tsx) · เรียงฝั่ง server ด้วย ?sort= ใน URL
// สัปดาห์ 2 วัน 2: ตารางย้ายไป ProposalTable.tsx · เลือกหลายแถว + อนุมัติที่เลือก (useBulkApprove.ts)
// สัปดาห์ 2 วัน 5: แถวที่เลือก + drawer อยู่ใน Zustand (proposalWorkspace.ts) · density อยู่ใน stores/tablePrefs.ts
// สัปดาห์ 2 วัน 6: ปิด drawer / dialog ปฏิเสธ → คืน focus เอง (useReturnFocus) มีทางสำรองเป็นแถวในตาราง
// สัปดาห์ 3 วัน 2 (Bundle): drawer เป็น React.lazy (LazyProposalDrawer.tsx)
// สัปดาห์ 3 วัน 1 (Profiler): หน้านี้ไม่อ่าน URL และแถวที่เลือกเองแล้ว ให้ component ที่ใช้ค่านั้นอ่านเอง (ProposalFilters,
//   ProposalResultsSection) · เดิมเปลี่ยนตัวกรองหรือเลือก 1 แถว = render ทั้งหน้า ~6,000 component (ตัวเลขใน notes วันนี้)

import { Box, Button, LinearProgress, Paper, Skeleton, Stack, Typography } from '@mui/material'
import { hashKey, keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useCallback, useMemo, useRef, useState } from 'react'
import { proposalListQuery } from '../../api/proposals'
import { proposalKeys } from '../../api/queryKeys'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { QueryBoundary } from '../../components/QueryBoundary'
import type { OrderProposal, Paginated } from '../../domain/types'
import type { GridHandle } from '../../hooks/useGridNavigation'
import { useReturnFocus } from '../../hooks/useReturnFocus'
import { useCan } from '../session/session'
import { BulkResultAlert } from './BulkResultAlert'
import { DecisionFailureSnackbar } from './DecisionFailureSnackbar'
import { ErrorLab } from './ErrorLab'
import { ProposalFilterBar } from './ProposalFilterBar'
import { QueryLab } from './QueryLab'
import type { ProposalTableMeta, RowActions } from './proposalColumns'
import { ProposalTable, type ProposalTableProps } from './ProposalTable'
import { RejectDialog } from './RejectDialog'
import { hasActiveFilters, toProposalFilters, type ProposalSearch } from './search'
import { useBulkApprove } from './useBulkApprove'
import { useProposalDecision } from './useProposalDecision'
import { LazyProposalDrawer } from './LazyProposalDrawer'
import { useProposalWorkspace, useScopedSelection } from './proposalWorkspace'

// getRouteApi: ใช้ hook ของ route '/proposals' แบบ type-safe โดยไม่ต้อง import ไฟล์ route (ไม่เกิด import วน)
// route id มี layout นำหน้า (/_authenticated/...) ต่างจาก path ใน <Link to> ที่ยังเป็น /proposals (สัปดาห์ 3 วัน 4)
const routeApi = getRouteApi('/_authenticated/proposals')

export function ProposalsPage() {
  const navigate = routeApi.useNavigate()

  /**
   * เปลี่ยน search params = navigate ไป URL ใหม่ (push เข้า history จึงกด back ได้)
   * เปลี่ยนฟิลเตอร์หรือขนาดหน้า → กลับไปหน้า 1 เสมอ (หน้า 37 ของฟิลเตอร์เดิมอาจไม่มีในฟิลเตอร์ใหม่)
   * ใช้ prev ของ navigate ไม่ใช่ search ของ render นี้ → หน้าไม่ต้องอ่าน (subscribe) URL เลย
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

  // action ของ Zustand เป็นฟังก์ชันที่สร้างครั้งเดียว → selector คืน reference เดิมเสมอ ไม่ทำให้ render ใหม่
  const deselect = useProposalWorkspace((s) => s.deselect)
  const bulk = useBulkApprove({ onApproved: deselect })
  const pendingIds = new Set([...decision.pendingIds, ...bulk.pendingIds])

  // ---------- focus หลังปิด drawer / dialog ปฏิเสธ (วัน 6) ----------
  // ปุ่มที่กดเปิดยังอยู่ → กลับไปที่ปุ่มนั้น (เหมือน MUI) · หายไปแล้ว → ให้ตาราง focus แถวนั้น หรือแถวที่มาแทนตำแหน่งเดิม
  const gridRef = useRef<GridHandle>(null)
  const drawerId = useProposalWorkspace((s) => s.drawerId)
  useReturnFocus(
    drawerId,
    useCallback((id) => gridRef.current?.focus(id, 'id'), []),
  )
  useReturnFocus(
    rejectingId,
    useCallback((id) => gridRef.current?.focus(id, 'actions'), []),
  )

  // useMemo ตัวเดียวของหน้านี้ และมีเหตุผล: actions ส่งถึงทุกแถวของตาราง แถวเป็น memo (ProposalTable.tsx)
  // ถ้าสร้าง object ใหม่ทุก render → เปิด dialog ปฏิเสธ / มีแถวกำลังบันทึก (หน้า render) = ทุกแถว render ตาม
  // ส่วน updateSearch / resetFilters ไม่ต้อง useCallback: ผู้รับ (ProposalFilters, ProposalResultsSection) ไม่ได้เป็น memo
  // ใส่ไปก็ไม่ได้อะไร นอกจากโค้ดยาวขึ้นและ deps ที่ต้องดูแล
  const decide = decision.decide // mutate ของ TanStack Query: reference เดิมตลอดอายุ component
  const actions = useMemo<RowActions | null>(
    () =>
      canApprove || canReject
        ? {
            canApprove,
            canReject,
            // สั่งแถวนี้แยกแล้ว → เอาออกจากที่เลือก (ไม่อย่างนั้นกดอนุมัติที่เลือกต่อจะส่งแถวนี้ซ้ำ)
            onApprove: (id) => {
              deselect([id])
              decide({ id, action: 'approve' })
            },
            onReject: (id) => {
              deselect([id])
              setRejectingId(id)
            },
          }
        : null,
    [canApprove, canReject, deselect, decide],
  )

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        ใบเสนอสั่งของ (Proposals)
      </Typography>

      <ProposalFilters onChange={updateSearch} onReset={resetFilters} />

      {import.meta.env.DEV && <ErrorLab />}

      {/* อยู่นอก QueryBoundary เหมือน DecisionFailureSnackbar: ผลของคำสั่งต้องไม่หายเพราะ list โหลดไม่ได้ */}
      <BulkResultAlert outcome={bulk.outcome} onRetry={(ids) => bulk.approve(ids)} onClose={bulk.dismiss} />

      <ProposalResultsSection
        onSearchChange={updateSearch}
        onResetFilters={resetFilters}
        tableMeta={{ actions, pendingIds }}
        onBulkApprove={bulk.approve}
        bulkPending={bulk.isPending}
        gridHandle={gridRef}
      />

      {/* นอก QueryBoundary: drawer ใช้ query ของตัวเอง ไม่ต้องหายเมื่อ list โหลดไม่ได้
          สัปดาห์ 3 วัน 2: โค้ดของ drawer โหลดเมื่อจะเปิดครั้งแรก (LazyProposalDrawer.tsx) */}
      <LazyProposalDrawer actions={actions} pendingIds={pendingIds} />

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

type SearchChange = (patch: Partial<ProposalSearch>, options?: { replace?: boolean }) => void

/** อ่าน URL เองแทนหน้า: พิมพ์ค้นหาแล้ว URL เปลี่ยน → render แถบตัวกรอง ไม่ใช่ทั้งหน้า */
function ProposalFilters({ onChange, onReset }: { onChange: SearchChange; onReset: () => void }) {
  const search = routeApi.useSearch()
  return <ProposalFilterBar value={search} onChange={onChange} onReset={onReset} />
}

interface SectionProps extends Pick<
  BodyProps,
  'tableMeta' | 'onBulkApprove' | 'bulkPending' | 'gridHandle' | 'onResetFilters'
> {
  onSearchChange: SearchChange
}

/**
 * ส่วนผลลัพธ์: อ่าน URL และแถวที่เลือกเอง (ใกล้ที่ใช้ที่สุดที่ยังมี search ครบ)
 * เลือก 1 แถว → render ส่วนนี้ลงไป ไม่ใช่ทั้งหน้า (drawer, dialog, snackbar, แถบตัวกรองไม่ render)
 */
function ProposalResultsSection({ onSearchChange, ...rest }: SectionProps) {
  const search = routeApi.useSearch()

  // แถวที่เลือก: ล้างเมื่อชุดตัวกรองเปลี่ยน (ไม่ล้างเมื่อเปลี่ยนหน้าหรือการเรียง) · เหตุผลอยู่ใน proposalWorkspace.ts
  const selectionScope = hashKey([search.status, search.locationId, search.search])
  const selection = useScopedSelection(selectionScope)
  const setSelection = useProposalWorkspace((s) => s.setSelection)

  return (
    // boundary ครอบเฉพาะส่วนผลลัพธ์ ไม่ครอบทั้งหน้า: ถ้าโหลดไม่ได้ ผู้ใช้ยังเปลี่ยนฟิลเตอร์หรือกด back ได้
    // resetKeys = query key → ผู้ใช้เปลี่ยนฟิลเตอร์หรือหน้า = ข้อมูลชุดใหม่ ลองโหลดใหม่เองโดยไม่ต้องกดปุ่ม
    <QueryBoundary resetKeys={[hashKey(proposalKeys.list(toProposalFilters(search)))]}>
      <ProposalsResults
        search={search}
        onPageChange={(page) => onSearchChange({ page })}
        onPageSizeChange={(pageSize) => onSearchChange({ pageSize })}
        onSortChange={(sort) => onSearchChange({ sort })}
        selection={selection}
        onSelectionChange={(next) => setSelection(selectionScope, next)}
        {...rest}
      />
    </QueryBoundary>
  )
}

/** ส่วนที่ใช้ข้อมูลจาก useQuery ทั้งหมด ต้องอยู่ "ใน" QueryBoundary เพราะ throwOnError จะ throw ระหว่าง render ของ component นี้ */
function ProposalsResults({ search, ...bodyProps }: Omit<BodyProps, 'query'>) {
  // เฉพาะไว้ทดลอง: ปรับ staleTime ของหน้านี้จาก QueryLab · state อยู่ที่นี่ (ที่เดียวที่ใช้) ไม่ใช่ที่หน้า
  // ผลข้างเคียงที่ยอมรับ: อยู่ใน QueryBoundary → โหลดไม่ได้จน boundary แสดง error แล้วลองใหม่ ค่านี้กลับเป็น 0 (ของ lab เท่านั้น)
  const [staleTime, setStaleTime] = useState(0)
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
      <QueryLab query={query} staleTime={staleTime} onStaleTimeChange={setStaleTime} />
      <ProposalsBody query={query} search={search} {...bodyProps} />
    </Stack>
  )
}

type TablePassThrough = Omit<ProposalTableProps, 'rows' | 'total' | 'search' | 'stale' | 'meta'>

interface BodyProps extends TablePassThrough {
  query: UseQueryResult<Paginated<OrderProposal>>
  search: ProposalSearch
  tableMeta: ProposalTableMeta
  onResetFilters: () => void
}

/** 4 สถานะ: loading, error, empty, success */
function ProposalsBody({ query, search, tableMeta, onResetFilters, ...tableProps }: BodyProps) {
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
          <Button onClick={() => tableProps.onPageChange(1)}>ไปหน้าแรก</Button>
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
          {...tableProps}
        />
      </Paper>
    </Stack>
  )
}

function TableSkeleton() {
  return (
    <Paper variant="outlined" sx={{ p: 2 }} role="status" aria-label="กำลังโหลดใบเสนอสั่งของ">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} height={32} />
      ))}
    </Paper>
  )
}
