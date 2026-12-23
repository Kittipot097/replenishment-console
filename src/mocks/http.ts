// ตัวช่วยร่วมของทุก handler: latency, error สุ่ม, ตรวจ token/สิทธิ์, รูปแบบ error และ pagination

import { delay, HttpResponse, type PathParams } from 'msw'
import type { ApiErrorBody, ApiErrorCode, Paginated, Permission, User } from '../domain/types'
import { permissionsOf, verifyToken } from './auth'
import { getMockConfig } from './config'

let requestSeq = 0
const nextRequestId = () => `req_${(++requestSeq).toString(36).padStart(5, '0')}`

export function apiError(
  status: number,
  code: ApiErrorCode,
  message: string,
  extra: { fields?: Record<string, string>; headers?: Record<string, string>; requestId?: string } = {},
) {
  const requestId = extra.requestId ?? nextRequestId()
  const body: ApiErrorBody = { error: { code, message, requestId, ...(extra.fields && { fields: extra.fields }) } }
  return HttpResponse.json(body, { status, headers: { 'x-request-id': requestId, ...extra.headers } })
}

export function ok<T>(data: T, status = 200) {
  return HttpResponse.json(data as never, { status, headers: { 'x-request-id': nextRequestId() } })
}

async function simulateLatency() {
  const { latency } = getMockConfig()
  if (latency === '0') return
  await delay(latency === 'slow' ? 2500 + Math.random() * 1500 : 200 + Math.random() * 1300)
}

function randomFailure() {
  const { errorRate } = getMockConfig()
  if (errorRate <= 0 || Math.random() >= errorRate) return null
  const roll = Math.random()
  if (roll < 0.15) {
    return apiError(429, 'RATE_LIMITED', 'เรียกถี่เกินไป กรุณารอสักครู่', { headers: { 'Retry-After': '2' } })
  }
  if (roll < 0.4) return apiError(503, 'UNAVAILABLE', 'ระบบไม่พร้อมให้บริการชั่วคราว')
  return apiError(500, 'INTERNAL', 'เกิดข้อผิดพลาดในระบบ (จำลอง)')
}

function forcedFailure() {
  const { forceError } = getMockConfig()
  switch (forceError) {
    case null:
      return null
    case 'network':
      // ปิด connection โดยไม่ตอบอะไร → fetch ฝั่งแอป throw TypeError
      return HttpResponse.error()
    case '400':
      return apiError(400, 'VALIDATION_FAILED', 'ข้อมูลที่ส่งมาไม่ถูกต้อง (จำลอง)')
    case '403':
      return apiError(403, 'FORBIDDEN', 'ไม่มีสิทธิ์ (จำลอง)')
    case '404':
      return apiError(404, 'NOT_FOUND', 'ไม่พบข้อมูล (จำลอง)')
    case '429':
      return apiError(429, 'RATE_LIMITED', 'เรียกถี่เกินไป กรุณารอสักครู่', { headers: { 'Retry-After': '2' } })
    case '500':
      return apiError(500, 'INTERNAL', 'เกิดข้อผิดพลาดในระบบ (จำลอง)')
    case '503':
      return apiError(503, 'UNAVAILABLE', 'ระบบไม่พร้อมให้บริการชั่วคราว')
  }
}

export interface ApiContext<P> {
  request: Request
  params: P
  url: URL
  user: User
}

interface RouteOptions {
  /** false = ไม่ต้องมี token (ใช้กับ /api/auth/*) */
  auth?: boolean
  permission?: Permission
}

type Resolver<P> = (ctx: ApiContext<P>) => Response | Promise<Response>

/**
 * ห่อ resolver ด้วยลำดับเดียวกับ API จริง:
 * latency → error ที่บังคับ (mock.forceError) → error สุ่ม → 401 (token) → 403 (สิทธิ์) → business logic
 */
export function route<P extends PathParams = PathParams>(options: RouteOptions, resolver: Resolver<P>) {
  // MSW ส่ง params มาเป็น PathParams ทั่วไป เราบอก type ของ path นี้เองด้วย P
  return async ({ request, params: rawParams }: { request: Request; params: PathParams }) => {
    const params = rawParams as P
    await simulateLatency()
    const forced = options.auth === false ? null : forcedFailure()
    if (forced) return forced
    const failure = randomFailure()
    if (failure) return failure

    let user: User = { id: 'anonymous', name: 'anonymous', role: 'viewer' }
    if (options.auth !== false) {
      const header = request.headers.get('Authorization')
      const token = header?.startsWith('Bearer ') ? header.slice(7) : null
      const check = verifyToken(token)
      if (!check.ok) {
        return check.reason === 'expired'
          ? apiError(401, 'TOKEN_EXPIRED', 'token หมดอายุ')
          : apiError(401, 'UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบ')
      }
      user = check.user
      if (options.permission && !permissionsOf(user.role).includes(options.permission)) {
        return apiError(403, 'FORBIDDEN', `บทบาท ${user.role} ไม่มีสิทธิ์ ${options.permission}`)
      }
    }
    return resolver({ request, params, url: new URL(request.url), user })
  }
}

/** อ่าน JSON body แบบไม่ throw เพื่อให้ตอบ 400 ได้ */
export async function readJson<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T
  } catch {
    return null
  }
}

// ---------- list helpers ----------

export interface ListQuery {
  page: number
  pageSize: number
  sort: { field: string; dir: 'asc' | 'desc' } | null
  search: string
}

export const MAX_PAGE_SIZE = 500

export function parseListQuery(url: URL, defaultSort: string): ListQuery {
  const page = Math.max(1, Math.floor(Number(url.searchParams.get('page')) || 1))
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(Number(url.searchParams.get('pageSize')) || 50)))
  const [field, dir] = (url.searchParams.get('sort') || defaultSort).split(':')
  return {
    page,
    pageSize,
    sort: field ? { field, dir: dir === 'asc' ? 'asc' : 'desc' } : null,
    search: (url.searchParams.get('search') ?? '').trim().toLowerCase(),
  }
}

/** ค่า filter แบบหลายค่า: ?status=DRAFT,PENDING_APPROVAL หรือ ?status=DRAFT&status=APPROVED */
export function multi(url: URL, key: string): string[] {
  return url.searchParams
    .getAll(key)
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean)
}

export function sortAndPaginate<T>(rows: T[], q: ListQuery, sortable: readonly (keyof T & string)[]): Paginated<T> {
  let sorted = rows
  if (q.sort && (sortable as readonly string[]).includes(q.sort.field)) {
    const field = q.sort.field as keyof T
    const sign = q.sort.dir === 'asc' ? 1 : -1
    sorted = [...rows].sort((a, b) => {
      const av = a[field]
      const bv = b[field]
      if (av === bv) return 0
      if (av === null || av === undefined) return 1 // null อยู่ท้ายเสมอ
      if (bv === null || bv === undefined) return -1
      return (av < bv ? -1 : 1) * sign
    })
  }
  const start = (q.page - 1) * q.pageSize
  return { items: sorted.slice(start, start + q.pageSize), page: q.page, pageSize: q.pageSize, total: rows.length }
}
