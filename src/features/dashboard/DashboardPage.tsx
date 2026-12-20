// สัปดาห์ 3 วัน 3: หน้า Dashboard
//
// ข้อมูลแต่ละอย่างอยู่ที่ไหน
//   สรุปจำนวน (proposal, exception)   server state → dashboardSummaryQuery
//   ประวัติ forecast ของคู่ที่เลือก      server state → forecastHistoryQuery (รายวันเสมอ)
//   SKU / สาขา / รายวันหรือรายสัปดาห์    URL          → ส่งลิงก์ "กราฟของสินค้านี้" ให้คนอื่นได้ กด back ได้
//   SKU ที่กำลังพิมพ์ (ยังไม่กดแสดง)      useState ในฟอร์ม (ใกล้ที่ใช้ · สัปดาห์ 3 วัน 1)
//   รายสัปดาห์                         คำนวณจากรายวันตอน render (useMemo) ไม่เก็บซ้ำ
//
// ตัวกรองอยู่แถวเดียวเหนือกราฟของมัน · แต่ละกราฟมีตาราง (ดูเป็นตาราง) ที่อ่านได้ครบทุกค่า

import {
  Box,
  Button,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { dashboardSummaryQuery, forecastHistoryQuery } from '../../api/dashboard'
import { locationListQuery } from '../../api/locations'
import { QueryBoundary } from '../../components/QueryBoundary'
import { formatFullDate, toDailySeries, toExceptionBars, toWeeklySeries } from './chartData'
import { ExceptionsByTypeChart, ExceptionsTable } from './ExceptionsByTypeChart'
import { ForecastChart } from './ForecastChart'
import { ForecastTable } from './ForecastTable'
import { SKU_PATTERN, type DashboardSearch, type Granularity } from './search'

const routeApi = getRouteApi('/_authenticated/dashboard')
const NUMBER = new Intl.NumberFormat('th-TH')

export function DashboardPage() {
  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">
        ภาพรวม (Dashboard)
      </Typography>
      <QueryBoundary>
        <SummarySection />
      </QueryBoundary>
      <ForecastSection />
    </Stack>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <Paper variant="outlined" component="section" aria-labelledby={id} sx={{ p: 2 }}>
      <Typography id={id} variant="h6" component="h2" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Paper>
  )
}

/**
 * ตารางของกราฟ: ซ่อนไว้ไม่ให้รก แต่กดเปิดได้ และ screen reader เห็นปุ่มเปิด
 * กล่องเลื่อนได้ต้อง focus ได้ (tabIndex 0 + ชื่อ): ในตารางไม่มีปุ่มให้ Tab เข้าไป คนใช้คีย์บอร์ดจะเลื่อนดูแถวล่างๆ ไม่ได้
 * (axe ใน Chrome จับได้: scrollable-region-focusable · jsdom ไม่รู้ว่ากล่องล้นจึงไม่เตือน)
 */
function TableView({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      component="details"
      sx={{ mt: 1.5, '& > summary': { cursor: 'pointer', color: 'primary.main', fontSize: 14 } }}
    >
      <summary>ดูเป็นตาราง</summary>
      <Box role="region" aria-label={label} tabIndex={0} sx={{ mt: 1, maxHeight: 360, overflow: 'auto' }}>
        {children}
      </Box>
    </Box>
  )
}

// ---------- สรุป + exception แยกตามประเภท ----------

function SummarySection() {
  const summary = useQuery({ ...dashboardSummaryQuery(), throwOnError: (_e, q) => q.state.data === undefined })
  const bars = useMemo(() => summary.data && toExceptionBars(summary.data.exceptionsByType), [summary.data])

  if (!summary.data || !bars) return <Skeleton variant="rounded" height={320} aria-label="กำลังโหลดสรุป" />
  const { openExceptions, proposalsByStatus } = summary.data
  return (
    <Stack spacing={2}>
      {/* ตัวเลขเดี่ยวไม่ต้องเป็นกราฟ: ตัวเลขใหญ่ + ป้าย */}
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Stat label="ใบเสนอรออนุมัติ" value={proposalsByStatus.PENDING_APPROVAL} />
        <Stat label="ใบเสนอฉบับร่าง" value={proposalsByStatus.DRAFT} />
        <Stat label="exception ที่ยังเปิดอยู่" value={openExceptions} />
      </Stack>
      <Section title="exception ที่ยังเปิดอยู่ แยกตามประเภท">
        <ExceptionsByTypeChart bars={bars} />
        <TableView label="ตาราง exception แยกตามประเภท">
          <ExceptionsTable bars={bars} />
        </TableView>
      </Section>
    </Stack>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Paper variant="outlined" sx={{ px: 2, py: 1.5, minWidth: 180 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" component="p" sx={{ fontWeight: 500 }}>
        {NUMBER.format(value)}
      </Typography>
    </Paper>
  )
}

// ---------- forecast เทียบยอดขายจริง ----------

function ForecastSection() {
  const search = routeApi.useSearch()
  const navigate = routeApi.useNavigate()
  // resetScroll: false · ค่าเริ่มต้นของ router คือเลื่อนกลับบนสุดทุกครั้งที่ไป URL ใหม่ (scrollRestoration ใน router.tsx)
  // หน้าอื่นตัวกรองอยู่บนสุดจึงไม่เห็น · ที่นี่ตัวกรองอยู่กลางหน้า กดรายสัปดาห์แล้วหน้าเด้งขึ้นบน (เจอในเบราว์เซอร์)
  const update = (patch: Partial<DashboardSearch>) =>
    void navigate({ search: (prev) => ({ ...prev, ...patch }), resetScroll: false })

  return (
    <Section title="คาดการณ์เทียบยอดขายจริง">
      <ForecastFilters value={search} onChange={update} />
      {/* resetKeys: เปลี่ยนสินค้า/สาขา = ข้อมูลชุดใหม่ ลองโหลดใหม่เองถ้าชุดก่อนโหลดไม่ได้ */}
      <QueryBoundary resetKeys={[search.sku, search.locationId]}>
        <ForecastBody search={search} />
      </QueryBoundary>
    </Section>
  )
}

function ForecastFilters({
  value,
  onChange,
}: {
  value: DashboardSearch
  onChange: (patch: Partial<DashboardSearch>) => void
}) {
  const locations = useQuery(locationListQuery())
  // SKU ที่กำลังพิมพ์ ยังไม่ส่งไป URL จนกด "แสดง" (แต่ละตัวอักษรไม่ต้องยิง request)
  // ค่าใน URL เปลี่ยนจากข้างนอก (back) → ใช้ค่าใหม่ (ปรับ state ระหว่าง render แบบ SearchBox)
  const [sku, setSku] = useState(value.sku)
  const [prevSku, setPrevSku] = useState(value.sku)
  const [error, setError] = useState<string | null>(null)
  if (value.sku !== prevSku) {
    setPrevSku(value.sku)
    setSku(value.sku)
    setError(null)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const next = sku.trim().toUpperCase()
    if (!SKU_PATTERN.test(next)) return setError('รูปแบบ SKU-000123')
    setError(null)
    onChange({ sku: next })
  }

  return (
    <Stack
      component="form"
      onSubmit={submit}
      direction="row"
      spacing={1.5}
      useFlexGap
      sx={{ flexWrap: 'wrap', alignItems: 'flex-start', mb: 2 }}
    >
      <TextField
        size="small"
        label="SKU"
        value={sku}
        onChange={(e) => setSku(e.target.value)}
        error={error !== null}
        helperText={error ?? ' '}
        sx={{ width: 160 }}
        autoComplete="off"
      />
      <TextField
        select
        size="small"
        label="สาขา"
        value={value.locationId}
        onChange={(e) => onChange({ locationId: e.target.value })}
        disabled={locations.isPending}
        helperText={locations.isError ? 'โหลดรายชื่อสาขาไม่ได้' : ' '}
        sx={{ minWidth: 220 }}
      >
        {!locations.data?.some((l) => l.id === value.locationId) && (
          <MenuItem value={value.locationId}>{value.locationId}</MenuItem>
        )}
        {locations.data?.map((l) => (
          <MenuItem key={l.id} value={l.id}>
            {l.id} · {l.name}
          </MenuItem>
        ))}
      </TextField>
      <Button type="submit" variant="outlined" sx={{ height: 40 }}>
        แสดง
      </Button>
      <ToggleButtonGroup
        size="small"
        exclusive
        value={value.granularity}
        onChange={(_, g: Granularity | null) => g && onChange({ granularity: g })}
        aria-label="ช่วงของแต่ละจุด"
        sx={{ ml: { md: 'auto' }, height: 40 }}
      >
        <ToggleButton value="day">รายวัน</ToggleButton>
        <ToggleButton value="week">รายสัปดาห์</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  )
}

function ForecastBody({ search }: { search: DashboardSearch }) {
  const history = useQuery({
    ...forecastHistoryQuery(search.sku, search.locationId),
    // เปลี่ยนสินค้าแล้วกราฟเดิมยังอยู่ระหว่างโหลด (ไม่กระพริบเป็น skeleton)
    placeholderData: keepPreviousData,
    throwOnError: (_e, q) => q.state.data === undefined,
  })
  const daily = history.data
  // คำนวณรายสัปดาห์จากรายวันในเครื่อง · สลับรายวัน/รายสัปดาห์ไม่ยิง request ใหม่ (granularity ไม่อยู่ใน query key)
  const series = useMemo(
    () => daily && (search.granularity === 'week' ? toWeeklySeries(daily) : toDailySeries(daily)),
    [daily, search.granularity],
  )

  if (!daily || !series) return <Skeleton variant="rounded" height={420} aria-label="กำลังโหลดกราฟ" />
  if (daily.length === 0) return <Typography color="text.secondary">ไม่มีข้อมูลของคู่นี้</Typography>

  const unit = search.granularity === 'week' ? 'เฉลี่ยต่อวันของแต่ละสัปดาห์ (จันทร์–อาทิตย์)' : 'รายวัน'
  return (
    <Box aria-busy={history.isPlaceholderData} sx={{ opacity: history.isPlaceholderData ? 0.5 : 1 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {search.sku} ที่ {search.locationId} · {formatFullDate(daily[0].date)} ถึง {formatFullDate(daily.at(-1)!.date)} ·
        หน่วยชิ้นต่อวัน {unit}
      </Typography>
      <ForecastChart series={series} />
      <TableView label="ตารางคาดการณ์เทียบยอดขายจริง (เลื่อนได้)">
        <ForecastTable series={series} caption={`คาดการณ์เทียบยอดขายจริง ${search.sku} ที่ ${search.locationId} ${unit}`} />
      </TableView>
    </Box>
  )
}
