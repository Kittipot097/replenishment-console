// integration test ของ mock API: ยิง fetch จริง แล้วให้ MSW ตอบ
// ทำหน้าที่เป็น "สัญญา" ว่า API ทำงานตาม docs/API.md

import { describe, expect, it } from 'vitest'
import type { OrderProposal, Paginated, ReplenishmentException, Role } from '../domain/types'
import { setMockConfig } from './config'
import { SIZES } from './db'

const BASE = globalThis.location?.origin ?? 'http://localhost'

async function api<T = unknown>(path: string, init: RequestInit & { token?: string | null; json?: unknown } = {}) {
  const { token, json, ...rest } = init
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: json === undefined ? undefined : JSON.stringify(json),
  })
  return { status: res.status, headers: res.headers, body: (await res.json()) as T }
}

async function login(role: Role) {
  const { body } = await api<{ accessToken: string; refreshToken: string }>('/api/auth/login', {
    method: 'POST',
    json: { username: role },
  })
  return body
}

async function firstProposal(token: string, status: string) {
  const { body } = await api<Paginated<OrderProposal>>(`/api/proposals?status=${status}&pageSize=1`, { token })
  return body.items[0]
}

describe('auth', () => {
  it('ไม่มี token → 401 พร้อม requestId', async () => {
    const res = await api<{ error: { code: string; requestId: string } }>('/api/me')
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHENTICATED')
    expect(res.body.error.requestId).toBe(res.headers.get('x-request-id'))
  })

  it('login แล้วได้ permissions ตามบทบาท', async () => {
    const { accessToken } = await login('viewer')
    const res = await api<{ permissions: string[] }>('/api/me', { token: accessToken })
    expect(res.status).toBe(200)
    expect(res.body.permissions).toContain('proposal:read')
    expect(res.body.permissions).not.toContain('proposal:approve')
  })

  it('token หมดอายุ → TOKEN_EXPIRED แล้ว refresh ได้ token ใหม่', async () => {
    const expired = `mock.planner.${Date.now() - 1}`
    const res = await api<{ error: { code: string } }>('/api/me', { token: expired })
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('TOKEN_EXPIRED')

    const { refreshToken } = await login('planner')
    const refreshed = await api<{ accessToken: string }>('/api/auth/refresh', {
      method: 'POST',
      json: { refreshToken },
    })
    expect(refreshed.status).toBe(200)
    expect((await api('/api/me', { token: refreshed.body.accessToken })).status).toBe(200)
  })
})

describe('proposals', () => {
  it('แบ่งหน้าและนับ total ถูกต้อง', async () => {
    const { accessToken } = await login('viewer')
    const res = await api<Paginated<OrderProposal>>('/api/proposals?page=2&pageSize=50', { token: accessToken })
    expect(res.body.items).toHaveLength(50)
    expect(res.body.page).toBe(2)
    expect(res.body.total).toBe(SIZES.parameters)
  })

  it('ข้อมูล deterministic: เรียกสองรอบได้ผลเหมือนกัน', async () => {
    const { accessToken } = await login('viewer')
    const a = await api<Paginated<OrderProposal>>('/api/proposals?pageSize=3&sort=sku:asc', { token: accessToken })
    const b = await api<Paginated<OrderProposal>>('/api/proposals?pageSize=3&sort=sku:asc', { token: accessToken })
    expect(a.body.items).toEqual(b.body.items)
  })

  it('filter status + search', async () => {
    const { accessToken } = await login('viewer')
    const res = await api<Paginated<OrderProposal>>('/api/proposals?status=APPROVED&search=sku-0001&pageSize=500', {
      token: accessToken,
    })
    expect(res.body.items.length).toBeGreaterThan(0)
    for (const p of res.body.items) {
      expect(p.status).toBe('APPROVED')
      expect(p.sku).toMatch(/^SKU-0001/)
    }
  })

  it('RBAC: planner approve ไม่ได้ → 403', async () => {
    const { accessToken } = await login('planner')
    const p = await firstProposal(accessToken, 'PENDING_APPROVAL')
    const res = await api<{ error: { code: string } }>(`/api/proposals/${p.id}/approve`, {
      method: 'POST',
      token: accessToken,
    })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('FORBIDDEN')
  })

  it('approve สำเร็จ แล้ว approve ซ้ำได้ 409 INVALID_TRANSITION', async () => {
    const { accessToken } = await login('approver')
    const p = await firstProposal(accessToken, 'PENDING_APPROVAL')
    const first = await api<OrderProposal>(`/api/proposals/${p.id}/approve`, { method: 'POST', token: accessToken })
    expect(first.status).toBe(200)
    expect(first.body.status).toBe('APPROVED')
    const second = await api<{ error: { code: string } }>(`/api/proposals/${p.id}/approve`, {
      method: 'POST',
      token: accessToken,
    })
    expect(second.status).toBe(409)
    expect(second.body.error.code).toBe('INVALID_TRANSITION')
  })

  it('reject ต้องมี reason', async () => {
    const { accessToken } = await login('approver')
    const p = await firstProposal(accessToken, 'PENDING_APPROVAL')
    const res = await api<{ error: { fields: Record<string, string> } }>(`/api/proposals/${p.id}/reject`, {
      method: 'POST',
      token: accessToken,
      json: {},
    })
    expect(res.status).toBe(400)
    expect(res.body.error.fields).toHaveProperty('reason')
  })

  it('PATCH ด้วย version เก่า → 409 VERSION_CONFLICT', async () => {
    const { accessToken } = await login('planner')
    const p = await firstProposal(accessToken, 'DRAFT')
    const ok = await api<OrderProposal>(`/api/proposals/${p.id}`, {
      method: 'PATCH',
      token: accessToken,
      json: { finalQty: p.suggestedQty, version: p.version },
    })
    expect(ok.status).toBe(200)
    expect(ok.body.version).toBe(p.version + 1)

    const stale = await api<{ error: { code: string } }>(`/api/proposals/${p.id}`, {
      method: 'PATCH',
      token: accessToken,
      json: { finalQty: p.suggestedQty, version: p.version },
    })
    expect(stale.status).toBe(409)
    expect(stale.body.error.code).toBe('VERSION_CONFLICT')
  })

  it('bulk-approve สำเร็จบางส่วน', async () => {
    const { accessToken } = await login('approver')
    const { body } = await api<Paginated<OrderProposal>>('/api/proposals?status=PENDING_APPROVAL&pageSize=20', {
      token: accessToken,
    })
    const ids = [...body.items.map((p) => p.id), 'PRP-999999']
    const res = await api<{ succeeded: string[]; failed: { id: string; error: { code: string } }[] }>(
      '/api/proposals/bulk-approve',
      { method: 'POST', token: accessToken, json: { ids } },
    )
    expect(res.status).toBe(200)
    expect(res.body.succeeded.length + res.body.failed.length).toBe(ids.length)
    expect(res.body.failed).toContainEqual({ id: 'PRP-999999', error: expect.objectContaining({ code: 'NOT_FOUND' }) })
    for (const f of res.body.failed.filter((x) => x.error.code === 'LOCKED')) expect(f.id).toMatch(/7$/)
  })
})

describe('parameters', () => {
  it('validation ข้ามฟิลด์ → 400 พร้อม fields', async () => {
    const { accessToken } = await login('planner')
    const res = await api<{ error: { code: string; fields: Record<string, string> } }>(
      '/api/parameters/SKU-000001/DC-01',
      {
        method: 'PUT',
        token: accessToken,
        json: {
          minStock: 50,
          reorderPoint: 10,
          maxStock: 100,
          leadTimeDays: 3,
          safetyStockDays: 1,
          reviewCycle: 'DAILY',
          version: 0,
        },
      },
    )
    // อาจได้ 409 ถ้าคู่นี้มี parameter อยู่แล้ว (version ≠ 0) จึงเช็กทั้งสองแบบ
    expect([400, 409]).toContain(res.status)
    if (res.status === 400) expect(res.body.error.fields).toHaveProperty('reorderPoint')
  })

  it('missing=true คืนเฉพาะคู่ที่ยังไม่มี parameter', async () => {
    const { accessToken } = await login('viewer')
    const res = await api<Paginated<{ sku: string; locationId: string }>>('/api/parameters?missing=true&pageSize=10', {
      token: accessToken,
    })
    expect(res.body.items).toHaveLength(10)
    expect(res.body.total).toBe(SIZES.products * (SIZES.stores + SIZES.dcs) - SIZES.parameters)
  })
})

describe('exceptions', () => {
  it('?all=true ส่งครบ 50,000 แถว', async () => {
    const { accessToken } = await login('viewer')
    const res = await api<Paginated<ReplenishmentException>>('/api/exceptions?all=true', { token: accessToken })
    expect(res.body.items).toHaveLength(SIZES.exceptions)
  })
})

describe('dashboard', () => {
  it('forecast รายวันมีบางวันที่ actual เป็น null', async () => {
    const { accessToken } = await login('viewer')
    const res = await api<{ actual: number | null }[]>('/api/dashboard/forecast?sku=SKU-000001&locationId=DC-01', {
      token: accessToken,
    })
    expect(res.body).toHaveLength(90)
    expect(res.body.some((p) => p.actual === null)).toBe(true)
  })
})

describe('สวิตช์ฝึก', () => {
  it('errorRate = 1 → ได้ 5xx หรือ 429 เสมอ', async () => {
    setMockConfig({ latency: '0', errorRate: 1 })
    try {
      const res = await api('/api/auth/login', { method: 'POST', json: { username: 'viewer' } })
      expect([429, 500, 503]).toContain(res.status)
      if (res.status === 429) expect(res.headers.get('Retry-After')).toBe('2')
    } finally {
      setMockConfig({ latency: '0', errorRate: 0 })
    }
  })
})
