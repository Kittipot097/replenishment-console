// ท้าย log → annotation ของ GitHub Actions (ติดตามงานสัปดาห์ 4 · notes/week4-followup.md)
//
// ทำไม: reporter github-actions ของ Vitest ข้าม error ที่ไม่มีตำแหน่งในโค้ดของเรา (ดูเงื่อนไข `if (!stack) continue`
// ใน GithubActionsReporter) เช่น worker ตาย → job ล้มโดยมี annotation แค่ "Process completed with exit code 1."
// log ของ job ต้องล็อกอินถึงจะอ่านได้ ส่วน annotation อ่านผ่าน API สาธารณะได้ → ใส่ส่วนสำคัญของ log ไว้ใน annotation
//
// ใช้: node scripts/ci-log-tail.mjs <ไฟล์ log> <ชื่อ>   (เรียกเฉพาะเมื่อ step ก่อนหน้าล้ม · ดู .github/workflows/ci.yml)

import { existsSync, readFileSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'

const [file, name = 'log'] = process.argv.slice(2)

// workflow command: ข้อความหลายบรรทัดต้อง escape ตามที่ GitHub กำหนด (% \r \n)
const escape = (s) => s.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')
const annotate = (title, message) => console.log(`::error title=${title}::${escape(message)}`)

if (!file || !existsSync(file)) {
  annotate(`${name}: ไม่มี log`, `ไม่พบไฟล์ ${file} · step ก่อนหน้าอาจล้มก่อนเริ่มเขียน log`)
  process.exit(0)
}

const lines = stripVTControlCharacters(readFileSync(file, 'utf8')) // ตัดสีของ terminal
  .split('\n')
  .filter(
    (l) =>
      l.trim() !== '' &&
      !l.startsWith('::') && // annotation ที่ reporter สร้างไว้แล้ว
      !l.startsWith('Not implemented: HTMLCanvasElement'), // jsdom ไม่มี canvas · ขึ้นทุกรอบ ไม่ใช่สาเหตุ
  )

// หัวข้อของ Vitest เช่น "⎯⎯⎯ Unhandled Errors ⎯⎯⎯" / "⎯⎯⎯ Failed Tests 2 ⎯⎯⎯" · ไม่มี = ล้มที่อื่น (เช่น pnpm) → ใช้ท้าย log
const start = lines.findIndex((l) => /⎯ (Unhandled Errors?|Failed Tests?\b)/.test(l))
const section = start >= 0 ? lines.slice(start, start + 50) : lines.slice(-40)
// บรรทัดสรุป (Test Files / Tests / Errors) อยู่ท้ายสุดเสมอ · ใส่ด้วยถ้ายังไม่อยู่ในส่วนที่เลือก
const summary = lines.slice(-8).filter((l) => !section.includes(l))
const message = [...section, ...(summary.length ? ['…', ...summary] : [])].join('\n')

// annotation ยาวเกินไป GitHub ตัดเอง · ตัดเองให้รู้ว่าตัด
const MAX = 6000
annotate(`${name}: ท้าย log`, message.length > MAX ? `${message.slice(0, MAX)}\n…(ตัด)` : message)
