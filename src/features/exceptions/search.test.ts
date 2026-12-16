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

  it('ค่าเริ่มต้น: เรียงพบล่าสุดก่อน และใช้ virtualization', () => {
    expect(DEFAULT_EXCEPTION_SEARCH).toMatchObject({ sort: 'createdAt:desc', render: 'virtual' })
  })

  it('toExceptionSort รับเฉพาะคอลัมน์ที่เรียงได้', () => {
    expect(toExceptionSort('severity', true)).toBe('severity:desc')
    expect(toExceptionSort('message', false)).toBeNull()
  })
})
