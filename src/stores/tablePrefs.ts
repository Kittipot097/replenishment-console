// ความหนาแน่นของตาราง (สัปดาห์ 2 วัน 5) · ความชอบของผู้ใช้ ใช้ร่วมกันทุกตาราง (proposals + exceptions)
//
// ทำไมเป็น store แยก ไม่รวมกับ proposalWorkspace: อายุต่างกัน
//   density  → อยู่ข้าม refresh และข้ามการ logout (ความชอบของเครื่องนี้ เหมือน columnPrefs) · persist ลง localStorage
//   ที่เลือก / drawer → อยู่แค่ใน memory และต้องล้างเมื่อเปลี่ยนผู้ใช้
//   ถ้ารวมกัน ต้องเขียน partialize + reset แบบเลือกบางส่วน · แยกกันแล้วแต่ละตัวมีกฎเดียว
//
// ค่าที่อ่านจาก localStorage = ข้อมูลจากภายนอก (ผู้ใช้แก้เองได้ หรือเป็นของเวอร์ชันเก่า) ต้องตรวจก่อนใช้ ดู merge

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export const DENSITIES = ['compact', 'comfortable'] as const
export type Density = (typeof DENSITIES)[number]
export const isDensity = (v: unknown): v is Density => (DENSITIES as readonly unknown[]).includes(v)

export const DENSITY_LABEL: Record<Density, string> = { compact: 'แน่น', comfortable: 'โปร่ง' }

/** ความสูงแถว (px) ของตารางที่ต้องรู้ตัวเลขแน่นอน (virtualization) · ตาราง MUI ปกติใช้ size="small" / "medium" */
export const ROW_HEIGHTS: Record<Density, number> = { compact: 36, comfortable: 52 }

export const TABLE_PREFS_KEY = 'tablePrefs'

interface TablePrefsState {
  density: Density
  setDensity: (density: Density) => void
}

export const useTablePrefs = create<TablePrefsState>()(
  persist(
    (set) => ({
      density: 'compact',
      setDensity: (density) => set({ density }),
    }),
    {
      name: TABLE_PREFS_KEY,
      storage: createJSONStorage(() => localStorage),
      version: 1,
      // เก็บเฉพาะข้อมูล ไม่เก็บฟังก์ชัน (ถ้าไม่ใส่ JSON.stringify ก็ทิ้งฟังก์ชันให้อยู่แล้ว แต่ใส่ไว้ให้เห็นว่าเก็บอะไร)
      partialize: (s) => ({ density: s.density }),
      // ค่าเริ่มต้นของ persist คือ { ...current, ...persisted } (ไม่ตรวจอะไรเลย) → {"density":"huge"} จะเข้า state ตรงๆ
      merge: (persisted, current) => {
        const density = (persisted as { density?: unknown } | null)?.density
        return { ...current, density: isDensity(density) ? density : current.density }
      },
    },
  ),
)
