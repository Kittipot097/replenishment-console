// สัปดาห์ 3 วัน 2: drawer โหลดโค้ดเมื่อ "ส่อว่าจะเปิด" และ mount ไว้ก่อนในสภาพปิด (เพื่อให้แอนิเมชันเลื่อนเข้าทำงานตั้งแต่ครั้งแรก)
// แยกไฟล์จาก LazyProposalDrawer.fallback.test.tsx: สถานะ "โหลดแล้ว" อยู่ระดับ module (ตั้งใจ: โหลดครั้งเดียวต่อการเปิดแอป)
// Vitest แยก module ต่อไฟล์ → แต่ละไฟล์เริ่มจาก "ยังไม่โหลด" ได้ · test 2 ตัวในไฟล์เดียวกัน ตัวที่สองจะเห็นว่าโหลดแล้วเสมอ

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { recordRenders } from '../../test/renderCounter'
import { loginAs, logout, renderRoute } from '../../test/utils'

beforeEach(() => loginAs('approver'))
afterEach(() => logout())

it('เปิดหน้าแล้วยังไม่มี drawer · ชี้ที่ลิงก์ ID → โหลดและ mount ไว้ (ปิดอยู่) · คลิก → เปิด', async () => {
  const user = userEvent.setup()
  const rec = recordRenders()
  await renderRoute('/proposals')
  const [link] = await screen.findAllByRole('button', { name: /^ดูรายละเอียด / })
  expect(rec.stop().count('ProposalDrawer')).toBe(0)

  const hover = recordRenders()
  await user.hover(link)
  // mount แล้วแต่ยังไม่เปิด: ถ้า mount ตอนกดเปิด Drawer ของ MUI จะไม่เลื่อนเข้าในครั้งแรก (ดูคอมเมนต์ใน LazyProposalDrawer.tsx)
  await waitFor(() => expect(hover.snapshot().count('ProposalDrawer')).toBeGreaterThan(0))
  hover.stop()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await user.click(link)
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
})
