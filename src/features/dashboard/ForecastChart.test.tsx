// สัปดาห์ 3 วัน 3: กราฟวาดตามกับดัก 4 ข้อจริงไหม (ดูที่ SVG ที่ Recharts วาด)
// ใส่ width คงที่: jsdom ไม่คำนวณขนาดกล่อง แบบ responsive จะได้กว้าง 0 แล้วไม่วาดอะไร

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ForecastPoint } from '../../domain/types'
import { toDailySeries, toExceptionBars, toWeeklySeries } from './chartData'
import { ExceptionsByTypeChart } from './ExceptionsByTypeChart'
import { ForecastChart } from './ForecastChart'

const day = (date: string, actual: number | null, forecast = 10): ForecastPoint => ({
  date,
  forecast,
  actual,
  onHand: 100,
})

/** จำนวนช่วงของเส้น (คำสั่ง M ใน path = เริ่มเส้นใหม่) · เส้นขาด 1 ที่ = 2 ช่วง */
const segments = (path: Element | null) => (path?.getAttribute('d')?.match(/M/g) ?? []).length
const actualPath = (c: HTMLElement) => c.querySelectorAll('path.recharts-line-curve')[1] // [0] คาดการณ์ · [1] ขายจริง
/** ป้ายตัวเลขบนแกน · Recharts 3 วางป้ายไว้ในกลุ่มแยก (.recharts-yAxis-tick-labels) ไม่ได้อยู่ใน .recharts-yAxis */
const ticks = (c: HTMLElement, axis: 'x' | 'y') =>
  [...c.querySelectorAll(`.recharts-${axis}Axis-tick-labels .recharts-cartesian-axis-tick-value`)].map(
    (t) => t.textContent,
  )

describe('กราฟ forecast', () => {
  it('วันที่ไม่มีข้อมูล = เส้นขาด (ไม่ลากผ่าน ไม่ตกไปที่ 0) · ค่าที่อยู่โดดๆ วาดเป็นจุด', () => {
    const series = toDailySeries([
      day('2026-11-23', 8),
      day('2026-11-24', 9),
      day('2026-11-25', null),
      day('2026-11-26', 7), // อยู่โดดๆ ระหว่างวันที่ไม่มีข้อมูล
      day('2026-11-27', null),
      day('2026-11-28', 6),
      day('2026-11-29', 5),
    ])
    const { container } = render(<ForecastChart series={series} width={600} />)

    expect(segments(actualPath(container))).toBe(3) // 23–24 · 26 · 28–29
    expect(container.querySelectorAll('[data-testid="isolated-dot"]')).toHaveLength(1)
    // ถ้า null กลายเป็น 0 เส้นจะต่อกันเป็นช่วงเดียว (ลงไปแตะแกนล่าง)
  })

  it('แกน Y เริ่มที่ 0 แม้ค่าต่ำสุดอยู่สูงกว่ามาก', () => {
    const series = toDailySeries([day('2026-11-23', 95, 100), day('2026-11-24', 102, 100), day('2026-11-25', 98, 100)])
    const { container } = render(<ForecastChart series={series} width={600} />)
    expect(ticks(container, 'y')[0]).toBe('0')
  })

  it('รายสัปดาห์: สัปดาห์ที่ไม่ครบ 7 วันมีจุดกลวงทั้งสองเส้น และมีคำอธิบายใต้กราฟ', () => {
    // พฤหัส–อังคาร 13 วัน = 4 + 7 + 2
    const daily = Array.from({ length: 13 }, (_, i) =>
      day(new Date(Date.UTC(2026, 8, 3 + i)).toISOString().slice(0, 10), 10),
    )
    const { container, getByText } = render(<ForecastChart series={toWeeklySeries(daily)} width={600} />)
    expect(container.querySelectorAll('[data-testid="partial-dot"]')).toHaveLength(4) // 2 สัปดาห์ × 2 เส้น
    expect(getByText(/^จุดกลวง = สัปดาห์ที่ช่วงข้อมูลมีไม่ครบ 7 วัน/)).toBeInTheDocument()
  })
})

describe('กราฟ exception แยกตามประเภท', () => {
  it('แกนเริ่มที่ 0 · ประเภทที่นับได้ 0 ยังมีชื่ออยู่บนแกน', () => {
    const { container } = render(
      <ExceptionsByTypeChart bars={toExceptionBars({ OVERSTOCK: { HIGH: 500, MEDIUM: 300, LOW: 200 } })} width={600} />,
    )
    expect(ticks(container, 'x')[0]).toBe('0')
    expect(ticks(container, 'y')).toEqual(['สต๊อกเกิน', 'เสี่ยงของหมด', 'ไม่มี parameter', 'forecast พุ่ง', 'ซัพพลายเออร์ส่งช้า'])
  })
})
