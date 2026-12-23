import { describe, expect, it } from 'vitest'
import { proposalKeys } from '../../api/queryKeys'
import { DEFAULT_PROPOSAL_SEARCH, proposalSearchSchema, toProposalFilters } from './search'

describe('proposalSearchSchema', () => {
  it('ไม่มีค่าเลย → ค่าเริ่มต้นทั้งหมด', () => {
    expect(proposalSearchSchema.parse({})).toEqual({
      page: 1,
      pageSize: 50,
      search: '',
      status: [],
      locationId: '',
      sort: 'createdAt:desc',
    })
  })

  it.each([
    ['page ติดลบ', { page: -5 }, { page: 1 }],
    ['page ทศนิยม', { page: 2.5 }, { page: 1 }],
    ['page เป็น string', { page: 'abc' }, { page: 1 }],
    ['pageSize ที่ไม่อนุญาต', { pageSize: 7 }, { pageSize: 50 }],
    ['status มีค่าที่ไม่รู้จัก', { status: ['DRAFT', 'NOPE'] }, { status: [] }],
    ['search มีช่องว่างหัวท้าย', { search: '  SKU-1  ' }, { search: 'SKU-1' }],
    ['sort รูปแบบผิด', { sort: 'onHand' }, { sort: 'createdAt:desc' }],
    ['sort ทิศทางผิด', { sort: 'onHand:up' }, { sort: 'createdAt:desc' }],
    ['sort คอลัมน์ที่เซิร์ฟเวอร์เรียงไม่ได้', { sort: 'productName:asc' }, { sort: 'createdAt:desc' }],
    ['sort ที่ถูกต้อง', { sort: 'onHand:asc' }, { sort: 'onHand:asc' }],
  ])('%s → ตกกลับเป็นค่าที่ใช้ได้', (_, input, expected) => {
    expect(proposalSearchSchema.parse(input)).toMatchObject(expected)
  })
})

describe('proposalSearchSchema: ความยาวคำค้น', () => {
  // สัปดาห์ 3 วัน 2: ตอนเปลี่ยนเป็น zod/mini พบว่าไม่มี test ตรวจ maxLength(100) เลย (mutation รอดที่หน้า exceptions)
  it('ยาวถึง 100 ตัวใช้ได้ · เกิน 100 ตกกลับเป็นค่าว่าง', () => {
    const search = (v: string) => proposalSearchSchema.parse({ search: v }).search
    expect(search('x'.repeat(100))).toBe('x'.repeat(100))
    expect(search('x'.repeat(101))).toBe('')
  })
})

describe('toProposalFilters', () => {
  it('ค่าว่างไม่อยู่ในฟิลเตอร์ → key เดียวกับกรณีไม่ได้ระบุ · sort ส่งเสมอแม้เป็นค่าเริ่มต้น', () => {
    expect(toProposalFilters(DEFAULT_PROPOSAL_SEARCH)).toEqual({ page: 1, pageSize: 50, sort: 'createdAt:desc' })
  })

  it('ลำดับ status ที่เลือกไม่ทำให้ได้ query key ต่างกัน', () => {
    const a = toProposalFilters({ ...DEFAULT_PROPOSAL_SEARCH, status: ['DRAFT', 'APPROVED'] })
    const b = toProposalFilters({ ...DEFAULT_PROPOSAL_SEARCH, status: ['APPROVED', 'DRAFT'] })
    expect(proposalKeys.list(a)).toEqual(proposalKeys.list(b))
  })
})
