# เริ่มที่นี่

สัปดาห์ 0 เสร็จแล้ว ไฟล์นี้บอกว่าตอนนี้มีอะไรอยู่ใน repo มีอะไรเปลี่ยนไปจากที่คุ้นเคย และวันแรกของสัปดาห์ 1 ต้องทำอะไร

## 1. รันโปรเจกต์

ในเครื่องนี้ Node อยู่ใน nvm และ pnpm มาจาก corepack

```bash
nvm use 22               # หรือ export PATH=~/.nvm/versions/node/v22.23.2/bin:$PATH
corepack enable pnpm     # ทำครั้งเดียว
pnpm install
pnpm dev                 # เปิด http://localhost:5173
```

| คำสั่ง                                           | ใช้ทำอะไร                                                                                                   |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                                     | เปิดแอปพร้อม mock API (MSW)                                                                                  |
| `pnpm test` / `pnpm test:watch`                | Vitest ทั้ง unit และ integration                                                                             |
| `pnpm lint` · `pnpm typecheck` · `pnpm format` | ตรวจคุณภาพโค้ด                                                                                               |
| `pnpm check`                                   | รันทุกขั้นตามลำดับเดียวกับ CI (lint → format → typecheck → test → build) · **รันก่อน push ทุกครั้ง** รวมถึงหลังแก้แค่ docs |
| `pnpm build`                                   | build สำหรับ production ซึ่งจะไม่มีโค้ด mock                                                                     |
| `VITE_ENABLE_MOCKS=true pnpm build`            | build ที่มี mock ใช้กับ preview deploy                                                                          |

> ⚠️ ถ้า pnpm นิ่งไปนาน ให้ลองรันใหม่โดยใส่ `CI=true pnpm install` เพราะเคยเจอว่า pnpm รุ่นใหม่ค้างรอให้ตอบคำถามใน terminal

## 2. โครงสร้างที่มีแล้ว

```
src/
  domain/            ← กฎธุรกิจจาก DOMAIN.md เป็น pure function ใช้ร่วมกันทั้ง mock และแอป
    types.ts           entity, RBAC (permission เป็น action), รูปแบบของ API
    replenishment.ts   สูตร suggestedQty, กฎ 30% ที่ต้องมี reason, state machine, validateParameter
  mocks/             ← API ปลอมตาม API.md
    db.ts              ข้อมูลใช้ seed 42 ตายตัว (สร้างครั้งแรกตอนถูกเรียก)
    http.ts            route(): latency → error สุ่ม → 401 → 403 → logic, รูปแบบ error, pagination
    handlers/*.ts      auth, proposals, parameters, exceptions, dashboard
    browser.ts         ใช้ตอน dev (service worker)
    node.ts            ใช้ใน Vitest
  test/setup.ts      ← ปิด latency และ error สุ่มตอน test, ล้าง db หลังจบแต่ละ test
  App.tsx            ← หน้า "API Playground" เขียนด้วย fetch + useState ธรรมดา
```

หน้า Playground มีไว้ให้กดลองทุก endpoint แล้วดูแท็บ Network ไปพร้อมกัน ใช้ทำความรู้จัก API ก่อนเริ่มสัปดาห์ 1

## 3. มีอะไรเปลี่ยนไปในปี 2026 (เวอร์ชันที่ติดตั้งจริง)

| เครื่องมือ        | เวอร์ชัน     | เรื่องที่ต้องรู้                                                                                                                                                                                                               |
| -------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript     | **7.0**    | เขียนใหม่ด้วย Go จึงเร็วกว่าเดิมมาก · **`strict` เปิดเป็นค่าเริ่มต้นแล้ว** (ทดลองแล้วว่า implicit any ถูกจับโดยไม่ต้องใส่ `strict: true`) · template ใช้ `erasableSyntaxOnly` ซึ่งห้าม `enum` และ `namespace` ให้ใช้ union type หรือ `as const` แทน |
| Vite           | **8**      | ใช้ Rolldown (เขียนด้วย Rust) ทำ bundle แทน Rollup/esbuild · ตอน build ถ้า `import.meta.env.X` เป็นค่าคงที่ dynamic import ที่ใช้ไม่ถึงจะถูกตัดทิ้งทั้งก้อน                                                                                 |
| Linter         | **oxlint** | template ของ Vite **เปลี่ยนจาก ESLint มาใช้ oxlint** แล้ว (config อยู่ที่ `.oxlintrc.json`) ถ้าต้องตอบคำถามสัมภาษณ์เรื่อง ESLint ความรู้ยังใช้ได้ แต่ควรรู้ว่าตอนนี้เริ่มเปลี่ยนไปใช้ตัวนี้                                                              |
| MSW            | **3.0**    | `onUnhandledRequest` เปลี่ยนชื่อเป็น **`onUnhandledFrame`** เพราะ MSW มองทุกอย่าง (HTTP, WebSocket, SSE) เป็น "network frame" เหมือนกันหมด · `http`, `HttpResponse`, `delay` ยังใช้เหมือนเดิม                                         |
| Vitest         | **5**      | ใส่ `test` ใน `vite.config.ts` ได้เลยด้วย `defineConfig` จาก `vitest/config`                                                                                                                                               |
| pnpm           | **12**     | มี `minimumReleaseAge` ทำให้ไม่ติดตั้ง package ที่เพิ่งออกใหม่เกินไป (กัน supply-chain attack) · ตรวจ lockfile ตาม supply-chain policy ด้วย                                                                                           |
| React          | 19.3       | `use()`, Actions, `useOptimistic`, React Compiler (ยังไม่ได้เปิดใช้ ลองเปิดในสัปดาห์ 3 ข้อ 14)                                                                                                                                   |
| TanStack Query | 5.108      | API ยังเป็น v5 เหมือนที่ PLAN.md เขียนไว้                                                                                                                                                                                      |

> ข้อสังเกตจากตอนตั้งโปรเจกต์: ใน build ที่มี mock ไฟล์ chunk `browser-*.js` ใหญ่ถึง **844 kB** ส่วนใหญ่น่าจะเป็น locale ทั้งหมดของ faker ซึ่งยังไม่ได้วัดยืนยัน เก็บไว้เป็นโจทย์สัปดาห์ 3 วัน 2 (bundle) ได้เลย เพราะมีตัวเลขก่อนแก้ให้แล้ว

## 4. สวิตช์ฝึกของ mock

เปลี่ยนในหน้า Playground หรือพิมพ์ใน Console ก็ได้ มีผลกับ request ถัดไปทันที

```js
localStorage.setItem('mock.latency', 'slow') // '0' | 'random' (200–1500ms) | 'slow' (2.5–4s)
localStorage.setItem('mock.errorRate', '0.5') // สุ่มได้ 500 / 503 / 429 (มี Retry-After)
localStorage.setItem('mock.tokenTtlSec', '20') // token หมดอายุเร็ว ใช้ฝึก refresh
```

กฎที่ตั้งไว้ใน mock ซึ่งต้องรู้ก่อนเริ่ม

- login ด้วยชื่อ `viewer`, `planner` หรือ `approver` ไม่ต้องมีรหัสผ่าน
- `bulk-approve`: id ที่ลงท้ายด้วย `7` จะล้มด้วย `LOCKED` เสมอ ไว้ฝึกแสดงผลแบบสำเร็จบางส่วน
- approve ซ้ำ → 409 `INVALID_TRANSITION` · ส่ง `version` เก่า → 409 `VERSION_CONFLICT`
- token เป็นรูปแบบ `mock.<role>.<expiresAt>` อ่านได้ตรงๆ ในแท็บ Network (ของจริงห้ามทำแบบนี้)

---

## 5. สัปดาห์ 1 วัน 1: พื้นฐาน TanStack Query

**อ่าน (15 นาที):** tanstack.com/query/latest/docs → Overview, Quick Start, Query Keys, Important Defaults

ส่วน **Important Defaults** สำคัญที่สุด จดคำตอบของคำถามเหล่านี้ไว้

- ค่าเริ่มต้นของ `staleTime` คืออะไร และแปลว่าอะไร
- refetch เกิดขึ้นอัตโนมัติตอนไหนบ้าง (มี 3 กรณี)
- ค่าเริ่มต้นของ `retry` คืออะไร และทำไมมันไม่เหมาะกับ 4xx

**ลงมือทำ (45–60 นาที):**

1. **`src/api/client.ts`:** ทำ `apiFetch<T>(path, { signal })` ที่
   - ใส่ `Authorization` จาก token (ตอนนี้เก็บใน module ไปก่อนก็ได้ สัปดาห์ 3 ค่อยทำ auth จริง)
   - ถ้า `!res.ok` ให้ throw `ApiError` ที่มี `status`, `code`, `requestId` และ `fields` (ใช้ `ApiErrorBody` จาก `domain/types.ts`)
2. **`src/api/queryKeys.ts`:** ทำ query key factory
   ```ts
   export const proposalKeys = {
     all: ['proposals'] as const,
     lists: () => [...proposalKeys.all, 'list'] as const,
     list: (filters: ProposalFilters) => [...proposalKeys.lists(), filters] as const,
     details: () => [...proposalKeys.all, 'detail'] as const,
     detail: (id: string) => [...proposalKeys.details(), id] as const,
   }
   ```
   คิดคำตอบไว้ด้วยว่า ถ้าต้องการ invalidate ทุก list แต่ไม่แตะ detail จะใช้ key ไหน
3. **`main.tsx`:** สร้าง `QueryClient` ครอบแอปด้วย `QueryClientProvider` แล้วใส่ `<ReactQueryDevtools />` (ติดตั้งไว้แล้ว)
4. **หน้า Proposals:** ใช้ `useQuery` ดึง `/api/proposals?page=1` มาแสดงเป็นตาราง HTML ธรรมดา โดยแสดงครบ **4 สถานะ** คือ loading, empty, error (แสดง `requestId` ด้วย) และ success
5. **ทดลองแล้วจดผล:**
   - ตั้ง `mock.latency = slow` แล้วสลับแท็บไปมา ดูใน Devtools ว่า query เปลี่ยนจาก fresh เป็น stale ตอนไหน และ refetch เมื่อไร
   - ตั้ง `staleTime: 30_000` แล้วทำซ้ำ ผลต่างไปอย่างไร
   - ตั้ง `errorRate = 1` แล้วนับใน Network ว่ามีการยิงกี่ครั้งก่อนจะขึ้น error (คำตอบเกี่ยวกับ default retry)

**เทียบกับ Playground:** นับดูว่าใน `App.tsx` มีโค้ดจัดการ loading, error และ race condition เองกี่บรรทัด แล้วใน `useQuery` เหลือกี่บรรทัด ตัวเลขนี้ใช้เล่าตอนตอบ INTERVIEW ข้อ 1 ได้

**จด LESSONS.md (5 นาที)**

✅ **ถือว่าจบวันที่ 1 เมื่อ:**

- ตารางแสดง proposal หน้าแรก และเห็น query ใน Devtools ที่มี key ตรงกับ factory
- ตอบได้โดยไม่เปิดเอกสารว่า `staleTime` ต่างจาก `gcTime` อย่างไร (INTERVIEW ข้อ 2)
- เขียน test ได้อย่างน้อย 1 ตัวด้วย Testing Library ว่าตอนโหลดเสร็จต้องเห็นแถว `PRP-` และถ้าใช้ `server.use()` ให้ตอบ 500 ต้องเห็นข้อความ error (`server` อยู่ที่ `src/mocks/node.ts`)

## 6. สิ่งที่ตัดสินใจไปแล้ว

เลือก **MUI** และ **TanStack Router** ติดตั้งไว้แล้วพร้อม **Zod** เหตุผลอยู่ในหัวข้อ Decisions ของ README ส่วนการตั้งค่าจริงเป็นงานของคุณ

- **วันที่ 2 (ฟิลเตอร์ใน URL):** ใส่ `tanstackRouter()` จาก `@tanstack/router-plugin/vite` ใน `vite.config.ts` **ก่อน** `react()` แล้วสร้าง `src/routes/__root.tsx` กับ `src/routes/proposals.tsx` จากนั้นใช้ `validateSearch` ร่วมกับ Zod schema ของ page, pageSize, search และ status
- **MUI:** ครอบแอปด้วย `ThemeProvider` + `CssBaseline` แล้วค่อยๆ เปลี่ยนตาราง HTML ธรรมดาเป็น component ของ MUI

> pnpm 12 แจ้งว่า `@tanstack/react-router` กับ `@tanstack/router-plugin` มี **skills** (ไฟล์คำสั่งสำหรับ AI agent ที่มากับ package) รอให้อนุมัติ ไลบรารีใช้งานได้ปกติแม้ไม่อนุมัติ ถ้าต้องการให้ agent ใช้ไฟล์เหล่านั้น ให้รัน `pnpm approve` แล้วอ่านก่อนว่ามีอะไรบ้าง

## 7. Git และ GitHub

repo นี้ใช้ git แล้ว (branch `main`) และ commit สัปดาห์ 0 ไว้เป็น commit แรก ขั้นต่อไปคือ push ขึ้น GitHub เพื่อให้ CI ทำงาน

1. สร้าง repo ว่างบน github.com/new ตั้งชื่อ `replenishment-console` และ**ไม่ต้อง**ติ๊กเพิ่ม README หรือ .gitignore
2. รันคำสั่งนี้

   ```bash
   git remote add origin git@github.com:<username>/replenishment-console.git
   git push -u origin main
   ```

3. เปิดแท็บ Actions แล้วดูว่า CI เขียวหรือไม่ เมื่อเขียวแล้วถือว่าผ่านเกณฑ์ข้อสุดท้ายของสัปดาห์ 0
4. ตั้งแต่สัปดาห์ 1 เป็นต้นไป ให้ทำงานใน branch แยก เช่น `git switch -c week1/day1-query-basics` แล้วเปิด PR เข้า `main`

(ถ้าติดตั้ง `gh` ไว้ ใช้ `gh repo create replenishment-console --private --source . --push` แทนข้อ 1–2 ได้)
