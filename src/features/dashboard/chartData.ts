// แปลงข้อมูลจาก API เป็นข้อมูลของกราฟ (สัปดาห์ 3 วัน 3) · เป็นฟังก์ชันล้วน ไม่มี React → test ได้ตรงๆ
//
// กับดัก 4 ข้อของ PLAN และสิ่งที่ไฟล์นี้ทำกับแต่ละข้อ:
//   1. แกนเริ่มที่ 0        → Y_DOMAIN ใช้ทุกกราฟ (กราฟแท่ง: ความยาวแท่ง = ค่า ถ้าแกนไม่เริ่ม 0 แท่งจะหลอกตา)
//   2. ไม่มีข้อมูล ≠ 0       → actual เป็น null ตลอดทาง ไม่มีที่ไหนแปลงเป็น 0 (?? 0, Number(null), บวกเข้าผลรวม)
//                            ส่วนจำนวน exception "ไม่มี key = 0 จริง" (นับแล้วไม่เจอ) → เติม 0 ให้ทุกประเภท
//   3. เขตเวลา              → วันที่ 'YYYY-MM-DD' คือวันในปฏิทิน ไม่มีเวลา · คำนวณและแสดงด้วย UTC เท่านั้น
//                            (ถ้าใช้เขตเวลาของเครื่อง เครื่องที่อยู่ทางตะวันตกของ UTC จะเห็น '2026-12-01' เป็น 30 พ.ย.)
//   4. รวมรายวันเป็นรายสัปดาห์ → "เฉลี่ยต่อวัน" ไม่ใช่ผลรวม (ข้อ 2.3 ใน notes):
//                            สัปดาห์หัวท้ายช่วงมีไม่ครบ 7 วัน และบางวันไม่มี actual · ผลรวมทำให้สัปดาห์เหล่านั้นดูขายตก

import type { ExceptionType, ForecastPoint, Severity } from '../../domain/types'
import { EXCEPTION_TYPES, TYPE_LABEL } from '../exceptions/search'

/** แกนตัวเลขทุกกราฟเริ่มที่ 0 · 'auto' = ปลายบนตามข้อมูล (Recharts ปัดเป็นเลขกลมให้) */
export const Y_DOMAIN: [number, 'auto'] = [0, 'auto']

const DAY_MS = 86_400_000
const utc = (date: string) => new Date(`${date}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)

const DAY_MONTH = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const DAY_ONLY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', timeZone: 'UTC' })
const FULL = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeZone: 'UTC' })

/** '2026-12-01' → '1 ธ.ค.' ในทุกเขตเวลา */
export const formatDay = (date: string) => DAY_MONTH.format(utc(date))
/** '2026-12-01' → '1 ธ.ค. 2569' */
export const formatFullDate = (date: string) => FULL.format(utc(date))

/** ช่วงวัน: '23–29 พ.ย.' หรือข้ามเดือน '30 พ.ย.–6 ธ.ค.' */
export function formatRange(from: string, to: string) {
  if (from === to) return formatDay(from)
  const sameMonth = from.slice(0, 7) === to.slice(0, 7)
  return `${sameMonth ? DAY_ONLY.format(utc(from)) : formatDay(from)}–${formatDay(to)}`
}

/** วันจันทร์ของสัปดาห์ที่วันนี้อยู่ (ไทยเริ่มสัปดาห์วันจันทร์ · getUTCDay: อาทิตย์ = 0) */
export const mondayOf = (date: string) => {
  const d = utc(date)
  return iso(new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY_MS))
}

/** หนึ่งจุดบนกราฟ · ใช้ทั้งรายวันและรายสัปดาห์ หน่วยเดียวกัน: ชิ้นต่อวัน */
export interface SeriesPoint {
  /** วันแรกของจุดนี้ (รายวัน = วันนั้น · รายสัปดาห์ = วันแรกที่มีข้อมูลในสัปดาห์) */
  from: string
  /** วันสุดท้ายของจุดนี้ */
  to: string
  label: string
  /** คาดการณ์ เฉลี่ยต่อวัน */
  forecast: number
  /** ขายจริง เฉลี่ยต่อวัน เฉพาะวันที่มีข้อมูล · null = ไม่มีข้อมูลเลยในช่วงนี้ (ห้ามเป็น 0) */
  actual: number | null
  /** คงเหลือ ณ วันสุดท้ายของช่วง (ยอดคงเหลือเป็นค่า ณ เวลาหนึ่ง จึงไม่เฉลี่ยและไม่รวม) */
  onHand: number
  /** จำนวนวันในช่วงนี้ที่มีในข้อมูล (รายสัปดาห์: 1–7 · หัวท้ายช่วงข้อมูลอาจไม่ครบ) */
  days: number
  /** จำนวนวันที่มี actual */
  daysWithActual: number
  /** actual มีค่า แต่จุดข้างๆ ไม่มี → เส้นลากไม่ได้ ต้องวาดเป็นจุดไม่อย่างนั้นมองไม่เห็นเลย */
  isolated: boolean
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function toDailySeries(points: ForecastPoint[]): SeriesPoint[] {
  return markIsolated(
    points.map((p) => ({
      from: p.date,
      to: p.date,
      label: formatDay(p.date),
      forecast: p.forecast,
      actual: p.actual,
      onHand: p.onHand,
      days: 1,
      daysWithActual: p.actual === null ? 0 : 1,
      isolated: false,
    })),
  )
}

/**
 * รายสัปดาห์ (จันทร์–อาทิตย์) แบบเฉลี่ยต่อวัน
 * - forecast: เฉลี่ยทุกวันที่มีในสัปดาห์
 * - actual:   เฉลี่ยเฉพาะวันที่มีข้อมูล · ไม่มีเลยทั้งสัปดาห์ = null
 * - onHand:   ค่าของวันสุดท้ายที่มีในสัปดาห์
 * points ต้องเรียงตามวันที่ (API ส่งมาเรียงแล้ว)
 */
export function toWeeklySeries(points: ForecastPoint[]): SeriesPoint[] {
  const weeks: { monday: string; days: ForecastPoint[] }[] = []
  for (const p of points) {
    const monday = mondayOf(p.date)
    const last = weeks.at(-1)
    if (last?.monday === monday) last.days.push(p)
    else weeks.push({ monday, days: [p] })
  }
  return markIsolated(
    weeks.map(({ days }) => {
      const withActual = days.filter((d) => d.actual !== null)
      const from = days[0].date
      const to = days.at(-1)!.date
      return {
        from,
        to,
        label: formatRange(from, to),
        forecast: round1(days.reduce((s, d) => s + d.forecast, 0) / days.length),
        actual:
          withActual.length === 0 ? null : round1(withActual.reduce((s, d) => s + d.actual!, 0) / withActual.length),
        onHand: days.at(-1)!.onHand,
        days: days.length,
        daysWithActual: withActual.length,
        isolated: false,
      }
    }),
  )
}

function markIsolated(series: SeriesPoint[]): SeriesPoint[] {
  return series.map((p, i) => ({
    ...p,
    isolated: p.actual !== null && (series[i - 1]?.actual ?? null) === null && (series[i + 1]?.actual ?? null) === null,
  }))
}

/** ข้อความอธิบายจุดที่ข้อมูลไม่ครบ (ใช้ใน tooltip และตาราง) · ครบ = null */
export function coverageNote(p: SeriesPoint): string | null {
  if (p.days === 1) return p.actual === null ? 'ไม่มีข้อมูลยอดขาย' : null
  const parts = []
  if (p.days < 7) parts.push(`ช่วงข้อมูลมี ${p.days} จาก 7 วัน`)
  if (p.daysWithActual < p.days) parts.push(`ยอดขายมี ${p.daysWithActual} จาก ${p.days} วัน`)
  return parts.length ? parts.join(' · ') : null
}

export interface ExceptionBar {
  type: ExceptionType
  label: string
  total: number
  bySeverity: Record<Severity, number>
}

/**
 * exception ที่เปิดอยู่ แยกตามประเภท เรียงมากไปน้อย
 * ทุกประเภทมีแถวเสมอ: เซิร์ฟเวอร์ไม่ส่งประเภทที่นับได้ 0 มา · ถ้าไม่เติม แท่งของประเภทนั้นหายไปจากกราฟ
 * ผู้ใช้จะไม่รู้ว่า "ไม่มีปัญหา" หรือ "ไม่ได้นับ" (ตรงข้ามกับ actual ที่ null แปลว่าไม่รู้จริงๆ)
 */
export function toExceptionBars(byType: Partial<Record<ExceptionType, Record<Severity, number>>>): ExceptionBar[] {
  return EXCEPTION_TYPES.map((type) => {
    const s = byType[type]
    const bySeverity = { HIGH: s?.HIGH ?? 0, MEDIUM: s?.MEDIUM ?? 0, LOW: s?.LOW ?? 0 }
    return { type, label: TYPE_LABEL[type], total: bySeverity.HIGH + bySeverity.MEDIUM + bySeverity.LOW, bySeverity }
  }).sort((a, b) => b.total - a.total || EXCEPTION_TYPES.indexOf(a.type) - EXCEPTION_TYPES.indexOf(b.type))
}
