// สัปดาห์ 1 วัน 1–2: หน้า Proposals
// วัน 1: useQuery + 4 สถานะ
// วัน 2: page / pageSize / ฟิลเตอร์อยู่ใน URL (URL คือ state เพียงที่เดียว ไม่มี useState ซ้ำ) + keepPreviousData
// วัน 3: ค้นหาระหว่างพิมพ์ (debounce) · ไม่มีโค้ดกัน race condition ในไฟล์นี้เลย เพราะ query key + signal จัดการให้ (ดู docs/notes/week1-day3.md)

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
  Typography,
  Button,
} from '@mui/material'
import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useState } from 'react'
import { proposalListQuery } from '../../api/proposals'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { StatusChip } from '../../components/StatusChip'
import type { OrderProposal, Paginated } from '../../domain/types'
import { ProposalFilterBar } from './ProposalFilterBar'
import { QueryLab } from './QueryLab'
import { hasActiveFilters, PAGE_SIZES, toProposalFilters, type ProposalSearch } from './search'

// getRouteApi: ใช้ hook ของ route '/proposals' แบบ type-safe โดยไม่ต้อง import ไฟล์ route (ไม่เกิด import วน)
const routeApi = getRouteApi('/proposals')

export function ProposalsPage() {
  const search = routeApi.useSearch()
  const navigate = routeApi.useNavigate()

  // เฉพาะไว้ทดลอง: ปรับ staleTime ของหน้านี้จาก QueryLab
  const [staleTime, setStaleTime] = useState(0)
  const query = useQuery({
    ...proposalListQuery(toProposalFilters(search)),
    staleTime,
    // เปลี่ยนหน้าหรือฟิลเตอร์ = key ใหม่ = ยังไม่มีข้อมูล ถ้าไม่ใส่ตัวนี้ตารางจะหายไปเป็น skeleton ทุกครั้ง (กระพริบ)
    // keepPreviousData: แสดงข้อมูลของ key ก่อนหน้าไว้ระหว่างรอ และตั้ง isPlaceholderData = true
    placeholderData: keepPreviousData,
  })

  /**
   * เปลี่ยน search params = navigate ไป URL ใหม่ (push เข้า history จึงกด back ได้)
   * เปลี่ยนฟิลเตอร์หรือขนาดหน้า → กลับไปหน้า 1 เสมอ (หน้า 37 ของฟิลเตอร์เดิมอาจไม่มีในฟิลเตอร์ใหม่)
   */
  function updateSearch(patch: Partial<ProposalSearch>, { replace = false }: { replace?: boolean } = {}) {
    const keepPage = Object.keys(patch).length === 1 && 'page' in patch
    void navigate({ search: (prev) => ({ ...prev, ...patch, ...(!keepPage && { page: 1 }) }), replace })
  }

  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.total / search.pageSize)) : null

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h5" component="h1">
          ใบเสนอสั่งของ (Proposals)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {query.data && totalPages
            ? `พบ ${query.data.total.toLocaleString()} รายการ · หน้า ${search.page} จาก ${totalPages.toLocaleString()}`
            : ' '}
        </Typography>
      </Box>

      <ProposalFilterBar
        value={search}
        onChange={updateSearch}
        // search: {} → ทุกค่ากลับเป็นค่าเริ่มต้น (stripSearchParams จะเอาออกจาก URL ให้)
        onReset={() => void navigate({ search: {} })}
      />

      <QueryLab query={query} staleTime={staleTime} onStaleTimeChange={setStaleTime} />

      <ProposalsBody
        query={query}
        search={search}
        onPageChange={(page) => updateSearch({ page })}
        onPageSizeChange={(pageSize) => updateSearch({ pageSize })}
        onResetFilters={() => void navigate({ search: {} })}
      />
    </Stack>
  )
}

interface BodyProps {
  query: UseQueryResult<Paginated<OrderProposal>>
  search: ProposalSearch
  onPageChange: (page: number) => void
  onPageSizeChange: (size: ProposalSearch['pageSize']) => void
  onResetFilters: () => void
}

/** 4 สถานะ: loading, error, empty, success */
function ProposalsBody({ query, search, onPageChange, onPageSizeChange, onResetFilters }: BodyProps) {
  // 1) loading ครั้งแรก: ยังไม่มีข้อมูลใน cache เลย (ครั้งต่อไปจะมี placeholder จาก keepPreviousData)
  if (query.isPending) return <TableSkeleton />

  // 2) error และไม่มีข้อมูลให้แสดง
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
        <ProposalTable rows={items} stale={query.isPlaceholderData} />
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

function ProposalTable({ rows, stale }: { rows: OrderProposal[]; stale: boolean }) {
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
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((p) => (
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
                <StatusChip status={p.status} />
              </TableCell>
            </TableRow>
          ))}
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
