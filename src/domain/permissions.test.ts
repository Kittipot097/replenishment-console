import { describe, expect, it } from 'vitest'
import { explainDenied } from './deniedReason'
import { can, rolesWith } from './permissions'
import { ROLE_PERMISSIONS, type Permission } from './types'

describe('can', () => {
  it('ตามตาราง ROLE_PERMISSIONS · ยังไม่ login = ไม่มีสิทธิ์อะไรเลย', () => {
    expect(can('approver', 'proposal:approve')).toBe(true)
    expect(can('planner', 'proposal:approve')).toBe(false)
    expect(can(null, 'dashboard:read')).toBe(false)
  })
})

describe('explainDenied', () => {
  it('มีสิทธิ์ครบ → null', () => {
    expect(explainDenied('approver', ['proposal:approve', 'proposal:reject'])).toBeNull()
  })

  it('บอกว่าบทบาทไหนทำได้ และตอนนี้เป็นบทบาทอะไร', () => {
    expect(explainDenied('viewer', ['proposal:approve'])).toBe('อนุมัติใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer')
  })

  it('คำอังกฤษต่อกับคำไทยมีเว้นวรรค · หลายบทบาททำได้ → บอกครบ', () => {
    expect(explainDenied('approver', ['parameter:edit'])).toBe(
      'แก้ parameter ได้เฉพาะบทบาท planner · คุณเข้าระบบเป็น approver',
    )
    expect(explainDenied('viewer', ['exception:act'])).toBe(
      'จัดการ exception ได้เฉพาะบทบาท planner หรือ approver · คุณเข้าระบบเป็น viewer',
    )
  })

  it('หลายสิทธิ์ บทบาทเดียวกันทำได้ → รวมเป็นประโยคเดียว', () => {
    expect(explainDenied('viewer', ['proposal:approve', 'proposal:reject'])).toBe(
      'อนุมัติหรือปฏิเสธใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer',
    )
  })

  it('หลายสิทธิ์ คนละบทบาท → แยกประโยค · บอกเฉพาะที่ทำไม่ได้', () => {
    expect(explainDenied('viewer', ['proposal:submit', 'proposal:approve'])).toBe(
      'ส่งขออนุมัติใบเสนอได้เฉพาะบทบาท planner · อนุมัติใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer',
    )
    // planner ส่งได้อยู่แล้ว ไม่ต้องพูดถึง
    expect(explainDenied('planner', ['proposal:submit', 'proposal:approve'])).toBe(
      'อนุมัติใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น planner',
    )
  })

  it('ยังไม่ login', () => {
    expect(explainDenied(null, ['dashboard:read'])).toBe('เข้าสู่ระบบก่อนจึงจะดู dashboard ได้')
  })

  it('เหตุผลคำนวณจาก ROLE_PERMISSIONS ไม่ได้เขียนชื่อบทบาทไว้ตายตัว: ให้ planner อนุมัติได้ → ข้อความเปลี่ยนตาม', () => {
    const planner = ROLE_PERMISSIONS.planner as Permission[]
    planner.push('proposal:approve')
    try {
      expect(rolesWith('proposal:approve')).toEqual(['planner', 'approver'])
      expect(explainDenied('viewer', ['proposal:approve'])).toBe(
        'อนุมัติใบเสนอได้เฉพาะบทบาท planner หรือ approver · คุณเข้าระบบเป็น viewer',
      )
    } finally {
      planner.pop()
    }
  })
})
