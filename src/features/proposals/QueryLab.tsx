// แผงทดลองของวันที่ 1: ดูสถานะของ query แบบ real-time และปรับ staleTime ได้
// Devtools บอกข้อมูลชุดเดียวกัน แต่แผงนี้วางคู่กับตาราง จึงเห็นได้ทันทีว่าอะไรเปลี่ยนตอนไหน
// ลบทิ้งได้เมื่อเข้าใจแล้ว (หรือย้ายไปไว้หลัง feature flag)

import { Chip, Paper, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import type { UseQueryResult } from '@tanstack/react-query'

const STALE_OPTIONS = [
  { value: 0, label: '0 (ค่าเริ่มต้น)' },
  { value: 30_000, label: '30 วินาที' },
]

interface Props {
  query: UseQueryResult<unknown>
  staleTime: number
  onStaleTimeChange: (ms: number) => void
}

const time = (ms: number) => (ms ? new Date(ms).toLocaleTimeString('th-TH') : '—')

export function QueryLab({ query, staleTime, onStaleTimeChange }: Props) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'grey.50' }} aria-label="Query lab">
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
        <Typography variant="caption" sx={{ fontWeight: 600 }}>
          Query lab
        </Typography>
        {/* status = มีข้อมูลหรือยัง (pending / error / success) */}
        <Chip size="small" label={`status: ${query.status}`} />
        {/* fetchStatus = queryFn กำลังทำงานอยู่ไหม (fetching / paused / idle) · แยกจาก status */}
        <Chip
          size="small"
          label={`fetchStatus: ${query.fetchStatus}`}
          color={query.fetchStatus === 'fetching' ? 'info' : 'default'}
        />
        <Chip size="small" label={query.isStale ? 'stale' : 'fresh'} color={query.isStale ? 'warning' : 'success'} />
        <Chip size="small" label={`failureCount: ${query.failureCount}`} />
        {/* true = กำลังแสดงข้อมูลของ key ก่อนหน้า (keepPreviousData) ระหว่างรอ key ใหม่ */}
        {query.isPlaceholderData && <Chip size="small" color="info" label="placeholder" />}
        <Typography variant="caption">ได้ข้อมูลล่าสุดเมื่อ {time(query.dataUpdatedAt)}</Typography>
        <Stack direction="row" spacing={1} sx={{ ml: 'auto', alignItems: 'center' }}>
          <Typography variant="caption">staleTime</Typography>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={staleTime}
            onChange={(_, v: number | null) => v !== null && onStaleTimeChange(v)}
            aria-label="staleTime"
          >
            {STALE_OPTIONS.map((o) => (
              <ToggleButton key={o.value} value={o.value} sx={{ py: 0.25 }}>
                {o.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </Stack>
      </Stack>
    </Paper>
  )
}
