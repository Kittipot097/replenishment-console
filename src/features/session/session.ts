// session ของผู้ใช้ (client state) อยู่นอก React ให้ component subscribe
// ทำไมไม่ใช้ useState ใน App: หลาย route ต้องอ่านค่านี้ร่วมกัน และ test ต้อง login ลัดได้โดยไม่ต้อง render ก่อน
// สัปดาห์ 3 วัน 4: route guard (routes/_authenticated.tsx) + useDeniedReason (ไฟล์แยก) · วัน 5 จะเพิ่ม refresh token
//
// สัปดาห์ 2 วัน 5: ย้ายจาก store ที่เขียนเอง (Set ของ listener + useSyncExternalStore) มาเป็น Zustand
//   - API ภายนอกเหมือนเดิมทุกตัว (setSession / getSessionUser / useSessionUser / useCan) → ไม่มีไฟล์อื่นต้องแก้
//   - ข้างใน Zustand ก็ใช้ useSyncExternalStore เหมือนเดิม · ที่ได้เพิ่มคือ selector (render ใหม่เฉพาะเมื่อค่าที่เลือกเปลี่ยน)
//     และ subscribe ที่ได้ทั้งค่าใหม่และค่าเก่า (store อื่นใช้ล้างข้อมูลของผู้ใช้คนก่อน ดู proposalWorkspace.ts)

import { create } from 'zustand'
import { setAccessToken } from '../../api/client'
import { can } from '../../domain/permissions'
import type { Permission, User } from '../../domain/types'

interface SessionState {
  user: User | null
}

/** export ไว้ให้ store อื่น subscribe · เปลี่ยนค่าผ่าน setSession เท่านั้น (ต้องตั้ง token พร้อมกัน) */
export const sessionStore = create<SessionState>()(() => ({ user: null }))

export function setSession(next: { user: User; accessToken: string } | null) {
  // token ก่อน แล้วค่อยแจ้ง component: component ที่ render ใหม่เพราะ user เปลี่ยนอาจยิง request ทันที
  setAccessToken(next?.accessToken ?? null)
  sessionStore.setState({ user: next?.user ?? null })
}

export const getSessionUser = () => sessionStore.getState().user

export function useSessionUser() {
  return sessionStore((s) => s.user)
}

/**
 * ผู้ใช้ปัจจุบันมีสิทธิ์นี้ไหม · ใช้ซ่อน/แสดงปุ่มเท่านั้น (UX)
 * ไม่ใช่การป้องกันจริง: คนที่แก้โค้ดในเบราว์เซอร์ยิง API เองได้ เซิร์ฟเวอร์ต้องตรวจสิทธิ์ทุก request (mock ตอบ 403)
 * selector คืน boolean → component render ใหม่เฉพาะเมื่อ "มีสิทธิ์หรือไม่" เปลี่ยน ไม่ใช่ทุกครั้งที่ user เปลี่ยน
 */
export function useCan(permission: Permission) {
  return sessionStore((s) => can(s.user?.role ?? null, permission))
}
