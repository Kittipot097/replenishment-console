// ตัดสินสิทธิ์ (สัปดาห์ 3 วัน 4) · เหตุผลที่ทำไม่ได้อยู่ใน deniedReason.ts
//
// ทำไมเป็นฟังก์ชันล้วนแยกจาก session: หน้าจอ (useCan) และ test เรียกได้โดยไม่ต้อง render
// ตาราง ROLE_PERMISSIONS ตัวเดียวกับที่ mock server ใช้ตอบ 403
//
// ทำไมแยกเป็นสองไฟล์: ไฟล์นี้อยู่ใน entry (session.ts ใช้ can) · ข้อความไทยของเหตุผลใช้แค่ใน drawer ที่ lazy อยู่แล้ว
// rolldown แบ่ง chunk ทีละ module ไม่ใช่ทีละ export → อยู่ไฟล์เดียวกัน ข้อความทั้งชุดติดไปกับ entry ด้วย
// (size-limit /proposals เกินเกณฑ์ 113 B ตอนรวมไว้ไฟล์เดียว · notes วัน 4 ข้อ bundle)

import { ROLE_PERMISSIONS, type Permission, type Role } from './types'

const ROLES = Object.keys(ROLE_PERMISSIONS) as Role[]

export const rolesWith = (permission: Permission) => ROLES.filter((r) => ROLE_PERMISSIONS[r].includes(permission))

export const can = (role: Role | null, permission: Permission) =>
  role !== null && ROLE_PERMISSIONS[role].includes(permission)
