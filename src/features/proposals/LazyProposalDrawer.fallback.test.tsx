// สัปดาห์ 3 วัน 2: สั่งเปิด drawer ก่อนโค้ดโหลด (ไม่มีการชี้หรือ focus ลิงก์ก่อน) → ยังต้องเปิดได้
// เช่น หน้าอื่นในอนาคตเรียก openDrawer() ตรงๆ · แยกไฟล์เพราะต้องเริ่มจาก "ยังไม่โหลด" (เหตุผลใน LazyProposalDrawer.preload.test.tsx)

import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { columnTexts, loginAs, logout, renderRoute } from '../../test/utils'
import { useProposalWorkspace } from './proposalWorkspace'

beforeEach(() => loginAs('approver'))
afterEach(() => logout())

it('สั่งเปิดจาก store โดยไม่เคยชี้ลิงก์ → โหลดโค้ดแล้วเปิด (ไม่ค้างเป็นหน้าว่าง)', async () => {
  await renderRoute('/proposals')
  const grid = await screen.findByRole('grid', { name: 'รายการใบเสนอสั่งของ' })
  const [id] = columnTexts(grid, 'ID')

  act(() => useProposalWorkspace.getState().openDrawer(id))
  expect(await screen.findByRole('dialog')).toHaveTextContent(id)
})
