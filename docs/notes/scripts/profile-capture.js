// เก็บข้อมูลแบบที่แท็บ Profiler ของ React DevTools แสดง เป็น JSON ไว้สร้างภาพใน README (สัปดาห์ 3 วัน 6)
// ใช้กับ `pnpm build:profile` (react-dom/profiling มีตัวจับเวลา · build นี้ใส่ __REACT_DEVTOOLS_GLOBAL_HOOK__ เปล่าไว้ให้)
//
// ต่างจาก record-renders.js (วัน 1) ตรงที่เก็บ "เวลาของแต่ละ component" ด้วย:
//   fiber.selfBaseDuration = เวลา render ของ fiber นั้นเอง ไม่รวมลูก (ms) ในรอบที่มันเพิ่ง render
//   = ตัวเลขเดียวกับที่มุมมอง Ranked ของ DevTools ใช้เรียง · รวมทุก component ไม่ได้เท่ากับเวลา commit
//     เพราะเวลาของ element HTML (div, td) ไม่ได้นับให้ใคร
//
// วิธีใช้: login เป็น approver → เปิด /proposals?status=["PENDING_APPROVAL"] → วางไฟล์นี้ใน Console
//   await __prof.selection(10)   คลิก checkbox ทีละแถว 10 แถว · คืนเวลา/จำนวนต่อคลิก + เวลาราย component (เฉลี่ยต่อคลิก)
//   await __prof.timeline('SKU-0031')   พิมพ์ค้นหา → รอผล → เลือก 3 แถว · คืน commit ทุกตัวตามเวลา (ภาพ timeline)
// แท็บต้องอยู่หน้าสุดตลอด (แท็บข้างหลังได้ CPU น้อยกว่า · LESSONS วัน 1)

;(() => {
  const hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__
  if (!hook) return 'ไม่พบ __REACT_DEVTOOLS_GLOBAL_HOOK__ (ใช้กับ pnpm build:profile หรือ dev server)'
  if (window.__prof) return 'ติดตั้งไว้แล้ว'

  const COMPONENT_TAGS = new Set([0, 1, 11, 15]) // function, class, forwardRef, simple memo
  const PERFORMED_WORK = 1
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const round = (x) => Math.round(x * 100) / 100
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

  const nameOf = (f) => {
    const t = f.type
    if (!t) return 'Anonymous'
    if (f.tag === 11) return t.displayName || t.render?.displayName || t.render?.name || 'ForwardRef'
    return t.displayName || t.name || 'Anonymous'
  }

  function walk(fiber, names) {
    let components = 0
    for (let f = fiber; f; f = f.sibling) {
      if (COMPONENT_TAGS.has(f.tag) && (f.alternate === null || (f.flags & PERFORMED_WORK) === PERFORMED_WORK)) {
        const e = names.get(nameOf(f)) ?? { count: 0, selfMs: 0 }
        e.count += 1
        e.selfMs += f.selfBaseDuration ?? 0
        names.set(nameOf(f), e)
        components += 1
      }
      // ลูกชุดเดิม = React ไม่ได้ลงไปในกิ่งนี้ · fiber ข้างล่างมี flag ค้างจาก commit ก่อน ห้ามนับ
      const untouched = f.alternate !== null && f.child === f.alternate.child
      if (f.child && !untouched) components += walk(f.child, names)
    }
    return components
  }

  let recording = null
  const t0 = performance.now()
  const original = hook.onCommitFiberRoot
  hook.onCommitFiberRoot = function (id, root, ...rest) {
    if (recording) {
      const names = new Map()
      const components = walk(root.current.child, names)
      recording.push({ at: performance.now() - t0, ms: root.current.actualDuration ?? NaN, components, names })
    }
    return original?.call(this, id, root, ...rest)
  }

  const checkboxes = () => [...document.querySelectorAll('[role=grid] tbody input[type=checkbox]:not(:disabled)')]
  async function clearSelection() {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'ยกเลิกการเลือก')
    if (b && !b.disabled) b.click()
    await sleep(300)
  }

  window.__prof = {
    async selection(n = 10) {
      await clearSelection()
      const clicks = []
      for (let i = 0; i < n; i++) {
        recording = []
        checkboxes()[i].click()
        await sleep(150)
        const commits = recording
        recording = null
        const names = new Map()
        for (const c of commits)
          for (const [k, v] of c.names) {
            const e = names.get(k) ?? { count: 0, selfMs: 0 }
            e.count += v.count
            e.selfMs += v.selfMs
            names.set(k, e)
          }
        clicks.push({
          ms: commits.reduce((s, c) => s + c.ms, 0),
          components: commits.reduce((s, c) => s + c.components, 0),
          names,
        })
      }
      await clearSelection()
      // เวลาราย component: เฉลี่ยต่อคลิก (รวม 10 คลิกแล้วหาร)
      const byName = new Map()
      for (const c of clicks)
        for (const [k, v] of c.names) {
          const e = byName.get(k) ?? { count: 0, selfMs: 0 }
          e.count += v.count / n
          e.selfMs += v.selfMs / n
          byName.set(k, e)
        }
      return {
        renderMs: round(median(clicks.map((c) => c.ms))),
        components: median(clicks.map((c) => c.components)),
        perClickMs: clicks.map((c) => round(c.ms)),
        byName: [...byName]
          .map(([name, v]) => ({ name, count: round(v.count), selfMs: round(v.selfMs) }))
          .sort((a, b) => b.selfMs - a.selfMs),
      }
    },

    async timeline(text = 'SKU-0031', { gap = 80, settle = 2500 } = {}) {
      const input = document.querySelector('input[type=search]')
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      input.focus()
      recording = []
      const start = performance.now() - t0
      for (const ch of text) {
        setValue.call(input, input.value + ch)
        input.dispatchEvent(new Event('input', { bubbles: true }))
        await sleep(gap)
      }
      await sleep(settle)
      for (let i = 0; i < 3; i++) {
        checkboxes()[i]?.click()
        await sleep(300)
      }
      const commits = recording
      recording = null
      return commits.map((c) => ({ at: round(c.at - start), ms: round(c.ms), components: c.components }))
    },
  }
  return 'พร้อม: await __prof.selection(10) · await __prof.timeline("SKU-0031")'
})()
