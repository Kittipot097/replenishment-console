import { describe, expect, it } from 'vitest'
import { calcSuggestedQty, canTransition, requiresReason, validateParameter } from './replenishment'

describe('calcSuggestedQty', () => {
  const base = {
    forecastDaily: 10,
    leadTimeDays: 3,
    safetyStockDays: 2,
    onHand: 20,
    onOrder: 0,
    caseSize: 1,
    maxStock: 1000,
  }

  it('target − onHand − onOrder', () => {
    // target = 10 × (3+2) = 50 → 50 − 20 = 30
    expect(calcSuggestedQty(base)).toBe(30)
    expect(calcSuggestedQty({ ...base, onOrder: 10 })).toBe(20)
  })

  it('ไม่ติดลบเมื่อของพอแล้ว', () => {
    expect(calcSuggestedQty({ ...base, onHand: 100 })).toBe(0)
  })

  it('ปัดขึ้นเป็นจำนวนเต็มเท่าของ caseSize', () => {
    expect(calcSuggestedQty({ ...base, caseSize: 12 })).toBe(36)
  })

  it('ไม่เกิน maxStock − onHand และยังเป็นเท่าของ caseSize', () => {
    // ต้องการ 36 แต่เพดาน = 50 − 20 = 30 → ปัดลงเป็น 24
    expect(calcSuggestedQty({ ...base, caseSize: 12, maxStock: 50 })).toBe(24)
  })

  it('onHand เกิน maxStock แล้ว → 0', () => {
    expect(calcSuggestedQty({ ...base, forecastDaily: 100, onHand: 60, maxStock: 50 })).toBe(0)
  })
})

describe('requiresReason', () => {
  it.each([
    [100, null, false],
    [100, 130, false],
    [100, 131, true],
    [100, 69, true],
    [0, 0, false],
    [0, 6, true],
  ])('suggested %i, final %s → %s', (s, f, expected) => {
    expect(requiresReason(s, f)).toBe(expected)
  })
})

describe('canTransition', () => {
  it('ตาม state machine ใน DOMAIN.md', () => {
    expect(canTransition('DRAFT', 'submit')).toBe(true)
    expect(canTransition('PENDING_APPROVAL', 'approve')).toBe(true)
    expect(canTransition('APPROVED', 'approve')).toBe(false)
    expect(canTransition('REJECTED', 'edit')).toBe(true)
    expect(canTransition('PENDING_APPROVAL', 'edit')).toBe(false)
  })
})

describe('validateParameter', () => {
  const valid = { minStock: 10, reorderPoint: 20, maxStock: 100, leadTimeDays: 3, safetyStockDays: 2 }

  it('ผ่านเมื่อค่าถูกต้อง', () => {
    expect(validateParameter(valid)).toEqual({})
  })

  it('validation ข้ามฟิลด์: min ≤ reorderPoint ≤ max', () => {
    expect(validateParameter({ ...valid, reorderPoint: 5 })).toHaveProperty('reorderPoint')
    expect(validateParameter({ ...valid, reorderPoint: 200 })).toHaveProperty('maxStock')
  })

  it('ช่วงของ leadTimeDays และ safetyStockDays', () => {
    expect(validateParameter({ ...valid, leadTimeDays: 0 })).toHaveProperty('leadTimeDays')
    expect(validateParameter({ ...valid, leadTimeDays: 61 })).toHaveProperty('leadTimeDays')
    expect(validateParameter({ ...valid, safetyStockDays: 31 })).toHaveProperty('safetyStockDays')
  })
})
