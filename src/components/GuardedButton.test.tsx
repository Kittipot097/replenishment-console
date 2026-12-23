// สัญญาของ GuardedButton เอง · test ของ drawer พิสูจน์จุดนี้ไม่ได้: viewer/planner ไม่มี handler ให้เรียกตั้งแต่แรก (actions = null)
// ถ้าวันหนึ่งบทบาทหนึ่งปฏิเสธได้แต่อนุมัติไม่ได้ ปุ่มอนุมัติจะมี handler จริงอยู่ข้างหลัง (mutation M3 ใน notes วัน 4)

import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { GuardedButton } from './GuardedButton'

function setup(allowed: boolean) {
  const onClick = vi.fn()
  render(
    <>
      <GuardedButton allowed={allowed} reasonId="why" onClick={onClick}>
        อนุมัติ
      </GuardedButton>
      <p id="why">อนุมัติได้เฉพาะ approver</p>
    </>,
  )
  return { onClick, button: screen.getByRole('button', { name: 'อนุมัติ' }) }
}

describe('GuardedButton', () => {
  it('ไม่มีสิทธิ์: focus ได้ อ่านเหตุผลได้ แต่ทุกทางที่กดได้ไม่เรียก onClick', async () => {
    const user = userEvent.setup()
    const { onClick, button } = setup(false)

    expect(button).toHaveAttribute('aria-disabled', 'true')
    expect(button).not.toBeDisabled() // ไม่ใช่ disabled จริง → ยังอยู่ในลำดับ Tab
    expect(button).toHaveAccessibleDescription('อนุมัติได้เฉพาะ approver')

    await user.tab()
    expect(button).toHaveFocus()
    // style ของ Mui-disabled ลบ focus ring เดิมของ MUI ออก → ต้องมีของเราแทน (เจอในเบราว์เซอร์ วัน 4)
    expect(button).toHaveClass('Mui-focusVisible')
    expect(button).toHaveStyle({ outlineStyle: 'solid', outlineWidth: '2px' })
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    fireEvent.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('มีสิทธิ์: ปุ่มปกติ ไม่มีคำอธิบาย · กดแล้วเรียก onClick', async () => {
    const user = userEvent.setup()
    const { onClick, button } = setup(true)
    expect(button).not.toHaveAttribute('aria-disabled')
    expect(button).not.toHaveAccessibleDescription()
    await user.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })
})
