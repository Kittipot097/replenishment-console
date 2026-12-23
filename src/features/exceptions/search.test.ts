import { describe, expect, it } from 'vitest'
import { DEFAULT_EXCEPTION_SEARCH, exceptionSearchSchema, toExceptionSort } from './search'

describe('search params ของ /exceptions', () => {
  it('ค่าผิดรูปทุกตัวตกกลับเป็นค่าเริ่มต้น หน้าไม่พัง', () => {
    expect(
      exceptionSearchSchema.parse({
        severity: ['NOPE'],
        type: 'STOCKOUT_RISK', // ต้องเป็น array
        status: [1],
        sort: 'message:asc', // message เรียงไม่ได้
        render: 'canvas',
        search: 42,
      }),
    ).toEqual(DEFAULT_EXCEPTION_SEARCH)
  })

  // สัปดาห์ 3 วัน 2: เปลี่ยนเป็น zod/mini แล้ว mutation "ลบ maxLength" รอด → ไม่เคยมี test ตรวจความยาวเลย (ตั้งแต่สัปดาห์ 2)
  it('คำค้น: ตัดช่องว่างหัวท้าย · ยาวถึง 100 ตัวใช้ได้ · เกิน 100 ตกกลับเป็นค่าว่าง', () => {
    const search = (v: string) => exceptionSearchSchema.parse({ search: v }).search
    expect(search('  SKU-001  ')).toBe('SKU-001')
    expect(search('x'.repeat(100))).toBe('x'.repeat(100))
    expect(search('x'.repeat(101))).toBe('')
  })

  it('ค่าเริ่มต้น: เรียงพบล่าสุดก่อน และใช้ virtualization', () => {
    expect(DEFAULT_EXCEPTION_SEARCH).toMatchObject({ sort: 'createdAt:desc', render: 'virtual' })
  })

  it('toExceptionSort รับเฉพาะคอลัมน์ที่เรียงได้', () => {
    expect(toExceptionSort('severity', true)).toBe('severity:desc')
    expect(toExceptionSort('message', false)).toBeNull()
  })
})
