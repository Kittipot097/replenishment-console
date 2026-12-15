import { queryOptions } from '@tanstack/react-query'
import type { Location } from '../domain/types'
import { apiFetch } from './client'

export const locationKeys = {
  all: ['locations'] as const,
}

export const locationListQuery = () =>
  queryOptions({
    queryKey: locationKeys.all,
    queryFn: ({ signal }) => apiFetch<Location[]>('/api/locations', { signal }),
    // รายชื่อสาขาแทบไม่เปลี่ยน · 'static' = ไม่ถือว่า stale เลย ไม่ refetch ตอนกลับมาที่แท็บ และไม่ refetch แม้ถูก invalidate
    // (ของใหม่ใน v5 · ถ้าใช้ Infinity ข้อมูลยังกลายเป็น stale ได้เมื่อถูก invalidate)
    staleTime: 'static',
  })
