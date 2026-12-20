// สัปดาห์ 2 วัน 4: หน้าแก้ parameter ของคู่ SKU × สาขา (/parameters/$sku/$locationId)

import { Breadcrumbs, Link as MuiLink, Paper, Skeleton, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { createLink, getRouteApi } from '@tanstack/react-router'
import { locationListQuery } from '../../api/locations'
import { parameterQuery } from '../../api/parameters'
import { QueryBoundary } from '../../components/QueryBoundary'
import { useCan } from '../session/session'
import { ParameterForm } from './ParameterForm'

const routeApi = getRouteApi('/_authenticated/parameters/$sku/$locationId')
const RouterLink = createLink(MuiLink)

export function ParameterEditPage() {
  const { sku, locationId } = routeApi.useParams()
  const locations = useQuery(locationListQuery())
  const locationName = locations.data?.find((l) => l.id === locationId)?.name

  return (
    <Stack spacing={2}>
      <Breadcrumbs aria-label="ตำแหน่งในหน้า">
        <RouterLink to="/parameters">Parameters</RouterLink>
        <Typography color="text.primary">
          {sku} · {locationId}
        </Typography>
      </Breadcrumbs>
      <Typography variant="h5" component="h1">
        Replenishment parameter: {sku} ที่ {locationName ? `${locationName} (${locationId})` : locationId}
      </Typography>
      <Paper variant="outlined" sx={{ p: 2, maxWidth: 900 }}>
        <QueryBoundary resetKeys={[sku, locationId]}>
          <ParameterLoader sku={sku} locationId={locationId} />
        </QueryBoundary>
      </Paper>
    </Stack>
  )
}

function ParameterLoader({ sku, locationId }: { sku: string; locationId: string }) {
  const canEdit = useCan('parameter:edit')
  const query = useQuery({ ...parameterQuery(sku, locationId), throwOnError: (_e, q) => q.state.data === undefined })

  if (query.isPending) {
    return (
      <Stack spacing={2} aria-busy="true">
        <Typography variant="body2" color="text.secondary">
          กำลังโหลด parameter…
        </Typography>
        <Skeleton height={56} />
        <Skeleton height={56} />
      </Stack>
    )
  }
  if (query.data === undefined) return null // throwOnError ส่งไปให้ QueryBoundary แล้ว

  return (
    // key: route เดียวกันแต่ SKU/สาขาเปลี่ยน (เช่น กดลิงก์ไปคู่อื่น) React ใช้ component เดิม
    // useForm อ่าน defaultValues ครั้งเดียวตอน mount → ไม่มี key ฟอร์มจะยังแสดงค่าของคู่ก่อน (test จับได้)
    // ไม่ใส่ version ใน key: refetch แล้วได้เวอร์ชันใหม่ต้องไม่ล้างสิ่งที่ผู้ใช้พิมพ์ (ฟอร์มแสดง ConflictPanel แทน)
    <ParameterForm
      key={`${sku}|${locationId}`}
      sku={sku}
      locationId={locationId}
      initial={query.data}
      latest={query.data}
      canEdit={canEdit}
    />
  )
}
