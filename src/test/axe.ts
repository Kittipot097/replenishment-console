// สัปดาห์ 2 วัน 6: ตรวจ accessibility อัตโนมัติด้วย axe-core (ตัวเดียวกับที่อยู่ใน Lighthouse และ Chrome DevTools)
//
// axe จับได้เฉพาะสิ่งที่ตรวจจาก DOM ได้ (ชื่อของปุ่ม, role ที่ขัดกัน, label ของ input, id ซ้ำ ...)
// จับไม่ได้: ลำดับ focus สมเหตุสมผลไหม, focus หล่นไป body ไหม, ลูกศรใช้ได้ไหม → test คีย์บอร์ดเขียนเอง (ProposalsPage.keyboard.test)
//
// ใน jsdom ปิด color-contrast: jsdom ไม่คำนวณสีจริง (ได้ผล "incomplete" ทุกจุด) → ตรวจในเบราว์เซอร์จริงแทน (ตัวเลขใน notes)

import axe from 'axe-core'

export async function axeViolations(context: axe.ElementContext = document) {
  const results = await axe.run(context, {
    rules: { 'color-contrast': { enabled: false } },
  })
  // คืนเป็นข้อความสั้นๆ: test ล้มแล้วอ่านได้ทันทีว่ากฎไหน element ไหน (object เต็มของ axe ยาวหลายร้อยบรรทัด)
  return results.violations.map(
    (v) => `${v.id} [${v.impact}] ${v.help} → ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
  )
}
