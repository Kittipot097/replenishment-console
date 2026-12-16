// สัปดาห์ 2 วัน 3: ดึง exception ทั้งหมด (50,000 แถว) มาไว้ฝั่ง client ด้วย ?all=true

import { queryOptions } from '@tanstack/react-query'
import type { Paginated, ReplenishmentException } from '../domain/types'
import { apiFetch } from './client'
import { exceptionKeys } from './queryKeys'

export function fetchAllExceptions(signal?: AbortSignal) {
  return apiFetch<Paginated<ReplenishmentException>>('/api/exceptions?all=true', { signal })
}

export const allExceptionsQuery = () =>
  queryOptions({
    queryKey: exceptionKeys.everything(),
    queryFn: ({ signal }) => fetchAllExceptions(signal),
    // ค่าเริ่มต้น staleTime 0 = สลับแท็บกลับมาทีไรโหลด 50,000 แถวใหม่ทุกครั้ง (ดูขนาดและเวลาใน notes วันนี้)
    // exception เกิดจากการคำนวณรอบกลางคืน (DOMAIN.md) ไม่ได้เปลี่ยนทุกวินาที → 5 นาทีพอ และยังกดโหลดใหม่เองได้
    staleTime: 5 * 60_000,
  })
