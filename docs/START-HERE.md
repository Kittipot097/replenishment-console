# เริ่มที่นี่

ไฟล์นี้บอกสถานะของ repo **ตอนนี้** (หลังสัปดาห์ 4 วัน 6): รันอย่างไร มีอะไรอยู่ตรงไหน ควรอ่านอะไรก่อน และอะไรที่ยังเป็นงานของคุณ

> เดิมไฟล์นี้เขียนตอนจบสัปดาห์ 0 และไม่ได้อัปเดตเลยตลอด 4 สัปดาห์ (ยังบอกว่า "ตั้ง router เป็นงานของคุณ" ทั้งที่ทำไปแล้วตั้งแต่สัปดาห์ 1) · เขียนใหม่ทั้งไฟล์เมื่อ 2026-12-23 · บันทึกไว้ใน [LESSONS](LESSONS.md)

## 1. รันโปรเจกต์

Node อยู่ใน nvm · pnpm มาจาก corepack (`packageManager: pnpm@12.26.0` ใน package.json)

```bash
nvm use 22               # หรือ export PATH=~/.nvm/versions/node/v22.23.2/bin:$PATH
corepack enable pnpm     # ทำครั้งเดียว
pnpm install
pnpm dev                 # http://localhost:5173 → พาไปหน้า login (mock) เลือกบทบาทได้เลย ไม่มีรหัสผ่าน
```

| คำสั่ง                                          | ใช้ทำอะไร                                                                                           |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm dev`                                    | แอปพร้อม mock API (MSW ใน service worker)                                                           |
| `pnpm check`                                  | ชุดเดียวกับ CI: lint → format → typecheck → test → build → size · **รันก่อน push ทุกครั้ง** รวมถึงแก้แค่ docs |
| `pnpm test` / `pnpm test:watch`               | Vitest (unit + integration + story)                                                                |
| `pnpm e2e`                                    | Playwright ใน Google Chrome ที่ติดตั้งอยู่ · build แอปและ Storybook เองก่อนรัน                              |
| `pnpm e2e:update`                             | เขียนภาพต้นแบบของ visual test ใหม่ (เฉพาะภาพที่ล้ม · ดูคอมเมนต์ใน `e2e/visual.e2e.ts`)                     |
| `pnpm e2e:baseline:linux`                     | สร้างภาพต้นแบบของ Linux ใน Docker (image เดียวกับ CI) · ต้องมี Docker                                    |
| `pnpm storybook`                              | component กลางทุกสถานะ ที่ http://localhost:6006                                                      |
| `pnpm build` · `pnpm size` · `pnpm analyze`   | production build (ไม่มีโค้ด mock) · ขนาด JS ต่อหน้าเทียบเกณฑ์ใน `.size-limit.js` · treemap                |
| `pnpm build:profile` · `pnpm preview:profile` | build ที่เปิด React Profiler ไว้วัด render (README หัวข้อ Performance)                                    |
| `pnpm demo:gif`                               | อัด GIF เดโมใน README ใหม่ (ต้องมี ffmpeg)                                                             |
| `pnpm debug-lab:check`                        | ตรวจว่า patch ของแล็บ debugging ยังใส่ได้                                                               |
| `VITE_ENABLE_MOCKS=true pnpm exec vite build` | build ที่มี mock (ใช้กับ E2E และ preview deploy)                                                        |

> ⚠️ ถ้า pnpm นิ่งไปนาน ให้ลอง `CI=true pnpm install` (pnpm รุ่นใหม่เคยค้างรอคำตอบใน terminal)

## 2. โครงสร้าง

รายละเอียดและกฎว่าแต่ละชั้นห้ามทำอะไร อยู่ใน [README หัวข้อ Architecture](../README.md#architecture)

```
src/
  routes/        ← URL + schema ของ search params + route guard (_authenticated) · ไฟล์บางๆ ชี้ไปที่ features/
  features/      ← หน้าและ hook แยกตามเรื่อง: proposals, exceptions, parameters, dashboard, session, playground, race-lab
  components/    ← design system: DataTable, FilterBar, StatusChip, EmptyState, ErrorState, GuardedButton (+ story)
  api/           ← apiFetch (token, refresh, ApiError) · query key factory · นโยบาย retry
  domain/        ← type + กฎธุรกิจจาก DOMAIN.md (pure function ใช้ร่วมกันทั้งแอปและ mock)
  mocks/         ← API ปลอมตาม API.md (seed 42 ตายตัว) · browser.ts = dev/preview · node.ts = Vitest
  stores/        ← Zustand ที่ใช้ร่วมหลายหน้า (density ของตาราง)
  labs/          ← ของทดลองเพื่อเรียน: Redux Toolkit เทียบ Zustand
  test/          ← setup ของ Vitest, helper (renderRoute, rowOf, cellText), ตัวนับ render, axe
e2e/             ← Playwright: flow 3 บทบาท, axe ทุกหน้า, ภาพ dashboard, ทุก story · demo.record.ts = สคริปต์อัด GIF
.storybook/      ← config ของ Storybook (ปิด telemetry)
.github/         ← CI (ci.yml) · workflow สร้างภาพต้นแบบของ Linux (visual-baseline.yml)
```

หน้า API Playground (`/playground` ไม่ต้อง login) ยังอยู่: เขียนด้วย fetch + useState ธรรมดาตั้งแต่สัปดาห์ 0 ไว้เทียบกับหน้าที่ใช้ TanStack Query

## 3. ควรอ่านอะไรก่อน

1. [README](../README.md): ภาพรวม, GIF เดโม, Architecture, Performance, Decisions
2. [PLAN.md](PLAN.md): งานรายวันและเกณฑ์ผ่าน
3. [docs/notes/](notes/) เรียงตามวัน: แต่ละไฟล์มีลำดับการอ่านโค้ด, การตัดสินใจ, ผลทดลองพร้อมตัวเลข, คำถามทบทวน (เฉลยซ่อนไว้) และแบบฝึก
4. [INTERVIEW.md](INTERVIEW.md): ตอบออกเสียงก่อนเปิดคำตอบตัวอย่าง

## 4. มีอะไรเปลี่ยนไปในปี 2026 (เวอร์ชันที่ติดตั้งจริง)

| เครื่องมือ        | เวอร์ชัน     | เรื่องที่ต้องรู้                                                                                                                                                                    |
| -------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript     | **7.0**    | เขียนใหม่ด้วย Go · **`strict` เปิดเป็นค่าเริ่มต้น** · template ใช้ `erasableSyntaxOnly` ห้าม `enum` / `namespace` ให้ใช้ union หรือ `as const`                                             |
| Vite           | **8**      | ใช้ Rolldown ทำ bundle · `import.meta.env.X` ที่เป็นค่าคงที่ตอน build ทำให้ dynamic import ที่ใช้ไม่ถึงถูกตัดทิ้ง (mock จึงไม่อยู่ใน production build)                                            |
| Linter         | **oxlint** | template ของ Vite เปลี่ยนจาก ESLint มาใช้ oxlint (`.oxlintrc.json`) · repo นี้รันแบบ `--deny-warnings`                                                                             |
| MSW            | **3.0**    | `onUnhandledRequest` เปลี่ยนชื่อเป็น `onUnhandledFrame`                                                                                                                           |
| Vitest         | **5**      | ตั้งค่าใน `vite.config.ts` · test รันด้วยเขตเวลา America/Los_Angeles เพื่อจับบั๊กเรื่องวันที่                                                                                               |
| pnpm           | **12**     | build script ของ dependency ต้องมีคนอนุมัติ ไม่อย่างนั้น CI ล้ม (repo นี้ตั้ง `strictDepBuilds: false` · notes สัปดาห์ 4 วัน 5) · มี "skills" ของ package รออนุมัติ: ยังไม่ได้อนุมัติ เป็นการตัดสินใจของคุณ |
| React          | 19.3       | React Compiler **ยังไม่ได้เปิด** (สัปดาห์ 3 วัน 1 เลือกแก้ด้วยการย้าย state + `memo` เอง · เหตุผลอยู่ใน INTERVIEW ข้อ 14)                                                                   |
| TanStack Query | 5.108      | v5 เหมือนที่ PLAN เขียน · มี `staleTime: 'static'`                                                                                                                                |
| TanStack Table | **9**      | API ต่างจาก v8 ที่บทความส่วนใหญ่ใช้มาก (notes สัปดาห์ 2 วัน 1)                                                                                                                        |
| Storybook      | 11         | portable stories ใช้ใน Vitest ได้ · ปิด telemetry ไว้ใน `.storybook/main.ts`                                                                                                     |

**ขนาด mock ใน build ที่เปิด mock:** chunk `browser-*.js` ใหญ่ 844 kB (318 kB gzip) · ตอนตั้งโปรเจกต์เดาไว้ว่า "ส่วนใหญ่เป็น locale ทุกภาษาของ faker" **ซึ่งผิด** · วัดเมื่อ 2026-12-23 จาก sourcemap (ขนาดก่อน minify): faker ภาษาอังกฤษ + base ~390 kB, MSW และไลบรารีที่มันใช้ (`@mswjs/interceptors`, `tldts`, `tough-cookie`) ~545 kB · ลองเปลี่ยนเป็น `@faker-js/faker/locale/en` แล้ว build ออกมาเหมือนเดิมทุก byte (ตัวหลักใช้แค่ en อยู่แล้ว) จึงไม่ได้เปลี่ยน · chunk นี้ไม่อยู่ใน production build

## 5. สวิตช์ฝึกของ mock

พิมพ์ใน DevTools Console มีผลกับ request ถัดไปทันที · รายการเต็มอยู่ใน [API.md](API.md) หัวข้อ "สวิตช์สำหรับฝึก" · หน้า Proposals มีแผง Error lab ให้เลือก `mock.forceError`

```js
localStorage.setItem('mock.latency', 'slow') // '0' | 'random' (200–1500ms · ค่าเริ่มต้น) | 'slow' (2.5–4s)
localStorage.setItem('mock.errorRate', '0.5') // สุ่มได้ 500 / 503 / 429 (มี Retry-After)
localStorage.setItem('mock.forceError', '500') // บังคับ error ทุกครั้ง · removeItem เพื่อปิด
localStorage.setItem('mock.tokenTtlSec', '20') // token หมดอายุเร็ว ใช้ดู refresh
localStorage.setItem('mock.roleChanges', '{"approver":"viewer"}') // เปลี่ยนบทบาทที่เซิร์ฟเวอร์ระหว่างใช้งาน (ดู 403 → โหลดผู้ใช้ใหม่)
```

กฎของ mock ที่ควรรู้

- login ด้วย `viewer`, `planner` หรือ `approver` ไม่มีรหัสผ่าน · token อยู่ใน memory reload แล้วต้อง login ใหม่
- `bulk-approve`: id ที่ลงท้ายด้วย `7` ล้มด้วย `LOCKED` เสมอ (ไว้ดูผลแบบสำเร็จบางส่วน)
- approve ซ้ำ → 409 `INVALID_TRANSITION` · ส่ง `version` เก่า → 409 `VERSION_CONFLICT`
- token รูปแบบ `mock.<ชื่อที่ใช้ login>.<หมดอายุ>` อ่านได้ในแท็บ Network (ของจริงห้ามทำแบบนี้) · บทบาทไม่อยู่ใน token แต่อยู่ที่เซิร์ฟเวอร์ จึงเปลี่ยนได้ด้วย `mock.roleChanges`

## 6. ยังเป็นงานของคุณ

งานเหล่านี้ Claude ทำแทนไม่ได้ เพราะเป็นการฝึกของคุณเอง หรือต้องใช้บัญชีของคุณ

| งาน                                           | ทำไมเป็นของคุณ                                   | ที่                                                                                                         |
| --------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| แล็บ debugging (เกณฑ์ผ่านสัปดาห์ 4)                | เป็นการฝึกหา bug เอง                             | [debugging/README.md](debugging/README.md)                                                                |
| ตอบคำถามทบทวนสัปดาห์ 1, 3 และ INTERVIEW ออกเสียง | เป็นการฝึก                                       | [week1-review](notes/week1-review.md) · [week3-review](notes/week3-review.md) · [INTERVIEW](INTERVIEW.md) |
| ช่อง "⬜ (ของคุณ)" ใน LESSONS                   | เขียนด้วยคำพูดของตัวเองหลังทำแบบฝึก                  | [LESSONS.md](LESSONS.md)                                                                                  |
| รีวิวแล้ว merge PR ของแต่ละวันเข้า main             | กติกาของ repo: รีวิวเองก่อน merge · เครื่องนี้ไม่มี `gh` | badge CI บน README แสดงสถานะของ main · หลัง merge ต้องดูว่ายังเขียว (LESSONS 2026-12-23)                        |
| เปิด preview deploy (Netlify)                  | ต้องสร้างบัญชีและ token ของคุณเอง                   | README หัวข้อ CI/CD                                                                                         |
| อนุมัติ pnpm skills / build script หรือไม่         | เป็นการตัดสินใจเรื่องความปลอดภัยของ repo             | ข้อ 4                                                                                                      |
