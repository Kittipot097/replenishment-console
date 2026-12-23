// สร้างภาพ SVG สำหรับหัวข้อ Performance ใน README จากข้อมูลที่วัดได้ (สัปดาห์ 3 วัน 6)
// node docs/notes/scripts/profiler-charts.mjs → docs/notes/img/w3d6-commits.svg, w3d6-ranked.svg
//
// ข้อมูลมาจาก docs/notes/data/w3d6-profile.json (เก็บด้วย profile-capture.js ใน pnpm build:profile)
// = ตัวเลขชุดเดียวกับที่แท็บ Profiler ของ React DevTools แสดง (actualDuration ของ commit, selfBaseDuration ของ component)
// ไม่ใช่ภาพหน้าจอของ DevTools: เครื่องที่วัดไม่ได้ติดตั้ง extension (notes วัน 6 ข้อ 2.1)
//
// แบบของภาพ: แกนเริ่มที่ 0 · สีเดียวต่อภาพ (แยก "ก่อน/ตอนนี้" ด้วยหัวข้อของแต่ละแผง ไม่ใช่ด้วยสี)
// ตัวอักษรใช้สีข้อความ ไม่ใช้สีของแท่ง · ป้ายตัวเลขเฉพาะแท่งที่สำคัญ · สองแผงใช้สเกลเดียวกัน (เทียบความยาวกันได้ตรงๆ)

import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../../', import.meta.url)
const data = JSON.parse(readFileSync(new URL('docs/notes/data/w3d6-profile.json', root), 'utf8'))

const BAR = '#257de0'
const INK = '#1f2328'
const MUTED = '#59636e'
const GRID = '#d1d9e0'
const FONT = `font-family="system-ui, -apple-system, 'Segoe UI', 'Noto Sans Thai', sans-serif"`
const NUM = new Intl.NumberFormat('en-US')
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const text = (x, y, s, { size = 12, color = INK, anchor = 'start', weight = 400 } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}">${esc(s)}</text>`

const svg = (w, h, body, title) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" ${FONT} role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<rect width="${w}" height="${h}" fill="#ffffff"/>
${body}
</svg>
`

// ---------- ภาพ 1: commit ตามเวลา (เหมือนแถบ commit ด้านบนของ Profiler) ----------
function commitsChart() {
  const W = 760
  const left = 56
  const right = 24
  const panelH = 150
  const top = 56
  const gap = 70
  const xMax = 4200
  const yMax = 100
  const x = (ms) => left + (ms / xMax) * (W - left - right)
  const panels = [
    ['ก่อนแก้ (สัปดาห์ 2 วัน 6)', data.timeline.before],
    ['ตอนนี้ (หลังแก้สัปดาห์ 3 วัน 1)', data.timeline.after],
  ]
  let body = text(left, 24, 'เวลา render ของแต่ละ commit: พิมพ์ค้นหา 8 ตัวอักษร → รอผล → เลือก 3 แถว', {
    size: 15,
    weight: 600,
  })
  body += text(
    left,
    42,
    'หน้า /proposals · production build ที่เปิด Profiler · แท่ง = 1 commit · ตัวเลข = ms · component ที่ render',
    { size: 12, color: MUTED },
  )

  panels.forEach(([title, commits], i) => {
    const y0 = top + i * (panelH + gap) + 24
    const y = (ms) => y0 + panelH - (Math.min(ms, yMax) / yMax) * panelH
    body += text(left, y0 - 10, title, { size: 13, weight: 600 })
    for (const t of [0, 25, 50, 75, 100]) {
      body += `<line x1="${left}" x2="${W - right}" y1="${y(t)}" y2="${y(t)}" stroke="${GRID}" stroke-width="${t === 0 ? 1.5 : 1}"/>`
      body += text(left - 8, y(t) + 4, `${t}`, { size: 11, color: MUTED, anchor: 'end' })
    }
    // commit ใหญ่ (> 200 component) ตามลำดับ: URL เปลี่ยน → ข้อมูลมาถึง → เลือกแถว (3 ครั้ง ติดกันจนป้ายทับกัน → ป้ายเดียวทั้งกลุ่ม)
    const big = commits.filter(([, , c]) => c > 200)
    for (const [at, ms] of commits) {
      const h = Math.max(1.5, y0 + panelH - y(ms))
      body += `<rect x="${x(at) - 2.5}" y="${y0 + panelH - h}" width="5" height="${h}" rx="1.5" fill="${BAR}"/>`
    }
    big.slice(0, 2).forEach(([at, ms, components], k) => {
      body += text(x(at), y(ms) - 18, k === 0 ? 'URL เปลี่ยน' : 'ข้อมูลมาถึง', { size: 11, color: MUTED, anchor: 'middle' })
      body += text(x(at), y(ms) - 5, `${ms}ms · ${NUM.format(components)}`, { size: 11, anchor: 'middle', weight: 600 })
    })
    const picks = big.slice(2)
    if (picks.length > 0) {
      const x1 = x(picks[0][0]) - 6
      const x2 = x(picks.at(-1)[0]) + 6
      const top_ = Math.min(...picks.map(([, ms]) => y(ms))) - 8
      const mid = (x1 + x2) / 2
      body += `<path d="M${x1} ${top_ + 5}V${top_}H${x2}V${top_ + 5}" fill="none" stroke="${MUTED}" stroke-width="1"/>`
      body += text(mid, top_ - 19, `เลือกแถว ${picks.length} ครั้ง`, { size: 11, color: MUTED, anchor: 'middle' })
      body += text(mid, top_ - 6, `${picks.map(([, ms]) => ms).join(' / ')}ms · ${NUM.format(picks[0][2])}`, {
        size: 11,
        anchor: 'middle',
        weight: 600,
      })
    }
    // ช่วงพิมพ์: แท่งเตี้ยจนแทบไม่เห็น → บอกด้วยข้อความ
    const typing = commits.filter(([at]) => at < 700)
    const maxTyping = Math.max(...typing.map(([, ms]) => ms))
    const maxTypingComponents = Math.max(...typing.map(([, , c]) => c))
    body += `<line x1="${x(0)}" x2="${x(600)}" y1="${y0 + panelH + 14}" y2="${y0 + panelH + 14}" stroke="${MUTED}" stroke-width="1"/>`
    body += text(
      x(0),
      y0 + panelH + 30,
      `พิมพ์: ${typing.length} commit · ≤ ${maxTyping}ms · ≤ ${maxTypingComponents} component`,
      { size: 11, color: MUTED },
    )
    if (i === panels.length - 1) {
      for (const t of [0, 1000, 2000, 3000, 4000])
        body += text(x(t), y0 + panelH + 48, `${t / 1000}s`, { size: 11, color: MUTED, anchor: 'middle' })
    }
  })
  body += text(16, top + panelH / 2 + 24, 'ms', { size: 11, color: MUTED })
  const H = top + 2 * panelH + gap + 24 + 56
  return svg(W, H, body, 'เวลา render ของแต่ละ commit ก่อนและหลังแก้')
}

// ---------- ภาพ 2: component ที่ใช้เวลามากสุดใน 1 คลิก (เหมือนมุมมอง Ranked) ----------
function rankedChart() {
  const W = 760
  const labelW = 150
  const left = 16 + labelW
  const right = 150
  const rowH = 22
  const rows = 10
  const xMax = 18
  const x = (ms) => left + (ms / xMax) * (W - left - right)
  const panels = [
    [`ก่อนแก้ · ${NUM.format(data.selection.before.components)} component ต่อการเลือก 1 แถว`, data.ranked.before],
    [`ตอนนี้ · ${NUM.format(data.selection.after.components)} component ต่อการเลือก 1 แถว`, data.ranked.after],
  ]
  let body = text(16, 24, 'component ที่ใช้เวลา render มากที่สุด ตอนเลือก 1 แถว (10 อันดับแรก)', { size: 15, weight: 600 })
  body += text(16, 42, 'เวลาของ component นั้นเอง ไม่รวมลูก (selfBaseDuration) เฉลี่ยต่อ 1 คลิก', { size: 12, color: MUTED })
  body += text(16, 58, '×n = จำนวนครั้งที่ render ใน 1 คลิก · สองแผงใช้สเกลเดียวกัน', { size: 12, color: MUTED })
  let y0 = 88
  for (const [title, list] of panels) {
    body += text(16, y0, title, { size: 13, weight: 600 })
    y0 += 10
    list.slice(0, rows).forEach(([name, count, ms], i) => {
      const yy = y0 + i * rowH
      body += text(left - 8, yy + 14, name, { size: 12, anchor: 'end' })
      const w = Math.max(2, x(ms) - left)
      body += `<rect x="${left}" y="${yy + 4}" width="${w}" height="${rowH - 8}" rx="2" fill="${BAR}"/>`
      body += text(left + w + 6, yy + 15, `${ms}ms ×${NUM.format(Math.round(count))}`, { size: 11, color: MUTED })
    })
    body += `<line x1="${left}" x2="${left}" y1="${y0}" y2="${y0 + rows * rowH}" stroke="${GRID}" stroke-width="1.5"/>`
    y0 += rows * rowH + 34
  }
  for (const t of [0, 5, 10, 15]) body += text(x(t), y0 - 18, `${t}ms`, { size: 11, color: MUTED, anchor: 'middle' })
  return svg(W, y0, body, 'component ที่ใช้เวลา render มากที่สุดตอนเลือก 1 แถว ก่อนและหลังแก้')
}

writeFileSync(new URL('docs/notes/img/w3d6-commits.svg', root), commitsChart())
writeFileSync(new URL('docs/notes/img/w3d6-ranked.svg', root), rankedChart())
console.log('เขียน docs/notes/img/w3d6-commits.svg และ w3d6-ranked.svg แล้ว')
