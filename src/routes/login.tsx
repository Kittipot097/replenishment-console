// หน้า login (สัปดาห์ 3 วัน 4) · อยู่นอก _authenticated เพราะต้องเปิดได้ตอนยังไม่ login
//
// หลัง login สำเร็จ หน้านี้ไม่ navigate เอง: LoginPanel แค่ setSession → __root.tsx เห็น user เปลี่ยน → router.invalidate()
// → beforeLoad ด้านล่างทำงานอีกรอบ เจอ user แล้ว → redirect ไปหน้าที่ตั้งใจเปิด
// กฎ "login แล้วห้ามอยู่หน้า login" จึงมีที่เดียว ใช้ได้ทั้งตอนเพิ่ง login และตอนเปิด /login ทั้งที่ login อยู่แล้ว

import { createFileRoute, redirect, stripSearchParams } from '@tanstack/react-router'
import * as z from 'zod/mini'
import { withDefault } from '../lib/withDefault'
import { LoginPanel } from '../features/session/LoginPanel'
import { safeRedirect } from '../features/session/redirect'
import { getSessionUser } from '../features/session/session'

const loginSearchSchema = z.object({
  // ไม่ตรวจรูปแบบตรงนี้: ค่าแปลกๆ ก็ให้เปิดหน้า login ได้ แล้วค่อยกรองตอนจะใช้ (safeRedirect)
  redirect: withDefault(z.string(), ''),
})

export const Route = createFileRoute('/login')({
  validateSearch: loginSearchSchema,
  search: { middlewares: [stripSearchParams({ redirect: '' })] },
  beforeLoad: ({ search }) => {
    if (getSessionUser()) throw redirect({ href: safeRedirect(search.redirect) })
  },
  component: LoginPanel,
})
