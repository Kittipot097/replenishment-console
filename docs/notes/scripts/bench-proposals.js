// วัด 2 สถานการณ์ของหน้า /proposals ที่ใช้ในสัปดาห์ 3 วัน 1 (ต้องโหลด record-renders.js ก่อน)
// วิธีใช้: login เป็น approver → เปิด /proposals?status=["PENDING_APPROVAL"] → วาง record-renders.js แล้ววางไฟล์นี้
//   await __bench.selection()          คลิกเลือก 10 แถวทีละแถว · คืนค่ากลางต่อการคลิก 1 ครั้ง
//   await __bench.typing('SKU-0031')   พิมพ์ทีละตัวอักษร (ห่างกัน 80ms) รอ debounce + โหลดเสร็จ · คืนสรุปทั้งรอบ
// ใช้คำค้นใหม่ทุกรอบ: คำที่เคยค้นแล้วอยู่ใน cache → ไม่มีรอบ "ข้อมูลมาถึง" ตัวเลขจะน้อยกว่าความจริง
//
// ข้อควรระวังที่เจอตอนวัด: แท็บที่อยู่ข้างหลัง (background) ได้ CPU น้อยกว่า ตัวเลขช้ากว่าเกือบ 2 เท่า
// → เปิดแท็บเดียว ให้อยู่หน้าสุด และอย่าสลับไปทำอย่างอื่นระหว่างวัด

;(() => {
  if (!window.__rr) return 'โหลด record-renders.js ก่อน'
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]
  const round = (x) => Math.round(x * 10) / 10
  const checkboxes = () => [...document.querySelectorAll('[role=grid] tbody input[type=checkbox]:not(:disabled)')]

  async function clearSelection() {
    const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'ยกเลิกการเลือก')
    if (b && !b.disabled) b.click()
    await sleep(300)
  }

  window.__bench = {
    /** คลิก checkbox ของแถวที่ 1..n ทีละแถว · wall = เวลาตั้งแต่คลิกจน task ถัดไปได้ทำงาน (รวม commit + effect) */
    async selection(n = 10) {
      await clearSelection()
      const runs = []
      for (let i = 0; i < n; i++) {
        __rr.start()
        const t0 = performance.now()
        checkboxes()[i].click()
        await sleep(0)
        const wall = performance.now() - t0
        const r = __rr.stop()
        runs.push({ wall, render: r.renderMs, components: r.componentRenders })
        await sleep(150)
      }
      await clearSelection()
      return {
        wallMs: round(median(runs.map((r) => r.wall))),
        renderMs: round(median(runs.map((r) => r.render))),
        components: median(runs.map((r) => r.components)),
      }
    },

    /** พิมพ์ text ในช่องค้นหาเหมือนผู้ใช้ (ใส่ค่าผ่าน setter ของ input แล้วส่ง event 'input' ให้ React เห็น) */
    async typing(text, { gap = 80, settle = 2500 } = {}) {
      const input = document.querySelector('input[type=search]')
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      input.focus()
      setValue.call(input, '')
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await sleep(600) // ค่าว่าง = ค่าเดิมใน URL → ไม่ยิง request · รอให้ commit ของการล้างช่องจบก่อนเริ่มอัด
      __rr.start()
      for (const ch of text) {
        setValue.call(input, input.value + ch)
        input.dispatchEvent(new Event('input', { bubbles: true }))
        await sleep(gap)
      }
      await sleep(settle)
      const r = __rr.stop({ top: 0, perCommit: true })
      // กลับไปสภาพก่อนพิมพ์ (ครั้งแรกของรอบการพิมพ์เป็น push จึง back ได้) ให้รอบถัดไปเริ่มจากตารางชุดเดียวกัน
      history.back()
      await sleep(1500)
      const big = r.perCommit.filter((c) => c.components > 200)
      const keystrokes = r.perCommit.filter((c) => c.components <= 200)
      return {
        commits: r.commits,
        renderMs: r.renderMs,
        components: r.componentRenders,
        keystrokeMs: round(median(keystrokes.map((c) => c.ms)) ?? 0),
        bigCommits: big.map((c) => `${round(c.ms)}ms/${c.components}`).join(' '),
      }
    },
  }
  return 'พร้อม: await __bench.selection() · await __bench.typing("SKU-0031")'
})()
