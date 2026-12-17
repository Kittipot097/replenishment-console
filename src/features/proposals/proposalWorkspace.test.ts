// สัปดาห์ 2 วัน 5: ส่วนที่มีเฉพาะแบบ Zustand (กฎร่วมกับ Redux อยู่ใน labs/workspaceContract.test.ts)
// setSelection รับ updater ของ TanStack Table ได้ (ฟังก์ชันของค่าเดิม) · Redux รับได้แค่ค่า (action ต้อง serializable)
// mutation M7: contract ส่งเป็นค่าเสมอ จึงไม่เคยใช้ "ค่าเดิม" → เลือกต่อจาก scope เก่าก็ยังผ่าน

import { act, renderHook } from '@testing-library/react'
import type { RowSelectionState } from '@tanstack/react-table'
import { describe, expect, it } from 'vitest'
import { useProposalWorkspace, useScopedSelection } from './proposalWorkspace'

const ws = () => useProposalWorkspace.getState()

describe('setSelection ด้วย updater', () => {
  it('scope เดียวกัน: updater ได้ที่เลือกเดิม', () => {
    ws().setSelection('A', { x: true })
    ws().setSelection('A', (old) => ({ ...old, y: true }))
    expect(ws().selection).toEqual({ x: true, y: true })
  })

  it('scope ใหม่ (ก่อน enterScope จะทำงาน): updater ได้ {} ไม่ใช่ที่เลือกของ scope เก่า', () => {
    ws().setSelection('A', { x: true })
    ws().setSelection('B', (old) => ({ ...old, y: true }))
    expect(ws().scope).toBe('B')
    expect(ws().selection).toEqual({ y: true }) // toMatchObject จะผ่านแม้ได้ { x, y } (เทียบแบบ "มีอย่างน้อย")
  })
})

describe('useScopedSelection', () => {
  it('เปลี่ยน scope: render แรกของ scope ใหม่ได้ {} เลย ไม่ต้องรอ effect ล้าง', () => {
    // mutation M6: อ่าน s.selection ตรงๆ แล้วให้ effect ล้างทีหลัง → ผลสุดท้ายเหมือนกัน แต่มี 1 render
    // ที่ทั้งหน้าได้ "ตัวกรองใหม่ + ที่เลือกของตัวกรองเก่า" (เหตุผลเดียวกับที่วัน 2 ไม่ใช้ effect)
    const seen: { scope: string; selection: RowSelectionState }[] = []
    const { rerender } = renderHook(
      ({ scope }) => {
        const selection = useScopedSelection(scope)
        seen.push({ scope, selection })
      },
      { initialProps: { scope: 'A' } },
    )
    act(() => useProposalWorkspace.getState().setSelection('A', { x: true }))
    rerender({ scope: 'B' })

    const afterSwitch = seen.filter((r) => r.scope === 'B')
    expect(afterSwitch.length).toBeGreaterThan(0)
    expect(afterSwitch.every((r) => Object.keys(r.selection).length === 0)).toBe(true)
  })
})
