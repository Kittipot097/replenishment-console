// สัปดาห์ 1 วัน 1: หน้า Proposals ด้วย useQuery
// เทียบกับ features/playground/PlaygroundPage.tsx ที่ต้องจัดการ loading / error / ผลลัพธ์เองด้วย useState
// ที่นี่ไม่มี useState หรือ useEffect สำหรับข้อมูลจาก server เลย เพราะ server state อยู่ใน cache ของ TanStack Query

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
  TableRow,
  Typography,
} from '@mui/material'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import { useState } from 'react'
import { proposalListQuery } from '../../api/proposals'
import type { ProposalFilters } from '../../api/queryKeys'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { StatusChip } from '../../components/StatusChip'
import type { OrderProposal, Paginated } from '../../domain/types'
import { QueryLab } from './QueryLab'

// ประกาศไว้นอก component ให้เป็น object เดิมทุก render
// (ถ้าอยู่ใน component ก็ยังได้ cache เดียวกัน เพราะ key ถูก hash จากค่า ไม่ใช่จาก reference
//  แต่วันที่ 2 ค่านี้จะมาจาก URL แทน)
const FIRST_PAGE: ProposalFilters = { page: 1, pageSize: 50 }

export function ProposalsPage() {
  // เฉพาะไว้ทดลองในวันที่ 1: ปรับ staleTime ของหน้านี้จาก QueryLab
  const [staleTime, setStaleTime] = useState(0)
  const query = useQuery({ ...proposalListQuery(FIRST_PAGE), staleTime })

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h5" component="h1">
          ใบเสนอสั่งของ (Proposals)
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {query.data ? `ทั้งหมด ${query.data.total.toLocaleString()} รายการ · แสดงหน้า 1` : ' '}
        </Typography>
      </Box>

      <QueryLab query={query} staleTime={staleTime} onStaleTimeChange={setStaleTime} />

      <ProposalsBody query={query} />
    </Stack>
  )
}

/** แยก 4 สถานะให้ครบ: loading, error, empty, success */
function ProposalsBody({ query }: { query: UseQueryResult<Paginated<OrderProposal>> }) {
  // 1) loading ครั้งแรก: ยังไม่มีข้อมูลใน cache เลย
  if (query.isPending) return <TableSkeleton />

  // 2) error และไม่มีข้อมูลเก่าให้แสดง → แสดง error เต็มพื้นที่
  if (!query.data) return <ErrorState error={query.error} onRetry={() => query.refetch()} />

  // 3) empty
  if (query.data.items.length === 0) {
    return <EmptyState title="ไม่มีใบเสนอสั่งของ">ระบบจะสร้างรายการใหม่ทุกคืน</EmptyState>
  }

  // 4) success · ถ้ารีเฟรชเบื้องหลังล้มเหลว ยังแสดงข้อมูลเดิมได้ แต่ต้องบอกผู้ใช้ว่าข้อมูลอาจไม่ใช่ล่าสุด
  return (
    <Stack spacing={1}>
      {query.isError && <ErrorState compact error={query.error} onRetry={() => query.refetch()} />}
      <ProposalTable rows={query.data.items} refreshing={query.isFetching} />
    </Stack>
  )
}

const NUMBER = new Intl.NumberFormat('th-TH')

function ProposalTable({ rows, refreshing }: { rows: OrderProposal[]; refreshing: boolean }) {
  return (
    <Paper variant="outlined">
      {/* แถบบางๆ บอกว่ากำลังรีเฟรชเบื้องหลัง โดยไม่ซ่อนข้อมูลเดิม */}
      <Box sx={{ height: 4 }}>{refreshing && <LinearProgress aria-label="กำลังรีเฟรชข้อมูล" />}</Box>
      <TableContainer sx={{ maxHeight: 600 }}>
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
    </Paper>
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
