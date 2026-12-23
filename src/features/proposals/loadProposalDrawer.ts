// โหลดโค้ด drawer รายละเอียด (สัปดาห์ 3 วัน 2) · แยกจาก LazyProposalDrawer.tsx เพราะไฟล์ component ควร export แต่ component
// (React Refresh รีเฟรชไฟล์ที่ export อย่างอื่นปนไม่ได้ ต้องโหลดหน้าใหม่ทั้งหน้า · oxlint เตือน only-export-components)
// สถานะ "โหลดแล้ว" อยู่ระดับ module: โหลดครั้งเดียวต่อการเปิดแอป (test ต้องแยกไฟล์ ดู LazyProposalDrawer.preload.test.tsx)

let loading: Promise<typeof import('./ProposalDrawer')> | undefined
let loaded = false
const listeners = new Set<() => void>()

/** เรียกซ้ำได้: import() ครั้งแรกเท่านั้นที่ยิง request · ครั้งต่อไปได้ promise เดิม */
export const preloadProposalDrawer = () =>
  (loading ??= import('./ProposalDrawer').then((m) => {
    loaded = true
    listeners.forEach((l) => l())
    return m
  }))

/** สำหรับ useSyncExternalStore: แจ้งเมื่อโหลดเสร็จ */
export const subscribeDrawerLoaded = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}
export const isDrawerLoaded = () => loaded
