import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '../mocks/node'
import { ApiError, apiFetch, NetworkError, parseRetryAfter, setAccessToken } from './client'

afterEach(() => setAccessToken(null))

describe('apiFetch', () => {
  it('ไม่มี token → ApiError ที่มี status, code และ requestId', async () => {
    const error = await apiFetch('/api/me').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED', requestId: expect.stringMatching(/^req_/) })
  })

  it('เก็บ fields ของ validation error ไว้ให้ฟอร์มใช้', async () => {
    const error = await apiFetch('/api/auth/login', { method: 'POST', body: { username: 'nobody' } }).catch(
      (e: unknown) => e,
    )
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_FAILED', fields: { username: expect.any(String) } })
  })

  it('body ของ error ไม่ใช่ JSON → ยังได้ ApiError (ไม่พังเพราะ parse)', async () => {
    server.use(
      http.get(
        '*/api/broken',
        () => new HttpResponse('<html>Bad Gateway</html>', { status: 502, headers: { 'x-request-id': 'req_gw' } }),
      ),
    )
    const error = await apiFetch('/api/broken').catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN', requestId: 'req_gw' })
  })

  it('ยกเลิกด้วย signal ได้ → AbortError (ไม่ใช่ ApiError)', async () => {
    const controller = new AbortController()
    const promise = apiFetch('/api/me', { signal: controller.signal })
    controller.abort()
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('ส่งไม่ถึงเซิร์ฟเวอร์ → NetworkError (แยกจาก TypeError ของบั๊กในโค้ด) และเก็บ error เดิมไว้ใน cause', async () => {
    server.use(http.get('*/api/me', () => HttpResponse.error()))
    const error = await apiFetch('/api/me').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(NetworkError)
    expect((error as NetworkError).cause).toBeInstanceOf(TypeError)
  })

  it('อ่าน Retry-After จาก header ไว้ใน ApiError', async () => {
    server.use(
      http.get('*/api/me', () =>
        HttpResponse.json(
          { error: { code: 'RATE_LIMITED', message: 'ช้าลงหน่อย', requestId: 'req_rl' } },
          { status: 429, headers: { 'Retry-After': '3' } },
        ),
      ),
    )
    const error = await apiFetch('/api/me').catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 429, retryAfterMs: 3000 })
  })
})

describe('parseRetryAfter', () => {
  it('รับได้ทั้งจำนวนวินาทีและวันเวลา', () => {
    const now = Date.parse('2026-12-15T10:00:00Z')
    expect(parseRetryAfter('2', now)).toBe(2000)
    expect(parseRetryAfter('Tue, 15 Dec 2026 10:00:05 GMT', now)).toBe(5000)
    expect(parseRetryAfter('Tue, 15 Dec 2026 09:00:00 GMT', now)).toBe(0) // อดีต → ไม่ต้องรอ
    expect(parseRetryAfter(null, now)).toBeNull()
    expect(parseRetryAfter('ไม่ใช่ตัวเลข', now)).toBeNull()
  })
})
