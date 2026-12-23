// session ของผู้ใช้ (client state) อยู่นอก React ให้ component subscribe
// ทำไมไม่ใช้ useState ใน App: หลาย route ต้องอ่านค่านี้ร่วมกัน และ test ต้อง login ลัดได้โดยไม่ต้อง render ก่อน
// สัปดาห์ 3 วัน 4: route guard (routes/_authenticated.tsx) + useDeniedReason (ไฟล์แยก)
// สัปดาห์ 3 วัน 5: refresh token · การต่ออายุอยู่ใน api/client.ts ไฟล์นี้แค่รับผล (ได้ user ใหม่ / session หมด)
//
// สัปดาห์ 2 วัน 5: ย้ายจาก store ที่เขียนเอง (Set ของ listener + useSyncExternalStore) มาเป็น Zustand
//   - API ภายนอกเหมือนเดิมทุกตัว (setSession / getSessionUser / useSessionUser / useCan) → ไม่มีไฟล์อื่นต้องแก้
//   - ข้างใน Zustand ก็ใช้ useSyncExternalStore เหมือนเดิม · ที่ได้เพิ่มคือ selector (render ใหม่เฉพาะเมื่อค่าที่เลือกเปลี่ยน)
//     และ subscribe ที่ได้ทั้งค่าใหม่และค่าเก่า (store อื่นใช้ล้างข้อมูลของผู้ใช้คนก่อน ดู proposalWorkspace.ts)

import { create } from 'zustand'
import { setAuthEvents, setTokens } from '../../api/client'
import { can } from '../../domain/permissions'
import type { Permission, User } from '../../domain/types'

/** session จบเพราะอะไร · หน้า login ใช้บอกผู้ใช้ว่าทำไมต้องเข้าใหม่ (null = ยังไม่เคย login หรือกดออกเอง) */
export type SessionEnd = 'expired' | null

interface SessionState {
  user: User | null
  ended: SessionEnd
}

/** export ไว้ให้ store อื่น subscribe · เปลี่ยนค่าผ่าน setSession เท่านั้น (ต้องตั้ง token พร้อมกัน) */
export const sessionStore = create<SessionState>()(() => ({ user: null, ended: null }))

interface NewSession {
  user: User
  accessToken: string
  /** null = ไม่ต่ออายุ: token หมดเมื่อไรต้อง login ใหม่ */
  refreshToken: string | null
}

export function setSession(next: NewSession | null, ended: SessionEnd = null) {
  // token ก่อน แล้วค่อยแจ้ง component: component ที่ render ใหม่เพราะ user เปลี่ยนอาจยิง request ทันที
  setTokens(next && { accessToken: next.accessToken, refreshToken: next.refreshToken })
  sessionStore.setState({ user: next?.user ?? null, ended: next ? null : ended })
}

const sameUser = (a: User | null, b: User) => a !== null && a.id === b.id && a.name === b.name && a.role === b.role

// บทบาทอาจถูกเปลี่ยนที่เซิร์ฟเวอร์ระหว่างนั้น → ใช้ user ที่ได้มาใหม่ (ปุ่มที่กดได้เปลี่ยนตาม)
// ค่าเดิมทุกอย่าง → ไม่ set: object ใหม่ทำให้ทุกคนที่อ่าน user ทั้งก้อน render ใหม่ทุกครั้งที่ token ต่ออายุ (ทุก 15 นาที)
function updateUser(user: User) {
  if (!sameUser(sessionStore.getState().user, user)) sessionStore.setState({ user })
}

setAuthEvents({
  onRefreshed: ({ user }) => updateUser(user),
  // ได้ 403 แล้วโหลดผู้ใช้ใหม่ (สัปดาห์ 4 ติดตามงาน A4) · token เดิม
  onUserReloaded: updateUser,
  // refresh ไม่ผ่าน → logout · route guard พาไปหน้า login เอง (__root.tsx invalidate เมื่อ user เปลี่ยน)
  onExpired: () => setSession(null, 'expired'),
})

export const getSessionUser = () => sessionStore.getState().user

export function useSessionUser() {
  return sessionStore((s) => s.user)
}

export function useSessionEnded() {
  return sessionStore((s) => s.ended)
}

/**
 * ผู้ใช้ปัจจุบันมีสิทธิ์นี้ไหม · ใช้ซ่อน/แสดงปุ่มเท่านั้น (UX)
 * ไม่ใช่การป้องกันจริง: คนที่แก้โค้ดในเบราว์เซอร์ยิง API เองได้ เซิร์ฟเวอร์ต้องตรวจสิทธิ์ทุก request (mock ตอบ 403)
 * selector คืน boolean → component render ใหม่เฉพาะเมื่อ "มีสิทธิ์หรือไม่" เปลี่ยน ไม่ใช่ทุกครั้งที่ user เปลี่ยน
 */
export function useCan(permission: Permission) {
  return sessionStore((s) => can(s.user?.role ?? null, permission))
}
