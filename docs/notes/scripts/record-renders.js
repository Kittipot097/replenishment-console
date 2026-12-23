// อัดการ render ของ React แบบเดียวกับแท็บ Profiler ของ React DevTools แต่ได้ตัวเลขเป็น object (สัปดาห์ 3 วัน 1)
// ต้องมี React DevTools ติดตั้งใน Chrome (ใช้ __REACT_DEVTOOLS_GLOBAL_HOOK__ ที่ extension สร้างไว้ก่อน React โหลด)
// ใช้กับ dev server เท่านั้น: build ปกติไม่มีเวลา actualDuration และชื่อ component ถูกย่อ
//
// วิธีใช้: เปิดหน้า → DevTools → Console → วางทั้งไฟล์ → Enter
//   __rr.start()          เริ่มอัด
//   (ทำสิ่งที่อยากวัด เช่น พิมพ์ในช่องค้นหา)
//   __rr.stop()           หยุด และคืนสรุป
//   __rr.stop({ top: 40, perCommit: true })   ดูละเอียดขึ้น
//
// วิธีนับ (เหมือนที่ DevTools ทำ):
//   React เรียก hook.onCommitFiberRoot(id, root) ทุกครั้งที่ commit → เดินต้นไม้ fiber ที่เพิ่ง commit
//   fiber ที่ child === alternate.child แปลว่าทั้งกิ่งไม่ได้ render รอบนี้ (React ใช้ลูกชุดเดิม) → ไม่ต้องลงไปดู
//   fiber ที่ render จริงมี flag PerformedWork (= 1) · alternate === null คือ mount ครั้งแรก
//   เวลา = actualDuration ของ HostRoot (เวลา render ทั้งต้นไม้ในรอบนั้น หน่วย ms) = "Render duration" ใน Profiler
// อาศัยโครงสร้างภายในของ React (fiber tag / flags) ใช้ได้กับ React 19 · เวอร์ชันใหม่อาจเปลี่ยน

;(() => {
  const hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__
  if (!hook) return 'ไม่พบ __REACT_DEVTOOLS_GLOBAL_HOOK__ (ติดตั้ง React DevTools แล้วโหลดหน้าใหม่)'
  if (window.__rr) return 'ติดตั้งไว้แล้ว ใช้ __rr.start() / __rr.stop()'

  // tag ของ fiber ที่เป็น "component" (ไม่นับ div, Fragment, Provider)
  const FUNCTION = 0
  const CLASS = 1
  const FORWARD_REF = 11
  const SIMPLE_MEMO = 15
  const PERFORMED_WORK = 1

  const nameOf = (f) => {
    const t = f.type
    if (!t) return null
    if (f.tag === FORWARD_REF) return t.displayName || t.render?.displayName || t.render?.name || 'ForwardRef'
    return t.displayName || t.name || 'Anonymous'
  }

  let recording = null

  function walk(fiber, counts, commit) {
    for (let f = fiber; f; f = f.sibling) {
      const isComponent = [FUNCTION, CLASS, FORWARD_REF, SIMPLE_MEMO].includes(f.tag)
      const mounted = f.alternate === null
      if (isComponent && (mounted || (f.flags & PERFORMED_WORK) === PERFORMED_WORK)) {
        const name = nameOf(f)
        counts.set(name, (counts.get(name) ?? 0) + 1)
        commit.components++
        if (mounted) commit.mounts++
      }
      // memo ที่ห่อ forwardRef (tag 14) ไม่ได้ render เอง ลูกของมันคือ component จริง → ลงไปนับที่ลูก
      const untouched = f.alternate !== null && f.child === f.alternate.child
      if (f.child && !untouched) walk(f.child, counts, commit)
    }
  }

  const original = hook.onCommitFiberRoot
  hook.onCommitFiberRoot = function (id, root, ...rest) {
    if (recording) {
      const commit = { ms: root.current.actualDuration ?? NaN, components: 0, mounts: 0, names: new Map() }
      walk(root.current.child, commit.names, commit)
      recording.commits.push(commit)
    }
    return original?.call(this, id, root, ...rest)
  }

  window.__rr = {
    start() {
      recording = { commits: [], startedAt: performance.now() }
      return 'กำลังอัด…'
    },
    stop({ top = 15, perCommit = false } = {}) {
      if (!recording) return 'ยังไม่ได้ start'
      const { commits, startedAt } = recording
      recording = null
      const byName = new Map()
      for (const c of commits) for (const [n, k] of c.names) byName.set(n, (byName.get(n) ?? 0) + k)
      const round = (x) => Math.round(x * 10) / 10
      return {
        seconds: round((performance.now() - startedAt) / 1000),
        commits: commits.length,
        renderMs: round(commits.reduce((s, c) => s + c.ms, 0)),
        maxCommitMs: round(Math.max(0, ...commits.map((c) => c.ms))),
        componentRenders: commits.reduce((s, c) => s + c.components, 0),
        top: [...byName].sort((a, b) => b[1] - a[1]).slice(0, top),
        ...(perCommit && {
          perCommit: commits.map((c) => ({
            ms: round(c.ms),
            components: c.components,
            mounts: c.mounts,
            // component ของแอปเรา (ขึ้นต้นด้วยตัวใหญ่ ไม่ใช่ของ MUI ที่ชื่อขึ้นต้นด้วย Mui/Styled)
            app: [...c.names.keys()].filter((n) => /^[A-Z]/.test(n) && !/^(Mui|Styled|Insertion|ForwardRef)/.test(n)),
          })),
        }),
      }
    },
  }
  return 'พร้อม: __rr.start() แล้วทำสิ่งที่จะวัด จากนั้น __rr.stop()'
})()
