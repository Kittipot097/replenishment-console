// กราฟเส้น: คาดการณ์เทียบยอดขายจริง + กราฟคงเหลือแยกอีกอัน (สัปดาห์ 3 วัน 3)
//
// ทำไม 2 กราฟ ไม่ใช่กราฟเดียว 2 แกน Y: ยอดขาย (ชิ้น/วัน) กับคงเหลือ (ชิ้น) คนละหน่วยคนละขนาด
//   แกน Y สองข้างทำให้ "เส้นตัดกัน" ดูมีความหมายทั้งที่ขึ้นกับว่าเราตั้งสเกลแต่ละข้างไว้อย่างไร · แยกกราฟ ใช้แกน X ร่วมกัน
// สี: chartColors.ts · ส้มคอนทราสต์ต่ำ → ชื่อเส้นต้องอ่านได้โดยไม่ต้องดูสี: legend + ป้ายที่ปลายเส้น + ตาราง (ForecastTable)

import { Box, Typography, useTheme } from '@mui/material'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
  type DotItemDotProps,
  type LabelProps,
  type TooltipContentProps,
} from 'recharts'
import { SERIES_COLOR } from './chartColors'
import { coverageNote, formatRange, Y_DOMAIN, type SeriesPoint } from './chartData'

const NUMBER = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 1 })

interface Props {
  series: SeriesPoint[]
  /** ความกว้างคงที่ (px) · ไม่ใส่ = กว้างตามกล่อง (responsive) · test ใน jsdom ต้องใส่ เพราะ jsdom ไม่คำนวณขนาดกล่อง */
  width?: number
}

/** ขนาดกราฟ: ใส่ width = ขนาดคงที่ · ไม่ใส่ = ยืดตามกล่อง (responsive ของ Recharts 3 ใช้ CSS ปกติ) */
const sizeProps = (width: number | undefined, height: number) =>
  width ? { width, height } : { responsive: true, style: { width: '100%', height } }

export function ForecastChart({ series, width }: Props) {
  const theme = useTheme()
  const axis = { stroke: theme.palette.divider, tick: { fill: theme.palette.text.secondary, fontSize: 12 } }
  const last = (key: 'actual' | 'forecast') => series.findLastIndex((p) => p[key] !== null)

  return (
    <Box>
      <LineChart
        {...sizeProps(width, 280)}
        data={series}
        margin={{ top: 8, right: 72, bottom: 0, left: 0 }}
        // ไม่มีผลต่อ screen reader มากนัก (SVG) แต่ทำให้กด Tab เข้ากราฟแล้วเลื่อน tooltip ด้วยลูกศรได้
        accessibilityLayer
      >
        {/* เส้นตารางแนวนอนบางๆ อย่างเดียว ไม่ใช้เส้นประ (ประ = รบกวนตา และดูเหมือนเส้นอ้างอิง) */}
        <CartesianGrid vertical={false} stroke={theme.palette.divider} />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={24} />
        <YAxis domain={Y_DOMAIN} allowDecimals={false} width={48} {...axis} />
        <Tooltip content={ForecastTooltip} />
        {/* ชื่อใน legend ใช้สีข้อความ ไม่ใช่สีเส้น (สีส้มบนพื้นขาวอ่านยาก) · สีของเส้นอยู่ที่ไอคอนข้างชื่อ */}
        <Legend
          verticalAlign="top"
          align="left"
          height={28}
          formatter={(value) => <span style={{ color: theme.palette.text.primary }}>{value}</span>}
        />
        <Line
          dataKey="forecast"
          name="คาดการณ์"
          stroke={SERIES_COLOR.forecast}
          strokeWidth={2}
          dot={pointDot(SERIES_COLOR.forecast)}
          isAnimationActive={false}
          label={endLabel(last('forecast'), 'คาดการณ์', SERIES_COLOR.forecast)}
        />
        {/* connectNulls={false} (ค่าเริ่มต้น เขียนไว้ให้เห็น): วันที่ไม่มีข้อมูล = เส้นขาด ไม่ใช่ลากผ่านหรือตกไปที่ 0 */}
        <Line
          dataKey="actual"
          name="ขายจริง"
          stroke={SERIES_COLOR.actual}
          strokeWidth={2}
          connectNulls={false}
          dot={pointDot(SERIES_COLOR.actual)}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
          label={endLabel(last('actual'), 'ขายจริง', SERIES_COLOR.actual)}
        />
      </LineChart>
      {series.some(isPartialWeek) && (
        <Typography variant="caption" color="text.secondary" component="p">
          จุดกลวง = สัปดาห์ที่ช่วงข้อมูลมีไม่ครบ 7 วัน (หัวและท้ายช่วง) · เทียบคาดการณ์กับขายจริงในสัปดาห์เดียวกันได้ แต่อย่าเทียบกับสัปดาห์อื่น:
          วันในสัปดาห์ต่างกัน (เสาร์–อาทิตย์ขายมากกว่า)
        </Typography>
      )}

      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 2, mb: 0.5 }}>
        คงเหลือ ณ สิ้นวัน{series[0]?.days > 1 ? 'สุดท้ายของสัปดาห์' : ''} (ชิ้น)
      </Typography>
      <LineChart {...sizeProps(width, 140)} data={series} margin={{ top: 4, right: 72, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={theme.palette.divider} />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={24} />
        {/* กราฟเตี้ย: 3 ขีด (0, กลาง, บน) · ค่าเริ่มต้น 5 ขีดชนกัน Recharts ซ่อนบางขีด ระยะเลยดูไม่เท่ากัน (0, 15, 30, 60) */}
        <YAxis domain={Y_DOMAIN} allowDecimals={false} width={48} tickCount={3} {...axis} />
        <Tooltip content={ForecastTooltip} />
        <Line
          dataKey="onHand"
          name="คงเหลือ"
          stroke={SERIES_COLOR.onHand}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </Box>
  )
}

const isPartialWeek = (p: SeriesPoint) => p.days > 1 && p.days < 7

/**
 * จุดที่วาดเฉพาะเมื่อจำเป็น (90 จุดถ้าวาดทุกวัน กราฟจะรก) · ขนาด ≥ 8px + ขอบสีพื้นหลัง 2px ให้เห็นแม้ทับเส้นอื่น
 * - จุดทึบ: ค่าที่ทั้งสองข้างไม่มีข้อมูล ลากเส้นไปหาใครไม่ได้ → ถ้าไม่มีจุดจะมองไม่เห็นค่านี้เลย
 * - จุดกลวง: สัปดาห์ที่ไม่ครบ 7 วัน → ค่าเฉลี่ยมาจากวันในสัปดาห์คนละชุดกับสัปดาห์อื่น ต้องบอกให้เห็นบนกราฟ ไม่ใช่แค่ใน tooltip
 */
function pointDot(color: string) {
  return function PointDot({ cx, cy, payload, dataKey }: DotItemDotProps) {
    const p = payload as SeriesPoint | undefined
    if (!p || cx == null || cy == null) return null
    if (isPartialWeek(p))
      return <circle cx={cx} cy={cy} r={4} fill="#fff" stroke={color} strokeWidth={2} data-testid="partial-dot" />
    if (dataKey === 'actual' && p.isolated)
      return <circle cx={cx} cy={cy} r={4} fill={color} stroke="#fff" strokeWidth={2} data-testid="isolated-dot" />
    return null
  }
}

/** ชื่อเส้นที่ปลายเส้น (จุดสุดท้ายที่มีค่า) · ตัวหนังสือใช้สีข้อความ ไม่ใช่สีเส้น มีขีดสีเล็กๆ บอกว่าเป็นเส้นไหน */
function endLabel(index: number, text: string, color: string) {
  return function EndLabel({ x, y, index: i }: LabelProps & { index?: number }) {
    if (i !== index || typeof x !== 'number' || typeof y !== 'number') return null
    return (
      <g>
        <line x1={x + 6} x2={x + 14} y1={y} y2={y} stroke={color} strokeWidth={2} />
        <text x={x + 18} y={y} dy="0.35em" fontSize={12} fill="currentColor">
          {text}
        </text>
      </g>
    )
  }
}

/** ค่าที่ไม่มีข้อมูลต้องเขียนว่าไม่มี · tooltip ของ Recharts เองจะข้ามค่า null ไปเฉยๆ (ผู้ใช้คิดว่าลืมแสดง) */
function ForecastTooltip({ active, payload }: TooltipContentProps) {
  const p = payload?.[0]?.payload as SeriesPoint | undefined
  if (!active || !p) return null
  const note = coverageNote(p)
  return (
    <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1, p: 1, fontSize: 13 }}>
      <Box sx={{ fontWeight: 600, mb: 0.5 }}>{formatRange(p.from, p.to)}</Box>
      <Row color={SERIES_COLOR.forecast} label="คาดการณ์" value={`${NUMBER.format(p.forecast)} ชิ้น/วัน`} />
      <Row
        color={SERIES_COLOR.actual}
        label="ขายจริง"
        value={p.actual === null ? 'ไม่มีข้อมูล' : `${NUMBER.format(p.actual)} ชิ้น/วัน`}
      />
      <Row color={SERIES_COLOR.onHand} label="คงเหลือ" value={`${NUMBER.format(p.onHand)} ชิ้น`} />
      {note && <Box sx={{ color: 'text.secondary', mt: 0.5 }}>{note}</Box>}
    </Box>
  )
}

function Row({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <Box component="span" sx={{ width: 10, height: 2, bgcolor: color, flexShrink: 0 }} />
      <span>{label}</span>
      <Box component="span" sx={{ ml: 'auto', pl: 2, fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Box>
    </Box>
  )
}
