// client state ของหน้า Proposals ที่ต้องอยู่นานกว่า component (สัปดาห์ 2 วัน 5 · Zustand)
//
//   selection : แถวที่เลือก "ผูกกับชุดตัวกรอง" (กฎเดิมจากวัน 2 ดูด้านล่าง)
//   drawerId  : id ของ proposal ที่เปิด drawer รายละเอียดอยู่ · เก็บแค่ id ตัวข้อมูลมาจาก query (server state)
//
// ทำไมย้ายออกจาก useState ของหน้า:
//   useState หายเมื่อหน้า unmount → ไปหน้า Exceptions แล้วกด back กลับมา ที่เลือกไว้ 10 แถวหายหมด
//   store อยู่นอก React จึงยังอยู่ · และ drawer / แถบเลือก / ตาราง อ่านค่าเดียวกันได้โดยไม่ต้องส่ง props ผ่านหลายชั้น
//
// สิ่งที่ "ห้าม" อยู่ใน store นี้: ตัว proposal (สถานะ, จำนวน) · ถ้า copy มาเก็บ กดอนุมัติแล้ว drawer จะยังแสดงสถานะเก่า
//   เพราะ useProposalDecision แก้ cache ของ Query ไม่ได้แก้ store
//
// กฎของที่เลือก (จาก useScopedSelection.ts วัน 2):
//   เปลี่ยนหน้า / ขนาดหน้า / การเรียง → ยังเลือกไว้ · เปลี่ยนตัวกรอง / คำค้นหา → ล้าง
//   A → B → กลับ A (back) ต้องไม่โผล่กลับมา: ผู้ใช้เห็นแล้วว่ามันหายไป
//   วิธี: อ่านแบบ "scope ไม่ตรง = ว่าง" ระหว่าง render (ไม่มีช่วงที่แสดงที่เลือกของตัวกรองเก่า)
//        แล้ว effect บันทึก scope ใหม่ลง store (ทิ้งของเก่าจริง → กลับ A แล้วไม่โผล่)
//
// เปลี่ยนผู้ใช้ (logout / login คนอื่น) → ล้างทั้งหมด: store อยู่นอก React ไม่หายตาม component
//   ไม่ล้าง = ผู้ใช้คนถัดไปเห็นแถวที่คนก่อนเลือกไว้ และกดอนุมัติได้

import { functionalUpdate, type RowSelectionState, type Updater } from '@tanstack/react-table'
import { useEffect } from 'react'
import { create } from 'zustand'
import { sessionStore } from '../session/session'

const EMPTY: RowSelectionState = {}

export interface WorkspaceData {
  scope: string
  selection: RowSelectionState
  drawerId: string | null
}

export interface WorkspaceActions {
  /** หน้าเปลี่ยนชุดตัวกรอง: scope ใหม่ → ล้างที่เลือก · scope เดิม → ไม่ทำอะไร */
  enterScope: (scope: string) => void
  /** รับ updater ของ TanStack Table ได้ตรงๆ · ระบุ scope ด้วย กันกรณีเขียนก่อน effect ของ enterScope ทำงาน */
  setSelection: (scope: string, updater: Updater<RowSelectionState>) => void
  deselect: (ids: Iterable<string>) => void
  openDrawer: (id: string) => void
  closeDrawer: () => void
  reset: () => void
}

const initial: WorkspaceData = { scope: '', selection: EMPTY, drawerId: null }

export const useProposalWorkspace = create<WorkspaceData & WorkspaceActions>()((set) => ({
  ...initial,
  // คืน state เดิม (reference เดิม) เมื่อไม่มีอะไรเปลี่ยน → Zustand ไม่แจ้งใคร
  enterScope: (scope) => set((s) => (s.scope === scope ? s : { scope, selection: EMPTY })),
  setSelection: (scope, updater) =>
    set((s) => ({ scope, selection: functionalUpdate(updater, s.scope === scope ? s.selection : EMPTY) })),
  // without() คืน object เดิมเมื่อไม่มีอะไรให้เอาออก แต่ถ้าห่อเป็น { selection } เสมอ = state ใหม่ทุกครั้ง → แจ้งทุก subscriber
  // (contract test จับได้ · Redux ไม่เป็นเพราะ Immer คืน state เดิมให้เองเมื่อไม่มีอะไรเปลี่ยน)
  deselect: (ids) =>
    set((s) => {
      const selection = without(s.selection, ids)
      return selection === s.selection ? s : { selection }
    }),
  openDrawer: (id) => set({ drawerId: id }),
  closeDrawer: () => set({ drawerId: null }),
  reset: () => set(initial),
}))

// ผู้ใช้เปลี่ยน → ล้าง · subscribe ได้ทั้งค่าใหม่และค่าเก่า จึงเทียบ id ได้
// (สัปดาห์ 3 refresh token จะเปลี่ยน token โดยไม่เปลี่ยนผู้ใช้ → ต้องไม่ล้าง จึงไม่ล้าง "ทุกครั้งที่ session เปลี่ยน")
sessionStore.subscribe((state, prev) => {
  if (state.user?.id !== prev.user?.id) useProposalWorkspace.getState().reset()
})

/** ที่เลือกของชุดตัวกรองนี้ · scope ใน store ไม่ตรง = ยังไม่ได้เลือกอะไรในชุดนี้ */
export function useScopedSelection(scope: string) {
  const selection = useProposalWorkspace((s) => (s.scope === scope ? s.selection : EMPTY))
  useEffect(() => {
    useProposalWorkspace.getState().enterScope(scope)
  }, [scope])
  return selection
}

/** เอา id ออกจากที่เลือก (คืน object เดิมถ้าไม่มีอะไรเปลี่ยน → ไม่ render ใหม่) */
export function without(selection: RowSelectionState, ids: Iterable<string>): RowSelectionState {
  let next: RowSelectionState | null = null
  for (const id of ids) {
    if (!(id in selection)) continue
    next ??= { ...selection }
    delete next[id]
  }
  return next ?? selection
}
