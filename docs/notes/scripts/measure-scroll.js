// วัดการเลื่อนตาราง exception (สัปดาห์ 2 วัน 3)
// วิธีใช้: เปิด /exceptions (หรือ /exceptions?render=all) → DevTools → Console → วางทั้งไฟล์ → Enter
// ผลที่ได้คือ object สรุป · วัดซ้ำ 3 รอบแล้วใช้ค่ากลาง (รอบแรกมักช้ากว่าเพราะ JIT ยังไม่อุ่น)
//
// ทำอะไร: เลื่อนกล่องตารางลงทีละ `step` px ทุกเฟรม (requestAnimationFrame) เป็นเวลา `frames` เฟรม
// แล้วจดเวลาระหว่างเฟรม · 60fps = เฟรมละ ~16.7ms · เฟรมที่นานเกิน 33ms = ตาเห็นว่ากระตุก (ข้ามไปอย่างน้อย 1 เฟรม)
// พร้อมกันนั้นตรวจทุกเฟรมว่า "แถวที่วาดอยู่ครอบคลุมจอหรือไม่" (ถ้าไม่ = ผู้ใช้เห็นช่องว่างขาว)
//
// ข้อจำกัด: ตัวเลขจาก rAF คือเวลาของ main thread · ตัวเลขจริงที่ผู้ใช้เห็นให้ดูใน Performance panel (Frames)
// ซึ่งแยกได้ว่าเฟรมไหน compositor วาดทันแม้ main thread ไม่ว่าง

;(async ({ frames = 180, step = 120 } = {}) => {
  const box = document.querySelector('[role="region"][aria-label^="ตาราง exception"]')
  if (!box) return 'ไม่พบตาราง (ยังโหลดไม่เสร็จ หรือไม่ได้อยู่หน้า /exceptions)'
  box.scrollTop = 0
  await new Promise((r) => setTimeout(r, 300))

  const head = box.querySelector('thead').getBoundingClientRect().height
  const gaps = []
  const deltas = []
  let last = performance.now()

  for (let i = 0; i < frames; i++) {
    box.scrollTop += step
    await new Promise((r) => requestAnimationFrame(r))
    const now = performance.now()
    deltas.push(now - last)
    last = now

    // แถวข้อมูลที่อยู่ใน DOM ครอบคลุมส่วนที่มองเห็นหรือไม่
    const rows = box.querySelectorAll('tbody tr[aria-rowindex]')
    const view = box.getBoundingClientRect()
    const first = rows[0]?.getBoundingClientRect()
    const lastRow = rows[rows.length - 1]?.getBoundingClientRect()
    if (!first || first.top > view.top + head + 1 || lastRow.bottom < view.bottom - 1) gaps.push(i)
  }

  const sorted = [...deltas].sort((a, b) => a - b)
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))]
  const total = deltas.reduce((a, b) => a + b, 0)
  const fmt = (n) => Math.round(n * 10) / 10
  return {
    fps: fmt((frames / total) * 1000),
    medianMs: fmt(pct(50)),
    p95Ms: fmt(pct(95)),
    maxMs: fmt(sorted.at(-1)),
    framesOver33ms: deltas.filter((d) => d > 33.4).length,
    framesWithGap: gaps.length,
    rowsInDom: box.querySelectorAll('tbody tr[aria-rowindex]').length,
    domNodes: document.getElementsByTagName('*').length,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 'n/a (ไม่ใช่ Chrome)',
  }
})()
