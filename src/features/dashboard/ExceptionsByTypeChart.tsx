// กราฟแท่งแนวนอน: exception ที่ยังเปิดอยู่ แยกตามประเภท (สัปดาห์ 3 วัน 3)
//
// - ชุดข้อมูลเดียว (จำนวน) → สีเดียว ไม่มี legend · ชื่อประเภทอยู่ที่แกน ตัวเลขอยู่ปลายแท่ง (5 แท่ง ไม่รก)
// - แนวนอน: ชื่อประเภทภาษาไทยยาว อ่านได้ครบโดยไม่ต้องเอียงตัวหนังสือ
// - แกนเริ่ม 0 เสมอ: ความยาวแท่งคือค่า · แกนที่เริ่ม 500 ทำให้แท่ง 600 ดูยาวเป็น 2 เท่าของแท่ง 550
// - ประเภทที่นับได้ 0 ยังมีแถว (toExceptionBars เติมให้) · ความรุนแรงแยกอยู่ในตาราง

import { Box, Table, TableBody, TableCell, TableHead, TableRow, useTheme } from '@mui/material'
import { Bar, BarChart, CartesianGrid, LabelList, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import { SEVERITY_LABEL } from '../exceptions/search'
import { Y_DOMAIN, type ExceptionBar } from './chartData'
import { SERIES_COLOR } from './chartColors'

const NUMBER = new Intl.NumberFormat('th-TH')
const SEVERITY_ORDER = ['HIGH', 'MEDIUM', 'LOW'] as const

export function ExceptionsByTypeChart({ bars, width }: { bars: ExceptionBar[]; width?: number }) {
  const theme = useTheme()
  const axis = { stroke: theme.palette.divider, tick: { fill: theme.palette.text.secondary, fontSize: 12 } }
  const size = width ? { width, height: 240 } : { responsive: true, style: { width: '100%', height: 240 } }
  return (
    <BarChart
      {...size}
      data={bars}
      layout="vertical"
      margin={{ top: 4, right: 56, bottom: 0, left: 0 }}
      accessibilityLayer
    >
      <CartesianGrid horizontal={false} stroke={theme.palette.divider} />
      <XAxis
        type="number"
        domain={Y_DOMAIN}
        allowDecimals={false}
        tickFormatter={(v: number) => NUMBER.format(v)}
        {...axis}
      />
      <YAxis type="category" dataKey="label" width={136} {...axis} />
      <Tooltip content={BarTooltip} cursor={{ fill: theme.palette.action.hover }} />
      {/* แท่งหนาไม่เกิน 24px · ปลายมน 4px เฉพาะด้านค่า ด้านฐาน (0) เหลี่ยม */}
      <Bar
        dataKey="total"
        name="จำนวน"
        fill={SERIES_COLOR.actual}
        barSize={20}
        radius={[0, 4, 4, 0]}
        isAnimationActive={false}
      >
        <LabelList
          dataKey="total"
          position="right"
          fontSize={12}
          fill={theme.palette.text.primary}
          formatter={(v) => NUMBER.format(Number(v))}
        />
      </Bar>
    </BarChart>
  )
}

function BarTooltip({ active, payload }: TooltipContentProps) {
  const b = payload?.[0]?.payload as ExceptionBar | undefined
  if (!active || !b) return null
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1, p: 1, fontSize: 13 }}>
      <Box sx={{ fontWeight: 600 }}>
        {b.label}: {NUMBER.format(b.total)}
      </Box>
      {SEVERITY_ORDER.map((s) => (
        <Box key={s} sx={{ color: 'text.secondary' }}>
          ความรุนแรง{SEVERITY_LABEL[s]} {NUMBER.format(b.bySeverity[s])}
        </Box>
      ))}
    </Box>
  )
}

export function ExceptionsTable({ bars }: { bars: ExceptionBar[] }) {
  return (
    <Table size="small" aria-label="exception ที่ยังเปิดอยู่ แยกตามประเภทและความรุนแรง">
      <TableHead>
        <TableRow>
          <TableCell>ประเภท</TableCell>
          {SEVERITY_ORDER.map((s) => (
            <TableCell key={s} align="right">
              {SEVERITY_LABEL[s]}
            </TableCell>
          ))}
          <TableCell align="right">รวม</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {bars.map((b) => (
          <TableRow key={b.type}>
            <TableCell>{b.label}</TableCell>
            {SEVERITY_ORDER.map((s) => (
              <TableCell key={s} align="right">
                {NUMBER.format(b.bySeverity[s])}
              </TableCell>
            ))}
            <TableCell align="right">{NUMBER.format(b.total)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
