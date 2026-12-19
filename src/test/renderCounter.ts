// นับว่า component แต่ละตัว render กี่ครั้ง ระหว่างที่ test ทำบางอย่าง (สัปดาห์ 3 วัน 1)
//
// ทำไมไม่ใช้ <Profiler> ของ React: Profiler บอกได้แค่ว่า "มีอะไรสักอย่างใน subtree นี้ commit" กับเวลารวม
// ไม่บอกว่า component ไหน render กี่ครั้ง · ต้องการรู้ว่า ProposalRow render กี่แถว จึงใช้ช่องทางเดียวกับ React DevTools:
// React เรียก __REACT_DEVTOOLS_GLOBAL_HOOK__.onCommitFiberRoot ทุกครั้งที่ commit (ถ้ามี hook ตอน react-dom โหลด)
//
// ไฟล์นี้ต้องถูก import ก่อน react-dom → เป็นบรรทัดแรกของ setup.ts
// วิธีเดินต้นไม้เหมือน docs/notes/scripts/record-renders.js (ตัวที่ใช้ในเบราว์เซอร์) ดูคำอธิบายในไฟล์นั้น
// อาศัยโครงสร้างภายในของ React 19 (tag / flags ของ fiber) · อัปเกรด React แล้ว test ที่ใช้ตัวนี้ล้มทั้งหมด = ต้องมาดูที่นี่ก่อน

interface Fiber {
  tag: number
  type: { displayName?: string; name?: string; render?: { displayName?: string; name?: string } } | null
  flags: number
  alternate: Fiber | null
  child: Fiber | null
  sibling: Fiber | null
}

const FUNCTION = 0
const CLASS = 1
const FORWARD_REF = 11
const SIMPLE_MEMO = 15
const COMPONENT_TAGS = new Set([FUNCTION, CLASS, FORWARD_REF, SIMPLE_MEMO])
const PERFORMED_WORK = 1

function nameOf(f: Fiber) {
  const t = f.type
  if (f.tag === FORWARD_REF) return t?.displayName ?? t?.render?.displayName ?? t?.render?.name ?? 'ForwardRef'
  return t?.displayName ?? t?.name ?? 'Anonymous'
}

function walk(first: Fiber | null, counts: Map<string, number>) {
  for (let f = first; f; f = f.sibling) {
    if (COMPONENT_TAGS.has(f.tag) && (f.alternate === null || (f.flags & PERFORMED_WORK) !== 0)) {
      const name = nameOf(f)
      counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    // child เดิม = React ไม่ได้ลงไปใน subtree นี้รอบนี้ (bailout) → ไม่มีใครข้างล่าง render
    const untouched = f.alternate !== null && f.child === f.alternate.child
    if (!untouched) walk(f.child, counts)
  }
}

let current: { counts: Map<string, number>; commits: number } | null = null

type Hook = Record<string, unknown> & { onCommitFiberRoot?: (id: number, root: { current: Fiber }) => void }
const g = globalThis as { __REACT_DEVTOOLS_GLOBAL_HOOK__?: Hook }
if (!g.__REACT_DEVTOOLS_GLOBAL_HOOK__) {
  g.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
    renderers: new Map(),
    supportsFiber: true,
    inject: () => 1,
    onScheduleFiberRoot() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    checkDCE() {},
  }
}
const hook = g.__REACT_DEVTOOLS_GLOBAL_HOOK__
const original = hook.onCommitFiberRoot
hook.onCommitFiberRoot = (id, root) => {
  if (current) {
    current.commits++
    walk(root.current.child, current.counts)
  }
  original?.(id, root)
}

interface RenderCounts {
  count: (name: string) => number
  commits: number
  total: number
}

export interface RenderRecording {
  /** หยุดอัด · คืนจำนวนครั้งที่แต่ละ component render (รวมทุก commit) และจำนวน commit */
  stop(): RenderCounts
  /** ดูค่าตอนนี้โดยไม่หยุดอัด · ใช้ใน waitFor (ถ้าเรียก stop ใน waitFor รอบแรกจะหยุดอัด รอบต่อไปไม่เห็นอะไรเพิ่ม) */
  snapshot(): RenderCounts
}

/** เริ่มอัด · อัดได้ทีละรายการ (เริ่มใหม่ = ทิ้งของเดิม) */
export function recordRenders(): RenderRecording {
  const rec = { counts: new Map<string, number>(), commits: 0 }
  current = rec
  const snapshot = (): RenderCounts => ({
    count: (name) => rec.counts.get(name) ?? 0,
    commits: rec.commits,
    total: [...rec.counts.values()].reduce((a, b) => a + b, 0),
  })
  return {
    stop() {
      if (current === rec) current = null
      return snapshot()
    },
    snapshot,
  }
}
