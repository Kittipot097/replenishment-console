// สัปดาห์ 2 วัน 3: หน้า All exceptions · โหลด 50,000 แถวครั้งเดียว แล้วกรอง/เรียง/เลื่อนดูในเครื่อง
//
// ข้อมูลแต่ละชิ้นอยู่ที่ไหน
//   รายการ exception ทั้งหมด     server state → TanStack Query (key เดียว ไม่มีตัวกรองใน key)
//   ตัวกรอง / การเรียง / โหมดวาด  URL          → route search (back ได้ ส่งลิงก์ได้)
//   แถวไหนอยู่ในจอ / scrollTop   DOM          → TanStack Virtual อ่านจาก element เอง ไม่ใช่ React state ของเรา
//                                              router จำตำแหน่งต่อ URL และคืนให้เมื่อกด back (router.tsx)

import { Alert, Button, FormControlLabel, Paper, Skeleton, Stack, Switch, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { allExceptionsQuery } from '../../api/exceptions'
import { QueryBoundary } from '../../components/QueryBoundary'
import { ExceptionFilterBar } from './ExceptionFilterBar'
import { ExceptionTable } from './ExceptionTable'
import type { ExceptionSearch } from './search'

const routeApi = getRouteApi('/_authenticated/exceptions')

const TIME = new Intl.DateTimeFormat('th-TH', { timeStyle: 'short', timeZone: 'Asia/Bangkok' })

export function ExceptionsPage() {
  const search = routeApi.useSearch()
  const navigate = routeApi.useNavigate()

  function updateSearch(patch: Partial<ExceptionSearch>, { replace = false }: { replace?: boolean } = {}) {
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace })
  }
  // เก็บการเรียงและโหมดวาดไว้: ไม่ใช่ตัวกรอง
  const resetFilters = () => void navigate({ search: (prev) => ({ sort: prev.sort, render: prev.render }) })

  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Exception ทั้งหมด (All exceptions)
      </Typography>

      <ExceptionFilterBar value={search} onChange={updateSearch} onReset={resetFilters} />

      {/* ไว้วัดผลเท่านั้น (notes วันนี้): ปิด virtualization = วาดทุกแถวลง DOM แบบก่อนทำวันนี้ */}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <FormControlLabel
          control={
            <Switch
              checked={search.render === 'all'}
              onChange={(e) => updateSearch({ render: e.target.checked ? 'all' : 'virtual' })}
            />
          }
          label="วาดทุกแถว (ปิด virtualization เพื่อวัดผล)"
        />
      </Stack>
      {search.render === 'all' && (
        <Alert severity="warning">
          โหมดวัดผล: ทุกแถวที่ผ่านตัวกรองอยู่ใน DOM · 50,000 แถวทำให้หน้าค้างหลายวินาทีทุกครั้งที่เปลี่ยนตัวกรองหรือการเรียง
        </Alert>
      )}

      <Paper variant="outlined">
        <QueryBoundary>
          <ExceptionResults search={search} onSortChange={(sort) => updateSearch({ sort })} />
        </QueryBoundary>
      </Paper>
    </Stack>
  )
}

function ExceptionResults({
  search,
  onSortChange,
}: {
  search: ExceptionSearch
  onSortChange: (sort: ExceptionSearch['sort']) => void
}) {
  const query = useQuery({
    ...allExceptionsQuery(),
    throwOnError: (_error, q) => q.state.data === undefined,
  })

  if (query.isPending) {
    return (
      <Stack spacing={1} sx={{ p: 2 }} aria-busy="true">
        <Typography variant="body2" color="text.secondary">
          กำลังโหลด exception ทั้งหมด…
        </Typography>
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} height={32} />
        ))}
      </Stack>
    )
  }
  if (!query.data) return null // throwOnError ส่งไปให้ QueryBoundary แล้ว

  return (
    <>
      {query.isRefetchError && (
        <Alert severity="warning" sx={{ m: 1 }}>
          โหลดข้อมูลล่าสุดไม่ได้ กำลังแสดงข้อมูลเมื่อ {TIME.format(query.dataUpdatedAt)}
        </Alert>
      )}
      <Stack direction="row" spacing={1} sx={{ px: 1.5, pt: 1, alignItems: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          ข้อมูลเมื่อ {TIME.format(query.dataUpdatedAt)}
        </Typography>
        <Button size="small" onClick={() => void query.refetch()} disabled={query.isFetching}>
          {query.isFetching ? 'กำลังโหลด…' : 'โหลดใหม่'}
        </Button>
      </Stack>
      <ExceptionTable rows={query.data.items} search={search} onSortChange={onSortChange} />
    </>
  )
}
