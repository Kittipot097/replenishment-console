import { describe, expect, it } from 'vitest'
import { ApiError, NetworkError } from './client'
import { MAX_RETRIES, retryDelay, shouldRetry } from './retryPolicy'

const api = (status: number, retryAfterMs: number | null = null) =>
  new ApiError(status, undefined, 'req_t', retryAfterMs)

/** จำนวน request ทั้งหมดที่จะเกิดขึ้น ถ้า error เป็นแบบเดิมทุกครั้ง (ทำแบบเดียวกับ retryer ของ Query) */
function totalAttempts(error: unknown) {
  let failureCount = 0
  while (shouldRetry(failureCount, error)) failureCount++
  return failureCount + 1
}

describe('shouldRetry', () => {
  it.each([500, 502, 503, 504])('%i → retry %i ครั้ง (รวม 3 request)', (status) => {
    expect(totalAttempts(api(status))).toBe(MAX_RETRIES + 1)
  })

  it.each([400, 401, 403, 404, 409, 422])('%i → ไม่ retry (request เดียว)', (status) => {
    expect(totalAttempts(api(status))).toBe(1)
  })

  it('429 และ 408 retry เพราะเป็นปัญหาชั่วคราว', () => {
    expect(totalAttempts(api(429, 2000))).toBe(3)
    expect(totalAttempts(api(408))).toBe(3)
  })

  it('429 ที่ให้รอนานเกิน 30 วินาที → ไม่รอ แสดง error ให้ผู้ใช้เลย', () => {
    expect(totalAttempts(api(429, 60_000))).toBe(1)
  })

  it('ส่งไม่ถึงเซิร์ฟเวอร์ (NetworkError) → retry', () => {
    expect(totalAttempts(new NetworkError(new TypeError('Failed to fetch')))).toBe(3)
  })

  it('บั๊กในโค้ด (TypeError ธรรมดา, parse error) → ไม่ retry เพราะผลเหมือนเดิมทุกครั้ง', () => {
    expect(totalAttempts(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(1)
    expect(totalAttempts(new SyntaxError('Unexpected token <'))).toBe(1)
  })
})

describe('retryDelay', () => {
  it('มี Retry-After → ใช้ค่าที่เซิร์ฟเวอร์บอก', () => {
    expect(retryDelay(0, api(429, 2000))).toBe(2000)
    expect(retryDelay(1, api(503, 0))).toBe(0)
  })

  it('ไม่มี Retry-After → exponential backoff + jitter อยู่ในครึ่งบนของแต่ละขั้น', () => {
    const min = () => 0
    const max = () => 1
    expect([retryDelay(0, api(500), min), retryDelay(0, api(500), max)]).toEqual([500, 1000])
    expect([retryDelay(1, api(500), min), retryDelay(1, api(500), max)]).toEqual([1000, 2000])
    expect([retryDelay(2, api(500), min), retryDelay(2, api(500), max)]).toEqual([2000, 4000])
  })

  it('ไม่เกิน 30 วินาที', () => {
    expect(retryDelay(20, api(500), () => 1)).toBe(30_000)
  })
})
