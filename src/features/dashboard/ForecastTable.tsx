// ตารางของกราฟ forecast (สัปดาห์ 3 วัน 3) · กราฟอ่านด้วย screen reader ไม่ได้ และสีส้มคอนทราสต์ต่ำ
// → ทุกค่าในกราฟต้องอ่านได้จากตารางนี้ รวมถึงจุดที่ไม่มีข้อมูลและสัปดาห์ที่ไม่ครบ
// สัปดาห์ 4 วัน 4: ใช้ DataTable กลาง (หน้าตาและสถานะว่างเหมือนตารางอื่น)

import { DataTable, type DataColumn } from '../../components/DataTable'
import { coverageNote, formatRange, type SeriesPoint } from './chartData'

const NUMBER = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 1 })

export function ForecastTable({ series, caption }: { series: SeriesPoint[]; caption: string }) {
  const columns: DataColumn<SeriesPoint>[] = [
    { key: 'period', header: series[0]?.days > 1 ? 'สัปดาห์' : 'วันที่', cell: (p) => formatRange(p.from, p.to) },
    { key: 'forecast', header: 'คาดการณ์ (ชิ้น/วัน)', align: 'right', cell: (p) => NUMBER.format(p.forecast) },
    {
      key: 'actual',
      header: 'ขายจริง (ชิ้น/วัน)',
      align: 'right',
      // null = ไม่มีข้อมูล ต่างจาก 0 = ขายไม่ได้เลย
      cell: (p) => (p.actual === null ? 'ไม่มีข้อมูล' : NUMBER.format(p.actual)),
    },
    { key: 'onHand', header: 'คงเหลือ (ชิ้น)', align: 'right', cell: (p) => NUMBER.format(p.onHand) },
    { key: 'note', header: 'หมายเหตุ', cell: (p) => coverageNote(p) ?? '' },
  ]
  return (
    <DataTable label={caption} columns={columns} rows={series} getRowKey={(p) => p.from} emptyTitle="ไม่มีข้อมูลของช่วงนี้" />
  )
}
