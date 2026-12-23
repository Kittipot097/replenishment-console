// แปลงวิดีโอที่ playwright.demo.config.ts อัดไว้ เป็น docs/img/demo.gif (สัปดาห์ 4 วัน 6)
// ต้องมี ffmpeg ในเครื่อง (macOS: brew install ffmpeg)
//
// GIF มีได้แค่ 256 สีต่อภาพ · ทำ 2 รอบ: รอบแรกหาจานสีที่เหมาะกับวิดีโอนี้ (palettegen) รอบสองใช้จานสีนั้น (paletteuse)
// ไม่ทำแบบนี้ ffmpeg ใช้จานสีกลาง → ตัวอักษรไทยขอบเป็นจุด กราฟสีเพี้ยน
// fps 10 + กว้าง 960px: อ่านตัวหนังสือในตารางออก และไฟล์ไม่ใหญ่เกินไปสำหรับ README

import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const OUT_DIR = 'test-results/demo'
const TARGET = 'docs/img/demo.gif'

function findVideo(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      const found = findVideo(p)
      if (found) return found
    } else if (name.endsWith('.webm')) return p
  }
  return null
}

const video = findVideo(OUT_DIR)
if (!video) {
  console.error(`ไม่เจอวิดีโอใน ${OUT_DIR} · รัน pnpm exec playwright test -c playwright.demo.config.ts ก่อน`)
  process.exit(1)
}

mkdirSync('docs/img', { recursive: true })
// ตัด 0.5 วินาทีแรก (หน้าขาวก่อนแอปโหลด)
const filters =
  'fps=10,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle'
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.5', '-i', video, '-vf', filters, '-loop', '0', TARGET], {
  stdio: 'inherit',
})
console.log(`${TARGET} · ${(statSync(TARGET).size / 1024 / 1024).toFixed(2)} MB · จาก ${video}`)
