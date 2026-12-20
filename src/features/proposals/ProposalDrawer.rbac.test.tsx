// เกณฑ์ผ่านสัปดาห์ 3: "viewer เห็นปุ่มอนุมัติแต่กดไม่ได้" (ส่วน "ยิง API ตรงๆ ได้ 403" อยู่ใน mocks/rbac.test.ts)
//
// "กดไม่ได้" ตรวจทุกทางที่ผู้ใช้กดได้: เมาส์, Enter, Space · ปุ่มเป็น aria-disabled ไม่ใช่ disabled
// เบราว์เซอร์จึงไม่ได้กันให้ ถ้าลืมกันใน onClick ปุ่มจะยิง request ทั้งที่หน้าตาเหมือนกดไม่ได้

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '../../mocks/node'
import { loginAs, logout, renderRoute } from '../../test/utils'
import './ProposalsPage'
import './ProposalDrawer'

afterEach(() => {
  logout()
  server.events.removeAllListeners('request:start')
})

function countDecisions() {
  const sent: string[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'POST' && /\/(approve|reject)$/.test(request.url)) sent.push(request.url)
  })
  return sent
}

/** เปิด drawer ของใบเสนอที่รออนุมัติใบแรก */
async function openPendingDrawer() {
  await renderRoute('/proposals?search=SKU-0001')
  const table = await screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
  const row = within(table)
    .getAllByRole('row')
    .find((r) => within(r).queryByText('รออนุมัติ'))
  expect(row, 'หน้าแรกต้องมีใบเสนอที่รออนุมัติ').toBeDefined()
  await userEvent.click(within(row!).getByRole('button', { name: /^ดูรายละเอียด/ }))
  const dialog = await screen.findByRole('dialog', { name: /^SKU-/ })
  return within(dialog)
}

describe.each([
  ['viewer', 'อนุมัติหรือปฏิเสธใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer'],
  ['planner', 'อนุมัติหรือปฏิเสธใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น planner'],
] as const)('%s เปิด drawer ของใบเสนอที่รออนุมัติ', (role, reason) => {
  it('เห็นปุ่มอนุมัติและปฏิเสธ แต่จางลง (aria-disabled) และบอกเหตุผลบนจอประโยคเดียว', async () => {
    loginAs(role)
    const drawer = await openPendingDrawer()
    const approve = await drawer.findByRole('button', { name: 'อนุมัติ' })
    const reject = drawer.getByRole('button', { name: 'ปฏิเสธ' })

    for (const button of [approve, reject]) {
      expect(button).toHaveAttribute('aria-disabled', 'true')
      // screen reader อ่าน "อนุมัติ, ปุ่ม, จางลง" แล้วต่อด้วยเหตุผล
      expect(button).toHaveAccessibleDescription(reason)
    }
    expect(drawer.getAllByText(reason)).toHaveLength(1)
  })

  it('focus ได้ (ผู้ใช้คีย์บอร์ดเจอปุ่มและได้ยินเหตุผล) แต่ เมาส์ / Enter / Space ไม่ส่งอะไรไปเซิร์ฟเวอร์', async () => {
    const user = userEvent.setup()
    loginAs(role)
    const drawer = await openPendingDrawer()
    const approve = await drawer.findByRole('button', { name: 'อนุมัติ' })
    const reject = drawer.getByRole('button', { name: 'ปฏิเสธ' })
    const sent = countDecisions()

    // ถ้าเป็น <button disabled> ตรงนี้ focus ไม่ได้ (เบราว์เซอร์ข้ามไป)
    approve.focus()
    expect(approve).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    await user.tab()
    expect(reject).toHaveFocus()
    await user.keyboard('{Enter}')
    // user.click ไม่ยอมคลิก element ที่ pointer-events: none (หน้าตาแบบ Mui-disabled) → ใช้ fireEvent แทนคนที่หาทางคลิกจนได้
    fireEvent.click(approve)
    fireEvent.click(reject)

    // รอให้ request ที่ (อาจ) หลุดออกไปมีเวลาไปถึง MSW ก่อนสรุปว่าไม่มี
    await new Promise((r) => setTimeout(r, 50))
    expect(sent).toEqual([])
    expect(screen.queryByRole('dialog', { name: /ปฏิเสธ/ })).not.toBeInTheDocument()
  })
})

describe('approver', () => {
  it('ปุ่มปกติ ไม่มีเหตุผล · กดแล้วอนุมัติจริง', async () => {
    const user = userEvent.setup()
    loginAs('approver')
    const drawer = await openPendingDrawer()
    const approve = await drawer.findByRole('button', { name: 'อนุมัติ' })
    expect(approve).not.toHaveAttribute('aria-disabled')
    expect(approve).not.toHaveAccessibleDescription()
    expect(drawer.queryByText(/ได้เฉพาะบทบาท/)).not.toBeInTheDocument()

    const sent = countDecisions()
    await user.click(approve)
    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatch(/\/approve$/)
  })
})
