# Replenishment Console (practice)

[![CI](https://github.com/Kittipot097/replenishment-console/actions/workflows/ci.yml/badge.svg)](https://github.com/Kittipot097/replenishment-console/actions/workflows/ci.yml)

repo สำหรับฝึก frontend สาย **data-heavy React + TypeScript** โดยทำหน้าจอจัดการการเติมสต๊อก (supply chain replenishment) ที่ทีมฝ่ายปฏิบัติการใช้จริง ได้แก่ ตั้งค่าพารามิเตอร์ ตรวจและอนุมัติใบเสนอสั่งของ ดูรายการผิดปกติ และดู dashboard

เป้าหมายมี 2 ข้อ

1. เติมความรู้ที่งาน Senior Frontend สาย supply chain ต้องใช้ แต่ยังไม่เคยทำจริง ได้แก่ server state, ตารางข้อมูลใหญ่, virtualization, performance, RBAC และกราฟ
2. ได้ผลงานที่เปิดให้คนอื่นดูได้ มีทั้ง test, CI และตัวเลขที่วัดผลได้จริง

## Stack

| เรื่อง         | ใช้                                                   |
| ------------ | ---------------------------------------------------- |
| พื้นฐาน        | React 19, TypeScript (strict), Vite, pnpm            |
| Server state | TanStack Query                                       |
| Client state | Zustand (เขียนตัวเดียวกันด้วย Redux Toolkit อีกรอบเพื่อเทียบ) |
| ตาราง        | TanStack Table + TanStack Virtual                    |
| ฟอร์ม         | React Hook Form + Zod                                |
| UI           | MUI (เลือกแล้ว ดูหัวข้อ Decisions)                        |
| กราฟ         | Recharts (ลอง ECharts เทียบภายหลัง)                    |
| Mock API     | MSW (Mock Service Worker)                            |
| Routing      | TanStack Router (เลือกแล้ว ดูหัวข้อ Decisions)            |
| Test         | Vitest + Testing Library + MSW, Playwright + axe     |
| คุณภาพ        | oxlint, Prettier, size-limit, Storybook              |
| CI/CD        | GitHub Actions + preview deploy ของ PR บน Netlify    |

## เอกสาร

| ไฟล์                                      | เนื้อหา                                                             |
| ---------------------------------------- | ----------------------------------------------------------------- |
| [docs/START-HERE.md](docs/START-HERE.md) | **อ่านก่อน:** วิธีรัน, ของที่มีแล้ว, สิ่งที่เปลี่ยนในปี 2026, งานสัปดาห์ 1 วัน 1     |
| [docs/PLAN.md](docs/PLAN.md)             | แผน 4 สัปดาห์ แบ่งงานรายวัน พร้อมเกณฑ์ว่าผ่านเมื่อไร                        |
| [docs/DOMAIN.md](docs/DOMAIN.md)         | ข้อมูลและกฎธุรกิจของงานเติมสต๊อก ใช้สร้าง mock data                       |
| [docs/API.md](docs/API.md)               | สัญญา API ปลอม (MSW) ที่ฝั่ง frontend เรียก                             |
| [docs/INTERVIEW.md](docs/INTERVIEW.md)   | คลังคำถามเทคนิคพร้อมประเด็นที่คำตอบดีควรมี                                |
| [docs/LESSONS.md](docs/LESSONS.md)       | บันทึกปัญหาที่เจอและวิธีแก้ เขียนทุกวัน                                      |
| [docs/notes/](docs/notes/)               | บันทึกทบทวนรายวัน: โค้ดทำอะไร ผลการทดลอง และคำถามทบทวนตัวเอง           |
| [docs/debugging/](docs/debugging/)       | แล็บ debugging: bug 3 ตัวเป็น patch ให้ใส่แล้วหาเองจากอาการ (เฉลยซ่อนไว้) |

## ความคืบหน้า

| สัปดาห์ | หัวข้อ                                      | สถานะ |
| ----- | ----------------------------------------- | ----- |
| 0     | ตั้งโปรเจกต์ + mock API                      | ✅    |
| 1     | Server state (TanStack Query)             | ✅    |
| 2     | ตาราง, virtualization, ฟอร์ม, client state | ✅    |
| 3     | Performance, กราฟ, RBAC                   | ✅ ¹  |
| 4     | Testing, debugging, design system, CI/CD  | ⬜    |

¹ เกณฑ์ "CI ล้มจริงเมื่อ bundle เกินเกณฑ์" ล้มในเครื่องแล้ว 3 ครั้ง แต่ยังไม่ได้เห็นบน GitHub (CI รันเมื่อเปิด PR หรือ push เข้า main)

## Performance

ทุกตัวเลขวัดก่อนและหลังแก้ ด้วยวิธีที่เขียนไว้ใน notes ของวันนั้น · วัด "จำนวน" (component ที่ render, node ใน DOM, kB) เป็นหลัก เพราะไม่แกว่ง · เวลาแกว่งได้ 2–3 เท่าในเครื่องเดียวกัน จึงวัดก่อน/หลังสลับกันในช่วงเวลาเดียวกันเสมอ

### Render: หน้า Proposals ([notes สัปดาห์ 3 วัน 1](docs/notes/week3-day1.md) · วัดซ้ำ [วัน 6](docs/notes/week3-review.md))

production build ที่เปิด Profiler (`pnpm build:profile`) · ก่อน = โค้ดก่อนแก้ · ตอนนี้ = หลังทำสัปดาห์ 3 ครบ · วัดสลับกันในแท็บเดียว ฝั่งละ 3 รอบ (2026-12-20)

| สถานการณ์                          | ก่อน                 | ตอนนี้                 | ต่าง                         |
| --------------------------------- | ------------------- | -------------------- | --------------------------- |
| เลือก 1 แถว: component ที่ render    | 5,961               | **495**              | −92%                        |
| เลือก 1 แถว: เวลา render (ค่ากลาง)  | 68.4ms (67–75)      | **9.6ms** (9.2–9.8)  | −86%                        |
| commit ตอน URL เปลี่ยน (หลังพิมพ์ค้นหา) | 24.5–24.9ms · 5,977 | **7.1–10.7ms · 512** | −91% component              |
| ระหว่างพิมพ์ 1 ตัวอักษร                | ≤ 0.9ms · 26        | ≤ 1.3ms · 26         | ถูกอยู่แล้ว (state อยู่ในช่องค้นหา) |
| commit ตอนข้อมูลใหม่มาถึง             | 74–83ms · ~6,000    | 79–87ms · ~6,000     | **ยังไม่ได้แก้** (ดูด้านล่าง)      |

วัน 1 วัดได้ 29.5 → 10.5ms ต่อการเลือก 1 แถว (เครื่องว่างกว่า) · วันนี้ทั้งสองฝั่งช้ากว่าราว 2 เท่า แต่จำนวน component ตรงกันทุกตัว

แก้ 2 ขั้น ตามลำดับ: (1) ย้ายจุดที่อ่าน URL และแถวที่เลือกลงไปใกล้ที่ใช้ ลดได้ 4% · (2) ทำแถวเป็น `memo` ซึ่งได้ผลเพราะขั้น 1 ทำให้ทุก prop ของแถวคงที่ ลดได้ 92%

![เวลา render ของแต่ละ commit ตอนพิมพ์ค้นหาแล้วเลือก 3 แถว ก่อนและหลังแก้](docs/notes/img/w3d6-commits.svg)

![component ที่ใช้เวลามากที่สุดตอนเลือก 1 แถว: ก่อนแก้ Styled(td) render 663 ครั้ง ตอนนี้ 26 ครั้ง](docs/notes/img/w3d6-ranked.svg)

ภาพสร้างจากข้อมูลชุดเดียวกับที่แท็บ Profiler ของ React DevTools แสดง (`actualDuration` ของ commit · `selfBaseDuration` ของ component) ด้วย [profile-capture.js](docs/notes/scripts/profile-capture.js) แล้ววาดด้วย [profiler-charts.mjs](docs/notes/scripts/profiler-charts.mjs) จาก [ข้อมูลดิบ](docs/notes/data/w3d6-profile.json) · ไม่ใช่ภาพหน้าจอของ DevTools เพราะเครื่องที่วัดไม่ได้ติดตั้ง extension

**ยังไม่ได้แก้:** commit ตอนข้อมูลใหม่มาถึง ~80ms เพราะแถว 50 แถวชุดใหม่ต้อง render จริง (~6,000 component ส่วนใหญ่เป็น cell ของ MUI) · ทางที่เป็นไปได้: ลด component ต่อ cell, virtualize ตารางหน้านี้ด้วย, หรือ `useDeferredValue` ให้พิมพ์ต่อได้ระหว่างนั้น

### ตาราง 50,000 แถว: หน้า Exceptions ([notes สัปดาห์ 2 วัน 3](docs/notes/week2-day3.md))

production build · เลื่อนเร็ว (ประมาณ 7,200px/วินาที) 180 เฟรม · 3 รอบ

|                        | วาดทุกแถว         | virtualization (TanStack Virtual) |
| ---------------------- | ---------------- | --------------------------------- |
| แถวใน DOM / node ทั้งหน้า | 50,000 / 500,122 | **33 / 451**                      |
| เลื่อน: fps              | 37.4             | **60.0–60.4**                     |
| เลื่อน: p95 ต่อเฟรม       | 75.5–76.6ms      | **18.3–19.0ms**                   |
| เปลี่ยนการเรียง           | 20.9 วินาที        | **30–88ms**                       |

### JS ที่แต่ละหน้าโหลด ([notes สัปดาห์ 3 วัน 2](docs/notes/week3-day2.md))

gzip · JS เท่านั้น · นับจาก `dist/.vite/manifest.json` (ทุก chunk ที่หน้านั้น import แบบ static) · `pnpm size` ตรวจใน CI และล้มเมื่อเกินเกณฑ์

| หน้า                            | ก่อนวัน 2  | หลังวัน 2      | ตอนนี้ (หลังวัน 5) | เกณฑ์   |
| ------------------------------ | -------- | ------------ | -------------- | ------ |
| entry (ทุกหน้าโหลด)              | 180.0 kB | **170.5 kB** | 171.98 kB      | 173 kB |
| `/proposals` (หน้าแรก)          | 275.0 kB | **262.9 kB** | 265.25 kB      | 267 kB |
| `/exceptions`                  | 250.7 kB | 241.4 kB     | 242.55 kB      | 244 kB |
| `/parameters/$sku/$locationId` | 241.4 kB | 243.1 kB     | 244.88 kB      | 246 kB |
| `/dashboard` (ใหม่วัน 3)         | –        | –            | 336.93 kB      | 339 kB |

- วัน 2: `zod` ตัวเต็ม → `zod/mini` สำหรับ search params ที่อยู่ใน chunk หลัก (−9.5 kB) · drawer รายละเอียดเป็น `React.lazy` โหลดล่วงหน้าเมื่อชี้/focus (−2.6 kB)
- หลังวัน 2 โตขึ้นเพราะงานใหม่ที่ต้องอยู่ในทุกหน้า: route guard และ refresh token · ทุกครั้งที่ทำให้เกินเกณฑ์ แก้เกณฑ์ใน `.size-limit.js` พร้อมเหตุผลในการเปลี่ยนแปลงเดียวกัน (วัน 4 ย้ายโค้ดออกจาก entry แทนการขยับ · วัน 5 ขยับ `/proposals` 265 → 267 kB)
- Recharts (+ d3, Redux Toolkit ที่ใช้ภายใน) ~130 kB gzip อยู่เฉพาะ chunk ของ `/dashboard`

| ก่อนวัน 2                                                                                        | หลังวัน 2                                                                                             |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| ![treemap ของ bundle ก่อนวัน 2: zod ตัวเต็มอยู่ใน chunk หลัก](docs/notes/img/w3d2-treemap-before.jpg) | ![treemap ของ bundle หลังวัน 2: zod/mini และ drawer แยก chunk](docs/notes/img/w3d2-treemap-after.jpg) |

### วัดซ้ำเอง

```bash
pnpm build:profile && pnpm exec vite preview --outDir dist-profiling   # แล้ววาง docs/notes/scripts/profile-capture.js ใน Console
pnpm build && pnpm size                                                # ขนาด JS ต่อหน้า
pnpm analyze                                                           # treemap
node docs/notes/scripts/profiler-charts.mjs                            # วาดภาพใหม่จาก docs/notes/data/w3d6-profile.json
```

## CI/CD

[.github/workflows/ci.yml](.github/workflows/ci.yml) รันทุกครั้งที่ push (ทุก branch) และทุก PR · แยก job ให้รู้ทันทีว่าล้มที่ด่านไหน · ด่านแพงรอด่านถูกผ่านก่อน

| job                  | ตรวจอะไร                                                                          | รอ              |
| -------------------- | --------------------------------------------------------------------------------- | --------------- |
| `lint`               | oxlint (warning ก็ล้ม) + Prettier                                                   | –               |
| `typecheck`          | `tsc -b` (แอป, Vite config, E2E)                                                  | –               |
| `unit`               | Vitest ทั้งหมด (test ที่ล้มขึ้นเป็น annotation ใน PR)                                     | lint, typecheck |
| `build + size-limit` | production build + ขนาด JS ของแต่ละหน้าไม่เกินเกณฑ์ใน [.size-limit.js](.size-limit.js) | lint, typecheck |
| `e2e`                | Playwright: flow หลัก, axe ทุกหน้าและทุก story, ภาพ dashboard                         | unit            |
| `preview` (PR)       | deploy แอป (mock API) + Storybook ไป Netlify แล้วใส่ลิงก์ในความเห็นของ PR              | unit            |

**เปิด preview (เจ้าของ repo ทำครั้งเดียว):** สร้างเว็บเปล่าบน Netlify → เอา Site ID (Site configuration) และ Personal access token (User settings → Applications) ไปใส่ใน GitHub: Settings → Secrets and variables → Actions → `NETLIFY_SITE_ID`, `NETLIFY_AUTH_TOKEN` · ยังไม่ใส่ = job นี้ข้ามพร้อมบอกเหตุผล CI ยังเขียว

**ภาพต้นแบบของ visual test บน Linux:** แท็บ Actions → "visual baseline (linux)" → Run workflow → ดาวน์โหลด artifact → เปิดดูภาพ → วางที่ `e2e/__screenshots__/visual.e2e.ts/` แล้ว commit · ก่อนมีภาพ CI ข้าม visual test (เห็นเป็น skipped)

## กติกาที่ตั้งไว้กับตัวเอง

- ทำทีละ branch ทีละหัวข้อ และเปิด PR ให้ตัวเองรีวิวทุกครั้ง
- ทุกฟีเจอร์ต้องมีสถานะครบ 4 แบบ คือ loading, empty, error และ success
- ถ้าบอกว่า "เร็วขึ้น" ต้องมีตัวเลขก่อนและหลังประกอบเสมอ
- เขียน LESSONS.md ทุกวัน แม้มีแค่บรรทัดเดียว

## Decisions

| วันที่        | เรื่อง       | เลือก                | เหตุผล                                                                                                                                               | ตัวที่ไม่เลือก                                                                         |
| ---------- | ---------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 2026-12-14 | UI library | **MUI**             | ต่อกับ TanStack Table ที่เขียนเองได้ง่าย ทำให้ได้ฝึกตารางจริงในสัปดาห์ 2 · เห็นในประกาศรับสมัครงานบ่อย · ปรับ theme ต่อเป็น design system ได้ (สัปดาห์ 4)                  | Ant Design: ตารางสำเร็จรูปทำงานแทนเยอะเกินไป ทำให้ไม่ได้ฝึก TanStack Table               |
| 2026-12-14 | Router     | **TanStack Router** | search params แบบ type-safe และตรวจด้วย Zod ได้ เหมาะกับโจทย์ "เก็บฟิลเตอร์ไว้ใน URL" (สัปดาห์ 1 วัน 2) · ทำงานร่วมกับ TanStack Query ได้ดี (preload ผ่าน `loader`) | React Router: ใช้แพร่หลายกว่า แต่ search params เป็น string ต้อง parse และตรวจ type เอง |
| 2026-12-14 | Linter     | **oxlint**          | เป็นค่าเริ่มต้นของ template Vite ตอนนี้ และเร็วกว่ามาก                                                                                                       | ESLint: ระบบ plugin ใหญ่กว่า                                                        |
