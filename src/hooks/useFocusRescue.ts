// สัปดาห์ 2 วัน 6: กัน focus หล่นไป <body> เมื่อ element ที่ถือ focus อยู่หายไปจากหน้าจอ
//
// เกิดบ่อยในแอปที่ปุ่มขึ้นกับสถานะ: กด "อนุมัติ" → สถานะเปลี่ยน → ปุ่มอนุมัติไม่ถูก render อีก → focus อยู่บน element ที่ถูกลบ
// เบราว์เซอร์ย้าย focus ไป <body> เงียบๆ: คนใช้คีย์บอร์ดกด Tab ต่อแล้วเริ่มจากบนสุดของหน้า
// screen reader ไม่อ่านอะไรเลย (ไม่รู้ว่าอนุมัติสำเร็จไหม และตอนนี้อยู่ตรงไหน)
// ใน Modal ยังแย่กว่า: <body> อยู่นอก Modal → กด Escape ไม่ปิด จนกว่า FocusTrap ของ MUI จะดึงกลับ (ทุก 50ms ไปที่กรอบ)
//
// วิธี: จำ element ล่าสุดที่ได้ focus ในกล่องนี้ · หลังทุก render ถ้า focus หลุด (อยู่ที่ <body> หรือที่ปุ่มที่เพิ่งถูก disabled)
// และ element นั้นหายไป (หรือ disabled)
// → ย้าย focus ไปที่ fallback ที่ผู้เรียกเลือก (จุดที่ "มีความหมาย" ต่อจากสิ่งที่เพิ่งทำ)
//
// ที่ไม่กู้: ผู้ใช้คลิกที่ว่าง (focus ไป body แต่ element เดิมยังอยู่) · ผู้ใช้ย้ายไปที่อื่นเอง (focusout มีปลายทาง)

import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

export const isDisabled = (el: Element) => el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true'

export function useFocusRescue(
  container: RefObject<HTMLElement | null>,
  fallback: () => HTMLElement | null | undefined,
) {
  const last = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const el = container.current
    if (!el) return
    const onIn = (e: FocusEvent) => {
      last.current = e.target as HTMLElement
    }
    const onOut = (e: FocusEvent) => {
      const next = e.relatedTarget as Node | null
      // มีปลายทางอยู่นอกกล่อง = ผู้ใช้ไปที่อื่นเอง → ไม่ใช่หน้าที่เรา
      // ไม่มีปลายทาง = element ถูกลบ / disabled / คลิกที่ว่าง → ยังจำไว้ ให้ layout effect ด้านล่างตัดสิน
      if (next && !el.contains(next)) last.current = null
    }
    el.addEventListener('focusin', onIn)
    el.addEventListener('focusout', onOut)
    return () => {
      el.removeEventListener('focusin', onIn)
      el.removeEventListener('focusout', onOut)
    }
  }, [container])

  // ไม่มี deps: ตรวจหลังทุก render ของ component ที่เรียก (= ทุกครั้งที่ปุ่มอาจหายไป) ก่อนเบราว์เซอร์วาด
  // useLayoutEffect ไม่ใช่ useEffect: เร็วกว่า FocusTrap ของ MUI (ซึ่งรอ interval) และผู้ใช้ไม่เห็นเฟรมที่ไม่มี focus
  useLayoutEffect(() => {
    const prev = last.current
    if (!prev) return
    const active = document.activeElement
    // ปุ่มที่ถือ focus ถูก disabled (เช่น "กำลังอนุมัติ…") ก็นับว่าหลุด: Chrome ย้าย focus ไป <body> ให้ "หลัง" commit
    // (วัดได้ 2ms หลังปุ่ม disabled) ตอน layout effect นี้ทำงาน activeElement ยังเป็นปุ่ม disabled อยู่
    // ถ้าเช็กแค่ body จะพลาดกรณีนี้ทุกครั้งใน Chrome · ใน test (jsdom) focus ไปถึง body ก่อนแล้ว จึงไม่มี test ที่ล้มถ้าเอาออก
    // (mutation M1 ใน notes วัน 6 · ตรวจในเบราว์เซอร์ด้วย log ของ activeElement ทุกเฟรม)
    const lost = !active || active === document.body || isDisabled(active)
    if (!lost) return
    if (prev.isConnected && !isDisabled(prev)) return
    fallback()?.focus()
  })
}
