// แถวที่เลือก "ผูกกับชุดตัวกรอง" (สัปดาห์ 2 วัน 2)
//
// กฎ: เปลี่ยนหน้า / ขนาดหน้า / การเรียง → ยังเลือกไว้ (ชุดข้อมูลเดิม แค่ดูคนละส่วน)
//     เปลี่ยนตัวกรอง / คำค้นหา        → ล้างที่เลือก (แถวที่เลือกไว้อาจไม่อยู่ในผลลัพธ์ใหม่ กดอนุมัติแล้วจะอนุมัติแถวที่มองไม่เห็น)
//
// ทำไมไม่ล้างใน updateSearch (ตอนผู้ใช้เปลี่ยนฟิลเตอร์):
//   URL เปลี่ยนได้หลายทาง เช่น กด back/forward หรือเปิดลิงก์ ซึ่งไม่ผ่าน updateSearch
//   จึงผูกกับ "ค่า" ของตัวกรองแทน "เหตุการณ์" ที่ทำให้มันเปลี่ยน
//
// ทำไมไม่ใช้ useEffect(() => setSelection({}), [scope]):
//   effect ทำงาน "หลัง" commit → มี 1 render + 1 commit ที่ตัวกรองใหม่แต่ลูกทุกตัวยังได้แถวที่เลือกของตัวกรองเก่า แล้วต้อง render ซ้ำ
//   ปรับ state ระหว่าง render (แบบที่เอกสาร React แนะนำ "storing information from previous renders") ไม่มีช่วงนั้นเลย
//   หมายเหตุจากการวัด (notes วันนี้ ข้อ 4): ตอนแรกคิดว่าผู้ใช้จะ "เห็น" จำนวนผิดกระพริบ แต่วัดทุกเฟรมใน Chrome แล้วไม่เห็นทั้งสองแบบ
//   (React รัน effect ของ event จากผู้ใช้ก่อนวาดจอ) · เหตุผลที่เหลือจริงคือ render น้อยกว่า 1 รอบ และไม่มี state ผิดช่วงใดเลย
//
// ทำไมไม่คำนวณจาก scope อย่างเดียว (เก็บ { scope, ids } แล้วคืน {} ถ้า scope ไม่ตรง):
//   ตัวกรอง A → B → กลับ A (กด back) ที่เลือกของ A จะโผล่กลับมาเอง ทั้งที่ผู้ใช้เห็นว่ามันหายไปแล้ว

import type { RowSelectionState } from '@tanstack/react-table'
import { useState } from 'react'

const EMPTY: RowSelectionState = {}

export function useScopedSelection(scope: string) {
  const [selection, setSelection] = useState<RowSelectionState>(EMPTY)
  const [prevScope, setPrevScope] = useState(scope)
  if (scope !== prevScope) {
    // React ทิ้งผล render รอบนี้แล้ว render ใหม่ทันทีด้วย state ใหม่ ก่อนวาดลงจอ
    setPrevScope(scope)
    setSelection(EMPTY)
  }
  return [scope === prevScope ? selection : EMPTY, setSelection] as const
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
