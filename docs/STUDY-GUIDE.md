# คู่มือทบทวนทั้งโปรเจกต์ (อ่านไฟล์เดียวจบ)

ไฟล์นี้รวมทุกอย่างที่ทำใน repo นี้ไว้ที่เดียว ใช้ทบทวนก่อนสัมภาษณ์:

- ทำอะไรไปบ้าง และทำไม
- แต่ละส่วนทำงานอย่างไร
- ตัวเลขที่วัดได้
- คำตอบสั้นของคำถาม 26 ข้อ
- การจับคู่กับ job description

ตัวเลขทุกตัวในไฟล์นี้มาจาก README, notes รายวัน และ LESSONS (ลิงก์อยู่ท้ายแต่ละหัวข้อ) ถ้าไฟล์นี้กับ notes ไม่ตรงกัน ให้เชื่อ notes

> **เรื่อง job description:** ใน repo ไม่มีไฟล์ JD จริง ข้อ 9 จึงใช้เป้าหมายที่เขียนไว้ใน README ตอนเริ่มโปรเจกต์แทน คือ "งาน Senior Frontend สาย supply chain: server state, ตารางข้อมูลใหญ่, virtualization, performance, RBAC และกราฟ" รวมกับ testing, CI/CD, design system และ a11y ถ้ามี JD ของตำแหน่งที่จะสมัคร ให้เอามาเทียบกับตารางในข้อ 9 แล้วปรับลำดับเรื่องที่จะเล่า

## สารบัญ

1. [โปรเจกต์นี้คืออะไร](#1-โปรเจกต์นี้คืออะไร)
2. [รันอย่างไร](#2-รันอย่างไร)
3. [Architecture: ภาพรวมทั้งระบบ](#3-architecture-ภาพรวมทั้งระบบ)
4. [ทำอะไรไปบ้าง รายสัปดาห์](#4-ทำอะไรไปบ้าง-รายสัปดาห์)
5. [แต่ละส่วนทำงานอย่างไร](#5-แต่ละส่วนทำงานอย่างไร)
6. [ตัวเลขที่ควรจำ](#6-ตัวเลขที่ควรจำ)
7. [คำตอบสั้น 26 ข้อ](#7-คำตอบสั้น-26-ข้อ)
8. [เรื่องเล่าแบบ behavioral (เรื่องที่พลาดและสิ่งที่เรียนรู้)](#8-เรื่องเล่าแบบ-behavioral)
9. [ตอบตาม job description](#9-ตอบตาม-job-description)
10. [ข้อจำกัดและสิ่งที่ยังไม่ได้ทำ](#10-ข้อจำกัดและสิ่งที่ยังไม่ได้ทำ)
11. [คำศัพท์](#11-คำศัพท์)

---

## 1. โปรเจกต์นี้คืออะไร

**Replenishment Console** คือหน้าจอสำหรับทีมวางแผนเติมสต๊อกของร้านค้าปลีก ทุกอย่างเป็นของฝึก: API เป็น mock (MSW) และข้อมูลสร้างจาก seed ตายตัว (42) จึงได้ข้อมูลเดิมทุกครั้ง

### งานจริงที่หน้าจอนี้รองรับ ([DOMAIN.md](DOMAIN.md))

```
ตั้งค่าพารามิเตอร์ (Planner)
        │
        ▼
ระบบคำนวณ Order Proposal ทุกคืน  ──►  เจอความผิดปกติ ──► Exception
        │
        ▼
Planner ตรวจ/แก้จำนวน ──► Approver อนุมัติ/ปฏิเสธ ──► ส่งเป็นใบสั่งซื้อ
```

- **สูตรจำนวนที่แนะนำ:** `targetStock = forecastDaily × (leadTimeDays + safetyStockDays)` → `suggestedQty = max(0, targetStock − onHand − onOrder)` → ปัดขึ้นเป็นจำนวนเต็มเท่าของ `caseSize` และห้ามเกิน `maxStock − onHand`
- **สถานะของใบเสนอ:** `DRAFT → PENDING_APPROVAL → APPROVED` หรือ `→ REJECTED` (ต้องมีเหตุผล) `→ DRAFT`

### บทบาท

ใน [types.ts](../src/domain/types.ts) สิทธิ์เป็น action ไม่ใช่ชื่อบทบาท:

| สิทธิ์                                | viewer | planner | approver |
| ---------------------------------- | :----: | :-----: | :------: |
| ดู proposal / exception / dashboard |   ✅   |   ✅    |    ✅    |
| แก้ parameter                       |        |   ✅    |          |
| แก้ `finalQty` และ submit           |        |   ✅    |          |
| approve / reject                   |        |         |    ✅    |
| acknowledge / resolve exception    |        |   ✅    |    ✅    |

### ขนาดข้อมูล

ตั้งใจให้ใหญ่พอให้ปัญหา performance เกิดจริง:

| ข้อมูล      | จำนวน                                                         |
| --------- | ------------------------------------------------------------- |
| SKU       | 5,000                                                         |
| สาขา      | 50 สาขา + DC 3 แห่ง                                            |
| parameter | ประมาณ 20,000 (ที่ขาดหายคือที่มาของ exception `MISSING_PARAMETER`) |
| proposal  | 20,000                                                        |
| exception | 50,000                                                        |
| ประวัติกราฟ | ย้อนหลัง 90 วัน                                                  |

### หน้าจอ

| หน้า                            | ทำอะไร                                                            | เทคนิคหลัก                                       |
| ------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------- |
| `/proposals`                   | ตารางใบเสนอ กรอง/เรียง/แบ่งหน้าที่เซิร์ฟเวอร์ · อนุมัติทีละใบ/หลายใบ · drawer | server state, URL state, optimistic, a11y grid |
| `/exceptions`                  | 50,000 รายการ โหลดครั้งเดียว เรียง/กรองในเครื่อง                        | virtualization                                 |
| `/parameters/$sku/$locationId` | ฟอร์มแก้ parameter                                                  | RHF + Zod, 409 conflict, กันออกจากหน้า           |
| `/dashboard`                   | กราฟยอดขายเทียบคาดการณ์, สต๊อก, exception ตามประเภท                  | Recharts, null ≠ 0, UTC                        |
| `/login`                       | เลือกบทบาท (ไม่มีรหัสผ่าน)                                             | `?redirect=` + `safeRedirect`                  |

### Stack

ดู [README หัวข้อ Stack](../README.md#stack) และ [Decisions](../README.md#decisions):

| เรื่อง  | ใช้                                                    |
| ----- | ----------------------------------------------------- |
| พื้นฐาน | React 19, TypeScript strict, Vite 8, pnpm             |
| ข้อมูล  | TanStack Query, TanStack Router (search params + Zod) |
| ตาราง | TanStack Table + Virtual                              |
| state | Zustand (เขียนเทียบกับ Redux Toolkit ไว้)                 |
| ฟอร์ม  | React Hook Form + Zod                                 |
| UI    | MUI                                                   |
| กราฟ  | Recharts                                              |
| mock  | MSW                                                   |
| test  | Vitest + Testing Library + MSW, Playwright + axe      |
| คุณภาพ | oxlint, Prettier, size-limit, Storybook               |
| CI/CD | GitHub Actions, Netlify preview                       |

---

## 2. รันอย่างไร

```bash
pnpm install
pnpm dev          # http://localhost:5173 · เลือกบทบาทที่หน้า login
pnpm check        # lint + format + typecheck + unit + build + size-limit (ชุดเดียวกับ CI)
pnpm e2e          # Playwright ใน Chrome ที่ติดตั้งอยู่ (build เองก่อนรัน)
pnpm storybook    # component กลางทุกสถานะ (port 6006)
pnpm analyze      # treemap ของ bundle
pnpm e2e:baseline:linux   # สร้างภาพต้นแบบ visual test ของ Linux ใน image ของ Playwright
```

### สวิตช์ฝึกของ mock

พิมพ์ใน DevTools Console แล้วมีผลกับ request ถัดไปทันที รายการเต็มอยู่ใน [API.md](API.md):

```js
localStorage.setItem('mock.latency', 'slow') // '0' | 'random' (ค่าเริ่มต้น) | 'slow'
localStorage.setItem('mock.errorRate', '0.5') // สุ่มได้ 500 / 503 / 429
localStorage.setItem('mock.forceError', '500') // บังคับ error ทุกครั้ง
localStorage.setItem('mock.tokenTtlSec', '20') // token หมดเร็ว ใช้ดู refresh
localStorage.setItem('mock.roleChanges', '{"approver":"viewer"}') // เปลี่ยนบทบาทระหว่างใช้งาน
```

### กฎของ mock ที่ใช้ฝึก

- `bulk-approve`: id ที่ลงท้ายด้วย `7` ล้มด้วย `LOCKED` เสมอ (ใช้ดูผลแบบสำเร็จบางส่วน)
- approve ซ้ำได้ 409 `INVALID_TRANSITION`
- ส่ง `version` เก่าได้ 409 `VERSION_CONFLICT`

---

## 3. Architecture: ภาพรวมทั้งระบบ

### 3.1 ชั้นของโค้ด ([README](../README.md#architecture))

```
routes/      URL + schema ของ search params + guard (_authenticated)   ← ไฟล์บาง
   │
features/    หน้า + hook + test ของแต่ละเรื่อง (proposals, exceptions, parameters, dashboard, session)
   │
components/  design system: DataTable, FilterBar, StatusChip, EmptyState, ErrorState, GuardedButton
   │
api/         ชั้นเดียวที่คุยกับ HTTP: apiFetch, query key factory, retry policy
   │
domain/      type + กฎธุรกิจล้วน (ไม่มี React) · ใช้ร่วมกับ mock
   │
mocks/       MSW handler + ข้อมูลจาก seed
```

กฎที่บังคับไว้:

- feature ห้าม import ข้าม feature
- component ห้ามรู้จัก API
- component ห้ามเรียก `fetch` เอง
- `domain/` ห้าม import React
- mock ไม่ติดไปกับ bundle ของแอป (`main.tsx` โหลดแบบ dynamic)

### 3.2 ข้อมูลแต่ละอย่างอยู่ที่ไหน

นี่คือคำถามที่ถูกถามบ่อยที่สุด ให้ตอบด้วย "เพราะ" ทุกครั้ง:

| ข้อมูล                                      | อยู่ที่                                  | เพราะ                                            |
| ----------------------------------------- | ------------------------------------ | ------------------------------------------------ |
| proposal, parameter, exception, dashboard | TanStack Query                       | เป็นของเซิร์ฟเวอร์ เก่าได้ ต้อง refetch/invalidate      |
| ตัวกรอง, หน้า, การเรียง, SKU ในกราฟ          | URL                                  | แชร์ลิงก์ได้ · back/forward ได้ · login ใหม่แล้วกลับที่เดิม |
| แถวที่เลือก, drawer ที่เปิด (แค่ id)             | Zustand `proposalWorkspace`          | อยู่นานกว่าหน้า · ล้างเมื่อเปลี่ยนตัวกรองหรือผู้ใช้            |
| density, คอลัมน์ที่ซ่อน/ความกว้าง               | localStorage (density ผ่าน `persist`) | ความชอบของเครื่องนี้ · ค่าที่อ่านกลับมาตรวจก่อนใช้          |
| token                                     | memory ใน `session.ts`               | ไม่ลง storage · reload แล้วต้อง login ใหม่           |
| ข้อความที่กำลังพิมพ์, dialog ที่เปิด               | `useState` ในที่ใช้                     | ไม่มีใครอื่นต้องรู้ · render น้อย                        |

### 3.3 เส้นทางของการกด "อนุมัติ" หนึ่งแถว

ถ้าอธิบายได้ครบทั้งเส้นนี้ ก็อธิบายได้ทั้งแอป:

1. **สิทธิ์:** หน้าถามเป็น action `useCan('proposal:approve')`
   - ในตาราง: ไม่มีสิทธิ์ = ไม่มีปุ่ม
   - ใน drawer: ปุ่มจางลงแต่ยัง focus ได้ (`GuardedButton` + `aria-disabled`) พร้อมเหตุผลบนจอ
2. **ก่อนส่ง** ([useProposalDecision.ts](../src/features/proposals/useProposalDecision.ts) `onMutate`):
   - ยกเลิก refetch ที่ค้าง
   - จำค่าเดิมของแถวนี้
   - เปลี่ยนสถานะใน cache ทุกที่ที่มีแถวนี้ (ทุก list + drawer)
3. **ส่ง** ([client.ts](../src/api/client.ts) `apiFetch`):
   - ใส่ token
   - ได้ 401: refresh ครั้งเดียวแม้หลาย request ชนกัน แล้วส่งซ้ำ
   - ได้ 403: โหลดผู้ใช้ใหม่จาก `/api/me` ก่อน
   - error อื่น: แปลงเป็น `ApiError` พร้อม `requestId`
4. **เซิร์ฟเวอร์ (MSW)** ตรวจตามลำดับ token → สิทธิ์ → สถานะ (409 ถ้ามีคนทำไปก่อน) โดยใช้กฎชุดเดียวกับแอปใน `domain/`
5. **ถ้าล้ม:**
   - ย้อนเฉพาะแถวนั้น
   - `DecisionFailureSnackbar` บอกว่าอะไรไม่สำเร็จ จอตอนนี้เป็นอย่างไร มีปุ่มลองใหม่ และรหัสอ้างอิง
6. **หลังเสร็จ** (`onSettled`): ถ้าเป็นคำสั่งสุดท้ายที่ค้าง ให้ invalidate `['proposals']`

### 3.4 ชีวิตของหนึ่ง request (`apiFetch`)

```
component ──useQuery/useMutation──► queryFn ──► apiFetch(path)
                                                   │ ใส่ Authorization
                                                   ▼
                                                fetch ─► 2xx → JSON
                                                   │
           ┌───────────────────────────────────────┼───────────────────────────────┐
         401                                      403                       อื่นๆ (4xx/5xx/เน็ต)
  refresh แบบ single-flight                  reloadUser() ผ่าน /api/me      ApiError / NetworkError
  (generation counter)                        ปุ่มที่ไม่มีสิทธิ์หายทันที          (status, code, requestId,
  สำเร็จ → ส่งซ้ำ 1 ครั้ง                       แล้วส่ง error ต่อ               retryAfterMs)
  ถูกปฏิเสธ → logout ("เซสชันหมดอายุ")                                          │
  เน็ตหลุด → ไม่ logout ส่ง error ต่อ                                        retryPolicy ตัดสิน
```

---

## 4. ทำอะไรไปบ้าง รายสัปดาห์

แต่ละวันมี notes ใน [docs/notes/](notes/) บอกว่าโค้ดทำอะไร ผลการทดลองจริง และคำถามทบทวนตัวเอง ส่วนปัญหาที่เจอรายวันอยู่ใน [LESSONS.md](LESSONS.md)

### สัปดาห์ 0: ตั้งโปรเจกต์ + mock API

- Vite + React + TS strict
- MSW พร้อมข้อมูลตาม DOMAIN.md (seed 42)
- สวิตช์ latency/error ผ่าน localStorage
- ตัดสินใจ: MUI (ไม่ใช้ Ant Design เพราะตารางสำเร็จรูปทำงานแทนเยอะเกินจนไม่ได้ฝึก), TanStack Router (search params type-safe), oxlint

### สัปดาห์ 1: Server state ([week1-review](notes/week1-review.md))

| วัน  | เรื่อง                 | สิ่งที่ได้                                                                                                                  | notes                       |
| --- | -------------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | พื้นฐาน TanStack Query | query key factory · `staleTime`/`gcTime` (QueryLab สลับดูผลสด) · focus refetch                                           | [day1](notes/week1-day1.md) |
| 2   | Pagination + URL     | ตัวกรองอยู่ใน URL ตรวจด้วย Zod · `keepPreviousData` ตารางไม่ว่างระหว่างเปลี่ยนหน้า                                               | [day2](notes/week1-day2.md) |
| 3   | Race condition       | Race Lab เทียบ 3 วิธี: `useEffect` (บั๊ก) / AbortController / `useQuery` ที่ key มีคำค้น · debounce · state ของช่องค้นหาอยู่ในตัวเอง | [day3](notes/week1-day3.md) |
| 4   | Error + retry        | retry เฉพาะ error ชั่วคราว สูงสุด 2 ครั้ง · 429 ทำตาม `Retry-After` · `QueryBoundary`: มีข้อมูลเก่าอยู่แล้วให้แสดงข้อมูลเก่า + แถบเตือน  | [day4](notes/week1-day4.md) |
| 5   | Optimistic update    | rollback ทีละแถว (ไม่ restore snapshot ทั้ง list) · `invalidateAfterLastWrite` · bulk ไม่ optimistic                        | [day5](notes/week1-day5.md) |

### สัปดาห์ 2: ตาราง ฟอร์ม state

| วัน  | เรื่อง                | สิ่งที่ได้                                                                                                                                                   | notes                       |
| --- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | TanStack Table      | เรียง/กรอง/แบ่งหน้าที่เซิร์ฟเวอร์ (`manual*`) · ตารางอ่าน state จาก URL (controlled)                                                                             | [day1](notes/week2-day1.md) |
| 2   | ฟีเจอร์ตาราง          | ซ่อน/ปรับความกว้างคอลัมน์, density, เลือกแถว · **jsdom ผ่านหมด แต่ในเบราว์เซอร์ตารางกว้างผิด** (jsdom ไม่คำนวณ layout)                                               | [day2](notes/week2-day2.md) |
| 3   | Virtualization      | Exceptions 50,000 แถว: node 500,122 → **451** · 37 → **60fps** · เรียงใหม่ 20.9 วินาที → **30–88ms** · ใช้ `<table>` จริง + แถวเว้นที่                           | [day3](notes/week2-day3.md) |
| 4   | ฟอร์ม                | ช่องตัวเลขเก็บเป็นข้อความให้ Zod แปลง · กฎข้ามฟิลด์ตรงกับเซิร์ฟเวอร์ 2,000 กรณี · 400 ลงใต้ช่อง · 409 แสดงตารางค่าที่ต่าง · กันออกจากหน้าเมื่อยังไม่บันทึก                          | [day4](notes/week2-day4.md) |
| 5   | Client state        | Zustand 2 store แยกตามอายุข้อมูล · store เก็บแค่ id · เขียน slice เดียวกันด้วย Redux Toolkit แล้วรัน test ชุดเดียวกัน 14 ข้อ ผ่านทั้งสองตัว                                | [day5](notes/week2-day5.md) |
| 6   | Accessibility ตาราง | `role="grid"` แบบ roving tabindex: จุดหยุด Tab 207 → **1** · flow อนุมัติ 10 แถว 86 → **22** Tab · `useGridNavigation` / `useFocusRescue` / `useReturnFocus` | [day6](notes/week2-day6.md) |

### สัปดาห์ 3: Performance กราฟ RBAC ([week3-review](notes/week3-review.md))

| วัน  | เรื่อง           | สิ่งที่ได้                                                                                                                                             | notes                       |
| --- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | React Profiler | เลือก 1 แถว: 5,961 → **495** component · 68.4 → **9.6ms** · ย้ายจุดที่อ่าน state ลงไปใกล้ที่ใช้ แล้วทำ `ProposalRow` เป็น `memo` · test นับ render กันไม่ให้กลับมา | [day1](notes/week3-day1.md) |
| 2   | Bundle         | `zod/mini` สำหรับ search params · drawer เป็น `React.lazy` + โหลดล่วงหน้าเมื่อชี้ · entry 180.0 → **170.5 kB** · size-limit ต่อหน้า                         | [day2](notes/week3-day2.md) |
| 3   | กราฟ           | 2 กราฟแทน 2 แกน Y · null ≠ 0 · รายสัปดาห์ใช้ค่าเฉลี่ยต่อวันที่มีข้อมูล · คำนวณวันที่ด้วย UTC · ตรวจสีกับคนตาบอดสี                                                     | [day3](notes/week3-day3.md) |
| 4   | Auth + RBAC    | `can(role, action)` · `GuardedButton` (`aria-disabled` + เหตุผล) · route guard 2 ชั้น · `safeRedirect` · API ตรวจสิทธิ์ก่อนหาข้อมูล                        | [day4](notes/week3-day4.md) |
| 5   | Token refresh  | refresh เมื่อได้ 401 แบบ single-flight + generation counter · refresh ถูกปฏิเสธ = logout · เน็ตหลุด = ไม่ logout                                          | [day5](notes/week3-day5.md) |

### สัปดาห์ 4: Testing, debugging, design system, CI/CD

| วัน  | เรื่อง          | สิ่งที่ได้                                                                                                                                           | notes                       |
| --- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| 1   | Integration   | `approveFlow.test.tsx` เดินทั้งเส้นแบบผู้ใช้ ไม่ import อะไรจากแอปเลย · ต้องทำให้รายการที่โหลดใหม่มาช้า ไม่อย่างนั้น test ผ่านแม้ลบ rollback ทิ้ง                     | [day1](notes/week4-day1.md) |
| 2   | E2E + a11y    | Playwright กับ production build + MSW ใน service worker · axe ทุกหน้า · visual test ของ dashboard (`threshold 0.05`, `maxDiffPixels 100` จากการวัด) | [day2](notes/week4-day2.md) |
| 3   | Debugging     | แล็บ bug 3 ตัวเป็น patch ให้หาเองจากอาการ (เฉลยซ่อนไว้ · **เป็นงานของคุณ**)                                                                             | [day3](notes/week4-day3.md) |
| 4   | Design system | component กลาง + Storybook 11 (21 story) · ใช้ `tone` แทนชื่อสี · theme ตัวเดียวทั้งแอปและ Storybook                                                    | [day4](notes/week4-day4.md) |
| 5   | CI/CD         | 6 job รันทุก push ทุก branch · Netlify preview (รอ secrets ของเจ้าของ repo) · เจอว่า install พังตั้งแต่วัน 4 (`ERR_PNPM_IGNORED_BUILDS`)                  | [day5](notes/week4-day5.md) |
| 6   | ปิดโปรเจกต์     | INTERVIEW คำตอบตัวอย่าง 26 ข้อ · README Architecture · GIF เดโม (`pnpm demo:gif`)                                                                  | [day6](notes/week4-day6.md) |

### งานติดตามหลังปิดโปรเจกต์ A1–A4 (2026-12-23 · [week4-followup.md](notes/week4-followup.md))

| งาน       | ปัญหา                                         | ผล                                                                                                                                                        |
| --------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1        | CI ข้าม visual test เพราะไม่มีภาพต้นแบบของ Linux | E2E บน CI รันใน image ของ Playwright · ภาพที่สร้างใน image ต่างจากเครื่องของ GitHub 22,128 pixel (font) · image เดียวกันจึงได้ภาพตรงกัน · run 51236974796 "17 passed" |
| A2        | unit ล้ม 1 รอบบน CI แล้วไม่ล้มอีก                 | **ยังไม่รู้สาเหตุ** · ตัดสมมติฐาน "เครื่องช้า" ทิ้ง (ช้ากว่า CI 2.5 เท่าก็ยังผ่าน) · reporter ไม่สร้าง annotation ให้ error อย่าง worker ตาย จึงเพิ่มให้ท้าย log ขึ้นเป็น annotation    |
| A3        | e2e ค้างทั้งชุดแล้วหายเอง                         | **ยังไม่รู้สาเหตุ** · ทำซ้ำ 8 รอบ (136 test) ไม่เกิด · เพิ่มหลักฐาน `mswStarted` แยกสองอาการได้แล้ว · ไม่เพิ่ม retry                                                      |
| A4 ส่วนที่ 1 | ข้อมูลใหม่มาถึงแล้ว render หนัก                    | เซลล์ข้อมูลเป็น `<td>` ธรรมดา style อยู่ที่ตารางครั้งเดียว · component 6,100 → **4,150** (−32%) · ภาพต่าง 0 pixel                                                     |
| A4 ส่วนที่ 2 | ได้ 403 แล้วหน้าจอไม่ตรงกับสิทธิ์ใหม่                 | `apiFetch` โหลดผู้ใช้ใหม่จาก `/api/me` ก่อนส่ง error ต่อ · mock เก็บบทบาทที่เซิร์ฟเวอร์ (`mock.roleChanges`) · test ใหม่ 8 ตัว                                           |

---

## 5. แต่ละส่วนทำงานอย่างไร

### 5.1 Server state (TanStack Query)

ไฟล์: [queryClient.ts](../src/api/queryClient.ts) · [queryKeys.ts](../src/api/queryKeys.ts) · [proposals.ts](../src/api/proposals.ts)

- **Query key factory:** key เรียงจากกว้างไปแคบ (`['proposals']` → `['proposals','list',filters]` → `['proposals','detail',id]`) จึง invalidate ด้วย prefix ได้ (`['proposals']` = ทุก list + ทุก detail)
- **ตัวกรองต้องอยู่ใน key:** ทำให้ race condition หายไปเอง ผลของคำเก่าลงที่ key ของคำเก่า ส่วนจอแสดง key ของคำปัจจุบันเสมอ
- **`staleTime` เลือกตามความเร็วที่ข้อมูลเปลี่ยน และราคาของการโหลด:**
  - proposals = 0 (หลายคนอนุมัติพร้อมกัน)
  - exceptions = 5 นาที (โหลดทีละ 13.2 MB · มีปุ่มโหลดใหม่ + "ข้อมูลเมื่อ hh:mm")
  - สาขา = `'static'`
- **`gcTime`** คือเวลาที่ query ซึ่งไม่มีใครใช้แล้วยังอยู่ใน cache ไม่เกี่ยวกับความสด
- **`signal`** ส่งต่อให้ fetch เพื่อยกเลิก request ที่ไม่มีใครรอแล้ว

### 5.2 Retry และ error ([retryPolicy.ts](../src/api/retryPolicy.ts))

**retry เมื่อไร**

- retry เฉพาะ error ชั่วคราว: เน็ตหลุด, 5xx, 408, 429
- ไม่ retry 400/401/403/404/409 เพราะส่งซ้ำก็ได้คำตอบเดิม
- สูงสุด 2 ครั้ง (รวม 3 request) · backoff เพิ่มเป็นสองเท่า + jitter
- 429 รอตาม `Retry-After` · ถ้าต้องรอเกิน 30 วินาที ไม่รอ แสดง error ให้ผู้ใช้ตัดสินใจเอง
- **mutation ไม่ retry เอง** เพราะ POST ซ้ำอาจอนุมัติซ้ำ ถ้าจะ retry ต้องมี idempotency key
  - ข้อยกเว้นเดียว: 401 ส่งซ้ำได้หลัง refresh เพราะเซิร์ฟเวอร์ยังไม่ได้ทำอะไร

**แสดง error อย่างไร**

- ถ้ามีข้อมูลเก่าอยู่แล้ว แสดงข้อมูลเก่า + แถบเตือนเล็กๆ ไม่แทนทั้งหน้าด้วย error ([QueryBoundary.tsx](../src/components/QueryBoundary.tsx))
- ข้อความ error ทุกอันมีรหัสอ้างอิง (`x-request-id`) ใช้หา log ของเซิร์ฟเวอร์ ([describeError.ts](../src/components/describeError.ts))
- 403 ไม่มีปุ่มลองใหม่ เพราะลองกี่ทีก็ได้ผลเดิม

### 5.3 URL state ([search.ts](../src/features/proposals/search.ts))

- search params ตรวจด้วย `zod/mini`
  - ค่าผิดได้ค่าเริ่มต้นแทน (`?page=abc` หน้าไม่พัง)
  - router ให้ type ที่ถูกต้อง
- ตารางไม่ถือ state ของการเรียง/หน้า/ตัวกรองเอง อ่านจาก URL ทั้งหมด จึงมี state ชุดเดียว ไม่ต้อง sync สองที่
- **ราคาที่ต้องจ่าย:** ทุกการเปลี่ยนคือ navigation ถ้าหน้าอ่าน URL เองทั้งหน้า จะ render ~6,000 component ทุกครั้ง แก้โดยย้ายจุดที่อ่าน URL ลงไปใกล้ที่ใช้ เหลือ 512
- **ของที่ไม่ควรอยู่ใน URL:** แถวที่เลือก, drawer (ไม่ควรแชร์ต่อ)

### 5.4 ตารางใหญ่: server หรือ client

ใช้คำถามเดียวตัดสิน: **ข้อมูลทั้งหมดอยู่ในเครื่องแล้วหรือยัง**

|             | Proposals (server)       | Exceptions (client)            |
| ----------- | ------------------------ | ------------------------------ |
| ข้อมูล        | 20,000 · เปลี่ยนบ่อย        | 50,000 · โหลดครั้งเดียว           |
| เรียงได้      | เฉพาะคอลัมน์ที่เซิร์ฟเวอร์รองรับ | ทุกคอลัมน์ · ความรุนแรงเรียงตามอันดับ |
| เปลี่ยนตัวกรอง | request ใหม่              | ไม่มี request                    |
| ความสด      | ใหม่เสมอ                  | เก่าได้ 5 นาที                    |

**กับดัก:** ค่าเริ่มต้นของ TanStack Table ค้นทุกคอลัมน์ที่เป็น string รวม ID และวันที่ ISO พิมพ์ "2026" แล้วเจอทุกแถว จึงจำกัดการค้นหาเฉพาะ SKU และรายละเอียด

### 5.5 Virtualization ([ExceptionTable.tsx](../src/features/exceptions/ExceptionTable.tsx))

- **วาดเฉพาะแถวที่เห็น:** `useVirtualizer` + overscan
- **ยังเป็น `<table>` จริง:** ใช้แถวว่างด้านบน/ล่างดันตำแหน่ง (ไม่ใช่ทุกแถว `position: absolute`) semantics ของตารางจึงยังอยู่ให้ screen reader
- **บอก screen reader ว่ามีทั้งหมดกี่แถว:** `aria-rowcount` / `aria-rowindex`
- **ความสูงแถวตายตัว** ตาม density
- **กล่องที่เลื่อนต้อง focus ได้** (`tabIndex=0`)
- **ราคา:**
  - Ctrl+F หาแถวที่ยังไม่ได้วาดไม่เจอ จึงต้องมีช่องค้นหาเอง
  - ถ้า 100,000 แถวขึ้นไป ให้ย้ายการเรียง/กรองไป Web Worker หรือเซิร์ฟเวอร์
- **บั๊กที่เจอ:** ได้ 0 แถว เพราะ virtualizer อยู่คนละ component กับกล่องที่เลื่อน (ลำดับการผูก ref) และ router เขียนตำแหน่ง scroll เดิมทับ ทั้งสองอย่างไม่ได้อยู่ในโค้ด virtualization เลย

### 5.6 ฟอร์ม + 409 ([parameterSchema.ts](../src/features/parameters/parameterSchema.ts) · [ParameterForm.tsx](../src/features/parameters/ParameterForm.tsx))

**การตรวจค่า**

- กฎ `min ≤ จุดสั่งซื้อ ≤ max` อยู่ใน `superRefine`
- error ลงช่องเดียวกับที่เซิร์ฟเวอร์ใส่
- test เทียบกับ `validateParameter` ของเซิร์ฟเวอร์ 2,000 กรณี ตรงกันทุกกรณี
- `mode: 'onTouched'` ไม่เตือนระหว่างพิมพ์ครั้งแรก
- `deps` ทำให้แก้ช่องหนึ่งแล้วช่องที่เกี่ยวข้องถูกตรวจใหม่
- ช่องตัวเลขเก็บเป็นข้อความ เพราะ `type="number"` คืน `''` เมื่อพิมพ์ผิด และหมุนล้อเมาส์แล้วค่าเปลี่ยน

**error จากเซิร์ฟเวอร์**

| ได้             | แสดงอย่างไร                                |
| -------------- | ----------------------------------------- |
| 400 + `fields` | ใต้ช่องนั้น เรียงตามลำดับบนจอ และ focus ช่องบนสุด |
| 409            | ข้อ 12 ในข้อ 7                              |
| 500 / เน็ตหลุด   | ข้อความพร้อมรหัสอ้างอิง                        |

**409 (มีคนบันทึกก่อน)**

- โหลดค่าล่าสุด แล้วแสดงตารางเฉพาะช่องที่ต่าง (`ConflictPanel`)
- ให้ผู้ใช้เลือก "ใช้ค่าในระบบ" หรือ "เก็บค่าของฉันแล้วบันทึกทับ"
- ฟอร์มจำ `base` (version ตอนเริ่มแก้) แยกจาก `latest` (ค่าล่าสุด)
- `key` ของฟอร์มเป็น `sku|สาขา` **ไม่มี version** ถ้าใส่ version: 409 → refetch → version ใหม่ → ฟอร์ม mount ใหม่ → ที่พิมพ์หาย

**ออกจากหน้าเมื่อยังไม่บันทึก:** `useBlocker` กันทั้งการเปลี่ยนหน้าในแอปและการปิดแท็บ

### 5.7 Client state ([proposalWorkspace.ts](../src/features/proposals/proposalWorkspace.ts) · [tablePrefs.ts](../src/stores/tablePrefs.ts))

- **2 store แยกตามอายุของข้อมูล:**
  - `tablePrefs` อยู่ข้าม refresh
  - `proposalWorkspace` อยู่จนเปลี่ยนผู้ใช้ และล้างเมื่อเปลี่ยนตัวกรอง
- **store เก็บแค่ id:** ถ้า copy ตัว proposal เข้า store แล้วกดอนุมัติ drawer จะแสดงสถานะเก่า เพราะ mutation แก้ cache ของ Query ไม่ได้แก้ store
- **ทำไม Zustand:**
  - gzip 2.1 kB (Redux Toolkit 21 kB)
  - ไม่ต้องมี Provider
  - มี selector
  - ส่ง updater ของ TanStack Table ต่อได้ตรงๆ
- **กับดักที่เจอจริง:** selector คืน object ใหม่ทุกครั้ง → Zustand v5 วนไม่จบ ส่วน react-redux render ทุก dispatch ([selectorPitfalls.test.tsx](../src/labs/selectorPitfalls.test.tsx))

### 5.8 Accessibility ของตาราง ([useGridNavigation.ts](../src/hooks/useGridNavigation.ts) · [useFocusRescue.ts](../src/hooks/useFocusRescue.ts))

- **roving tabindex:** ทั้งตารางเป็นจุดหยุด Tab จุดเดียว
  - ข้างในใช้ลูกศร / Home / End
  - เซลล์ที่มีหลายปุ่ม: Enter เข้า, ←→ เลือกปุ่ม, Escape ออก
- **focus ห้ามหาย:** เมื่อปุ่มที่ถือ focus หายไปหรือถูก disabled, focus จะหล่นไปที่ `<body>` (เจอ 4 ทาง) `useFocusRescue` ย้ายไปที่ใกล้ที่สุด
- **ปิด drawer/dialog แล้ว focus กลับที่เดิม** (`useReturnFocus`)
- **E2E ตรวจว่า focus ring มองเห็นจริง** เพราะ `.focus()` ใน test ไม่ทำให้ `:focus-visible` ทำงานเหมือนการกด Tab

### 5.9 Performance: render ([ProposalTable.tsx](../src/features/proposals/ProposalTable.tsx) · [ProposalsPage.renders.test.tsx](../src/features/proposals/ProposalsPage.renders.test.tsx))

**วิธีทำ: วัดก่อนเดา**

- ใช้ production build ที่เปิด Profiler ([profile-capture.js](notes/scripts/profile-capture.js))
- รายงานจำนวน component คู่กับเวลา เพราะเวลาแกว่ง 2–3 เท่าระหว่างวัน
- วัดก่อน/หลังสลับกันในช่วงเวลาเดียวกัน

**สาเหตุและการแก้**

- **สาเหตุ:** หน้าอ่าน URL และแถวที่เลือกเอง ทุกการเปลี่ยนจึง render ทั้งหน้า
- **ลำดับการแก้:**
  1. ย้าย state ลงไปใกล้ที่ใช้ (ลดได้ 4%)
  2. ทำ `ProposalRow` เป็น `memo` (ลดได้ 92%) ซึ่งได้ผลเพราะขั้นแรกทำให้ทุก prop ของแถวคงที่
- **`useMemo` มีตัวเดียว** (`actions` ที่ส่งถึงทุกแถว) · `useCallback` ไม่มีเลย เพราะผู้รับไม่ได้เป็น memo
- **กันไม่ให้กลับมา:** test นับ render · mutation test ยืนยันว่าเอา `memo` ออกแล้ว test ล้ม 3 ตัว
- **React Compiler ยังไม่เปิด:** มันไม่ได้ย้าย state ให้ และข้าม component ที่ใช้ `useVirtualizer`

### 5.10 Bundle ([.size-limit.js](../.size-limit.js))

- **ดูก่อน:** treemap (`pnpm analyze`) + นับขนาดต่อหน้า · route แยก chunk อยู่แล้ว (`autoCodeSplitting`)
- **ที่ลดได้:**
  - zod ตัวเต็มอยู่ใน chunk ที่ทุกหน้าโหลด → `zod/mini` (−9.5 kB gzip)
  - drawer → `React.lazy` + โหลดล่วงหน้าเมื่อชี้/focus (−2.6 kB)
- **ไม่ลดของที่ต้องใช้:** Recharts (~130 kB gzip) อยู่เฉพาะ `/dashboard`
- **กันไม่ให้กลับมา:**
  - size-limit ต่อหน้าล้มใน CI
  - ขยับเกณฑ์ได้ แต่ต้องอยู่ใน commit เดียวกับเหตุผล
  - rolldown แบ่ง chunk ทีละ module ไม่ใช่ทีละ export จึงแยก `deniedReason.ts` ออกจาก `permissions.ts` (ตอนรวมไฟล์เดียว `/proposals` เกินเกณฑ์ 113 B)

### 5.11 กราฟ ([chartData.ts](../src/features/dashboard/chartData.ts))

- **null ≠ 0:**
  - ยอดขายวันที่ไม่มีข้อมูล = ไม่รู้ → เส้นขาด
  - exception ประเภทที่ไม่มีใน response = นับแล้วได้ 0 → ต้องเติม 0 ให้ครบทุกประเภท
- **ไม่ทำ 2 แกน Y:** หน่วยและสเกลต่างกัน จึงทำเป็น 2 กราฟ · แกนเริ่มที่ 0 (test ตรวจตัวเลขบนแกนที่ Recharts วาดจริง)
- **การรวมรายสัปดาห์:**
  - ยอดขาย = เฉลี่ยต่อวันที่มีข้อมูล (ผลรวมทำให้สัปดาห์ที่ขาดบางวันดูตก และราว 30% ของสัปดาห์ขาดอย่างน้อย 1 วัน)
  - สต๊อกคงเหลือ = ค่าของวันสุดท้าย
- **เขตเวลา:** `'YYYY-MM-DD'` คือวันในปฏิทิน คำนวณและแสดงด้วย UTC · test รันด้วย TZ อเมริกาเพื่อจับเรื่องนี้
- **สี:** ตรวจด้วยสคริปต์ว่าคนตาบอดสีแยกได้ · ส้มได้ contrast 2.88:1 จึงต้องมี legend + ป้ายปลายเส้น + ตารางข้อมูล

### 5.12 Auth, RBAC, token ([client.ts](../src/api/client.ts) · [permissions.ts](../src/domain/permissions.ts) · [deniedReason.ts](../src/domain/deniedReason.ts) · [_authenticated.tsx](../src/routes/_authenticated.tsx))

**RBAC**

- frontend ทำได้แค่ UX การบังคับสิทธิ์จริงอยู่ที่ API (E2E ของ viewer ยิง API ตรงแล้วได้ 403)
- ตารางสิทธิ์ชุดเดียวใช้ทั้งแอปและ mock · test ของ mock เทียบทุกบทบาท × ทุก endpoint ([rbac.test.ts](../src/mocks/rbac.test.ts))
- ถามสิทธิ์เป็น action ไม่ถามชื่อบทบาท เพิ่มบทบาทใหม่จึงแก้ที่เดียว
- เหตุผลที่ทำไม่ได้คำนวณจากตารางสิทธิ์ ไม่เขียนมือ เช่น "อนุมัติได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer"
- `aria-disabled` ไม่ใช่ `disabled` เพราะ `disabled` หลุดจากลำดับ Tab ผู้ใช้คีย์บอร์ดไม่รู้ว่ามีปุ่ม · ไม่ใช้ tooltip เพราะจอสัมผัสไม่มี hover

**route guard และ redirect**

- guard 2 ชั้น: `beforeLoad` + ตรวจตอน render (session หมดกลางหน้า)
- `safeRedirect` ยอมเฉพาะ path ในแอป กัน open redirect
- API ตรวจสิทธิ์**ก่อน**หาข้อมูล: ไม่มีสิทธิ์ได้ 403 แม้ id ไม่มีอยู่จริง กันการเดาว่า id ไหนมีอยู่

**token**

- อยู่ใน memory เท่านั้น
- refresh เมื่อได้ 401 ไม่ใช้ timer เพราะ laptop พับแล้ว timer หยุด และนาฬิกาไม่ตรงกับเซิร์ฟเวอร์
- **single-flight:** request แรกเริ่ม refresh ตัวอื่นรอ promise เดียวกัน ตัวที่ได้ 401 ช้ากว่าดู generation counter ถ้า token เปลี่ยนแล้วส่งซ้ำเลย
- **refresh ล้ม:** ถูกปฏิเสธ = logout · เน็ตหลุด = ไม่ logout
- **ส่งซ้ำได้เฉพาะ session เดิม:** ถ้า logout แล้ว login คนอื่นระหว่างรอ ห้ามส่งคำสั่งของคนก่อน

**403 ระหว่างใช้งาน (A4)**

- `apiFetch` โหลดผู้ใช้ใหม่จาก `/api/me` ก่อนส่ง error ต่อ ปุ่มที่ไม่มีสิทธิ์แล้วจึงหายพร้อมกับที่ข้อความขึ้น
- บทบาทอยู่ที่เซิร์ฟเวอร์ ไม่ได้อยู่ใน token (token เป็น `mock.<account>.<exp>`)

### 5.13 Testing ([README หัวข้อ test](../README.md#test-แต่ละชั้นพิสูจน์อะไร))

| ชั้น                 | เครื่องมือ                                   | จำนวน (2026-12-25) | พิสูจน์อะไร                                                         |
| ------------------ | ----------------------------------------- | ------------------ | ---------------------------------------------------------------- |
| unit + integration | Vitest + Testing Library + MSW (jsdom)    | 467 test · 46 ไฟล์  | กฎธุรกิจ, schema, retry · ทั้งหน้าผ่าน router + Query จริง คุมแค่เซิร์ฟเวอร์ |
| story              | Storybook portable stories ใน Vitest      | (รวมในข้างบน)       | ทุก story render ได้ + axe (ไม่รวมสี)                                |
| E2E                | Playwright + production build + MSW ใน SW | 17 test · 4 ไฟล์    | flow ละบทบาท · axe รวมสี · ภาพ dashboard · focus ring จริง         |

**test ที่ไม่เปราะ**

- ใช้ `getByRole` + ชื่อที่อ่านออกเสียง
- helper หาเซลล์จากหัวคอลัมน์ ไม่ใช่ตำแหน่ง ([test/utils.tsx](../src/test/utils.tsx))
- MSW ที่ชั้น network แทนการ mock module
- รอเงื่อนไข (`findBy`, `expect.poll`) ไม่ใช้ `sleep`

**Mutation testing (ทำทุกวัน):** แก้โค้ดทีละจุดให้ผิด แล้วดูว่า test ล้มไหม ตัวอย่างที่เจอว่า test ผ่านทั้งที่โค้ดผิด:

- `toMatchObject` ให้ `selection: {}` ผ่านทุกค่า → ใช้ `toEqual`
- test rollback ผ่านแม้ลบ rollback ทิ้ง ถ้ารายการที่โหลดใหม่มาเร็ว
- ลบ `when` ออกจาก `superRefine` แล้ว test ฟอร์ม 27 ตัวยังผ่าน
- visual test ผ่านแม้เปลี่ยนสีกราฟทั้งเส้น เพราะใช้ `threshold` ค่าเริ่มต้น 0.2
- A4: ไม่โหลดผู้ใช้ใหม่ → 5 test ล้ม · ใส่บทบาทใน token → 1 ล้ม · ไม่มี generation check → 1 ล้ม

**ล้มแบบสุ่ม:** เพิ่มหลักฐานที่เห็นตอนล้ม ไม่เพิ่ม retry/timeout · ตัวอย่างที่แก้ได้: axe วัดสีกลาง CSS transition จึงรอ transition จบก่อนตรวจ

### 5.14 E2E, a11y และ visual ([playwright.config.ts](../playwright.config.ts) · [e2e/](../e2e/))

- ทดสอบของที่จะ deploy จริง: production build + MSW ใน service worker
- ไม่ตั้ง retry ใน config เพื่อไม่ซ่อน test ที่ล้มแบบสุ่ม
- axe ใน Chrome จริงทุกหน้าและทุก story · story เจอปัญหาที่หน้าจริงยังไม่แสดง เช่น ชิป `info` contrast 3.86:1
- **visual test เฉพาะ dashboard** (กราฟ SVG ตรวจด้วย role ไม่ได้):
  - `threshold` 0.2 มองฟ้า `#257de0` กับเขียว `#00b894` เป็นสีเดียวกัน → ตั้งเป็น 0.05
  - `maxDiffPixelRatio` 0.2% ไม่เห็นเมนูทั้งแถบเปลี่ยนตัวพิมพ์ → วัดสัญญาณรบกวนได้ 0 pixel 5 รอบ → ตั้ง `maxDiffPixels: 100`
- ภาพต้นแบบแยกตาม OS · CI ไม่สร้างภาพเอง (สร้างเองก็ผ่านทุกครั้งโดยไม่ได้เทียบอะไร)

### 5.15 Design system ([theme.ts](../src/theme.ts) · [src/components/](../src/components/))

- component กลางชิ้นเล็ก: `DataTable` (ตารางอ่านอย่างเดียว), `FilterBar`, `StatusChip`, `EmptyState`, `ErrorState`, `GuardedButton`
- **ไม่ทำตารางตัวเดียวครอบทุกหน้า** เพราะตาราง Proposals/Exceptions มีพฤติกรรมเฉพาะ รวมกันจะได้ props หลายสิบตัว จึงประกอบจากชิ้นกลางแทน
- **`tone` แทนชื่อสี** (`tone="pending"` ไม่ใช่ `color="warning"`) เปลี่ยนสีทั้งแอปได้ที่เดียว
- ตรวจ contrast ตอนกำหนด token: `warning` → `#b45309`, `info` → `#036ba8`
- ทุก component มี story ครบ loading / empty / error / success และ story เป็น test ด้วย

### 5.16 CI/CD ([ci.yml](../.github/workflows/ci.yml))

```
lint ─┐                 ┌─ unit ─────────┬─ e2e (ใน image ของ Playwright)
      ├─(ผ่านทั้งคู่)──────┤                └─ preview (PR · Netlify · ข้ามเมื่อไม่มี secrets)
typecheck ┘             └─ build + size-limit
```

- **ถูกและเร็วก่อน แพงทีหลัง** แยก job ให้รู้ทันทีว่าล้มด่านไหน
- **รันทุก push ทุก branch:** เดิมรันแค่ PR/main ทำให้ install พังมาตั้งแต่วัน 4 โดยไม่มีใครรู้
- อื่นๆ:
  - concurrency ยกเลิกรอบเก่า
  - `permissions: contents: read`
  - secrets เฉพาะ job ที่ใช้
  - composite action สำหรับ setup ที่ซ้ำกัน
  - unit ที่ล้มขึ้นเป็น annotation ใน PR

### 5.17 แล็บ debugging ([debugging/README.md](debugging/README.md))

- bug 3 ตัวเป็น patch ใส่ด้วย `git apply` ถอดด้วย `git apply -R`
- เอกสารบอกแค่อาการแบบที่ผู้ใช้แจ้ง
- เครื่องมือที่ใช้: Network, Console, React Query Devtools, React DevTools, lint/typecheck
- **ยังเป็นงานของคุณ:** เกณฑ์ผ่านคือ "อธิบายได้ว่าใช้เครื่องมืออะไรหาเจอ" · ไฟล์นี้จึงไม่เฉลย

---

## 6. ตัวเลขที่ควรจำ

| เรื่อง                                      | ก่อน              | หลัง                                   | ที่มา                                      |
| ----------------------------------------- | ---------------- | ------------------------------------- | ---------------------------------------- |
| เลือก 1 แถว: component                     | 5,961            | **495**                               | [w3d1](notes/week3-day1.md)              |
| เลือก 1 แถว: เวลา (ค่ากลาง)                 | 68.4ms           | **9.6ms**                             | [w3d1](notes/week3-day1.md)              |
| URL เปลี่ยน: component                      | 5,977            | **512**                               | [w3d1](notes/week3-day1.md)              |
| ข้อมูลใหม่มาถึง: component                    | 6,075–6,123      | **4,121–4,173**                       | [followup ข้อ 9](notes/week4-followup.md) |
| ข้อมูลใหม่มาถึง: เวลา                         | 19.0–19.2ms      | **14.2–15.8ms**                       | [followup ข้อ 9](notes/week4-followup.md) |
| เปลี่ยน density: component                  | 2,254            | **304**                               | [followup ข้อ 9](notes/week4-followup.md) |
| Exceptions: node ทั้งหน้า                    | 500,122          | **451**                               | [w2d3](notes/week2-day3.md)              |
| Exceptions: fps ตอนเลื่อน                   | 37.4             | **60.0–60.4**                         | [w2d3](notes/week2-day3.md)              |
| Exceptions: เปลี่ยนการเรียง                  | 20.9 วินาที        | **30–88ms**                           | [w2d3](notes/week2-day3.md)              |
| entry bundle                              | 180.0 kB         | **170.5 kB** (ตอนนี้ 172.23 · เกณฑ์ 173) | [w3d2](notes/week3-day2.md)              |
| จุดหยุด Tab ต่อหน้า                           | 207              | **1**                                 | [w2d6](notes/week2-day6.md)              |
| Tab ใน flow อนุมัติ 10 แถว                   | 86               | **22**                                | [w2d6](notes/week2-day6.md)              |
| ฟอร์มเทียบกฎของเซิร์ฟเวอร์                     | –                | 2,000 กรณี ตรงทุกกรณี                    | [w2d4](notes/week2-day4.md)              |
| ภาพ Linux (font ของเครื่อง GitHub กับ image) | 22,128 pixel ต่าง | image เดียวกัน = 0                      | [followup ข้อ 8](notes/week4-followup.md) |

ขนาด JS ทุกหน้าอยู่ใน [README หัวข้อ Performance](../README.md#performance)

**วิธีพูดตัวเลขให้น่าเชื่อ:**

- บอกเงื่อนไข: production build, ค่ากลาง 3 รอบ, วัดสลับกัน
- บอกว่าจำนวน component ไม่แกว่ง แต่เวลาแกว่ง
- **ข้อที่ต้องซื่อตรง:** README เคยบันทึกว่าตอนข้อมูลใหม่มาถึงใช้ ~80ms แต่วันที่ทำ A4 โค้ดเดิมวัดได้ ~19ms ยังไม่ได้หาสาเหตุ จึงเล่าเป็นจำนวน component (−32%) ไม่เล่าเป็นเวลา

---

## 7. คำตอบสั้น 26 ข้อ

แต่ละข้อย่อเหลือ 2–3 บรรทัด ไว้ทวนก่อนเข้าห้อง คำตอบเต็มพร้อมลิงก์โค้ดอยู่ใน [INTERVIEW.md](INTERVIEW.md) ลองตอบออกเสียงเองก่อนอ่าน

**โครงคำตอบทุกข้อ:** หลักการ → ตัวอย่างจาก repo ที่มีตัวเลข → ข้อแลกเปลี่ยน

### Server state

1. **server กับ client state:**
   - server state = สำเนาของข้อมูลที่คนอื่นเป็นเจ้าของ (เก่าได้ ต้อง cache/dedupe/refetch/retry)
   - client state = ของ UI ล้วน
   - เก็บใน Redux เองต้องเขียนเรื่องพวกนี้ซ้ำทุก endpoint
   - repo นี้: Query + URL + Zustand 2 store (เก็บแค่ id) + `useState`
2. **`staleTime` กับ `gcTime`:**
   - `staleTime` = สดนานแค่ไหน (ไม่ refetch เอง)
   - `gcTime` = query ที่ไม่มีใครใช้อยู่ใน cache นานแค่ไหน
   - proposals 0 · exceptions 5 นาที (13.2 MB) · สาขา `'static'`
3. **ผลของคำค้นเก่าทับผลใหม่:**
   - ต้นเหตุคือใส่ผลลง "ช่องเดียว"
   - ใส่คำค้นไว้ใน query key ผลของแต่ละคำจะลงที่ของมันเอง
   - `signal` ยกเลิก request ที่ไม่มีใครรอแล้ว
   - debounce ลดจำนวน request แต่ไม่ได้แก้ race
   - Race Lab เทียบ 3 วิธีให้ดู
4. **Optimistic update:**
   - ลำดับ: ยกเลิก refetch → จำค่าเดิม → เปลี่ยน cache ทุกที่ → ล้มแล้วย้อน**เฉพาะแถวนั้น** → invalidate เมื่อเป็นคำสั่งสุดท้าย
   - ไม่ใช้กับ bulk เพราะสำเร็จบางส่วนเป็นเรื่องปกติ
5. **retry ทุก error ได้ไหม:**
   - ไม่ได้ · retry เฉพาะ เน็ตหลุด/5xx/408/429 สูงสุด 2 ครั้ง + `Retry-After`
   - mutation ไม่ retry (POST ซ้ำ = อนุมัติซ้ำ) ถ้าจะทำต้องมี idempotency key
6. **ฟิลเตอร์ใน URL:**
   - แชร์ลิงก์ได้ · back/forward · reload ไม่หาย · login ใหม่แล้วกลับที่เดิม
   - URL เป็นข้อมูลจากผู้ใช้ ต้องตรวจด้วย Zod
   - ราคา: ทุกการเปลี่ยนคือ navigation (~6,000 → 512 component หลังย้ายจุดที่อ่าน)

### ตาราง ฟอร์ม state

7. **100,000 แถว:**
   - ถามก่อนว่าผู้ใช้ต้องการอะไร ค่าเริ่มต้นคือแบ่งหน้าที่เซิร์ฟเวอร์
   - ถ้าต้องอยู่ในเครื่องจริง ใช้ virtualization ด้วย `<table>` จริง + `aria-rowcount`
   - ผล: 500,122 → 451 node · 37 → 60fps
   - ราคา: Ctrl+F ใช้ไม่ได้ ใหญ่กว่านี้ใช้ Worker
8. **sort/filter ฝั่งไหน:**
   - ตัดสินด้วย "ข้อมูลทั้งหมดอยู่ในเครื่องแล้วหรือยัง"
   - Proposals 20,000 ทำที่เซิร์ฟเวอร์ · Exceptions 50,000 ทำในเครื่อง
   - กับดัก: global filter ค้นวันที่ ISO ด้วย
9. **validation ข้ามฟิลด์ + error จากเซิร์ฟเวอร์:**
   - `superRefine` ลงช่องเดียวกับเซิร์ฟเวอร์ (2,000 กรณี) · `onTouched` + `deps`
   - 400 ลงใต้ช่องแล้ว focus ช่องบนสุด
   - ช่องตัวเลขเก็บเป็นข้อความ
10. **Zustand / RTK / Context:**
    - ถามก่อนว่าเป็น client state จริงไหม
    - Context ไม่มี selector · Zustand 2.1 kB มี selector · RTK 21 kB มี action ที่มีชื่อ ดูย้อนหลังใน DevTools ได้
    - เขียนทั้งสองแบบแล้วรัน test ชุดเดียวกัน
11. **ตารางกับคีย์บอร์ด:**
    - `role="grid"` แบบ roving tabindex: 207 → 1 จุดหยุด
    - focus rescue เมื่อปุ่มหาย
    - flow อนุมัติ 86 → 22 Tab
    - E2E ตรวจ focus ring จริง
12. **409 ตอนบันทึก:**
    - ห้ามบันทึกทับเงียบๆ และห้ามล้างที่ผู้ใช้พิมพ์
    - แสดงตารางเฉพาะช่องที่ต่าง แล้วให้เลือก
    - `base` แยกจาก `latest` · `key` ของฟอร์มไม่มี version

### Performance กราฟ RBAC

13. **re-render เมื่อไร:**
    - 4 สาเหตุ: state ของตัวเอง, parent render (ลูกทุกตัวถ้าไม่ `memo`), context, store ที่ subscribe
    - render ≠ แก้ DOM
14. **`useMemo` ทุกที่:**
    - มีประโยชน์เมื่อปลายทางเป็น memo / deps / งานที่แพงจริง
    - repo มี `useMemo` ตัวเดียว `useCallback` ไม่มีเลย
    - Compiler ไม่ได้ย้าย state ให้
15. **เรื่องเล่า Profiler:**
    - วัดก่อน แล้วหาสาเหตุ (หน้าอ่าน state เอง)
    - แก้ 2 ขั้น: 5,961 → 495 component · 68.4 → 9.6ms
    - ต่อด้วยเซลล์ `<td>` (−32%)
    - บอกตรงๆ ว่าเวลาแกว่ง
16. **bundle:**
    - ดู treemap ก่อน · `zod/mini` + lazy drawer: 180.0 → 170.5 kB
    - size-limit ต่อหน้าใน CI · เกินเกณฑ์ให้ย้ายโค้ดออก ไม่ใช่ขยับเกณฑ์
17. **กราฟ forecast:**
    - null ≠ 0 · 2 กราฟแทน 2 แกน · เฉลี่ยรายสัปดาห์ (ไม่ใช่ผลรวม)
    - UTC · สีที่ไม่พึ่งสีอย่างเดียว
18. **RBAC ฝั่ง frontend:**
    - ทำแค่ UX ส่วน API บังคับจริง
    - ถามเป็น action · `aria-disabled` + เหตุผล
    - guard 2 ชั้น · `safeRedirect`
    - 403 แล้วโหลดผู้ใช้ใหม่ · ตรวจสิทธิ์ก่อนหาข้อมูล
19. **refresh token ครั้งเดียว:**
    - single-flight promise + generation counter
    - ถูกปฏิเสธ = logout · เน็ตหลุด = ไม่ logout
    - ส่งซ้ำเฉพาะ session เดิม

### Testing CI/CD

20. **สัดส่วน test:**
    - แบ่งตามสิ่งที่แต่ละชั้นพิสูจน์ได้
    - unit = logic หลายกรณี · integration = ทั้งหน้าผ่าน MSW (ส่วนใหญ่) · E2E = layout/สี/focus/SW (17 test)
21. **test เปราะ:**
    - เปราะ = ล้มทั้งที่พฤติกรรมไม่เปลี่ยน แก้ด้วย role/หัวคอลัมน์/MSW/รอเงื่อนไข
    - ที่สำคัญกว่าคือ test ที่ผ่านทั้งที่โค้ดผิด จับด้วย mutation testing
22. **"กดอนุมัติแล้วไม่ขึ้น":**
    - ถามอาการ + ขอลิงก์ (ฟิลเตอร์อยู่ใน URL) → ทำซ้ำ (`mock.latency=slow`)
    - ไล่ Network → Query Devtools → React DevTools → `x-request-id`
    - สรุปว่าอยู่ชั้นไหน → เขียน test ที่ล้มก่อนแก้
23. **UI regression:**
    - test ตาม role + axe ทุกหน้า/story + visual เฉพาะ dashboard + Storybook
    - เกณฑ์ visual ตั้งจากการวัด (0.05 / 100 px)
    - `tone` ใน design system
24. **CI:**
    - lint+typecheck → unit+build/size → e2e → preview
    - รันทุก branch
    - ด่านที่ผ่านแบบไม่มีความหมายแย่กว่าไม่มีด่าน · ไม่ retry

### ออกแบบระบบ

25. **หน้าอนุมัติ 200 คน × 5,000 รายการต่อวัน:**
    - เริ่มจากตัวเลข (~25 รายการต่อคน แต่ไม่กระจายเท่ากัน)
    - โครง: FilterBar(URL) → ตาราง (server) → bulk → drawer
    - optimistic ทีละใบ · bulk ไม่ optimistic · 409 = "มีคนทำไปก่อน"
    - audit ที่เซิร์ฟเวอร์ · grid + คีย์ลัด · memo / virtualize
    - SSE หรือ polling แจ้ง "มี N รายการเปลี่ยน"
26. **design system 5 ทีม:**
    - token 3 ชั้น (ค่าดิบ → ความหมาย → component) · component จากของที่ซ้ำจริง
    - Storybook = เอกสาร + test
    - semver + codemod · ย้ายทีละหน้า + lint ห้ามใช้ของเก่า · มีเจ้าของชัด

---

## 8. เรื่องเล่าแบบ behavioral

ผู้สัมภาษณ์ระดับ senior มักถามว่า "เล่าเรื่องที่พลาด" ทุกเรื่องข้างล่างเกิดจริงใน repo นี้และมีบันทึกอยู่ ให้เล่าแบบ **สถานการณ์ → ทำอะไร → ผล → เปลี่ยนวิธีทำงานอย่างไร**

1. **CI ของ main แดง 8 วันโดยไม่มีใครเห็น** ([LESSONS 2026-12-23](LESSONS.md))
   - merge PR #1 แล้วไฟล์ notes ไม่ผ่าน `prettier --check` แต่รายงานวันนั้นบอกว่า "format ผ่าน"
   - ไม่เคยกลับไปดู CI ของ main หลัง merge · badge ขึ้น failing 8 วัน
   - **เปลี่ยนวิธีทำงาน:**
     - หลัง push ดูทั้ง CI ของ branch และของ main/badge
     - ไม่รายงานสิ่งที่ยังไม่ได้ตรวจ
     - CI รันทุก branch
2. **install บน CI พังตั้งแต่วัน 4 แต่ในเครื่องผ่าน** ([LESSONS วัน 5](LESSONS.md))
   - pnpm 12 ล้มด้วย `ERR_PNPM_IGNORED_BUILDS` · ในเครื่องผ่านเพราะติดตั้งไว้แล้ว
   - หาเจอโดยทำสภาพของ CI ซ้ำในเครื่อง (worktree เปล่า + `CI=true`) **ก่อน**แก้ workflow
   - **บทเรียน:** แยกปัญหาเดิมออกจากปัญหาใหม่ก่อนแก้
3. **commit ผ่านทั้งที่ lint ล้ม** ([followup ข้อ 4.1](notes/week4-followup.md))
   - ต่อ `| tail` แล้ว exit code ของ lint หาย
   - **บทเรียน:** ใช้ `set -o pipefail` ทุกครั้งที่ exit code สำคัญ
4. **test ล้มแบบสุ่มที่ทำซ้ำไม่ได้** (A2/A3)
   - ไม่เดาสาเหตุ ไม่เพิ่ม retry
   - ถามว่า "ครั้งหน้าที่มันเกิด เราจะเห็นอะไร" แล้วเพิ่มหลักฐาน (annotation จากท้าย log, `mswStarted`)
   - ตัดสมมติฐานที่พิสูจน์ได้ว่าผิดทิ้ง
   - **ยอมรับตรงๆ ว่ายังไม่รู้สาเหตุ**
5. **ค่าเริ่มต้นของ visual test มองไม่เห็นการเปลี่ยนสีทั้งเส้น**
   - mutation test เจอว่า test ผ่านทั้งที่กราฟเปลี่ยนสี
   - ตั้งเกณฑ์ใหม่จากการวัดสัญญาณรบกวนจริง
6. **เดาจุดช้าผิด** (A4)
   - ขั้นแรกที่เดาไว้ (ย้าย `sx` อย่างเดียว) วัดแล้วไม่มีผล
   - ได้ผลเมื่อเปลี่ยนเซลล์เป็น `<td>` ธรรมดา
   - และพบว่าตัวเลขเวลาใน README (~80ms) ไม่ตรงกับที่วัดได้วันนั้น (~19ms) จึงเล่าเป็นจำนวน component
7. **jsdom ผ่านหมดแต่เบราว์เซอร์จริงผิด** (สัปดาห์ 2 วัน 2)
   - ตารางกว้างผิดเพราะ jsdom ไม่คำนวณ layout
   - นี่คือเหตุผลว่าทำไมต้องมี E2E ในเบราว์เซอร์จริงอยู่บ้าง

---

## 9. ตอบตาม job description

ใช้เป้าหมายใน README เป็น JD: **Senior Frontend สาย supply chain, data-heavy React + TypeScript**

แต่ละแถวบอกว่า JD มักเขียนอะไร มีหลักฐานอะไรใน repo และตอบอย่างไรใน 30 วินาที

### 9.1 ตารางจับคู่ทักษะกับหลักฐาน

| สิ่งที่ JD มักเขียน                              | หลักฐานใน repo (ตัวเลข)                                                                   | ตอบ 30 วินาที                                                                                                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| React + TypeScript ระดับ senior             | TS strict · Zod ตรวจ URL และฟอร์ม · ชั้นโค้ดมีกฎห้าม import                                   | "แบ่งชั้นให้ domain ไม่รู้จัก React และใช้ร่วมกับ mock ได้ กฎสิทธิ์และสถานะจึงมีชุดเดียว · ข้อมูลจากผู้ใช้ (URL, ฟอร์ม) ผ่าน schema ทุกครั้ง"                                 |
| Server state / data fetching (React Query) | key factory · retry ตามชนิด error · optimistic + rollback ทีละแถว · single-flight refresh | "แยก server state ออกจาก client state ก่อน แล้วตัดสิน `staleTime` ตามความเร็วที่ข้อมูลเปลี่ยน · rollback ทีละแถวเพราะ snapshot ทั้ง list ทำให้แถวที่ไม่ได้ล้มย้อนด้วย" |
| ตารางข้อมูลใหญ่ / virtualization              | 50,000 แถว: 500,122 → 451 node · 60fps · `<table>` + aria                               | "ถามก่อนว่าข้อมูลอยู่ในเครื่องหรือยัง · ถ้าอยู่ virtualize ด้วยตารางจริงเพื่อเก็บ a11y · วัดก่อน/หลังใน production build"                                             |
| Performance optimization                   | 5,961 → 495 component · 68.4 → 9.6ms · bundle 180 → 170.5 kB · size-limit ใน CI         | "วัดด้วย Profiler ก่อน · แก้ที่ต้นเหตุ (state อยู่ผิดที่) ก่อนใช้ memo · กันไม่ให้กลับมาด้วย test นับ render และ size-limit"                                          |
| RBAC / auth / security                     | สิทธิ์เป็น action · ตารางสิทธิ์ชุดเดียว · 403 แล้วโหลดผู้ใช้ใหม่ · `safeRedirect` · token ใน memory   | "frontend ทำ UX ส่วน API บังคับ · ถามสิทธิ์เป็น action · ปุ่มที่ไม่มีสิทธิ์ใช้ `aria-disabled` + เหตุผล · กัน open redirect"                                        |
| Data visualization                         | 2 กราฟแทน 2 แกน · null ≠ 0 · UTC · ตรวจสีสำหรับคนตาบอดสี · visual test                     | "กับดักของกราฟ supply chain คือข้อมูลที่ขาด (ไม่ใช่ 0) การรวมรายสัปดาห์ และเขตเวลา · ทุกข้อมี test"                                                            |
| ฟอร์มซับซ้อน / concurrency                    | กฎข้ามฟิลด์ตรงกับเซิร์ฟเวอร์ 2,000 กรณี · 409 conflict UI · กันออกจากหน้า                         | "ไม่ทำให้งานของใครหาย: ไม่บันทึกทับเงียบๆ ไม่ล้างที่ผู้ใช้พิมพ์ · ให้ผู้ใช้เลือกเฉพาะช่องที่ต่าง"                                                                         |
| State management (Redux/Zustand)           | Zustand 2 store · เขียน RTK เทียบ + test ชุดเดียวกัน                                         | "เลือกจากของที่เหลือเป็น client state จริง · เขียนทั้งสองแบบแล้ววัด (2.1 vs 21 kB)"                                                                         |
| Testing (unit/integration/E2E)             | 467 Vitest · 17 Playwright · mutation testing ทุกวัน                                      | "แบ่งตามสิ่งที่แต่ละชั้นพิสูจน์ได้ · test ต้องล้มเมื่อโค้ดผิด จึงทำ mutation test · ไม่ retry test ที่ล้มแบบสุ่ม"                                                         |
| Accessibility (WCAG)                       | grid 207 → 1 Tab stop · axe ทุกหน้า/story · focus rescue · contrast ใน token              | "a11y อยู่ในโครงสร้าง (grid, `<table>`, `aria-disabled`) และอยู่ใน CI (axe) ไม่ใช่ตรวจครั้งเดียว"                                                          |
| Design system / Storybook                  | component กลาง + 21 story · tone · story เป็น test                                       | "ทำเฉพาะของที่ซ้ำจริง · ไม่ทำ component ที่ครอบทุกกรณี · token ความหมายแทนชื่อสี"                                                                            |
| CI/CD / DevOps ฝั่ง frontend                 | 6 job · รันทุก branch · E2E ใน image · Netlify preview                                    | "เรียงด่านจากถูกไปแพง · ด่านที่ผ่านแบบไม่มีความหมายแย่กว่าไม่มี · หลังมี incident ให้ CI รันทุก branch"                                                            |
| Debugging / ownership                      | แล็บ debugging · A2/A3 เพิ่มหลักฐาน · LESSONS ทุกวัน                                          | "ทำให้เกิดซ้ำ ไล่ทีละชั้น เขียน test ที่ล้มก่อนแก้ · ถ้าทำซ้ำไม่ได้ เพิ่มหลักฐานแทนการเดา"                                                                           |
| Domain: supply chain / replenishment       | สูตร suggestedQty · สถานะ proposal · exception 5 ประเภท · บทบาท planner/approver         | "เข้าใจ flow ตั้งค่า → ระบบเสนอ → planner ตรวจ → approver อนุมัติ · เหตุผลบังคับเมื่อปฏิเสธหรือแก้จำนวนเกิน 30%"                                                 |
| สื่อสาร / เอกสาร / mentoring                 | README Decisions (ตัวเลือก + เหตุผล + ตัวที่ไม่เลือก) · notes รายวัน · INTERVIEW                 | "ทุกการตัดสินใจจดพร้อมตัวที่ไม่เลือกและเหตุผล คนที่มาทีหลังจึงไม่ต้องเดา"                                                                                         |

### 9.2 เล่าโปรเจกต์ใน 1 นาที

> ผมทำหน้าจอวางแผนเติมสต๊อกสำหรับทีม planner และ approver ข้อมูลใหญ่พอให้ปัญหาเกิดจริง คือใบเสนอ 20,000 และ exception 50,000 รายการ
>
> ใบเสนอกรองและแบ่งหน้าที่เซิร์ฟเวอร์ ใช้ TanStack Query และเก็บตัวกรองใน URL การอนุมัติเป็น optimistic ที่ย้อนเฉพาะแถวที่ล้ม ส่วน exception โหลดครั้งเดียวแล้ว virtualize จาก 500,000 node เหลือ 451 และเลื่อนได้ 60fps
>
> ผมวัด render ด้วย Profiler แล้วลดจาก 5,961 เหลือ 495 component สิทธิ์เป็น action ใช้ตารางเดียวกับ API ทุกอย่างมี test 3 ชั้น และ CI ที่ตรวจขนาด bundle, axe และภาพของกราฟ

### 9.3 เล่าโปรเจกต์ใน 3 นาที

1. **ปัญหาของผู้ใช้ (20 วินาที):** planner ต้องตรวจใบเสนอหลายพันใบต่อวัน approver ต้องอนุมัติเร็วโดยไม่อนุมัติซ้ำกับคนอื่น
2. **การตัดสินใจหลัก (60 วินาที):** ใช้ตาราง "ข้อมูลแต่ละอย่างอยู่ที่ไหน" (ข้อ 3.2) แล้วเล่าเส้นทางการกดอนุมัติ (ข้อ 3.3)
3. **เรื่องที่ยากที่สุด (60 วินาที):** เลือกหนึ่งเรื่องให้ตรงกับ JD
   - JD เน้นตาราง → virtualization
   - JD เน้น performance → Profiler
   - JD เน้น security → refresh/403
4. **คุณภาพ (30 วินาที):** mutation testing, size-limit, axe, visual test ที่ตั้งเกณฑ์จากการวัด
5. **สิ่งที่พลาดและเรียนรู้ (10 วินาที):** CI แดง 8 วัน → ตอนนี้ดู CI ของ main ทุกครั้งหลัง merge

### 9.4 คำถามที่ควรถามกลับผู้สัมภาษณ์

ถามเพื่อให้รู้ว่าโจทย์ของบริษัทตรงกับเรื่องไหนใน repo:

- ผู้ใช้หลักคือใคร ตัดสินใจกี่รายการต่อวัน (ตอบได้ว่าเน้น bulk หรือดูทีละใบ)
- ข้อมูลใหญ่แค่ไหน อยู่ที่เซิร์ฟเวอร์หรือโหลดมาในเครื่อง
- มี real-time หรือการแก้ชนกันบ่อยไหม (409, SSE)
- มี design system กลางแล้วหรือยัง ใครเป็นเจ้าของ
- CI ตรวจอะไรบ้าง วัด performance ใน CI ไหม

---

## 10. ข้อจำกัดและสิ่งที่ยังไม่ได้ทำ

ถ้าถูกถามว่า "ถ้ามีเวลาเพิ่มจะทำอะไร" ให้ตอบจากรายการนี้:

- **API เป็น mock:** ยังไม่มี contract test กับ API จริง
- **ไม่มี idempotency key:** bulk และ mutation จึงไม่ retry เอง
- **ไม่มี real-time:** ยังไม่มี polling หรือ SSE แจ้งการเปลี่ยนแปลง
- **ไม่มี audit log ใน UI**
- **A2/A3 ยังไม่รู้สาเหตุ:** มีหลักฐานรอไว้แล้วเมื่อเกิดอีก
- **ตัวเลข ~80ms กับ ~19ms ไม่ตรงกัน:** ยังไม่ได้หาสาเหตุ
- **ยังไม่เปิด React Compiler**
- **Netlify preview ยังไม่ทำงาน:** รอเจ้าของ repo ใส่ secrets
- **visual test มีแค่ dashboard:** ยังไม่มีของ story ทุกตัว
- **งานที่เป็นของคุณ** ([START-HERE ข้อ 6](START-HERE.md#6-ยังเป็นงานของคุณ)):
  - แล็บ debugging
  - ตอบคำถามทบทวนออกเสียง
  - ช่อง "⬜ (ของคุณ)" ใน LESSONS
  - ตัดสินใจเรื่อง pnpm build scripts

---

## 11. คำศัพท์

| คำ                 | ความหมายใน repo นี้                                                                |
| ------------------ | -------------------------------------------------------------------------------- |
| SKU                | รหัสสินค้าหนึ่งตัว                                                                     |
| DC                 | ศูนย์กระจายสินค้า (distribution center)                                              |
| Order Proposal     | ใบเสนอสั่งซื้อที่ระบบคำนวณทุกคืน                                                         |
| lead time          | จำนวนวันตั้งแต่สั่งถึงของมา                                                             |
| safety stock       | สต๊อกกันชนกันของขาด (เป็นจำนวนวัน)                                                    |
| case size          | จำนวนต่อลัง สั่งได้เป็นจำนวนเต็มลัง                                                      |
| server state       | ข้อมูลที่เซิร์ฟเวอร์เป็นเจ้าของ เราถือแค่สำเนา                                              |
| stale              | ข้อมูลที่ถือว่าเก่าแล้ว refetch ได้                                                       |
| invalidate         | ทำให้ query เก่าแล้ว refetch (ถ้ามีคนใช้อยู่)                                            |
| optimistic update  | เปลี่ยนจอก่อนเซิร์ฟเวอร์ตอบ แล้วย้อนเมื่อล้ม                                                |
| single-flight      | หลายคนรอ promise ตัวเดียวกัน ทำงานแค่ครั้งเดียว                                         |
| generation counter | ตัวนับที่เพิ่มทุกครั้งที่ token เปลี่ยน ใช้ดูว่า 401 ที่เพิ่งได้เป็นของ token เก่าไหม                   |
| virtualization     | วาดเฉพาะแถวที่เห็น                                                                  |
| overscan           | วาดเกินขอบจอไว้เล็กน้อยให้เลื่อนลื่น                                                      |
| roving tabindex    | มีแค่เซลล์เดียวที่ `tabIndex=0` ที่เหลือ `-1` เลื่อนด้วยลูกศร                                 |
| `aria-disabled`    | บอกว่าใช้ไม่ได้ แต่ยัง focus ได้ (ต่างจาก `disabled`)                                    |
| open redirect      | ช่องโหว่ที่ `?redirect=` พาผู้ใช้ไปเว็บอื่น                                                |
| mutation testing   | แก้โค้ดให้ผิดทีละจุดแล้วดูว่า test ล้มไหม                                                  |
| flaky test         | test ที่ล้มแบบสุ่มโดยโค้ดไม่เปลี่ยน                                                       |
| visual snapshot    | เทียบภาพหน้าจอกับภาพต้นแบบ                                                           |
| size-limit         | เกณฑ์ขนาด JS ต่อหน้า ล้มใน CI ถ้าเกิน                                                  |
| tone               | ชื่อความหมายของสี (`pending`, `success`) แทนชื่อสีจริง                                  |
| MSW                | Mock Service Worker: ดัก request ที่ชั้น network ใช้ทั้งใน test (Node) และเบราว์เซอร์ (SW) |
