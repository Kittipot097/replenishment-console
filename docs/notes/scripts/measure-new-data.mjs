// วัด commit ตอนผลค้นหาชุดใหม่มาถึง หน้า Proposals (สัปดาห์ 4 ติดตามงาน A4 · docs/notes/week4-followup.md ข้อ 9)
// ใช้ profile-capture.js (ไฟล์ข้างๆ) กับ production build ที่เปิด Profiler · Google Chrome ที่ติดตั้งอยู่ (channel: 'chrome')
//
// วิธีใช้ (สองชุดเทียบกัน ก่อน/หลังแก้ · Vite 8 ไม่ยอมให้ preview สองตัวจาก root เดียวกัน จึงใช้โฟลเดอร์ build เป็น root):
//   npx vite build --mode profiling --outDir /tmp/prof-a && npx vite preview /tmp/prof-a --outDir . --port 4175
//   PORT=4175 node docs/notes/scripts/measure-new-data.mjs "$PWD" ชื่อชุด 7
// วัดสลับกันระหว่างสองชุดหลายรอบ (เวลาแกว่งตามเครื่อง) · จำนวน component ไม่แกว่ง
// คำค้นทุกคำได้ผลเต็มหน้า 50 แถวในสถานะรออนุมัติ (SKU-0053 ขึ้นไปได้ 0 แถว = ไม่ได้วัดอะไร)

import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const [root, label = 'run', rounds = '5'] = process.argv.slice(2)
const { chromium } = createRequire(root + '/package.json')('@playwright/test')
const capture = readFileSync(`${root}/docs/notes/scripts/profile-capture.js`, 'utf8')
const terms = ['SKU-001', 'SKU-002', 'SKU-003', 'SKU-004', 'SKU-0031', 'SKU-0042', 'SKU-0011']

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
await page.addInitScript(() => {
  localStorage.setItem('mock.latency', '0')
  localStorage.setItem('mock.errorRate', '0')
})
await page.goto(
  `http://localhost:${process.env.PORT ?? 4174}/proposals?status=${encodeURIComponent('["PENDING_APPROVAL"]')}`,
)
await page.getByRole('button', { name: 'approver' }).click()
await page.getByRole('grid', { name: 'รายการใบเสนอสั่งของ' }).waitFor()
await page.waitForTimeout(1500)
await page.evaluate(capture)

const results = []
for (let i = 0; i < Number(rounds); i++) {
  // ล้างช่องค้นหาก่อน (timeline พิมพ์ต่อท้ายค่าเดิม)
  await page.evaluate(async () => {
    const input = document.querySelector('input[type=search]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 2500))
  })
  const commits = await page.evaluate((t) => window.__prof.timeline(t), terms[i % terms.length])
  // commit ที่ใหญ่ที่สุดของรอบ = ตอนแถวชุดใหม่มาถึง (ตัวอื่นคือการพิมพ์ ~26, URL เปลี่ยน ~513, เลือกแถว ~500)
  results.push(commits.reduce((a, c) => (c.components > a.components ? c : a), { components: -1 }))
}
const ms = results.map((r) => r.ms).sort((a, b) => a - b)
console.log(
  label,
  'median',
  ms[Math.floor(ms.length / 2)],
  'ms · range',
  ms[0],
  '–',
  ms.at(-1),
  '· components',
  results.map((r) => r.components).join(','),
)
await browser.close()
