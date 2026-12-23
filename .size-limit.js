// size-limit: ล้ม (exit 1) ถ้า JS ที่แต่ละหน้าต้องโหลดใหญ่เกินเกณฑ์ (สัปดาห์ 3 วัน 2) · รันหลัง `pnpm build` ด้วย `pnpm size`
//
// ทำไมคำนวณรายชื่อไฟล์จาก manifest แทนการเขียน glob เช่น 'dist/assets/proposals-*.js':
//   ชื่อ chunk มี hash และ chunk ที่ใช้ร่วมกันหลายหน้า rolldown ตั้งชื่อตาม module แรกในนั้น (LoginPanel-*.js, DensityToggle-*.js)
//   glob จึงนับไม่ครบ (ไม่รวม chunk ร่วม) หรือนับเกิน (proposals-*.js มี 2 ไฟล์ ไฟล์หนึ่งเป็นของ API)
//   manifest บอกตรงๆ ว่า chunk ไหน import อะไร → ไล่ import แบบ static ทั้งหมด = สิ่งที่เบราว์เซอร์โหลดก่อนหน้านั้นแสดงได้
//   ไม่นับ dynamic import (React.lazy, route อื่น, mock) เพราะโหลดทีหลังเมื่อใช้
//
// เกณฑ์: ขนาดหลังแก้วันนี้ + ราว 2 kB (gzip) · ตั้งจากที่วัดได้จริง (docs/notes/week3-day2.md ข้อ 2.5)
//   ทำไมไม่ +5%: 5% ของหน้า proposals = 13 kB ใหญ่กว่า zod ตัวเต็มที่เพิ่งเอาออก (9.5 kB) → เผลอ import กลับมาก็ไม่ล้ม
//   2 kB เล็กพอที่ library ใหม่แทบทุกตัวจะทำให้ล้ม และใหญ่พอให้แก้โค้ดของเราเองได้หลายวันโดยไม่ต้องขยับเกณฑ์
// เพิ่มได้เมื่อมีเหตุผล: แก้ตัวเลขในไฟล์นี้ใน PR เดียวกับที่ทำให้ใหญ่ขึ้น คนรีวิวจะเห็นว่าโตเพราะอะไร

import { existsSync, readFileSync } from 'node:fs'

const MANIFEST = 'dist/.vite/manifest.json'
if (!existsSync(MANIFEST)) throw new Error(`ไม่พบ ${MANIFEST} · รัน pnpm build ก่อน`)
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry)

/** ไฟล์ JS ของ chunk นี้ + ทุก chunk ที่มัน import แบบ static (ต่อกันเป็นทอดๆ) */
function staticClosure(keys) {
  const seen = new Set()
  const visit = (k) => {
    if (seen.has(k)) return
    seen.add(k)
    for (const i of manifest[k].imports ?? []) visit(i)
  }
  keys.forEach(visit)
  return [...seen].map((k) => `dist/${manifest[k].file}`)
}

/** chunk ที่ router แยกออกมาจากไฟล์ route นี้ (?tsr-split=component) */
function splitKeys(file) {
  const keys = Object.keys(manifest).filter((k) => k.startsWith(`src/routes/${file}?tsr-split`))
  if (keys.length === 0) throw new Error(`ไม่พบ chunk ของ src/routes/${file} ใน manifest`)
  return keys
}

/**
 * ไฟล์ของหน้า = entry (main.tsx) + component ของ layout ทุกชั้นที่ครอบ + component ของ route นั้น
 * สัปดาห์ 3 วัน 4: หน้าที่ต้อง login อยู่ใต้ _authenticated → ต้องโหลด component ของ layout นั้นก่อนด้วย
 */
function route(file) {
  const layouts = file.split('/').slice(0, -1)
  return staticClosure([entryKey, ...layouts.flatMap((dir) => splitKeys(`${dir}.tsx`)), ...splitKeys(file)])
}

export default [
  { name: 'entry (ทุกหน้าโหลด)', path: staticClosure([entryKey]), gzip: true, limit: '173 kB' },
  // dashboard (สัปดาห์ 3 วัน 3): Recharts + d3 + Redux Toolkit (ที่ Recharts 3 ใช้ภายใน) ~130 kB gzip อยู่ใน chunk ของหน้านี้เท่านั้น
  { name: '/dashboard', path: route('_authenticated/dashboard.tsx'), gzip: true, limit: '339 kB' },
  // 265 → 267 (สัปดาห์ 3 วัน 5): ต่ออายุ token ใน apiFetch +0.55 kB ใน entry · ทุก request ใช้ จึงแยก chunk ไม่ได้
  //   ใช้ที่ว่างที่เหลือหมดตั้งแต่วัน 3–4 (วัน 4 แยก deniedReason.ts ออกไปแล้วเพื่อไม่ต้องขยับ) · ตั้งใหม่ = ที่วัดได้ + ~2 kB
  { name: '/proposals (หน้าแรก)', path: route('_authenticated/proposals.tsx'), gzip: true, limit: '267 kB' },
  { name: '/exceptions', path: route('_authenticated/exceptions.tsx'), gzip: true, limit: '244 kB' },
  {
    name: '/parameters/$sku/$locationId',
    path: route('_authenticated/parameters.$sku.$locationId.tsx'),
    gzip: true,
    limit: '246 kB',
  },
]
