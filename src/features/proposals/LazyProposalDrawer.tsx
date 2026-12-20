// drawer รายละเอียดแบบโหลดโค้ดเมื่อจะใช้ (React.lazy) · สัปดาห์ 3 วัน 2
//
// ทำไม: เปิด /proposals แล้วผู้ใช้ส่วนใหญ่ดูตารางก่อน drawer เปิดเมื่อคลิก ID เท่านั้น
//   แต่เดิมโค้ด drawer (ProposalDrawer + Drawer/Slide ของ MUI) อยู่ใน chunk ของหน้า → ดาวน์โหลดและ parse ก่อนเห็นตารางทุกครั้ง
// ราคาที่จ่าย: ครั้งแรกที่เปิดต้องรอโหลดไฟล์ · แก้ด้วยการโหลดล่วงหน้าเมื่อ "ส่อว่าจะเปิด" (preloadProposalDrawer ใน loadProposalDrawer.ts)
//   ชี้หรือแตะลิงก์ ID (pointerenter เกิดก่อน click เสมอ ทั้งเมาส์และนิ้ว) · focus ลิงก์ด้วยคีย์บอร์ด (ก่อนกด Enter)
//   เหมือน defaultPreload: 'intent' ที่ router ทำกับลิงก์ไปหน้าอื่น (router.tsx) แต่ router ไม่รู้จัก lazy ข้างใน route
//
// mount ตอนไหน (เจอในเบราว์เซอร์): Drawer ของ MUI ไม่เล่นแอนิเมชันเลื่อนเข้า ถ้า mount มาพร้อม open = true
//   (Drawer.mjs: appear = mounted.current) · ถ้า mount ตอนกดเปิด ครั้งแรกจะโผล่มาเฉยๆ ครั้งต่อไปถึงเลื่อน
//   → โหลดเสร็จเมื่อไร mount ไว้ก่อนในสภาพปิด (ไม่มีอะไรใน DOM) · กดเปิดแล้วเลื่อนเข้าเหมือนเดิม
//   ถ้ากดก่อนโหลดเสร็จ (เน็ตช้ามาก) ค่อย mount ตอนเปิด: ขึ้นช้าและไม่เลื่อน แต่ยังใช้ได้
//
// ไม่ lazy ทั้งหน้าหรือ dialog อื่น: ดูเหตุผลใน docs/notes/week3-day2.md ข้อ 2.3

import { lazy, Suspense, useState, useSyncExternalStore } from 'react'
import { useProposalWorkspace } from './proposalWorkspace'
import { isDrawerLoaded, preloadProposalDrawer, subscribeDrawerLoaded } from './loadProposalDrawer'
import type { ProposalDrawer as DrawerComponent } from './ProposalDrawer'

const Drawer = lazy(() => preloadProposalDrawer().then((m) => ({ default: m.ProposalDrawer })))

/**
 * ยังไม่เคยมีสัญญาณว่าจะเปิด → ไม่ render อะไรเลย (ไม่โหลดโค้ด)
 * โหลดเสร็จแล้ว หรือถูกสั่งเปิด → render drawer และอยู่ต่อไป (เล่นแอนิเมชันปิด และเปิดครั้งถัดไปไม่ต้องรอ)
 */
export function LazyProposalDrawer(props: Parameters<typeof DrawerComponent>[0]) {
  const drawerId = useProposalWorkspace((s) => s.drawerId)
  const ready = useSyncExternalStore(subscribeDrawerLoaded, isDrawerLoaded)
  // ปรับ state ระหว่าง render (แบบ shownId ใน ProposalDrawer) ไม่ใช้ effect: effect ทำให้มี 1 render ที่เปิดแล้วแต่ยังไม่ mount
  const [opened, setOpened] = useState(drawerId !== null)
  if (drawerId !== null && !opened) setOpened(true)
  if (!ready && !opened) return null
  return (
    // fallback ว่าง: ปกติโหลดไว้แล้วตั้งแต่ชี้ลิงก์ · ถ้ายังไม่เสร็จ ผู้ใช้เห็น drawer ขึ้นช้าลง ไม่เห็นอะไรกระพริบ
    <Suspense fallback={null}>
      <Drawer {...props} />
    </Suspense>
  )
}
