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
  /** จาก header `Retry-After` (429 / 503) · เซิร์ฟเวอร์บอกว่าควรรอนานเท่าไรก่อนลองใหม่ */
  readonly retryAfterMs: number | null

  constructor(
    status: number,
    body: Partial<ApiErrorBody['error']> | undefined,
    requestId: string | null,
    retryAfterMs: number | null = null,
  ) {
    super(body?.message ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = body?.code ?? 'UNKNOWN'
    this.requestId = body?.requestId ?? requestId
    this.fields = body?.fields
    this.retryAfterMs = retryAfterMs
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError

/**
 * ส่ง request ไม่ถึงเซิร์ฟเวอร์เลย (offline, DNS, CORS, เซิร์ฟเวอร์ปิด) · fetch throw `TypeError` ออกมา
 * ห่อเป็น class ของเราเอง เพราะ TypeError ก็เป็น error ของบั๊กในโค้ดได้ด้วย (เช่น อ่าน property ของ undefined)
 * ถ้าไม่แยก หน้าจอจะบอกผู้ใช้ว่า "เชื่อมต่อไม่ได้" ทั้งที่จริงคือโค้ดพัง และ retry policy จะลองใหม่ฟรีๆ
 */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้', { cause })
    this.name = 'NetworkError'
  }
}

export const isNetworkError = (e: unknown): e is NetworkError => e instanceof NetworkError

/** `Retry-After` เป็นได้ทั้งจำนวนวินาที ("2") และวันเวลา ("Wed, 21 Oct 2026 07:28:00 GMT") */
export function parseRetryAfter(header: string | null, now = Date.now()): number | null {
  if (!header) return null
  const seconds = Number(header)
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000)
  const date = Date.parse(header)
  return Number.isNaN(date) ? null : Math.max(0, date - now)
}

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

  let res: Response
  try {
    res = await fetch(url, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    // ถูกยกเลิก (signal) → ปล่อย AbortError เดิมออกไป TanStack Query รู้ว่าเป็นการยกเลิก ไม่นับเป็น error ของ query
    if (signal?.aborted) throw error
    throw new NetworkError(error)
  }

  if (!res.ok) {
    const errorBody = (await res.json().catch(() => undefined)) as ApiErrorBody | undefined
    throw new ApiError(
      res.status,
      errorBody?.error,
      res.headers.get('x-request-id'),
      parseRetryAfter(res.headers.get('Retry-After')),
    )
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
