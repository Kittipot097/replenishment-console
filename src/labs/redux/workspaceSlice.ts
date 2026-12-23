// สัปดาห์ 2 วัน 5 (ทดลอง): proposalWorkspace.ts เขียนใหม่ด้วย Redux Toolkit · ไม่ได้ใช้ในแอป (ไม่อยู่ใน bundle)
// กฎเดียวกันทุกข้อ ตรวจด้วย test ชุดเดียวกัน (workspaceContract.ts) · เทียบข้อดีข้อเสียใน docs/notes/week2-day5.md
//
// ที่ต่างจาก Zustand จนต้องเปลี่ยน API:
//   1) action ต้อง serializable (Redux DevTools บันทึก/เล่นซ้ำได้ · middleware ของ RTK เตือนถ้าไม่ใช่)
//      → setSelection รับ "ค่าใหม่" ไม่ใช่ updater ของ TanStack Table (ซึ่งอาจเป็นฟังก์ชัน) · ผู้เรียกต้อง functionalUpdate เอง
//      → deselect รับ string[] ไม่ใช่ Iterable
//   2) เปลี่ยนผู้ใช้ = action ของอีก slice (sessionChanged) ที่ slice นี้ "ฟัง" ใน extraReducers
//      ไม่ต้อง subscribe ข้าม store แบบ Zustand · ทุกอย่างผ่าน dispatch เดียวกัน เห็นใน DevTools ตามลำดับ
//   3) reducer เขียนแบบแก้ค่าตรงๆ ได้ (Immer) · Zustand เราต้อง spread เอง

import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { RowSelectionState } from '@tanstack/react-table'

/** ผู้ใช้เปลี่ยน (login / logout) · ในแอป Redux จริง session ก็จะอยู่ใน store นี้ด้วย และ dispatch ตัวนี้ตอน login */
export const sessionChanged = createAction<{ userId: string | null }>('session/changed')

interface WorkspaceState {
  userId: string | null
  scope: string
  selection: RowSelectionState
  drawerId: string | null
}

const initialState: WorkspaceState = { userId: null, scope: '', selection: {}, drawerId: null }

export const workspaceSlice = createSlice({
  name: 'workspace',
  initialState,
  reducers: {
    enterScope(state, action: PayloadAction<string>) {
      // ไม่แก้อะไร = Immer คืน state เดิม (reference เดิม) → useSelector ไม่ render ใหม่ (เหมือน Zustand ที่คืน s)
      if (state.scope === action.payload) return
      state.scope = action.payload
      state.selection = {}
    },
    setSelection(state, action: PayloadAction<{ scope: string; selection: RowSelectionState }>) {
      state.scope = action.payload.scope
      state.selection = action.payload.selection
    },
    deselect(state, action: PayloadAction<string[]>) {
      // Immer: ลบ key ที่ไม่มีอยู่ = ไม่มีการเปลี่ยนแปลง → ได้ object เดิมเอง ไม่ต้องเขียน without() แบบ Zustand
      for (const id of action.payload) delete state.selection[id]
    },
    openDrawer(state, action: PayloadAction<string>) {
      state.drawerId = action.payload
    },
    closeDrawer(state) {
      state.drawerId = null
    },
  },
  extraReducers: (builder) => {
    builder.addCase(sessionChanged, (state, action) => {
      // เทียบ id: refresh token (ผู้ใช้เดิม) ต้องไม่ล้าง
      if (action.payload.userId === state.userId) return
      return { ...initialState, userId: action.payload.userId }
    })
  },
  selectors: {
    selectDrawerId: (s) => s.drawerId,
  },
})

export const { enterScope, setSelection, deselect, openDrawer, closeDrawer } = workspaceSlice.actions
