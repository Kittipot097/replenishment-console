// integration test ของ flow "ฟิลเตอร์ → approve → error → rollback" (สัปดาห์ 4 วัน 1)
//
// กติกาของไฟล์นี้ (Testing Library Guiding Principles): test ทำได้แค่สิ่งที่ผู้ใช้ทำได้ และตรวจได้แค่สิ่งที่ผู้ใช้เห็น
//   - หา element ด้วย role + ชื่อที่อ่านออกเสียง (getByRole), label, ข้อความ · ไม่ใช้ class, data-testid, ตำแหน่ง td ตัวที่ n
//   - ไม่ import อะไรจากแอปเลย (ไม่มี queryClient, query key, store, hook) · login ผ่านหน้า login จริง
//   - คุมได้อย่างเดียวคือ "เซิร์ฟเวอร์" (MSW): ตอบ error, ตอบช้า · เพราะนั่นคือสิ่งที่อยู่นอกแอปจริงๆ
// test อื่นของหน้านี้ (ProposalsPage.decision.test.tsx) ลงลึกกว่า เช่น ดู cache ตอน refetch ชนกัน · ไฟล์นี้ตรวจว่าเรื่องทั้งเส้นใช้งานได้

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { cellText, columnTexts, createGate, logout, renderRoute, rowOf } from '../../test/utils'
// โหลด module ของหน้าไว้ก่อน ไม่ให้ครั้งแรกที่ router เปิดหน้านี้ต้องรอ Vite แปลงไฟล์ (เหตุผลเดียวกับ accessibility.test.tsx)
import './ProposalsPage'

afterEach(() => logout())

/** เซิร์ฟเวอร์รับคำสั่งอนุมัติครั้งถัดไปไว้ก่อน แล้วตอบ 500 เมื่อเปิดประตู */
function failNextApprove() {
  const gate = createGate()
  server.use(
    http.post(
      '*/api/proposals/:id/approve',
      async () => {
        await gate.promise
        return HttpResponse.json(
          { error: { code: 'INTERNAL', message: 'ระบบขัดข้อง', requestId: 'req_flow' } },
          { status: 500, headers: { 'x-request-id': 'req_flow' } },
        )
      },
      { once: true },
    ),
  )
  return gate
}

/**
 * รายการที่จะโหลดใหม่ครั้งถัดไปมาช้า (เน็ตช้า) · ใช้ตรวจว่า "สถานะกลับเป็นรออนุมัติ" เกิดจาก rollback ของหน้าจอเอง
 * ไม่ใช่จากข้อมูลใหม่ที่บังเอิญมาถึงเร็ว · ถ้าไม่กั้นไว้ test ผ่านแม้ลบ rollback ทิ้ง (สัปดาห์ 1 วัน 5 เจอมาแล้ว)
 */
function slowNextListLoad() {
  const gate = createGate()
  server.use(
    http.get(
      '*/api/proposals',
      async () => {
        await gate.promise
        return undefined // ไปต่อที่ handler จริง
      },
      { once: true },
    ),
  )
  return gate
}

it('approver กรองหาใบที่รออนุมัติของ SKU หนึ่ง → อนุมัติแต่เซิร์ฟเวอร์ error → สถานะกลับ ฟิลเตอร์ยังอยู่ → ลองใหม่สำเร็จ แถวออกจากรายการ', async () => {
  const user = userEvent.setup()

  // ---------- เข้าระบบ ----------
  await renderRoute('/proposals')
  await user.click(await screen.findByRole('button', { name: 'approver' }))
  let table = await screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })

  // ---------- กรอง: สถานะรออนุมัติ + ค้นหา SKU ----------
  const statusFilter = screen.getByRole('group', { name: 'กรองตามสถานะ' })
  await user.click(within(statusFilter).getByRole('button', { name: 'รออนุมัติ' }))
  await user.type(screen.getByRole('searchbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' }), 'SKU-0001')

  await waitFor(() => {
    table = screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
    const skus = columnTexts(table, 'SKU')
    expect(skus.length).toBeGreaterThan(1)
    expect(skus.every((s) => s.startsWith('SKU-0001'))).toBe(true)
    expect(new Set(columnTexts(table, 'สถานะ'))).toEqual(new Set(['รออนุมัติ']))
  })
  const rowsBefore = columnTexts(table, 'ID')
  const id = rowsBefore[0]!

  // ---------- อนุมัติ · เซิร์ฟเวอร์ยังไม่ตอบ ----------
  const serverAnswers = failNextApprove()
  await user.click(within(rowOf(table, id)).getByRole('button', { name: `อนุมัติ ${id}` }))

  // ผู้ใช้เห็นผลทันที (optimistic) และรู้ว่ายังบันทึกอยู่
  expect(cellText(table, rowOf(table, id), 'สถานะ')).toContain('อนุมัติแล้ว')
  expect(within(rowOf(table, id)).getByRole('progressbar', { name: `กำลังบันทึก ${id}` })).toBeInTheDocument()

  // ---------- เซิร์ฟเวอร์ตอบ 500 · รายการใหม่ยังมาไม่ถึง ----------
  const listLoad = slowNextListLoad()
  serverAnswers.open()

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(`อนุมัติ ${id} ไม่สำเร็จ`)
  expect(alert).toHaveTextContent('สถานะกลับเป็น “รออนุมัติ” แล้ว')
  expect(alert).toHaveTextContent('req_flow') // เลขอ้างอิงไว้แจ้งทีม
  // สถานะกลับโดยไม่ต้องรอเซิร์ฟเวอร์
  expect(cellText(table, rowOf(table, id), 'สถานะ')).toBe('รออนุมัติ')

  // ฟิลเตอร์ไม่หาย: ปุ่มสถานะยังกดอยู่ คำค้นยังอยู่ แถวชุดเดิมครบ
  expect(within(statusFilter).getByRole('button', { name: 'รออนุมัติ' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('searchbox', { name: 'ค้นหา SKU หรือชื่อสินค้า' })).toHaveValue('SKU-0001')
  expect(columnTexts(table, 'ID')).toEqual(rowsBefore)

  // รายการใหม่มาถึง: ตรงกับที่เซิร์ฟเวอร์เก็บไว้ (ยังรออนุมัติ) · ปุ่มกลับมากดได้
  listLoad.open()
  await waitFor(() => expect(within(rowOf(table, id)).getByRole('button', { name: `อนุมัติ ${id}` })).toBeEnabled())
  expect(cellText(table, rowOf(table, id), 'สถานะ')).toBe('รออนุมัติ')

  // ---------- ลองใหม่ (เซิร์ฟเวอร์กลับมาปกติ) ----------
  await user.click(within(alert).getByRole('button', { name: 'ลองใหม่' }))

  // อนุมัติแล้ว = ไม่ตรงกับฟิลเตอร์ "รออนุมัติ" อีกต่อไป → หายจากรายการเมื่อโหลดใหม่ · แถวอื่นอยู่ครบ
  await waitFor(() =>
    expect(columnTexts(screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' }), 'ID')).not.toContain(id),
  )
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  table = screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
  for (const other of rowsBefore.slice(1, 4)) expect(columnTexts(table, 'ID')).toContain(other)
})
