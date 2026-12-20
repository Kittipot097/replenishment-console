// แยกจาก session.ts เพื่อให้ข้อความเหตุผล (domain/deniedReason.ts) ไม่ติดไปกับ entry · ดู domain/permissions.ts

import { explainDenied } from '../../domain/deniedReason'
import type { Permission } from '../../domain/types'
import { sessionStore } from './session'

/**
 * เหตุผลที่ทำสิ่งเหล่านี้ไม่ได้ (null = ทำได้หมด) · ใช้คู่กับ GuardedButton เมื่อจะแสดงปุ่มที่กดไม่ได้
 *
 * selector คืน role (string) แล้วค่อยคำนวณข้างนอก · ห้ามคืนผลที่สร้าง object/array ใหม่ใน selector:
 * ค่าใหม่ทุกครั้ง → useSyncExternalStore เห็นว่า snapshot เปลี่ยนทุกรอบ → render วนไม่จบ
 * (React เตือน "The result of getSnapshot should be cached" แล้วล้มด้วย Maximum update depth exceeded)
 * ตัวนี้คืน string ซึ่งเทียบด้วยค่าได้ ใส่ใน selector ก็ไม่วน แต่ permissions เป็น array ที่สร้างใหม่ทุก render
 * ของคนเรียก → selector ใหม่ทุกครั้ง · คำนวณจาก role ข้างนอกจึงง่ายกว่าและไม่ต้องคิดเรื่องนี้เลย
 */
export function useDeniedReason(permissions: readonly Permission[]) {
  const role = sessionStore((s) => s.user?.role ?? null)
  return explainDenied(role, permissions)
}
