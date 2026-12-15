// session ของผู้ใช้ (client state) เก็บไว้นอก React แล้วให้ component subscribe ด้วย useSyncExternalStore
// ทำไมไม่ใช้ useState ใน App: เมื่อมี router แล้ว หลาย route ต้องอ่านค่านี้ร่วมกัน และ test ต้อง login ลัดได้โดยไม่ต้อง render ก่อน
// ทำไมยังไม่ใช้ Zustand: สัปดาห์ 2 วัน 5 จะย้ายไป Zustand แล้วเทียบกับไฟล์นี้ (ไฟล์นี้คือ store ที่เขียนเองแบบง่ายที่สุด)
// สัปดาห์ 3 วัน 4–5 จะเพิ่ม refresh token และ route guard ด้วย beforeLoad

import { useSyncExternalStore } from 'react'
import { setAccessToken } from '../../api/client'
import type { User } from '../../domain/types'

let currentUser: User | null = null
const listeners = new Set<() => void>()

export function setSession(next: { user: User; accessToken: string } | null) {
  currentUser = next?.user ?? null
  setAccessToken(next?.accessToken ?? null)
  listeners.forEach((notify) => notify())
}

export const getSessionUser = () => currentUser

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSessionUser() {
  return useSyncExternalStore(subscribe, getSessionUser)
}
