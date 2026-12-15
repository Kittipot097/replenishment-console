// สัปดาห์ 1 วัน 1–4: หน้า Proposals
// วัน 1: useQuery + 4 สถานะ
// วัน 2: page / pageSize / ฟิลเตอร์อยู่ใน URL (URL คือ state เพียงที่เดียว ไม่มี useState ซ้ำ) + keepPreviousData
// วัน 3: ค้นหาระหว่างพิมพ์ (debounce) · ไม่มีโค้ดกัน race condition ในไฟล์นี้เลย เพราะ query key + signal จัดการให้ (ดู docs/notes/week1-day3.md)
// วัน 4: โหลดไม่ได้เลย → throwOnError ส่งไปให้ QueryBoundary ที่ครอบเฉพาะส่วนผลลัพธ์ · ฟิลเตอร์และเมนูยังใช้ได้
// วัน 5: ปุ่มอนุมัติ / ปฏิเสธแบบ optimistic (logic อยู่ใน useProposalDecision.ts)

import {
  Box,
  CircularProgress,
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
  Typography,
  Button,
} from '@mui/material'
import { hashKey, keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'
import { proposalListQuery } from '../../api/proposals'
import { proposalKeys } from '../../api/queryKeys'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { QueryBoundary } from '../../components/QueryBoundary'
import { StatusChip } from '../../components/StatusChip'
import { canTransition } from '../../domain/replenishment'
import type { OrderProposal, Paginated } from '../../domain/types'
import { useCan } from '../session/session'
import { DecisionFailureSnackbar } from './DecisionFailureSnackbar'
import { ErrorLab } from './ErrorLab'
import { ProposalFilterBar } from './ProposalFilterBar'
import { QueryLab } from './QueryLab'
import { RejectDialog } from './RejectDialog'
import { hasActiveFilters, PAGE_SIZES, toProposalFilters, type ProposalSearch } from './search'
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
  // search: {} → ทุกค่ากลับเป็นค่าเริ่มต้น (stripSearchParams จะเอาออกจาก URL ให้)
  const resetFilters = () => void navigate({ search: {} })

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
          onResetFilters={resetFilters}
          actions={actions}
          pendingIds={decision.pendingIds}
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

/** ปุ่มของแต่ละแถว · null = ผู้ใช้ไม่มีสิทธิ์ทำอะไรเลย (ไม่แสดงคอลัมน์) */
interface RowActions {
  canApprove: boolean
  canReject: boolean
  onApprove: (id: string) => void
  onReject: (id: string) => void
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
  actions: RowActions | null
  pendingIds: ReadonlySet<string>
  onPageChange: (page: number) => void
  onPageSizeChange: (size: ProposalSearch['pageSize']) => void
  onResetFilters: () => void
}

/** 4 สถานะ: loading, error, empty, success */
function ProposalsBody({
  query,
  search,
  actions,
  pendingIds,
  onPageChange,
  onPageSizeChange,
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
        <ProposalTable rows={items} stale={query.isPlaceholderData} actions={actions} pendingIds={pendingIds} />
        <TablePagination
          component="div"
          count={total}
          // TablePagination นับหน้าจาก 0 แต่ URL นับจาก 1 (คนอ่าน URL นับจาก 1)
          page={search.page - 1}
          rowsPerPage={search.pageSize}
          rowsPerPageOptions={[...PAGE_SIZES]}
          onPageChange={(_, zeroBased) => onPageChange(zeroBased + 1)}
          onRowsPerPageChange={(e) => onPageSizeChange(Number(e.target.value) as ProposalSearch['pageSize'])}
          labelRowsPerPage="แถวต่อหน้า"
          labelDisplayedRows={({ from, to, count }) =>
            `${from.toLocaleString()}–${to.toLocaleString()} จาก ${count.toLocaleString()}`
          }
          getItemAriaLabel={(type) => (type === 'next' ? 'หน้าถัดไป' : type === 'previous' ? 'หน้าก่อนหน้า' : type)}
          showFirstButton={false}
        />
      </Paper>
    </Stack>
  )
}

const NUMBER = new Intl.NumberFormat('th-TH')

interface TableProps {
  rows: OrderProposal[]
  stale: boolean
  actions: RowActions | null
  pendingIds: ReadonlySet<string>
}

function ProposalTable({ rows, stale, actions, pendingIds }: TableProps) {
  return (
    // stale = กำลังแสดงข้อมูลของหน้าก่อนระหว่างรอหน้าใหม่ → ทำให้จางลงและบอก screen reader ว่ากำลังโหลด
    <TableContainer sx={{ maxHeight: 600, opacity: stale ? 0.5 : 1, transition: 'opacity 150ms' }} aria-busy={stale}>
      <Table size="small" stickyHeader aria-label="รายการใบเสนอสั่งของ">
        <TableHead>
          <TableRow>
            <TableCell>ID</TableCell>
            <TableCell>SKU</TableCell>
            <TableCell>สินค้า</TableCell>
            <TableCell>สาขา</TableCell>
            <TableCell align="right">คงเหลือ</TableCell>
            <TableCell align="right">กำลังมา</TableCell>
            <TableCell align="right">คาดการณ์/วัน</TableCell>
            <TableCell align="right">ระบบแนะนำ</TableCell>
            <TableCell align="right">แก้เป็น</TableCell>
            <TableCell>สถานะ</TableCell>
            {actions && <TableCell>การดำเนินการ</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((p) => {
            const pending = pendingIds.has(p.id)
            return (
              <TableRow key={p.id} hover>
                <TableCell>{p.id}</TableCell>
                <TableCell>{p.sku}</TableCell>
                <TableCell>{p.productName}</TableCell>
                <TableCell>{p.locationId}</TableCell>
                <TableCell align="right">{NUMBER.format(p.onHand)}</TableCell>
                <TableCell align="right">{NUMBER.format(p.onOrder)}</TableCell>
                <TableCell align="right">{NUMBER.format(p.forecastDaily)}</TableCell>
                <TableCell align="right">{NUMBER.format(p.suggestedQty)}</TableCell>
                <TableCell align="right">{p.finalQty === null ? '—' : NUMBER.format(p.finalQty)}</TableCell>
                <TableCell>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    <StatusChip status={p.status} />
                    {/* optimistic: สถานะที่เห็นยังไม่ได้รับการยืนยันจากเซิร์ฟเวอร์ ต้องบอกผู้ใช้ */}
                    {pending && <CircularProgress size={14} aria-label={`กำลังบันทึก ${p.id}`} />}
                  </Stack>
                </TableCell>
                {actions && (
                  <TableCell>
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
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </TableContainer>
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
