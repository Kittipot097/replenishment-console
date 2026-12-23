import { describe, expect, it } from 'vitest'
import type { ForecastPoint } from '../../domain/types'
import {
  coverageNote,
  formatDay,
  formatRange,
  mondayOf,
  toDailySeries,
  toExceptionBars,
  toWeeklySeries,
} from './chartData'

/** วันต่อกัน เริ่มจาก start · actual ใส่ null ได้ */
function days(start: string, rows: [forecast: number, actual: number | null, onHand?: number][]): ForecastPoint[] {
  const t = new Date(`${start}T00:00:00Z`).getTime()
  return rows.map(([forecast, actual, onHand = 100], i) => ({
    date: new Date(t + i * 86_400_000).toISOString().slice(0, 10),
    forecast,
    actual,
    onHand,
  }))
}

describe('วันที่ (กับดักเขตเวลา)', () => {
  // test ชุดนี้รันในเขตเวลา America/Los_Angeles (vite.config.ts → test.env.TZ) ซึ่งอยู่หลัง UTC
  // ถ้าโค้ดแปลง '2026-12-01' ด้วยเขตเวลาของเครื่อง จะได้ 30 พ.ย. · ที่ไทย (+7) และ CI (UTC) ไม่เห็นบั๊กนี้
  it('เครื่องที่ test รันอยู่หลัง UTC (ไม่อย่างนั้น test ข้างล่างไม่ได้พิสูจน์อะไร)', () => {
    expect(new Date('2026-12-01T00:00:00Z').getDate()).toBe(30)
  })

  it('แสดงวันที่ตามปฏิทินเสมอ ไม่ขึ้นกับเขตเวลาของเครื่อง', () => {
    expect(formatDay('2026-12-01')).toBe('1 ธ.ค.')
    expect(formatDay('2026-09-03')).toBe('3 ก.ย.')
  })

  it('วันจันทร์ของสัปดาห์ · ช่วงวันในเดือนเดียวกันและข้ามเดือน', () => {
    expect(mondayOf('2026-12-01')).toBe('2026-11-30') // อังคาร → จันทร์ก่อนหน้า
    expect(mondayOf('2026-11-29')).toBe('2026-11-23') // อาทิตย์ = วันสุดท้ายของสัปดาห์ ไม่ใช่วันแรก
    expect(mondayOf('2026-11-30')).toBe('2026-11-30')
    expect(formatRange('2026-11-23', '2026-11-29')).toBe('23–29 พ.ย.')
    expect(formatRange('2026-11-30', '2026-12-06')).toBe('30 พ.ย.–6 ธ.ค.')
  })
})

describe('ไม่มีข้อมูล ≠ 0', () => {
  it('รายวัน: actual ที่เป็น null ยังเป็น null · จุดที่ไม่มีเพื่อนบ้านถูกทำเครื่องหมายให้วาดเป็นจุด', () => {
    const s = toDailySeries(
      days('2026-11-23', [
        [10, 8],
        [10, null],
        [10, 9],
        [10, null],
        [10, 0],
      ]),
    )
    expect(s.map((p) => p.actual)).toEqual([8, null, 9, null, 0]) // 0 = ขายได้ศูนย์ชิ้นจริง ต่างจาก null
    expect(s.map((p) => p.isolated)).toEqual([true, false, true, false, true])
    expect(coverageNote(s[1])).toBe('ไม่มีข้อมูลยอดขาย')
    expect(coverageNote(s[4])).toBeNull()
  })

  it('รายสัปดาห์: ไม่มี actual เลยทั้งสัปดาห์ → null ไม่ใช่ 0', () => {
    const [week] = toWeeklySeries(
      days(
        '2026-11-23',
        Array.from({ length: 7 }, () => [10, null] as const),
      ),
    )
    expect(week.actual).toBeNull()
    expect(week.daysWithActual).toBe(0)
  })
})

describe('รวมรายวันเป็นรายสัปดาห์', () => {
  it('เฉลี่ยต่อวัน: วันที่ไม่มีข้อมูลไม่ถูกนับเป็น 0 (ผลรวมจะทำให้สัปดาห์นี้ดูขายตก)', () => {
    // จันทร์–อาทิตย์ ขายวันละ 10 ตรงตามคาด ยกเว้นพุธไม่มีข้อมูล
    const [week] = toWeeklySeries(
      days('2026-11-23', [
        [10, 10],
        [10, 10],
        [10, null],
        [10, 10],
        [10, 10],
        [10, 10],
        [10, 10],
      ]),
    )
    expect(week).toMatchObject({ forecast: 10, actual: 10, days: 7, daysWithActual: 6 })
    expect(coverageNote(week)).toBe('ยอดขายมี 6 จาก 7 วัน')
  })

  it('สัปดาห์ที่หัวท้ายช่วงไม่ครบ 7 วัน: แยกตามวันจันทร์ เฉลี่ยจากวันที่มี และบอกว่าไม่ครบ', () => {
    // พฤหัส 3 ก.ย. ถึง อังคาร 15 ก.ย. = 4 วัน + 7 วัน + 2 วัน (แบบเดียวกับช่วง 90 วันจริงของ mock)
    const s = toWeeklySeries(
      days(
        '2026-09-03',
        Array.from({ length: 13 }, (_, i) => [10, 10, 100 - i] as const),
      ),
    )
    expect(s.map((w) => [w.from, w.to, w.days])).toEqual([
      ['2026-09-03', '2026-09-06', 4],
      ['2026-09-07', '2026-09-13', 7],
      ['2026-09-14', '2026-09-15', 2],
    ])
    expect(s.map((w) => w.actual)).toEqual([10, 10, 10]) // ผลรวมจะได้ 40, 70, 20: สัปดาห์สุดท้ายดูเหมือนขายตก 70%
    expect(s.map((w) => w.label)).toEqual(['3–6 ก.ย.', '7–13 ก.ย.', '14–15 ก.ย.'])
    expect(coverageNote(s[2])).toBe('ช่วงข้อมูลมี 2 จาก 7 วัน')
    expect(coverageNote(s[1])).toBeNull()
  })

  it('คงเหลือ = ค่าของวันสุดท้ายในสัปดาห์ (ไม่เฉลี่ย ไม่รวม)', () => {
    const [week] = toWeeklySeries(
      days('2026-11-23', [
        [10, 10, 70],
        [10, 10, 60],
        [10, 10, 50],
      ]),
    )
    expect(week.onHand).toBe(50)
  })
})

describe('exception แยกตามประเภท', () => {
  it('ประเภทที่เซิร์ฟเวอร์ไม่ส่งมา = 0 (มีแถวเสมอ) · เรียงมากไปน้อย', () => {
    const bars = toExceptionBars({
      OVERSTOCK: { HIGH: 1, MEDIUM: 2, LOW: 3 },
      STOCKOUT_RISK: { HIGH: 10, MEDIUM: 0, LOW: 0 },
    })
    expect(bars.map((b) => [b.type, b.total])).toEqual([
      ['STOCKOUT_RISK', 10],
      ['OVERSTOCK', 6],
      ['MISSING_PARAMETER', 0],
      ['FORECAST_SPIKE', 0],
      ['SUPPLIER_DELAY', 0],
    ])
    expect(bars[1].bySeverity).toEqual({ HIGH: 1, MEDIUM: 2, LOW: 3 })
  })
})
