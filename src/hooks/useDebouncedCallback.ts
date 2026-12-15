// debounce = รอให้ "หยุดเรียก" ครบ delay ms แล้วค่อยทำงานครั้งเดียวด้วยค่าล่าสุด
// ต่างจาก throttle = ทำงานได้มากสุด 1 ครั้งต่อช่วงเวลา แม้ยังเรียกอยู่ตลอด
//
// เขียนเองแทนการลงไลบรารี เพราะโค้ดสั้นและอยากเข้าใจข้างใน จุดที่ต้องระวังมี 3 ข้อ
//  1. timer ต้องอยู่ใน ref (ถ้าอยู่ใน state จะ render ใหม่ทุกครั้งที่ตั้ง timer)
//  2. callback ล่าสุดต้องอยู่ใน ref ด้วย ไม่อย่างนั้นตอน timer ทำงานจะใช้ callback ของ render เก่า
//     (stale closure: ปิดทับค่าของ render ตอนที่ตั้ง timer)
//  3. unmount แล้วต้องยกเลิก timer ไม่อย่างนั้น callback จะทำงานหลัง component หายไปแล้ว

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'

export interface Debounced<Args extends unknown[]> {
  (...args: Args): void
  /** ยกเลิกสิ่งที่รอทำงานอยู่ */
  cancel: () => void
  /** ทำงานทันทีด้วยค่าที่รออยู่ (ถ้ามี) เช่น ผู้ใช้กด Enter ไม่ต้องรอครบ delay */
  flush: () => void
}

export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
): Debounced<Args> {
  const callbackRef = useRef(callback)
  // อัปเดตหลัง render ทุกครั้ง แต่ก่อน effect และ event ใดๆ จะทำงาน จึงเรียกได้ callback ล่าสุดเสมอ
  useLayoutEffect(() => {
    callbackRef.current = callback
  })

  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pendingArgs = useRef<Args | null>(null)

  // useMemo: ได้ function เดิมทุก render (ถ้าสร้างใหม่ทุก render จะ cancel ข้าม render ไม่ได้)
  const debounced = useMemo(() => {
    const run = () => {
      timer.current = undefined
      const args = pendingArgs.current
      pendingArgs.current = null
      if (args) callbackRef.current(...args)
    }
    const fn = ((...args: Args) => {
      pendingArgs.current = args
      clearTimeout(timer.current)
      timer.current = setTimeout(run, delay)
    }) as Debounced<Args>
    fn.cancel = () => {
      clearTimeout(timer.current)
      timer.current = undefined
      pendingArgs.current = null
    }
    fn.flush = () => {
      clearTimeout(timer.current)
      run()
    }
    return fn
  }, [delay])

  useEffect(() => debounced.cancel, [debounced])

  return debounced
}
