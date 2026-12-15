// ชั้นเดียวที่คุยกับ HTTP · component และ hook ห้ามเรียก fetch เอง
// หน้าที่: ใส่ token, แปลง error ของ API ให้เป็น ApiError ที่มี type ชัดเจน, ส่ง signal ต่อเพื่อยกเลิก request ได้

import type { ApiErrorBody, ApiErrorCode } from '../domain/types'

// ---------- token ----------
// สัปดาห์ 1 เก็บไว้ใน module ไปก่อน (หายเมื่อ reload) · สัปดาห์ 3 วัน 4–5 ทำ auth จริงพร้อม refresh
let accessToken: string | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

// ---------- error ----------

/** error ที่มาจาก API (ได้ response แล้ว แต่ status ไม่ใช่ 2xx) */
export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode | 'UNKNOWN'
  readonly requestId: string | null
  readonly fields: Record<string, string> | undefined

  constructor(status: number, body: Partial<ApiErrorBody['error']> | undefined, requestId: string | null) {
    super(body?.message ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = body?.code ?? 'UNKNOWN'
    this.requestId = body?.requestId ?? requestId
    this.fields = body?.fields
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError

// ---------- fetch ----------

interface ApiFetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** TanStack Query ส่ง signal มาให้ใน queryFn · ส่งต่อให้ fetch เพื่อยกเลิก request ที่ไม่ต้องการแล้ว */
  signal?: AbortSignal
}

export async function apiFetch<T>(path: string, { method = 'GET', body, signal }: ApiFetchOptions = {}): Promise<T> {
  // ใช้ URL เต็มเพื่อให้ทำงานได้ทั้งในเบราว์เซอร์และใน Vitest (fetch ของ Node ไม่รับ path แบบ relative)
  const url = new URL(path, globalThis.location?.origin ?? 'http://localhost')

  const res = await fetch(url, {
    method,
    signal,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
      ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  // ถ้า fetch เอง throw (network ล่ม หรือถูก abort) ให้ error เดิมหลุดออกไปเลย
  // TanStack Query รู้จัก AbortError อยู่แล้ว จึงไม่นับเป็น error ของ query

  if (!res.ok) {
    const errorBody = (await res.json().catch(() => undefined)) as ApiErrorBody | undefined
    throw new ApiError(res.status, errorBody?.error, res.headers.get('x-request-id'))
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
