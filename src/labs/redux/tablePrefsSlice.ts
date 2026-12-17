// สัปดาห์ 2 วัน 5 (ทดลอง): stores/tablePrefs.ts เขียนใหม่ด้วย Redux Toolkit
//
// Zustand มี persist middleware ในตัว · RTK ไม่มี (ทางเลือก: redux-persist ซึ่งไม่ได้อัปเดตนาน หรือเขียนเอง)
// เขียนเอง 2 ส่วน: อ่านตอนสร้าง store (preloadedState) + listener middleware เขียนเมื่อ density เปลี่ยน
// การตรวจค่าที่อ่านมาใช้ isDensity ตัวเดียวกับ Zustand

import { createListenerMiddleware, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { isDensity, type Density } from '../../stores/tablePrefs'

export const REDUX_PREFS_KEY = 'reduxLab.tablePrefs'

interface TablePrefsState {
  density: Density
}

export const tablePrefsSlice = createSlice({
  name: 'tablePrefs',
  initialState: { density: 'compact' } as TablePrefsState,
  reducers: {
    setDensity(state, action: PayloadAction<Density>) {
      state.density = action.payload
    },
  },
})

export const { setDensity } = tablePrefsSlice.actions

/** ค่าจาก localStorage = ข้อมูลภายนอก: อ่านไม่ได้ / JSON เสีย / ค่าแปลก → ใช้ค่าเริ่มต้น */
export function loadTablePrefs(storage: Storage | undefined = globalThis.localStorage): TablePrefsState | undefined {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(REDUX_PREFS_KEY) ?? 'null')
    const density = (raw as { density?: unknown } | null)?.density
    return isDensity(density) ? { density } : undefined
  } catch {
    return undefined
  }
}

/** เขียนลง localStorage หลัง reducer ทำงาน (reducer ต้องไม่มี side effect) */
export function tablePrefsPersistence() {
  const listener = createListenerMiddleware()
  listener.startListening({
    actionCreator: setDensity,
    effect: (action) => {
      try {
        localStorage.setItem(REDUX_PREFS_KEY, JSON.stringify({ density: action.payload }))
      } catch {
        // เต็ม / ถูกปิด → ยังใช้งานต่อได้ แค่จำข้าม refresh ไม่ได้
      }
    },
  })
  return listener.middleware
}
