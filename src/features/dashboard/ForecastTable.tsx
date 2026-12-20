// ตารางของกราฟ forecast (สัปดาห์ 3 วัน 3) · กราฟอ่านด้วย screen reader ไม่ได้ และสีส้มคอนทราสต์ต่ำ
// → ทุกค่าในกราฟต้องอ่านได้จากตารางนี้ รวมถึงจุดที่ไม่มีข้อมูลและสัปดาห์ที่ไม่ครบ

import { Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import { coverageNote, formatRange, type SeriesPoint } from './chartData'

const NUMBER = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 1 })

export function ForecastTable({ series, caption }: { series: SeriesPoint[]; caption: string }) {
  return (
    <Table size="small" aria-label={caption}>
      <TableHead>
        <TableRow>
          <TableCell>{series[0]?.days > 1 ? 'สัปดาห์' : 'วันที่'}</TableCell>
          <TableCell align="right">คาดการณ์ (ชิ้น/วัน)</TableCell>
          <TableCell align="right">ขายจริง (ชิ้น/วัน)</TableCell>
          <TableCell align="right">คงเหลือ (ชิ้น)</TableCell>
          <TableCell>หมายเหตุ</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {series.map((p) => (
          <TableRow key={p.from}>
            <TableCell>{formatRange(p.from, p.to)}</TableCell>
            <TableCell align="right">{NUMBER.format(p.forecast)}</TableCell>
            <TableCell align="right">{p.actual === null ? 'ไม่มีข้อมูล' : NUMBER.format(p.actual)}</TableCell>
            <TableCell align="right">{NUMBER.format(p.onHand)}</TableCell>
            <TableCell>{coverageNote(p) ?? ''}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
