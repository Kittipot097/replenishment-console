// สัปดาห์ 2 วัน 5 (ทดลอง): store เดียวของ Redux รวมทุก slice
// ต่างจาก Zustand ที่มีหลาย store เล็กๆ (session, tablePrefs, proposalWorkspace) แยกไฟล์ใครไฟล์มัน
//
// makeStore เป็นฟังก์ชัน (ไม่ใช่ตัวแปรระดับ module): ทุก test สร้างใหม่ได้ ไม่ต้องล้างเองแบบ Zustand ใน setup.ts
// ในแอปจริงต้องครอบด้วย <Provider store={store}> ด้วย (Zustand ไม่ต้องมี Provider)

import { combineSlices, configureStore } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import { loadTablePrefs, tablePrefsPersistence, tablePrefsSlice } from './tablePrefsSlice'
import { workspaceSlice } from './workspaceSlice'

const rootReducer = combineSlices(workspaceSlice, tablePrefsSlice)
export type RootState = ReturnType<typeof rootReducer>

export function makeStore() {
  const prefs = loadTablePrefs()
  return configureStore({
    reducer: rootReducer,
    preloadedState: prefs ? { tablePrefs: prefs } : undefined,
    middleware: (getDefault) => getDefault().prepend(tablePrefsPersistence()),
  })
}

export type AppStore = ReturnType<typeof makeStore>
export type AppDispatch = AppStore['dispatch']

// hook ที่รู้ type ของ store นี้ (react-redux ไม่รู้เอง ต่างจาก Zustand ที่ hook คือ store)
export const useAppSelector = useSelector.withTypes<RootState>()
export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
