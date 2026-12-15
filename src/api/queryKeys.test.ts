import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it } from 'vitest'
import { proposalKeys } from './queryKeys'

// test นี้ไม่ได้ทดสอบ factory (ซึ่งตรงไปตรงมา) แต่ยืนยันพฤติกรรมของ TanStack Query ที่ factory พึ่งพาอยู่
describe('proposalKeys', () => {
  function seededClient() {
    const qc = new QueryClient()
    qc.setQueryData(proposalKeys.list({ page: 1, pageSize: 50 }), 'list-1')
    qc.setQueryData(proposalKeys.list({ page: 2, pageSize: 50 }), 'list-2')
    qc.setQueryData(proposalKeys.detail('PRP-000001'), 'detail-1')
    return qc
  }

  it('invalidate lists() โดน list ทุกหน้า แต่ไม่โดน detail', async () => {
    const qc = seededClient()
    await qc.invalidateQueries({ queryKey: proposalKeys.lists() })
    const state = (key: readonly unknown[]) => qc.getQueryState(key)?.isInvalidated
    expect(state(proposalKeys.list({ page: 1, pageSize: 50 }))).toBe(true)
    expect(state(proposalKeys.list({ page: 2, pageSize: 50 }))).toBe(true)
    expect(state(proposalKeys.detail('PRP-000001'))).toBe(false)
  })

  it('ลำดับ field ใน object ของฟิลเตอร์ไม่มีผล (hash แบบเรียง key ให้)', () => {
    const qc = seededClient()
    expect(qc.getQueryData(proposalKeys.list({ pageSize: 50, page: 1 }))).toBe('list-1')
  })
})
