// ได้ 403 → โหลดผู้ใช้ใหม่จาก /api/me (สัปดาห์ 4 ติดตามงาน A4)
// สถานการณ์จริง: แอดมินเปลี่ยนบทบาทระหว่างที่ผู้ใช้ยังเปิดหน้าอยู่ · token เดิมยังใช้ได้ แต่สิทธิ์ไม่เหมือนตอน login
// เปลี่ยนบทบาทที่เซิร์ฟเวอร์ด้วยสวิตช์ของ mock (mock.roleChanges) ไม่ใช่ handler ปลอม: ทดสอบ mock ไปด้วยในตัว

import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import type { User } from '../domain/types'
import { getSessionUser, setSession } from '../features/session/session'
import { getMockConfig, setMockConfig, type MockConfig } from '../mocks/config'
import { server } from '../mocks/node'
import { createGate, loginAs } from '../test/utils'
import { ApiError, apiFetch } from './client'

// ค่าเดียวกับ src/test/setup.ts · setMockConfig แทนที่ทั้งก้อน จึงต้องใส่ทุกครั้ง
const TEST_CONFIG = { latency: '0', errorRate: 0 } as const
const mockConfig = (c: Partial<MockConfig>) => setMockConfig({ ...TEST_CONFIG, ...c })

afterEach(() => {
  setSession(null)
  setMockConfig(TEST_CONFIG)
  server.events.removeAllListeners()
})

function countMe() {
  const me = { count: 0 }
  server.events.on('request:start', ({ request }) => {
    if (new URL(request.url).pathname === '/api/me') me.count++
  })
  return me
}

const approve = (id = 'NOPE') => apiFetch(`/api/proposals/${id}/approve`, { method: 'POST', body: {} })

describe('บทบาทถูกเปลี่ยนที่เซิร์ฟเวอร์ระหว่างใช้งาน', () => {
  it('approver ถูกลดเป็น viewer → กดอนุมัติได้ 403 · session เป็น viewer ก่อนที่ error จะมาถึงผู้เรียก', async () => {
    loginAs('approver')
    mockConfig({ roleChanges: { approver: 'viewer' } })
    const me = countMe()

    const error = await approve().catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(403)
    // ตรวจทันทีหลัง reject (ไม่ใช้ waitFor): ปุ่มต้องเปลี่ยนพร้อมกับที่ข้อความ "ไม่มีสิทธิ์" ขึ้น
    expect(getSessionUser()).toMatchObject({ id: 'u-approver', role: 'viewer' })
    expect(me.count).toBe(1)
  })

  it('5 request ได้ 403 พร้อมกัน → /api/me ครั้งเดียว', async () => {
    loginAs('approver')
    mockConfig({ roleChanges: { approver: 'viewer' } })
    const me = countMe()

    const results = await Promise.allSettled(Array.from({ length: 5 }, () => approve()))

    expect(results.map((r) => r.status)).toEqual(Array(5).fill('rejected'))
    expect(me.count).toBe(1)
    expect(getSessionUser()?.role).toBe('viewer')
  })

  it('บทบาทไม่ได้เปลี่ยน (viewer กดอนุมัติจริงๆ) → user object ตัวเดิม (component ที่อ่าน user ไม่ render ใหม่)', async () => {
    loginAs('viewer')
    const before = getSessionUser()

    await expect(approve()).rejects.toMatchObject({ status: 403 })
    expect(getSessionUser()).toBe(before)
  })

  it('/api/me ก็ได้ 403 (mock.forceError) → ไม่โหลดซ้ำวนไม่จบ · ผู้เรียกได้ 403 เดิม', async () => {
    loginAs('approver')
    mockConfig({ forceError: '403' })
    const me = countMe()

    await expect(apiFetch('/api/locations')).rejects.toMatchObject({ status: 403 })
    expect(me.count).toBe(1)
    expect(getSessionUser()?.role).toBe('approver')
  })

  it('กดออกจากระบบระหว่างรอ /api/me → ผู้ใช้ที่ได้มาถูกทิ้ง ไม่ login กลับเข้าไปเอง', async () => {
    loginAs('approver')
    mockConfig({ roleChanges: { approver: 'viewer' } })
    const gate = createGate()
    const me = countMe()
    server.use(
      http.get(
        '*/api/me',
        async () => {
          await gate.promise
          return undefined // ไปที่ handler จริง
        },
        { once: true },
      ),
    )

    const pending = approve().catch((e: unknown) => e)
    await expect.poll(() => me.count).toBe(1)
    setSession(null)
    gate.open()

    expect(await pending).toMatchObject({ status: 403 })
    expect(getSessionUser()).toBeNull()
  })

  it('/api/me ล้มด้วยเหตุอื่น (500) → ผู้เรียกยังได้ 403 ของตัวเอง ไม่ใช่ 500', async () => {
    loginAs('approver')
    mockConfig({ roleChanges: { approver: 'viewer' } })
    server.use(
      http.get(
        '*/api/me',
        () => HttpResponse.json({ error: { code: 'INTERNAL', message: 'x', requestId: 'req_x' } }, { status: 500 }),
        { once: true },
      ),
    )

    await expect(approve()).rejects.toMatchObject({ status: 403 })
    expect(getSessionUser()?.role).toBe('approver')
  })
})

describe('mock: บทบาทอยู่ที่เซิร์ฟเวอร์ ไม่ได้อยู่ใน token', () => {
  it('refresh ระหว่างที่บทบาทถูกเปลี่ยน → token ใหม่ยังเป็นของบัญชีเดิม · ยกเลิกการเปลี่ยนแล้วกลับเป็นบทบาทเดิม', async () => {
    loginAs('approver')
    mockConfig({ roleChanges: { approver: 'viewer' } })
    const res = await fetch(new URL('/api/auth/refresh', location.origin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: `refresh.approver.${Date.now() + 60_000}` }),
    })
    const body = (await res.json()) as { accessToken: string; user: User }
    expect(body.user.role).toBe('viewer')
    // ถ้า token ใหม่เป็น mock.viewer.* ยกเลิก mock.roleChanges แล้วผู้ใช้จะติดเป็น viewer ไปจนกว่าจะ login ใหม่
    expect(body.accessToken).toMatch(/^mock\.approver\./)

    setMockConfig(TEST_CONFIG)
    setSession({ user: body.user, accessToken: body.accessToken, refreshToken: null })
    const after = await apiFetch<{ user: User }>('/api/me')
    expect(after.user.role).toBe('approver')
  })

  it('mock.roleChanges ที่พิมพ์ผิดถูกข้าม ไม่ทำให้ mock พัง', () => {
    localStorage.setItem('mock.roleChanges', '{"approver":"admin","nope":"viewer","planner":"viewer"}')
    setMockConfig(null)
    try {
      expect(getMockConfig().roleChanges).toEqual({ planner: 'viewer' })
      localStorage.setItem('mock.roleChanges', 'not json')
      expect(getMockConfig().roleChanges).toEqual({})
    } finally {
      localStorage.removeItem('mock.roleChanges')
    }
  })
})
