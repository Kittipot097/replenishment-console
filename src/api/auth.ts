import type { Role, User } from '../domain/types'
import { apiFetch } from './client'

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  expiresIn: number
  user: User
}

export function login(role: Role) {
  // mock: ชื่อผู้ใช้ = บทบาท ไม่มีรหัสผ่าน (ดู docs/API.md)
  return apiFetch<LoginResponse>('/api/auth/login', { method: 'POST', body: { username: role } })
}
