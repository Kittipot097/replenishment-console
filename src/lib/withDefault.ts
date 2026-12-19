// ค่าใน search params ของ route: ไม่ส่งมา หรือส่งมาผิดรูป → ใช้ค่าเริ่มต้น (ไม่ throw) · ใช้กับ zod/mini (สัปดาห์ 3 วัน 2)
// เดิมเขียนแบบ zod ตัวเต็ม `schema.default(v).catch(v)` ทุกฟิลด์ · mini ไม่มีเมธอดจึงรวมไว้เป็นฟังก์ชันเดียว

import * as z from 'zod/mini'

/**
 * ค่าในตัวกรองทุกตัว: ไม่ส่งมา = ค่าเริ่มต้น · ส่งมาผิดรูป = ค่าเริ่มต้น (ไม่ throw)
 * _default → ไม่ส่งมาก็ได้ (ทำให้ <Link search={{}}> ได้โดยไม่ต้องใส่ครบทุกค่า)
 * catch    → ส่งมาผิดรูปก็ไม่ throw แต่ใช้ค่าเริ่มต้นแทน
 */
export const withDefault = <T extends z.ZodMiniType>(schema: T, value: Exclude<z.output<T>, undefined>) =>
  z.catch(z._default(schema, value), value)
