// ชั้นเดียวที่คุยกับ HTTP · component และ hook ห้ามเรียก fetch เอง
// หน้าที่: ใส่ token, ต่ออายุ token เมื่อหมด (สัปดาห์ 3 วัน 5), แปลง error ของ API ให้เป็น ApiError ที่มี type ชัดเจน,
// ส่ง signal ต่อเพื่อยกเลิก request ได้

import type { ApiErrorBody, ApiErrorCode, User } from '../domain/types'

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

// ใช้ URL เต็มเพื่อให้ทำงานได้ทั้งในเบราว์เซอร์และใน Vitest (fetch ของ Node ไม่รับ path แบบ relative)
const toUrl = (path: string) => new URL(path, globalThis.location?.origin ?? 'http://localhost')

async function send(path: string, { method = 'GET', body, signal }: ApiFetchOptions, token: string | null) {
  try {
    return await fetch(toUrl(path), {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    // ถูกยกเลิก (signal) → ปล่อย AbortError เดิมออกไป TanStack Query รู้ว่าเป็นการยกเลิก ไม่นับเป็น error ของ query
    if (signal?.aborted) throw error
    throw new NetworkError(error)
  }
}

async function toApiError(res: Response) {
  const errorBody = (await res.json().catch(() => undefined)) as ApiErrorBody | undefined
  return new ApiError(
    res.status,
    errorBody?.error,
    res.headers.get('x-request-id'),
    parseRetryAfter(res.headers.get('Retry-After')),
  )
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const sentWith = tokens?.accessToken ?? null
  const sentIn = generation
  let res = await send(path, options, sentWith)

  // 401 ของ request ที่ส่ง token ไป = token หมดอายุ (หรือใช้ไม่ได้แล้ว) → ต่ออายุแล้วส่งซ้ำ "ครั้งเดียว"
  // ไม่ดู code (TOKEN_EXPIRED / UNAUTHENTICATED): backend หลายแบบตอบ 401 เฉยๆ · refresh ไม่ผ่านก็ logout อยู่ดี
  // ส่งซ้ำได้แม้เป็น POST: เซิร์ฟเวอร์ตรวจ token ก่อนทำอะไรทั้งหมด (docs/API.md "ลำดับการตรวจ") → 401 = ยังไม่ได้ทำอะไรเลย
  if (res.status === 401 && sentWith !== null && !path.startsWith('/api/auth/')) {
    const unauthorized = await toApiError(res)
    // ระหว่างรอคำตอบ มีคน logout / login ใหม่ (อาจเป็นคนละคน) → request นี้เป็นของ session เก่า ห้ามส่งซ้ำด้วย token ของ session ใหม่
    // ไม่อย่างนั้น: A กดอนุมัติ → A ออกจากระบบ → B login → 401 ของ A มาถึง → ส่งซ้ำด้วย token ของ B = B อนุมัติโดยไม่ได้กด
    if (generation !== sentIn) throw unauthorized
    let next: string
    try {
      // request อื่น refresh เสร็จไปแล้วระหว่างที่ตัวนี้รอคำตอบ (ส่งไปด้วย token เก่า) → ใช้ token ใหม่เลย ไม่ refresh ซ้ำ
      next =
        tokens !== null && tokens.accessToken !== sentWith
          ? tokens.accessToken
          : await abortable(refreshAccessToken(), options.signal)
    } catch (error) {
      // refresh ถูกปฏิเสธ = session จบแล้ว (logout ไปแล้ว) → ให้ request นี้จบด้วย 401 เดิม
      // ส่วน error อื่น (เน็ตหลุด, 5xx) ส่งต่อตามจริง: retry policy ของ Query จะลองใหม่ และรอบหน้าจะ refresh ใหม่เอง
      throw error === REFRESH_REJECTED ? unauthorized : error
    }
    // ส่งซ้ำครั้งเดียว · ถ้ายัง 401 ด้วย token ใหม่ ไม่ refresh อีก (ไม่อย่างนั้นวนไม่จบเมื่อเซิร์ฟเวอร์มีปัญหา)
    res = await send(path, options, next)
  }

  // 403 = บทบาทไม่มีสิทธิ์ ทั้งที่ UI ให้กด → สิทธิ์อาจถูกเปลี่ยนที่เซิร์ฟเวอร์ระหว่างใช้งาน (สัปดาห์ 4 ติดตามงาน A4)
  // โหลดผู้ใช้ใหม่ก่อนส่ง error ต่อ: ปุ่ม/เมนูเปลี่ยนตามบทบาทปัจจุบันพร้อมกับที่ข้อความ "ไม่มีสิทธิ์" ขึ้น
  // ไม่ส่งซ้ำ (403 ส่งกี่ทีก็เหมือนเดิม) · /api/me เองได้ 403 ก็ไม่โหลดซ้ำ (ไม่อย่างนั้นวนไม่จบ)
  if (res.status === 403 && sentWith !== null && generation === sentIn && path !== ME_PATH) {
    const forbidden = await toApiError(res)
    await abortable(reloadUser(), options.signal).catch(() => {})
    throw forbidden
  }

  if (!res.ok) throw await toApiError(res)
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

// ---------- token + refresh (สัปดาห์ 3 วัน 5) ----------
//
// เก็บใน memory ของ module เท่านั้น: reload = ต้อง login ใหม่ (ทำไมไม่เก็บใน localStorage ดู notes วัน 5 ข้อ 2.1)
// session.ts เป็นคนตั้งค่าตอน login / logout · ไฟล์นี้ไม่ import session (session import ไฟล์นี้) → แจ้งกลับผ่าน AuthEvents

export interface Tokens {
  accessToken: string
  refreshToken: string | null
}

export interface RefreshResult {
  accessToken: string
  refreshToken: string
  user: User
}

interface AuthEvents {
  /** ได้ token ใหม่ · user มาด้วยเพราะบทบาทอาจถูกเปลี่ยนที่เซิร์ฟเวอร์ระหว่างนั้น */
  onRefreshed(result: RefreshResult): void
  /** โหลดผู้ใช้ใหม่หลังได้ 403 (บทบาทอาจเปลี่ยน) · token เดิม */
  onUserReloaded(user: User): void
  /** refresh ถูกปฏิเสธ = session หมดจริง ต้อง login ใหม่ */
  onExpired(): void
}

let tokens: Tokens | null = null
let events: AuthEvents = { onRefreshed() {}, onUserReloaded() {}, onExpired() {} }
/** refresh ที่กำลังทำอยู่ · ทุก request ที่ได้ 401 ระหว่างนี้รอ promise ตัวเดียวกัน = ยิง /refresh ครั้งเดียว */
let refreshing: Promise<string> | null = null
/**
 * เพิ่มทุกครั้งที่ session ถูกเปลี่ยนจากข้างนอก (login / logout) · refresh ที่เริ่มก่อนหน้านั้นห้ามเอาผลมาใช้
 * ไม่อย่างนั้น: กดออกจากระบบระหว่างที่ refresh ค้างอยู่ → refresh ตอบกลับมา → login กลับเข้าไปเองทั้งที่เพิ่งกดออก
 */
let generation = 0

/** สัญญาณภายใน: refresh ใช้ไม่ได้ (ถูกปฏิเสธ หรือ session เปลี่ยนไปแล้ว) · ไม่หลุดออกนอกไฟล์นี้ */
const REFRESH_REJECTED = Symbol('refresh rejected')

export function setTokens(next: Tokens | null) {
  tokens = next
  generation += 1
  refreshing = null
  reloading = null
}

export function setAuthEvents(next: AuthEvents) {
  events = next
}

function refreshAccessToken(): Promise<string> {
  if (refreshing) return refreshing
  const startedIn = generation
  const refreshToken = tokens?.refreshToken ?? null
  const stillCurrent = () => generation === startedIn

  const run = async () => {
    // ไม่มี refresh token (logout ไปแล้ว หรือ login แบบที่ไม่ได้ refresh token มา) → ไม่มีอะไรให้ลอง · ไม่แจ้ง expired ซ้ำ
    if (refreshToken === null) throw REFRESH_REJECTED
    // ยิงตรงด้วย fetch ไม่ผ่าน apiFetch: ถ้า /refresh ตอบ 401 แล้ววนมา refresh อีก = วนไม่จบ
    const res = await send('/api/auth/refresh', { method: 'POST', body: { refreshToken } }, null)
    if (!stillCurrent()) throw REFRESH_REJECTED
    if (res.status === 401) {
      setTokens(null)
      events.onExpired()
      throw REFRESH_REJECTED
    }
    if (!res.ok) throw await toApiError(res)
    const result = (await res.json()) as RefreshResult
    if (!stillCurrent()) throw REFRESH_REJECTED
    tokens = { accessToken: result.accessToken, refreshToken: result.refreshToken }
    events.onRefreshed(result)
    return result.accessToken
  }

  const promise: Promise<string> = run().finally(() => {
    if (refreshing === promise) refreshing = null
  })
  refreshing = promise
  return promise
}

// ---------- โหลดผู้ใช้ใหม่หลัง 403 (สัปดาห์ 4 ติดตามงาน A4) ----------

const ME_PATH = '/api/me'
/** ทุก request ที่ได้ 403 พร้อมกัน (เช่น query หลายตัวของหน้าเดียว) รอตัวเดียวกัน = ยิง /api/me ครั้งเดียว */
let reloading: Promise<void> | null = null

function reloadUser(): Promise<void> {
  if (reloading) return reloading
  const startedIn = generation
  const run = async () => {
    // ผ่าน apiFetch: token หมดพอดีก็ refresh ให้ · ได้ 403 ก็ไม่วนกลับมา (ข้าม ME_PATH ข้างบน)
    const { user } = await apiFetch<{ user: User }>(ME_PATH)
    // logout / login ใหม่ระหว่างรอ → ผู้ใช้ที่ได้มาเป็นของ session เก่า ห้ามเอามาใช้
    if (generation === startedIn) events.onUserReloaded(user)
  }
  const promise: Promise<void> = run().finally(() => {
    if (reloading === promise) reloading = null
  })
  reloading = promise
  return promise
}

/**
 * รอ promise ที่ใช้ร่วมกันหลาย request (refresh) แต่ยกเลิกเฉพาะฝั่งของตัวเองได้
 * ส่ง signal เข้า refresh ตรงๆ ไม่ได้: request แรกถูกยกเลิก = refresh ถูกยกเลิก = request อื่นที่รออยู่ล้มไปด้วย
 */
function abortable<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) return Promise.reject(signal.reason)
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
  })
}
