// สัปดาห์ 1 วัน 5: อนุมัติ / ปฏิเสธแบบ optimistic
// ใช้ "ประตู" กั้น response ของเซิร์ฟเวอร์ไว้ จะได้ตรวจหน้าจอ "ระหว่าง" ที่รอได้แน่นอน (ก่อนเซิร์ฟเวอร์ตอบ = ค่าที่เราเดา)

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { decideProposal } from '../../api/proposals'
import { proposalKeys } from '../../api/queryKeys'
import type { OrderProposal, Paginated } from '../../domain/types'
import { setMockConfig } from '../../mocks/config'
import { server } from '../../mocks/node'
import { cellText, createGate, loginAs, logout, renderRoute, rowOf as rowIn } from '../../test/utils'

const APPROVE = '*/api/proposals/:id/approve'

const table = () => screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
const grid = () => screen.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
const rowOf = (id: string) => rowIn(grid(), id)
// หาคอลัมน์จากหัวคอลัมน์ "สถานะ" · เดิมอ่าน cell รองสุดท้าย (.at(-2)) → ย้ายคอลัมน์แล้ว 8 test ล้มทั้งที่แอปไม่ได้พัง (สัปดาห์ 4 วัน 1)
const statusOf = (id: string) => cellText(grid(), rowOf(id), 'สถานะ')
const approveButton = (id: string) => within(rowOf(id)).queryByRole('button', { name: `อนุมัติ ${id}` })
const savingIndicator = (id: string) => within(rowOf(id)).queryByRole('progressbar', { name: `กำลังบันทึก ${id}` })

/** id ของแถวที่รออนุมัติ n แถวแรกในหน้าที่แสดงอยู่ */
function pendingIds(n: number) {
  const ids = screen
    .getAllByRole('button', { name: /^อนุมัติ PRP-/ })
    .map((b) => b.getAttribute('aria-label')!.replace('อนุมัติ ', ''))
  expect(ids.length).toBeGreaterThanOrEqual(n)
  return ids.slice(0, n)
}

const serverError = (requestId = 'req_fail') =>
  HttpResponse.json(
    { error: { code: 'INTERNAL', message: 'boom', requestId } },
    { status: 500, headers: { 'x-request-id': requestId } },
  )

/** นับ request ตาม method + pathname */
function countRequests() {
  const counts = { listGet: 0, approvePost: 0 }
  server.events.on('request:start', ({ request }) => {
    const path = new URL(request.url).pathname
    if (request.method === 'GET' && path === '/api/proposals') counts.listGet++
    if (request.method === 'POST' && path.endsWith('/approve')) counts.approvePost++
  })
  return counts
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** GET list ครั้งถัดไปค้างไว้จนกว่าจะเปิดประตู (แล้วไปที่ handler จริง) · ใช้ดูหน้าจอ "ระหว่าง" รอ invalidate */
function holdNextListRefetch() {
  const gate = createGate()
  server.use(
    http.get(
      '*/api/proposals',
      async () => {
        await gate.promise
        return undefined
      },
      { once: true },
    ),
  )
  return gate
}

beforeEach(() => loginAs('approver'))
afterEach(() => {
  logout()
  server.events.removeAllListeners()
})

describe('สิทธิ์', () => {
  it('approver เห็นปุ่มเฉพาะแถวที่รออนุมัติ', async () => {
    await renderRoute('/proposals')
    const grid = await table()
    expect(screen.getByRole('columnheader', { name: 'การดำเนินการ' })).toBeInTheDocument()
    for (const id of pendingIds(3)) expect(statusOf(id)).toBe('รออนุมัติ')
    // แถวสถานะอื่นไม่มีปุ่ม (ค้นใน table เท่านั้น เพราะปุ่มกรอง "อนุมัติแล้ว" ด้านบนก็มีข้อความเดียวกัน)
    const approvedRow = within(grid)
      .getAllByRole('row')
      .slice(1)
      .find((r) => cellText(grid, r, 'สถานะ') === 'อนุมัติแล้ว')!
    // ตรวจตามชื่อ: ทุกแถวมีปุ่ม "ดูรายละเอียด" ที่ ID แล้ว (สัปดาห์ 2 วัน 5)
    expect(within(approvedRow).queryByRole('button', { name: /^(อนุมัติ|ปฏิเสธ) / })).not.toBeInTheDocument()
    expect(within(approvedRow).getByRole('button', { name: /^ดูรายละเอียด / })).toBeInTheDocument()
  })

  it('planner (ไม่มีสิทธิ์อนุมัติ) ไม่เห็นคอลัมน์การดำเนินการ', async () => {
    loginAs('planner')
    await renderRoute('/proposals')
    await table()
    expect(screen.queryByRole('columnheader', { name: 'การดำเนินการ' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^อนุมัติ PRP-/ })).not.toBeInTheDocument()
  })

  // สัปดาห์ 4 ติดตามงาน A4: สิทธิ์ถูกเปลี่ยนที่เซิร์ฟเวอร์ระหว่างที่หน้ายังเปิดอยู่ (token เดิมยังใช้ได้)
  it('approver ถูกลดเป็น viewer ระหว่างใช้งาน → กดอนุมัติแล้วบอกว่าไม่มีสิทธิ์ ไม่มีปุ่มลองใหม่ · ปุ่มอนุมัติทั้งคอลัมน์หายไปเอง', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await table()
    const [id] = pendingIds(1)
    setMockConfig({ latency: '0', errorRate: 0, roleChanges: { approver: 'viewer' } })
    try {
      await user.click(approveButton(id)!)

      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(`อนุมัติ ${id} ไม่สำเร็จ`)
      // ข้อความจากเซิร์ฟเวอร์ (describeError ของ 403 ส่ง message ต่อ) · บอกบทบาทปัจจุบัน ผู้ใช้จึงรู้ว่าสิทธิ์เปลี่ยน
      expect(alert).toHaveTextContent('บทบาท viewer ไม่มีสิทธิ์ proposal:approve')
      expect(within(alert).queryByRole('button', { name: 'ลองใหม่' })).not.toBeInTheDocument()
      // ไม่ต้อง reload หน้า: หน้าจอตรงกับสิทธิ์ปัจจุบัน ผู้ใช้จึงไม่กดปุ่มที่รู้อยู่แล้วว่าจะได้ 403 ซ้ำอีก
      expect(screen.queryByRole('columnheader', { name: 'การดำเนินการ' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^อนุมัติ PRP-/ })).not.toBeInTheDocument()
      await waitFor(() => expect(statusOf(id)).toBe('รออนุมัติ'))
    } finally {
      setMockConfig({ latency: '0', errorRate: 0 })
    }
  })
})

describe('อนุมัติแบบ optimistic', () => {
  it('เปลี่ยนสถานะทันทีก่อนเซิร์ฟเวอร์ตอบ พร้อมบอกว่ากำลังบันทึก · ตอบแล้วโหลด list ใหม่', async () => {
    const gate = createGate()
    server.use(
      http.post(APPROVE, async () => {
        await gate.promise
        return undefined // ปล่อยต่อไปที่ handler จริง
      }),
    )
    const counts = countRequests()
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await table()
    const [id] = pendingIds(1)
    const getsBefore = counts.listGet

    await user.click(approveButton(id)!)

    // เซิร์ฟเวอร์ยังไม่ตอบ แต่หน้าจอเปลี่ยนแล้ว
    expect(statusOf(id)).toBe('อนุมัติแล้ว')
    expect(savingIndicator(id)).toBeInTheDocument()
    expect(approveButton(id)).not.toBeInTheDocument()

    const refetch = holdNextListRefetch()
    gate.open()
    // เซิร์ฟเวอร์ตอบแล้ว แต่ list ใหม่ยังไม่มา → ยังบอกว่ากำลังบันทึก (onSettled คืน promise ของ invalidate)
    await waitFor(() => expect(counts.listGet).toBe(getsBefore + 1))
    expect(savingIndicator(id)).toBeInTheDocument()

    refetch.open()
    await waitFor(() => expect(savingIndicator(id)).not.toBeInTheDocument())
    expect(statusOf(id)).toBe('อนุมัติแล้ว')
    expect(counts.listGet).toBe(getsBefore + 1)
  })

  it('เซิร์ฟเวอร์ error → ย้อนสถานะกลับ + บอกว่าอะไรไม่สำเร็จ · ไม่ retry เอง · กดลองใหม่ได้', async () => {
    const gate = createGate()
    server.use(
      http.post(
        APPROVE,
        async () => {
          await gate.promise
          return serverError()
        },
        { once: true },
      ),
    )
    const counts = countRequests()
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await table()
    const [id] = pendingIds(1)

    await user.click(approveButton(id)!)
    expect(statusOf(id)).toBe('อนุมัติแล้ว')
    // กั้น list ที่จะโหลดใหม่หลัง error ไว้ก่อน ไม่อย่างนั้นข้อมูลจากเซิร์ฟเวอร์จะมาแก้สถานะให้เอง
    // แล้ว test จะผ่านแม้ไม่มี rollback (บนเน็ตจริง ผู้ใช้จะเห็น "อนุมัติแล้ว" ค้างอยู่จนกว่า list จะมา)
    const refetch = holdNextListRefetch()
    gate.open()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(`อนุมัติ ${id} ไม่สำเร็จ`)
    expect(alert).toHaveTextContent('สถานะกลับเป็น “รออนุมัติ” แล้ว')
    expect(alert).toHaveTextContent('req_fail')
    expect(statusOf(id)).toBe('รออนุมัติ')
    expect(counts.approvePost).toBe(1)
    refetch.open()
    await waitFor(() => expect(approveButton(id)).toBeEnabled())

    // handler ที่ล้มใช้ได้ครั้งเดียว ลองใหม่จึงไปที่ handler จริง
    await user.click(within(alert).getByRole('button', { name: 'ลองใหม่' }))
    await waitFor(() => expect(statusOf(id)).toBe('อนุมัติแล้ว'))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await waitFor(() => expect(savingIndicator(id)).not.toBeInTheDocument())
    expect(counts.approvePost).toBe(2)
  })

  it('มีคนอนุมัติไปก่อน (409) → ย้อนกลับ บอกเหตุผล ไม่มีปุ่มลองใหม่ แล้วโหลดสถานะจริงมาแสดง', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await table()
    const [id] = pendingIds(1)
    // อีกคนอนุมัติไปแล้วที่เซิร์ฟเวอร์ แต่หน้าจอเรายังเป็นรออนุมัติ
    await decideProposal({ id, action: 'approve' })
    expect(statusOf(id)).toBe('รออนุมัติ')

    await user.click(approveButton(id)!)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(`อนุมัติ ${id} ไม่สำเร็จ`)
    expect(alert).toHaveTextContent('มีคนดำเนินการกับรายการนี้ไปก่อน')
    expect(within(alert).queryByRole('button', { name: 'ลองใหม่' })).not.toBeInTheDocument()
    // invalidate หลัง error → ได้สถานะจริงจากเซิร์ฟเวอร์
    await waitFor(() => expect(statusOf(id)).toBe('อนุมัติแล้ว'))
    await waitFor(() => expect(savingIndicator(id)).not.toBeInTheDocument())
  })

  it('refetch ที่ค้างอยู่ไม่ทับค่าที่เพิ่งเปลี่ยน (cancelQueries ใน onMutate)', async () => {
    const user = userEvent.setup()
    const { queryClient } = await renderRoute('/proposals')
    await table()
    const [id] = pendingIds(1)

    // refetch ที่ค้างอยู่ จะตอบกลับด้วยข้อมูลเก่า (ก่อนอนุมัติ) หลังเราเปลี่ยนสถานะไปแล้ว
    const [[, staleBody]] = queryClient.getQueriesData<Paginated<OrderProposal>>({ queryKey: proposalKeys.lists() })
    const listGate = createGate()
    const approveGate = createGate()
    server.use(
      http.get(
        '*/api/proposals',
        async () => {
          await listGate.promise
          return HttpResponse.json(staleBody)
        },
        { once: true },
      ),
      http.post(APPROVE, async () => {
        await approveGate.promise
        return undefined
      }),
    )
    void queryClient.refetchQueries({ queryKey: proposalKeys.lists(), type: 'active' })

    await user.click(approveButton(id)!)
    expect(statusOf(id)).toBe('อนุมัติแล้ว')

    listGate.open()
    await wait(50) // ให้เวลา response เก่ากลับมา (ถ้าไม่ได้ถูกยกเลิก มันจะทับตรงนี้)
    expect(statusOf(id)).toBe('อนุมัติแล้ว')

    approveGate.open()
    await waitFor(() => expect(savingIndicator(id)).not.toBeInTheDocument())
    expect(statusOf(id)).toBe('อนุมัติแล้ว')
  })

  it('กดหลายแถวติดกัน: แถวที่ล้มย้อนกลับแถวเดียว · โหลด list ใหม่ครั้งเดียวหลังคำสั่งสุดท้ายเสร็จ', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await table()
    const [a, b] = pendingIds(2)
    const gateA = createGate()
    const gateB = createGate()
    server.use(
      http.post(APPROVE, async ({ params }) => {
        if (params.id === a) {
          await gateA.promise
          return serverError('req_a')
        }
        await gateB.promise
        return undefined
      }),
    )
    const counts = countRequests()

    await user.click(approveButton(a)!)
    await user.click(approveButton(b)!)
    expect([statusOf(a), statusOf(b)]).toEqual(['อนุมัติแล้ว', 'อนุมัติแล้ว'])

    // A ล้มก่อน · ถ้า rollback ด้วย snapshot ทั้ง list (ถ่ายไว้ก่อน B เปลี่ยน) B จะย้อนกลับไปด้วย
    gateA.open()
    await screen.findByRole('alert')
    expect(statusOf(a)).toBe('รออนุมัติ')
    expect(statusOf(b)).toBe('อนุมัติแล้ว')
    expect(counts.listGet).toBe(0) // B ยังค้างอยู่ → ยังไม่โหลดใหม่ (ไม่อย่างนั้น B จะกระพริบกลับเป็นรออนุมัติ)

    gateB.open()
    await waitFor(() => expect(savingIndicator(b)).not.toBeInTheDocument())
    expect(statusOf(b)).toBe('อนุมัติแล้ว')
    expect(counts.listGet).toBe(1)
  })
})

describe('ล้มหลายแถว', () => {
  it('รวมเป็นข้อความเดียวที่บอกครบทุกแถว · ลองใหม่เฉพาะแถวที่ลองได้', async () => {
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await table()
    const [a, b, c] = pendingIds(3)
    let failing = true
    server.use(
      http.post(APPROVE, ({ params }) => {
        if (!failing) return undefined
        if (params.id === c) {
          return HttpResponse.json(
            { error: { code: 'INVALID_TRANSITION', message: 'x', requestId: 'req_c' } },
            { status: 409 },
          )
        }
        return serverError(`req_${params.id === a ? 'a' : 'b'}`)
      }),
    )

    for (const id of [a, b, c]) await user.click(approveButton(id)!)

    const alert = await screen.findByRole('alert')
    await waitFor(() => expect(alert).toHaveTextContent('ไม่สำเร็จ 3 รายการ'))
    expect(alert).toHaveTextContent(`อนุมัติ ${a}: ระบบขัดข้องชั่วคราว`)
    expect(alert).toHaveTextContent(`อนุมัติ ${b}: ระบบขัดข้องชั่วคราว`)
    expect(alert).toHaveTextContent(`อนุมัติ ${c}: ข้อมูลเปลี่ยนไปแล้ว`)

    // 409 ลองใหม่ไม่ได้ → ปุ่มลองใหม่นับแค่ 2
    failing = false
    await user.click(within(alert).getByRole('button', { name: 'ลองใหม่ (2)' }))
    await waitFor(() => expect([statusOf(a), statusOf(b)]).toEqual(['อนุมัติแล้ว', 'อนุมัติแล้ว']))
    // เหลือข้อความของแถวที่ลองใหม่ไม่ได้แถวเดียว
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(`อนุมัติ ${c} ไม่สำเร็จ`))
  })
})

describe('ปฏิเสธ', () => {
  it('ต้องกรอกเหตุผล · ส่งเหตุผลไปกับ request · เปลี่ยนสถานะทันที', async () => {
    let sentReason: unknown
    const gate = createGate()
    server.use(
      http.post('*/api/proposals/:id/reject', async ({ request }) => {
        sentReason = ((await request.clone().json()) as { reason: string }).reason
        await gate.promise
        return undefined
      }),
    )
    const user = userEvent.setup()
    await renderRoute('/proposals')
    await table()
    const [id] = pendingIds(1)

    await user.click(within(rowOf(id)).getByRole('button', { name: `ปฏิเสธ ${id}` }))
    const dialog = await screen.findByRole('dialog', { name: `ปฏิเสธ ${id}` })
    const confirm = within(dialog).getByRole('button', { name: 'ปฏิเสธ' })
    expect(confirm).toBeDisabled()

    await user.type(within(dialog).getByRole('textbox', { name: /เหตุผล/ }), '   ')
    expect(confirm).toBeDisabled() // เว้นวรรคอย่างเดียวไม่นับ

    await user.type(within(dialog).getByRole('textbox', { name: /เหตุผล/ }), 'จำนวนเกินพื้นที่คลัง')
    await user.click(confirm)
    // ระหว่าง dialog กำลังปิด (animation) MUI ซ่อนส่วนอื่นจาก screen reader (aria-hidden) จึงต้องรอให้ปิดสนิทก่อน
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    expect(statusOf(id)).toBe('ถูกปฏิเสธ')
    expect(savingIndicator(id)).toBeInTheDocument()
    gate.open()
    await waitFor(() => expect(savingIndicator(id)).not.toBeInTheDocument())
    expect(sentReason).toBe('จำนวนเกินพื้นที่คลัง')
    expect(statusOf(id)).toBe('ถูกปฏิเสธ')
  })
})
