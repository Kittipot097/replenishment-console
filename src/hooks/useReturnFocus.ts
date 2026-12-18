// สัปดาห์ 2 วัน 6: คืน focus หลังปิด dialog / drawer โดยมีทางสำรองเมื่อปุ่มที่กดเปิดหายไปแล้ว
//
// MUI (FocusTrap) คืน focus ให้ element ที่ถือ focus ก่อนเปิดเสมอ · ถ้า element นั้นหายไประหว่างเปิด
// focus() กับ element ที่ไม่อยู่ใน DOM ไม่ทำอะไรเลย → focus หล่นไป <body> เงียบๆ
// เจอ 2 กรณีในหน้า Proposals:
//   ปฏิเสธ: ยืนยันใน dialog → สถานะเปลี่ยนแบบ optimistic ก่อน dialog ปิดเสร็จ → ปุ่มปฏิเสธที่กดเปิดหายไปแล้ว
//   drawer: อนุมัติใน drawer ขณะกรอง "รออนุมัติ" → โหลดรายการใหม่ → ทั้งแถว (และปุ่ม ID ที่กดเปิด) หายไป
//
// ใช้คู่กับ disableRestoreFocus ของ MUI (ไม่อย่างนั้นสองฝั่งแย่งกันคืน)
//
// @param openKey  id ของสิ่งที่เปิดอยู่ · null = ปิด
// @param fallback เรียกเมื่อปุ่มที่กดเปิดใช้ไม่ได้แล้ว (หายไป / disabled / เปิดมาโดยไม่มีปุ่ม เช่น กลับมาหน้าเดิมที่ drawer เปิดค้าง)

import { useEffect, useLayoutEffect, useRef } from 'react'
import { isDisabled } from './useFocusRescue'

export function useReturnFocus(openKey: string | null, fallback: (closedKey: string) => void) {
  const prev = useRef(openKey)
  const invoker = useRef<HTMLElement | null>(null)

  // layout effect: ทำก่อน effect ของ MUI ที่ย้าย focus เข้า dialog → ตอนนี้ focus ยังอยู่ที่ปุ่มที่กดเปิด
  useLayoutEffect(() => {
    if (openKey !== null && invoker.current === null) invoker.current = document.activeElement as HTMLElement | null
  }, [openKey])

  // effect ธรรมดา: ทำหลัง FocusTrap ของ dialog ปิดตัวแล้ว (ไม่อย่างนั้นมันดึง focus กลับเข้า dialog ที่กำลังปิด)
  useEffect(() => {
    const closed = prev.current
    prev.current = openKey
    if (closed === null || openKey !== null) return
    const el = invoker.current
    invoker.current = null
    // ปิดเพราะอย่างอื่น (เช่น logout ล้าง store) และ focus อยู่ที่อื่นที่ผู้ใช้ตั้งใจ → ไม่แย่ง
    const now = document.activeElement
    if (now && now !== document.body && !now.closest('[role="dialog"]')) return
    if (el?.isConnected && !isDisabled(el) && el !== document.body) el.focus()
    else fallback(closed)
  }, [openKey, fallback])
}
