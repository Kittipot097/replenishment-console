import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '../mocks/node'
import { ApiError, apiFetch, setAccessToken } from './client'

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
})
