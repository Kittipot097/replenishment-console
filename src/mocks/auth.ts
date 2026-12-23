// token ปลอม: `mock.<role>.<expiresAtMs>` อ่านง่ายเวลา debug ในแท็บ Network
// ของจริงห้ามทำแบบนี้ เพราะใครก็ปลอม token ได้ แต่ใน mock เราต้องการให้มองเห็นได้

import { ROLE_PERMISSIONS, type Role, type User } from '../domain/types'
import { getMockConfig } from './config'

export const USERS: Record<Role, User> = {
  viewer: { id: 'u-viewer', name: 'Vee (viewer)', role: 'viewer' },
  planner: { id: 'u-planner', name: 'Pat (planner)', role: 'planner' },
  approver: { id: 'u-approver', name: 'Ann (approver)', role: 'approver' },
}

export const isRole = (v: unknown): v is Role => v === 'viewer' || v === 'planner' || v === 'approver'

export function issueTokens(role: Role, now = Date.now()) {
  const { tokenTtlSec, refreshTtlSec } = getMockConfig()
  return {
    accessToken: `mock.${role}.${now + tokenTtlSec * 1000}`,
    // refresh token อายุยาวกว่า (ค่าเริ่มต้น 1 วัน · mock.refreshTtlSec) · ไม่ได้ทำให้ใบเก่าใช้ไม่ได้เมื่อออกใบใหม่ (ดู notes วัน 5)
    refreshToken: `refresh.${role}.${now + refreshTtlSec * 1000}`,
    expiresIn: tokenTtlSec,
  }
}

export type TokenCheck = { ok: true; user: User } | { ok: false; reason: 'missing' | 'invalid' | 'expired' }

export function verifyToken(
  token: string | null | undefined,
  prefix: 'mock' | 'refresh' = 'mock',
  now = Date.now(),
): TokenCheck {
  if (!token) return { ok: false, reason: 'missing' }
  const [p, role, exp] = token.split('.')
  if (p !== prefix || !isRole(role) || !Number.isFinite(Number(exp))) return { ok: false, reason: 'invalid' }
  if (Number(exp) <= now) return { ok: false, reason: 'expired' }
  return { ok: true, user: USERS[role] }
}

export const permissionsOf = (role: Role) => ROLE_PERMISSIONS[role]
