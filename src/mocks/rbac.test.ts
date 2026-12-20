// ตารางสิทธิ์ของ API (สัปดาห์ 3 วัน 4): endpoint × บทบาท → 403 หรือไม่
//
// ปุ่มที่ซ่อน/disable ในหน้าจอเป็นแค่ UX · ของจริงคือ API ต้องตอบ 403 ทุกครั้งที่บทบาทไม่มีสิทธิ์
// ไม่ว่าจะยิงมาจากปุ่ม, DevTools, curl หรือ script · test นี้ยิงตรงทุก endpoint ด้วยทุกบทบาท
//
// ใช้ id ที่ไม่มีอยู่จริง (NOPE) ทุกครั้ง:
//   - บทบาทที่ไม่มีสิทธิ์ต้องได้ 403 ไม่ใช่ 404 → เซิร์ฟเวอร์ตรวจสิทธิ์ "ก่อน" ค้นข้อมูล
//     ถ้าสลับลำดับ viewer จะใช้ 404 กับ 409 เดาได้ว่า id ไหนมีอยู่จริงและอยู่สถานะอะไร
//   - บทบาทที่มีสิทธิ์ได้ 404/400 → ไม่มีข้อมูลใน db ถูกแก้ test ลำดับไหนก็ได้ผลเดิม

import { describe, expect, it } from 'vitest'
import { apiFetch, ApiError } from '../api/client'
import { ROLE_PERMISSIONS, type OrderProposal, type Paginated, type Permission, type Role } from '../domain/types'
import { setSession } from '../features/session/session'
import { issueTokens, USERS } from './auth'
import { getDb } from './db'
import { handlers } from './handlers'

const BASE = globalThis.location?.origin ?? 'http://localhost'
const ROLES = Object.keys(ROLE_PERMISSIONS) as Role[]

type Access = Permission | 'authenticated' | 'public'

/** ทุก endpoint ต้องอยู่ในตารางนี้ (test สุดท้ายตรวจ) · เพิ่ม endpoint ใหม่แล้วลืมคิดเรื่องสิทธิ์ = test ล้ม */
const ENDPOINTS: Record<string, Access> = {
  'POST /api/auth/login': 'public',
  'POST /api/auth/refresh': 'public',
  'GET /api/me': 'authenticated',
  'GET /api/locations': 'authenticated',
  'GET /api/proposals': 'proposal:read',
  'POST /api/proposals/bulk-approve': 'proposal:approve',
  'GET /api/proposals/:id': 'proposal:read',
  'PATCH /api/proposals/:id': 'proposal:edit',
  'POST /api/proposals/:id/submit': 'proposal:submit',
  'POST /api/proposals/:id/approve': 'proposal:approve',
  'POST /api/proposals/:id/reject': 'proposal:reject',
  'GET /api/parameters': 'parameter:read',
  'PUT /api/parameters/:sku/:locationId': 'parameter:edit',
  'GET /api/exceptions': 'exception:read',
  'POST /api/exceptions/:id/acknowledge': 'exception:act',
  'POST /api/exceptions/:id/resolve': 'exception:act',
  'GET /api/dashboard/summary': 'dashboard:read',
  'GET /api/dashboard/forecast': 'dashboard:read',
}

const protectedEndpoints = Object.entries(ENDPOINTS).filter(
  (e): e is [string, Exclude<Access, 'public'>] => e[1] !== 'public',
)

async function call(endpoint: string, token: string | null) {
  const [method, path] = endpoint.split(' ') as [string, string]
  const res = await fetch(`${BASE}${path.replace(/:\w+/g, 'NOPE')}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: method === 'GET' ? undefined : '{}',
  })
  const body = (await res.json().catch(() => null)) as { error?: { code: string } } | null
  return { status: res.status, code: body?.error?.code }
}

describe('ตารางสิทธิ์ของ API', () => {
  it.each(protectedEndpoints)('%s · ไม่มี token → 401', async (endpoint) => {
    expect(await call(endpoint, null)).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' })
  })

  describe.each(ROLES)('%s', (role) => {
    const token = issueTokens(role).accessToken

    it.each(protectedEndpoints)('%s (%s)', async (endpoint, access) => {
      const allowed = access === 'authenticated' || ROLE_PERMISSIONS[role].includes(access)
      const res = await call(endpoint, token)
      if (allowed) {
        expect(res.status, `${role} ควรผ่านด่านสิทธิ์ของ ${endpoint}`).not.toBe(403)
        expect(res.status).not.toBe(401)
      } else {
        expect(res, `${role} ไม่มีสิทธิ์ ${access} แต่ ${endpoint} ไม่ตอบ 403`).toEqual({
          status: 403,
          code: 'FORBIDDEN',
        })
      }
    })
  })

  it('ทุก endpoint ที่ mock มีอยู่ในตารางนี้ และตารางไม่มี endpoint ที่ไม่มีจริง', () => {
    const actual = handlers.map((h) => `${String(h.info.method)} ${String(h.info.path)}`)
    expect(actual.sort()).toEqual(Object.keys(ENDPOINTS).sort())
  })
})

describe('เกณฑ์ผ่านสัปดาห์ 3: viewer ยิง API อนุมัติตรงๆ', () => {
  it('ผ่าน apiFetch ของแอปเอง (token ของ viewer ที่ได้จากการ login ปกติ) → ApiError 403 และข้อมูลไม่เปลี่ยน', async () => {
    setSession({ user: USERS.viewer, accessToken: issueTokens('viewer').accessToken, refreshToken: null })
    try {
      const list = await apiFetch<Paginated<OrderProposal>>('/api/proposals?status=PENDING_APPROVAL&pageSize=1')
      const target = list.items[0]!

      const error = await apiFetch(`/api/proposals/${target.id}/approve`, { method: 'POST' }).catch((e: unknown) => e)
      expect(error).toBeInstanceOf(ApiError)
      expect(error).toMatchObject({ status: 403, code: 'FORBIDDEN' })

      const stored = getDb().proposalById.get(target.id)!
      expect(stored.status).toBe('PENDING_APPROVAL')
      expect(stored.version).toBe(target.version)
    } finally {
      setSession(null)
    }
  })
})
