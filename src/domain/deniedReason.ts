// เหตุผลที่ทำไม่ได้ เป็นข้อความที่ผู้ใช้อ่าน (สัปดาห์ 3 วัน 4)
// คำนวณจาก ROLE_PERMISSIONS (ผ่าน rolesWith) → ถ้าวันหนึ่งให้ planner อนุมัติได้ ข้อความบนจอเปลี่ยนตามเอง
// ไม่มีชื่อบทบาทเขียนตายไว้ใน component

import { can, rolesWith } from './permissions'
import type { Permission, Role } from './types'

/**
 * [กริยา, กรรม] แยกกันเพื่อรวมประโยคได้: อนุมัติ + ปฏิเสธ ของ "ใบเสนอ" → "อนุมัติหรือปฏิเสธใบเสนอ"
 * (เดิมเป็นข้อความเดียว ปุ่มสองปุ่มใน drawer ได้เหตุผลยาวสองประโยคที่ต่างกันแค่คำแรก)
 */
export const PERMISSION_LABEL: Record<Permission, readonly [verb: string, object: string]> = {
  'proposal:read': ['ดู', 'ใบเสนอ'],
  'proposal:edit': ['แก้', 'ใบเสนอ'],
  'proposal:submit': ['ส่งขออนุมัติ', 'ใบเสนอ'],
  'proposal:approve': ['อนุมัติ', 'ใบเสนอ'],
  'proposal:reject': ['ปฏิเสธ', 'ใบเสนอ'],
  'parameter:read': ['ดู', 'parameter'],
  'parameter:edit': ['แก้', 'parameter'],
  'exception:read': ['ดู', 'exception'],
  'exception:act': ['จัดการ', 'exception'],
  'dashboard:read': ['ดู', 'dashboard'],
}

/** ภาษาไทยไม่เว้นวรรคระหว่างคำ แต่ต่อกับคำอังกฤษต้องเว้น: "แก้ parameter ได้" ไม่ใช่ "แก้parameterได้" */
const join = (a: string, b: string) => (/[A-Za-z]$/.test(a) || /^[A-Za-z]/.test(b) ? `${a} ${b}` : a + b)

/** "อนุมัติหรือปฏิเสธใบเสนอ" · กรรมต่างกันต่อด้วย "และ" */
function phrase(permissions: readonly Permission[]) {
  const verbsByObject = new Map<string, string[]>()
  for (const p of permissions) {
    const [verb, object] = PERMISSION_LABEL[p]
    verbsByObject.set(object, [...(verbsByObject.get(object) ?? []), verb])
  }
  return [...verbsByObject].map(([object, verbs]) => join(verbs.join('หรือ'), object)).join(' และ ')
}

/**
 * เหตุผลที่ทำสิ่งเหล่านี้ไม่ได้ (null = ทำได้ทุกอย่าง) · ตอบคำถามที่ผู้ใช้จะถามต่อ: "แล้วใครทำได้"
 * ผู้ใช้จะได้รู้ว่าต้องไปขอใคร ไม่ใช่เห็นแค่ปุ่มสีเทาโดยไม่มีคำอธิบาย
 * หลายสิทธิ์ที่บทบาทเดียวกันทำได้ รวมเป็นประโยคเดียว
 */
export function explainDenied(role: Role | null, permissions: readonly Permission[]): string | null {
  const denied = permissions.filter((p) => !can(role, p))
  if (denied.length === 0) return null
  if (role === null) return `เข้าสู่ระบบก่อนจึงจะ${join(phrase(denied), 'ได้')}`

  const byRoles = new Map<string, Permission[]>()
  for (const p of denied) {
    const who = rolesWith(p).join(' หรือ ')
    byRoles.set(who, [...(byRoles.get(who) ?? []), p])
  }
  const parts = [...byRoles].map(([who, ps]) =>
    who ? `${join(phrase(ps), 'ได้')}เฉพาะบทบาท ${who}` : `ยังไม่มีบทบาทไหน${join(phrase(ps), 'ได้')}`,
  )
  return `${parts.join(' · ')} · คุณเข้าระบบเป็น ${role}`
}
