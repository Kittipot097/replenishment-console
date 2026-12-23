// route guard (สัปดาห์ 3 วัน 4) · layout ที่ไม่มี path ของตัวเอง ("_" นำหน้า) ห่อทุกหน้าที่ต้อง login
// URL ไม่เปลี่ยน: _authenticated/proposals.tsx ยังเป็น /proposals
//
// กันสองชั้น เพราะ session หมดได้สองแบบ:
//   1. beforeLoad: เปิดหน้าโดยยังไม่ login (พิมพ์ URL, bookmark, reload) → redirect ไป /login?redirect=<หน้าเดิม>
//      ทำงานก่อนโหลดโค้ดของหน้า ก่อน loader และก่อน component render → ไม่มี request ไหนออกไปโดยไม่มี token
//   2. component: อยู่ในหน้าแล้ว session หายโดยไม่มีการเปลี่ยนหน้า (กดออกจากระบบ, วัน 5: refresh token ไม่ผ่าน)
//      beforeLoad ทำงานเฉพาะตอนเปลี่ยนหน้า → ระหว่างรอ router.invalidate() (async) หน้าเดิมยัง render อยู่
//      และจะยิง query ใหม่โดยไม่มี token · ชั้นนี้ถอดหน้าออกทันทีใน render เดียวกับที่ user เป็น null
//      (ดู __root.tsx: subscribe session แล้ว invalidate ให้ beforeLoad พาไป /login)
//
// guard นี้เป็นแค่ UX · ข้อมูลจริงถูกกันที่ API (401 ไม่มี token / 403 ไม่มีสิทธิ์) ซึ่งเป็นที่เดียวที่ผู้ใช้แก้ไม่ได้
//
// ทำไมเช็กแค่ "login หรือยัง" ไม่เช็กสิทธิ์รายหน้า: ทั้ง 3 บทบาทอ่านได้ทุกหน้า (DOMAIN.md) สิทธิ์ต่างกันที่การกระทำ
// จึงคุมที่ปุ่ม (usePermission) + API · ถ้าวันหนึ่งมีหน้าที่บางบทบาทห้ามเข้า ใส่ beforeLoad ของ route นั้นเพิ่ม (แบบฝึกข้อ 4)

import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { getSessionUser, useSessionUser } from '../features/session/session'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: ({ location }) => {
    if (!getSessionUser()) {
      // location.href = path + search + hash ของหน้าที่ตั้งใจเปิด (ไม่มี origin) → กลับมาที่เดิมพร้อมฟิลเตอร์ครบ
      // ไม่ต้องใส่ replace: router แทนที่ history เองทุกครั้งที่ beforeLoad โยน redirect (followRedirect ใน router-core)
      // กด back หลัง login จึงไม่วนกลับมาหน้า login · ใส่ไว้ก็ไม่ต่าง (mutation M12 ใน notes วัน 4 รอดเพราะเหตุนี้)
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
  },
  component: AuthenticatedLayout,
})

function AuthenticatedLayout() {
  const user = useSessionUser()
  // null = session เพิ่งหาย router กำลังพาไป /login · ห้าม render หน้าลูกต่อแม้แต่รอบเดียว
  return user ? <Outlet /> : null
}
