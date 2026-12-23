// สัปดาห์ 3 วัน 3: หน้า Dashboard ผ่าน router + mock API จริง
// กราฟตรวจใน ForecastChart.test.tsx (jsdom วาดกราฟ responsive ไม่ได้ เพราะกล่องกว้าง 0)
// ที่นี่ตรวจผ่าน "ดูเป็นตาราง" ซึ่งเป็นข้อมูลชุดเดียวกับกราฟ และเป็นทางที่ screen reader ใช้

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { forecastHistory, getDb } from '../../mocks/db'
import { server } from '../../mocks/node'
import { currentSearch, loginAs, logout, renderRoute } from '../../test/utils'
import { formatDay } from './chartData'
// โหลด Recharts ตอนเก็บ test (เหตุผลใน accessibility.test.tsx) · test แรกของไฟล์จะได้ไม่ต้องรอแปลงไฟล์ภายใน 3 วินาที
import './DashboardPage'

const NUMBER = new Intl.NumberFormat('th-TH')
const forecastTable = () => screen.findByRole('table', { name: /^คาดการณ์เทียบยอดขายจริง/ })
const rows = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((r) =>
      within(r)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    )

function countForecastRequests() {
  const calls: string[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname === '/api/dashboard/forecast') calls.push(url.search)
  })
  return calls
}

beforeEach(() => loginAs('viewer')) // viewer ดู dashboard ได้ (DOMAIN.md)
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('Dashboard', () => {
  it('ตัวเลขสรุปตรงกับข้อมูล', async () => {
    await renderRoute('/dashboard')
    const db = getDb()
    const pending = db.proposals.filter((p) => p.status === 'PENDING_APPROVAL').length
    const open = db.exceptions.filter((e) => e.status !== 'RESOLVED').length
    expect(await screen.findByText('ใบเสนอรออนุมัติ')).toBeInTheDocument()
    expect(screen.getByText('ใบเสนอรออนุมัติ').nextElementSibling).toHaveTextContent(NUMBER.format(pending))
    expect(screen.getByText('exception ที่ยังเปิดอยู่').nextElementSibling).toHaveTextContent(NUMBER.format(open))
  })

  it('ประเภทที่ไม่มี exception เปิดอยู่ (เซิร์ฟเวอร์ไม่ส่งมา) ยังมีแถวและเป็น 0', async () => {
    server.use(
      http.get('*/api/dashboard/summary', () =>
        HttpResponse.json({
          proposalsByStatus: { DRAFT: 1, PENDING_APPROVAL: 2, APPROVED: 3, REJECTED: 4 },
          exceptionsByType: { OVERSTOCK: { HIGH: 1, MEDIUM: 0, LOW: 0 } },
          openExceptions: 1,
        }),
      ),
    )
    await renderRoute('/dashboard')
    const table = await screen.findByRole('table', { name: /^exception ที่ยังเปิดอยู่/ })
    expect(rows(table)).toEqual([
      ['สต๊อกเกิน', '1', '0', '0', '1'],
      ['เสี่ยงของหมด', '0', '0', '0', '0'],
      ['ไม่มี parameter', '0', '0', '0', '0'],
      ['forecast พุ่ง', '0', '0', '0', '0'],
      ['ซัพพลายเออร์ส่งช้า', '0', '0', '0', '0'],
    ])
  })

  it('รายวัน: วันที่ไม่มีข้อมูลเขียนว่า "ไม่มีข้อมูล" ไม่ใช่ 0', async () => {
    await renderRoute('/dashboard')
    const table = await forecastTable()
    const history = forecastHistory('SKU-000001', 'ST-001')
    const missing = history.filter((p) => p.actual === null)
    expect(missing.length).toBeGreaterThan(0) // ข้อมูล mock ต้องมีวันที่ขาด ไม่อย่างนั้น test นี้ไม่ได้พิสูจน์อะไร

    // 90 แถวอยู่ในกล่องเลื่อน: ต้อง focus ได้ ไม่อย่างนั้นคนใช้คีย์บอร์ดเลื่อนดูไม่ได้ (axe ใน jsdom ไม่เห็น เพราะไม่รู้ว่ากล่องล้น)
    expect(screen.getByRole('region', { name: /^ตารางคาดการณ์เทียบยอดขายจริง/ })).toHaveAttribute('tabindex', '0')
    const byDate = new Map(rows(table).map((r) => [r[0], r]))
    expect(byDate.size).toBe(history.length)
    for (const p of missing)
      expect(byDate.get(formatDay(p.date))).toEqual([
        formatDay(p.date),
        expect.any(String),
        'ไม่มีข้อมูล',
        expect.any(String),
        'ไม่มีข้อมูลยอดขาย',
      ])
  })

  it('สลับเป็นรายสัปดาห์: ไม่ยิง request ใหม่ · 14 สัปดาห์ หัวท้ายบอกว่าไม่ครบ', async () => {
    const user = userEvent.setup()
    const calls = countForecastRequests()
    const { router } = await renderRoute('/dashboard')
    await forecastTable()
    expect(calls).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'รายสัปดาห์' }))
    await waitFor(() => expect(currentSearch(router).granularity).toBe('week'))
    const weeks = rows(await forecastTable())
    expect(weeks).toHaveLength(14) // พฤหัส 3 ก.ย. ถึง อังคาร 1 ธ.ค. = 4 + 12×7 + 2 วัน
    expect(weeks[0][4]).toMatch(/^ช่วงข้อมูลมี 4 จาก 7 วัน/)
    expect(weeks.at(-1)![4]).toMatch(/^ช่วงข้อมูลมี 2 จาก 7 วัน/)
    expect(calls).toHaveLength(1)
  })

  it('เปลี่ยน SKU: รูปแบบผิดบอกที่ช่อง (ไม่ไป URL) · พิมพ์ตัวเล็กได้', async () => {
    const user = userEvent.setup()
    const calls = countForecastRequests()
    const { router } = await renderRoute('/dashboard')
    await forecastTable()
    const sku = screen.getByRole('textbox', { name: 'SKU' })

    await user.clear(sku)
    await user.type(sku, 'abc{Enter}')
    expect(await screen.findByText('รูปแบบ SKU-000123')).toBeInTheDocument()
    expect(currentSearch(router).sku).toBe('SKU-000001')

    await user.clear(sku)
    await user.type(sku, 'sku-000002')
    await user.click(screen.getByRole('button', { name: 'แสดง' }))
    await waitFor(() => expect(currentSearch(router).sku).toBe('SKU-000002'))
    await waitFor(() => expect(calls.at(-1)).toContain('sku=SKU-000002'))
    expect(screen.queryByText('รูปแบบ SKU-000123')).not.toBeInTheDocument()
  })
})
