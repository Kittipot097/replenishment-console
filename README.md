# Replenishment Console (practice)

[![CI](https://github.com/Kittipot097/replenishment-console/actions/workflows/ci.yml/badge.svg)](https://github.com/Kittipot097/replenishment-console/actions/workflows/ci.yml)

repo สำหรับฝึก frontend สาย **data-heavy React + TypeScript** โดยทำหน้าจอจัดการการเติมสต๊อก (supply chain replenishment) ที่ทีมฝ่ายปฏิบัติการใช้จริง ได้แก่ ตั้งค่าพารามิเตอร์ ตรวจและอนุมัติใบเสนอสั่งของ ดูรายการผิดปกติ และดู dashboard

เป้าหมายมี 2 ข้อ

1. เติมความรู้ที่งาน Senior Frontend สาย supply chain ต้องใช้ แต่ยังไม่เคยทำจริง ได้แก่ server state, ตารางข้อมูลใหญ่, virtualization, performance, RBAC และกราฟ
2. ได้ผลงานที่เปิดให้คนอื่นดูได้ มีทั้ง test, CI และตัวเลขที่วัดผลได้จริง

![เดโม: login → กรองใบที่รออนุมัติ → อนุมัติ 3 รายการ → อนุมัติแถวเดียวแต่เซิร์ฟเวอร์ตอบ 500 สถานะย้อนกลับแล้วลองใหม่ → เลื่อนตาราง 50,000 แถว → กราฟคาดการณ์เทียบยอดขายจริง](docs/img/demo.gif)

<sub>อัดจาก production build + mock API ด้วย Playwright (`pnpm demo:gif` · [สคริปต์](e2e/demo.record.ts)) · อัดซ้ำได้ภาพเดิมทุกครั้ง เพราะข้อมูลสร้างจาก seed ตายตัว · จุดแดงคือตำแหน่งเมาส์</sub>

## รันในเครื่อง

```bash
pnpm install
pnpm dev          # http://localhost:5173 · API เป็น mock (MSW) เลือกบทบาทที่หน้า login ได้เลย
pnpm check        # lint + format + typecheck + unit + build + size-limit (ชุดเดียวกับ CI)
pnpm e2e          # Playwright ใน Chrome ที่ติดตั้งอยู่ (build เองก่อนรัน)
pnpm storybook    # component กลางทุกสถานะ
```

## Stack

| เรื่อง         | ใช้                                                   |
| ------------ | ---------------------------------------------------- |
| พื้นฐาน        | React 19, TypeScript (strict), Vite, pnpm            |
| Server state | TanStack Query                                       |
| Client state | Zustand (เขียนตัวเดียวกันด้วย Redux Toolkit อีกรอบเพื่อเทียบ) |
| ตาราง        | TanStack Table + TanStack Virtual                    |
| ฟอร์ม         | React Hook Form + Zod                                |
| UI           | MUI (เลือกแล้ว ดูหัวข้อ Decisions)                        |
| กราฟ         | Recharts                                             |
| Mock API     | MSW (Mock Service Worker)                            |
| Routing      | TanStack Router (เลือกแล้ว ดูหัวข้อ Decisions)            |
| Test         | Vitest + Testing Library + MSW, Playwright + axe     |
| คุณภาพ        | oxlint, Prettier, size-limit, Storybook              |
| CI/CD        | GitHub Actions + preview deploy ของ PR บน Netlify    |

## เอกสาร

| ไฟล์                                        | เนื้อหา                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| [docs/START-HERE.md](docs/START-HERE.md)   | **อ่านก่อน:** วิธีรัน, ของที่มีแล้ว, สิ่งที่เปลี่ยนในปี 2026, งานสัปดาห์ 1 วัน 1                                      |
| [docs/STUDY-GUIDE.md](docs/STUDY-GUIDE.md) | **ทบทวนไฟล์เดียวจบ:** ทำอะไรไปบ้าง แต่ละส่วนทำงานอย่างไร ตัวเลข คำตอบสั้น 26 ข้อ และการจับคู่กับ job description |
| [docs/PLAN.md](docs/PLAN.md)               | แผน 4 สัปดาห์ แบ่งงานรายวัน พร้อมเกณฑ์ว่าผ่านเมื่อไร                                                         |
| [docs/DOMAIN.md](docs/DOMAIN.md)           | ข้อมูลและกฎธุรกิจของงานเติมสต๊อก ใช้สร้าง mock data                                                        |
| [docs/API.md](docs/API.md)                 | สัญญา API ปลอม (MSW) ที่ฝั่ง frontend เรียก                                                              |
| [docs/INTERVIEW.md](docs/INTERVIEW.md)     | คลังคำถามเทคนิค 26 ข้อ พร้อมคำตอบตัวอย่าง (ซ่อนไว้ ตอบเองก่อน)                                              |
| [docs/LESSONS.md](docs/LESSONS.md)         | บันทึกปัญหาที่เจอและวิธีแก้ เขียนทุกวัน                                                                       |
| [docs/notes/](docs/notes/)                 | บันทึกทบทวนรายวัน: โค้ดทำอะไร ผลการทดลอง และคำถามทบทวนตัวเอง                                            |
| [docs/debugging/](docs/debugging/)         | แล็บ debugging: bug 3 ตัวเป็น patch ให้ใส่แล้วหาเองจากอาการ (เฉลยซ่อนไว้)                                  |

## ความคืบหน้า

| สัปดาห์ | หัวข้อ                                      | สถานะ |
| ----- | ----------------------------------------- | ----- |
| 0     | ตั้งโปรเจกต์ + mock API                      | ✅    |
| 1     | Server state (TanStack Query)             | ✅    |
| 2     | ตาราง, virtualization, ฟอร์ม, client state | ✅    |
| 3     | Performance, กราฟ, RBAC                   | ✅ ¹  |
| 4     | Testing, debugging, design system, CI/CD  | ✅ ²  |

¹ เกณฑ์ "CI ล้มจริงเมื่อ bundle เกินเกณฑ์": ผ่านบน GitHub เมื่อ 2026-12-23 · branch ชั่วคราว import zod ตัวเต็มกลับเข้า entry (172.12 → 181.15 kB · เกณฑ์ 173) → [run 51221269952](https://github.com/Kittipot097/replenishment-console/actions/runs/51221269952) ล้มเฉพาะ job `build + size-limit` ขั้น `pnpm size` job อื่นเขียว · ลบ branch แล้ว ([notes สัปดาห์ 4 วัน 6 ข้อ 8.4](docs/notes/week4-day6.md))
² ฝั่ง Claude ทำครบ · เกณฑ์ "อธิบาย bug ทั้ง 3 จุดได้ว่าใช้เครื่องมืออะไรหาเจอ" เป็นของเจ้าของ repo ทำเองใน [แล็บ debugging](docs/debugging/README.md)

## Architecture

แอปหน้าเดียว (SPA) ไม่มี backend จริง · API ทั้งหมดเป็น MSW ที่ทำตามสัญญาใน [docs/API.md](docs/API.md) · ตอน dev และ preview deploy รันใน service worker ของเบราว์เซอร์ · ตอน test รันใน Node · โค้ดแอปไม่รู้ว่าคุยกับ mock

```mermaid
flowchart TD
  Url["URL<br/>ฟิลเตอร์ · หน้า · การเรียง"]
  subgraph App["แอป (src/)"]
    Routes["routes/<br/>TanStack Router · route guard"] --> Features["features/*<br/>หน้าและ hook ของแต่ละเรื่อง"]
    Features --> Components["components/<br/>design system กลาง"]
    Features --> Stores["stores · session<br/>Zustand (client state)"]
    Features --> Api["api/<br/>query key · query/mutation · apiFetch"]
    Api --> Domain["domain/<br/>type + กฎธุรกิจ (pure function)"]
  end
  Url -->|"validateSearch (Zod)"| Routes
  Api -->|"fetch + token<br/>refresh เมื่อได้ 401"| Mock["mocks/<br/>MSW handler · db จาก seed ตายตัว"]
  Mock --> Domain
```

| โฟลเดอร์                   | หน้าที่                                                                                                              | ห้าม                                                                                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/routes/`             | ประกาศ URL, schema ของ search params, route guard (`_authenticated`) · ไฟล์บางๆ ชี้ไปที่หน้าใน `features/`              | มี logic ของหน้า                                                                                              |
| `src/features/<เรื่อง>/`    | หน้า + hook + test ของเรื่องนั้นอยู่ด้วยกัน (proposals, exceptions, parameters, dashboard, session)                        | import ข้าม feature (ใช้ของกลางผ่าน `components/`, `api/`)                                                     |
| `src/components/`         | design system: `DataTable`, `FilterBar`, `StatusChip`, `EmptyState`, `ErrorState`, `GuardedButton` · มี story ทุกตัว | รู้จัก API หรือ query                                                                                           |
| `src/api/`                | ชั้นเดียวที่คุยกับ HTTP · `apiFetch` (token, refresh, แปลง error) · query key factory · นโยบาย retry                     | component เรียก `fetch` เอง                                                                                  |
| `src/domain/`             | type และกฎธุรกิจจาก [DOMAIN.md](docs/DOMAIN.md) · ใช้ร่วมกันทั้งแอปและ mock (เช่น ตารางสิทธิ์, การเปลี่ยนสถานะ)                | import React หรือไลบรารี UI                                                                                   |
| `src/mocks/`              | MSW handler · สร้างข้อมูลจาก seed ตายตัว · สวิตช์ latency / error ผ่าน `localStorage`                                    | ติดไปกับ bundle ของแอป (`main.tsx` โหลดแบบ dynamic เฉพาะตอนเปิด mock · ข้อยกเว้นเดียวคือ ErrorLab อ่านค่าคงที่ของสวิตช์) |
| `src/labs/` · `race-lab/` | ของทดลองเพื่อเรียน (Redux Toolkit เทียบ Zustand, race condition 3 แบบ)                                                | ใช้ในหน้าจริง                                                                                                  |

### ข้อมูลแต่ละอย่างอยู่ที่ไหน

| ข้อมูล                                    | อยู่ที่                                                                        | เพราะ                                                                  |
| --------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ใบเสนอ, parameter, exception, dashboard | TanStack Query (cache ตาม key)                                             | เป็นของเซิร์ฟเวอร์ เก่าได้ ต้อง refetch / invalidate                          |
| ตัวกรอง, หน้า, การเรียง, SKU ที่ดูในกราฟ      | URL                                                                        | แชร์ลิงก์ได้ · back/forward ได้ · login ใหม่แล้วกลับมาที่เดิม                     |
| แถวที่เลือก, drawer ที่เปิดอยู่ (เก็บแค่ id)      | Zustand [`proposalWorkspace`](src/features/proposals/proposalWorkspace.ts) | อยู่นานกว่าหน้า (ไปหน้าอื่นแล้วกลับมายังอยู่) · ล้างเมื่อเปลี่ยนตัวกรองหรือผู้ใช้            |
| density, คอลัมน์ที่ซ่อน, ความกว้างคอลัมน์       | `localStorage` (density ผ่าน Zustand `persist`)                             | ความชอบของเครื่องนี้ อยู่ข้าม refresh · ค่าที่อ่านกลับมาตรวจก่อนใช้ (ค่าผิด = ค่าเริ่มต้น) |
| token                                   | memory ใน [`session.ts`](src/features/session/session.ts)                  | ไม่เก็บลง storage · reload = login ใหม่                                   |
| ข้อความที่กำลังพิมพ์, dialog ไหนเปิด           | `useState` ใน component ที่ใช้                                                | ไม่มีใครอื่นต้องรู้ · state อยู่ใกล้ที่ใช้ = render น้อย (สัปดาห์ 3 วัน 1)              |

### เส้นทางของการกด "อนุมัติ" หนึ่งแถว

1. หน้าถามสิทธิ์เป็น action (`useCan('proposal:approve')`) ไม่ถามชื่อบทบาท · ไม่มีสิทธิ์: ในตารางไม่มีปุ่ม · ใน drawer ปุ่มจางลงแต่ focus ได้ พร้อมเหตุผลบนจอ ([`GuardedButton`](src/components/GuardedButton.tsx))
2. [`useProposalDecision`](src/features/proposals/useProposalDecision.ts) `onMutate`: ยกเลิก refetch ที่ค้าง → เปลี่ยนสถานะใน cache ทุกที่ที่มีแถวนี้ (ทุก list + drawer) ทันที
3. [`apiFetch`](src/api/client.ts) ใส่ token · ได้ 401 → refresh ครั้งเดียวแม้หลาย request ชนกัน แล้วส่งซ้ำ · error อื่นแปลงเป็น `ApiError` พร้อม `requestId`
4. MSW ตรวจ token → สิทธิ์ → สถานะ (409 ถ้ามีคนทำไปก่อน) ด้วยกฎชุดเดียวกับแอปใน `domain/`
5. ล้ม → ย้อนเฉพาะแถวนั้น + [`DecisionFailureSnackbar`](src/features/proposals/DecisionFailureSnackbar.tsx) (อะไรไม่สำเร็จ / จอตอนนี้เป็นอย่างไร / ลองใหม่ + รหัสอ้างอิง)
6. `onSettled`: ถ้าเป็นคำสั่งสุดท้ายที่ค้าง → invalidate `['proposals']` (โหลด list และ drawer ใหม่จากเซิร์ฟเวอร์)

### test แต่ละชั้นพิสูจน์อะไร

| ชั้น                 | เครื่องมือ                                      | จำนวน (2026-12-25) | ใช้กับ                                                                     |
| ------------------ | -------------------------------------------- | ------------------ | ------------------------------------------------------------------------ |
| unit + integration | Vitest + Testing Library + MSW (Node, jsdom) | 467 test · 46 ไฟล์  | กฎธุรกิจ, schema, retry · ทั้งหน้าผ่าน router + Query จริง คุมแค่เซิร์ฟเวอร์         |
| story              | Storybook portable stories ใน Vitest         | (รวมในข้างบน)       | ทุก story render ได้ + axe (ไม่รวมสี)                                        |
| E2E                | Playwright + production build + MSW ใน SW    | 17 test · 4 ไฟล์    | flow ละบทบาท · axe รวมสีทุกหน้าและทุก story · ภาพ dashboard · focus ring จริง |

## Performance

ทุกตัวเลขวัดก่อนและหลังแก้ ด้วยวิธีที่เขียนไว้ใน notes ของวันนั้น · วัด "จำนวน" (component ที่ render, node ใน DOM, kB) เป็นหลัก เพราะไม่แกว่ง · เวลาแกว่งได้ 2–3 เท่าในเครื่องเดียวกัน จึงวัดก่อน/หลังสลับกันในช่วงเวลาเดียวกันเสมอ

### Render: หน้า Proposals ([notes สัปดาห์ 3 วัน 1](docs/notes/week3-day1.md) · วัดซ้ำ [วัน 6](docs/notes/week3-review.md))

production build ที่เปิด Profiler (`pnpm build:profile`) · ก่อน = โค้ดก่อนแก้ · ตอนนี้ = หลังทำสัปดาห์ 3 ครบ · วัดสลับกันในแท็บเดียว ฝั่งละ 3 รอบ (2026-12-20)

| สถานการณ์                          | ก่อน                 | ตอนนี้                 | ต่าง                          |
| --------------------------------- | ------------------- | -------------------- | ---------------------------- |
| เลือก 1 แถว: component ที่ render    | 5,961               | **495**              | −92%                         |
| เลือก 1 แถว: เวลา render (ค่ากลาง)  | 68.4ms (67–75)      | **9.6ms** (9.2–9.8)  | −86%                         |
| commit ตอน URL เปลี่ยน (หลังพิมพ์ค้นหา) | 24.5–24.9ms · 5,977 | **7.1–10.7ms · 512** | −91% component               |
| ระหว่างพิมพ์ 1 ตัวอักษร                | ≤ 0.9ms · 26        | ≤ 1.3ms · 26         | ถูกอยู่แล้ว (state อยู่ในช่องค้นหา)  |
| commit ตอนข้อมูลใหม่มาถึง             | 74–83ms · ~6,000    | 79–87ms · ~6,000     | ยังไม่ได้แก้ตอนสัปดาห์ 3 (ดูด้านล่าง) |

วัน 1 วัดได้ 29.5 → 10.5ms ต่อการเลือก 1 แถว (เครื่องว่างกว่า) · วันนี้ทั้งสองฝั่งช้ากว่าราว 2 เท่า แต่จำนวน component ตรงกันทุกตัว

แก้ 2 ขั้น ตามลำดับ: (1) ย้ายจุดที่อ่าน URL และแถวที่เลือกลงไปใกล้ที่ใช้ ลดได้ 4% · (2) ทำแถวเป็น `memo` ซึ่งได้ผลเพราะขั้น 1 ทำให้ทุก prop ของแถวคงที่ ลดได้ 92%

![เวลา render ของแต่ละ commit ตอนพิมพ์ค้นหาแล้วเลือก 3 แถว ก่อนและหลังแก้](docs/notes/img/w3d6-commits.svg)

![component ที่ใช้เวลามากที่สุดตอนเลือก 1 แถว: ก่อนแก้ Styled(td) render 663 ครั้ง ตอนนี้ 26 ครั้ง](docs/notes/img/w3d6-ranked.svg)

ภาพสร้างจากข้อมูลชุดเดียวกับที่แท็บ Profiler ของ React DevTools แสดง (`actualDuration` ของ commit · `selfBaseDuration` ของ component) ด้วย [profile-capture.js](docs/notes/scripts/profile-capture.js) แล้ววาดด้วย [profiler-charts.mjs](docs/notes/scripts/profiler-charts.mjs) จาก [ข้อมูลดิบ](docs/notes/data/w3d6-profile.json) · ไม่ใช่ภาพหน้าจอของ DevTools เพราะเครื่องที่วัดไม่ได้ติดตั้ง extension

**commit ตอนข้อมูลใหม่มาถึง (แก้ 2026-12-23 · [notes ติดตามงานสัปดาห์ 4 ข้อ 9](docs/notes/week4-followup.md)):** เดิม ~6,000 component ส่วนใหญ่เป็น cell ของ MUI · เซลล์ข้อมูลเป็น `<td>` ธรรมดา style อยู่ที่ตารางครั้งเดียว

| วัดสลับกัน 3 รอบ (2026-12-23)           | ก่อน         | หลัง             | ต่าง  |
| ------------------------------------ | ----------- | --------------- | ---- |
| commit ตอนข้อมูลใหม่มาถึง: component     | 6,075–6,123 | **4,121–4,173** | −32% |
| commit ตอนข้อมูลใหม่มาถึง: เวลา (ค่ากลาง) | 19.0–19.2ms | **14.2–15.8ms** | −25% |
| เปลี่ยน density: component             | 2,254       | **304**         | −87% |

วันนี้โค้ดก่อนแก้วัดได้ ~19ms ไม่ใช่ ~80ms ของวันที่ 2026-12-20 (จำนวน component เท่ากัน · ทำไมเวลาต่าง 4 เท่าไม่ได้ตรวจ) · ภาพหน้าจอก่อน/หลังต่างกัน 0 pixel · ที่ไม่ทำ: virtualize (50 แถวต่อหน้า) และ `useDeferredValue` (ไม่ลดงาน และ commit ต่ำกว่า 50ms แล้ว)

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

| หน้า                            | ก่อนวัน 2  | หลังวัน 2      | หลังวัน 5   | ตอนนี้ (2026-12-23) | เกณฑ์   |
| ------------------------------ | -------- | ------------ | --------- | ----------------- | ------ |
| entry (ทุกหน้าโหลด)              | 180.0 kB | **170.5 kB** | 171.98 kB | 172.23 kB         | 173 kB |
| `/proposals` (หน้าแรก)          | 275.0 kB | **262.9 kB** | 265.25 kB | 266.26 kB         | 267 kB |
| `/exceptions`                  | 250.7 kB | 241.4 kB     | 242.55 kB | 243.00 kB         | 244 kB |
| `/parameters/$sku/$locationId` | 241.4 kB | 243.1 kB     | 244.88 kB | 245.19 kB         | 246 kB |
| `/dashboard` (ใหม่วัน 3)         | –        | –            | 336.93 kB | 337.86 kB         | 339 kB |

- วัน 2: `zod` ตัวเต็ม → `zod/mini` สำหรับ search params ที่อยู่ใน chunk หลัก (−9.5 kB) · drawer รายละเอียดเป็น `React.lazy` โหลดล่วงหน้าเมื่อชี้/focus (−2.6 kB)
- หลังวัน 2 โตขึ้นเพราะงานใหม่ที่ต้องอยู่ในทุกหน้า: route guard และ refresh token · ทุกครั้งที่ทำให้เกินเกณฑ์ แก้เกณฑ์ใน `.size-limit.js` พร้อมเหตุผลในการเปลี่ยนแปลงเดียวกัน (วัน 4 ย้ายโค้ดออกจาก entry แทนการขยับ · วัน 5 ขยับ `/proposals` 265 → 267 kB)
- Recharts (+ d3, Redux Toolkit ที่ใช้ภายใน) ~130 kB gzip อยู่เฉพาะ chunk ของ `/dashboard`
- สัปดาห์ 4: ทั้งหมดที่โตขึ้น (+0.14 ถึง +0.81 kB) มาจากวัน 4 (theme และ component กลาง · `/dashboard` +0.81 คือ `DataTable`) · วัน 5–6 ไม่ได้แก้โค้ดของแอป ([notes สัปดาห์ 4 วัน 4 ข้อ 3.3](docs/notes/week4-day4.md)) · 2026-12-23 `/proposals` +0.29 kB (style ของเซลล์ข้อมูล) · ทุกหน้า +0.10 kB (โหลดผู้ใช้ใหม่หลัง 403 อยู่ใน `client.ts` ซึ่งอยู่ใน entry) · ยังไม่ขยับเกณฑ์ ที่ว่างเหลือน้อยสุด `/proposals` 0.74 kB และ entry 0.77 kB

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

| job                  | ตรวจอะไร                                                                                         | รอ              |
| -------------------- | ------------------------------------------------------------------------------------------------ | --------------- |
| `lint`               | oxlint (warning ก็ล้ม) + Prettier                                                                  | –               |
| `typecheck`          | `tsc -b` (แอป, Vite config, E2E)                                                                 | –               |
| `unit`               | Vitest ทั้งหมด (test ที่ล้มขึ้นเป็น annotation ใน PR · ล้มแบบอื่น เช่น worker ตาย: ท้าย log ขึ้นเป็น annotation) | lint, typecheck |
| `build + size-limit` | production build + ขนาด JS ของแต่ละหน้าไม่เกินเกณฑ์ใน [.size-limit.js](.size-limit.js)                | lint, typecheck |
| `e2e`                | Playwright: flow หลัก, axe ทุกหน้าและทุก story, ภาพ dashboard (ใน image ของ Playwright)              | unit            |
| `preview` (PR)       | deploy แอป (mock API) + Storybook ไป Netlify แล้วใส่ลิงก์ในความเห็นของ PR                             | unit            |

**เปิด preview (เจ้าของ repo ทำครั้งเดียว):** สร้างเว็บเปล่าบน Netlify → เอา Site ID (Site configuration) และ Personal access token (User settings → Applications) ไปใส่ใน GitHub: Settings → Secrets and variables → Actions → `NETLIFY_SITE_ID`, `NETLIFY_AUTH_TOKEN` · ยังไม่ใส่ = job นี้ข้ามพร้อมบอกเหตุผล CI ยังเขียว

**ภาพต้นแบบของ visual test บน Linux:** job `e2e` รันใน image `mcr.microsoft.com/playwright:v1.66.1-noble` (font ของภาพขึ้นกับเครื่อง · ใช้ image เดียวกันทุกที่) · สร้างใหม่เมื่อตั้งใจเปลี่ยนหน้าตา: `pnpm e2e:baseline:linux` (ต้องมี Docker · `node_modules` ของเครื่องไม่ถูกแตะ) → เปิดดูภาพใน git diff → commit · ไม่มี Docker: แท็บ Actions → "visual baseline (linux)" → Run workflow → ดาวน์โหลด artifact · เปลี่ยนเวอร์ชันของ Playwright ต้องเปลี่ยน tag ของ image ใน `ci.yml`, `visual-baseline.yml` และ script นี้ด้วย

## กติกาที่ตั้งไว้กับตัวเอง

- ทำทีละ branch ทีละหัวข้อ และเปิด PR ให้ตัวเองรีวิวทุกครั้ง
- ทุกฟีเจอร์ต้องมีสถานะครบ 4 แบบ คือ loading, empty, error และ success
- ถ้าบอกว่า "เร็วขึ้น" ต้องมีตัวเลขก่อนและหลังประกอบเสมอ
- เขียน LESSONS.md ทุกวัน แม้มีแค่บรรทัดเดียว

## Decisions

| วันที่        | เรื่อง                | เลือก                                                                                                | เหตุผล                                                                                                                                                 | ตัวที่ไม่เลือก                                                                         |
| ---------- | ------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 2026-12-14 | UI library          | **MUI**                                                                                             | ต่อกับ TanStack Table ที่เขียนเองได้ง่าย ทำให้ได้ฝึกตารางจริงในสัปดาห์ 2 · เห็นในประกาศรับสมัครงานบ่อย · ปรับ theme ต่อเป็น design system ได้ (สัปดาห์ 4)                    | Ant Design: ตารางสำเร็จรูปทำงานแทนเยอะเกินไป ทำให้ไม่ได้ฝึก TanStack Table               |
| 2026-12-14 | Router              | **TanStack Router**                                                                                 | search params แบบ type-safe และตรวจด้วย Zod ได้ เหมาะกับโจทย์ "เก็บฟิลเตอร์ไว้ใน URL" (สัปดาห์ 1 วัน 2) · ทำงานร่วมกับ TanStack Query ได้ดี (preload ผ่าน `loader`)   | React Router: ใช้แพร่หลายกว่า แต่ search params เป็น string ต้อง parse และตรวจ type เอง |
| 2026-12-14 | Linter              | **oxlint**                                                                                          | เป็นค่าเริ่มต้นของ template Vite ตอนนี้ และเร็วกว่ามาก                                                                                                         | ESLint: ระบบ plugin ใหญ่กว่า                                                        |
| 2026-12-15 | Optimistic update   | **ย้อนเฉพาะแถวที่ล้ม** + โหลดใหม่เมื่อเป็นคำสั่งสุดท้ายที่ค้าง                                                     | กดอนุมัติ A แล้ว B ติดกัน A ล้ม → restore snapshot ของ A ทำให้ B ย้อนด้วยทั้งที่ไม่ได้ล้ม ([notes](docs/notes/week1-day5.md))                                          | snapshot ทั้ง list แบบตัวอย่างในเอกสารของ TanStack Query                              |
| 2026-12-15 | Retry               | **เฉพาะ error ชั่วคราว** (เน็ต, 5xx, 408, 429 ตาม `Retry-After`) สูงสุด 2 ครั้ง · mutation ไม่ retry เอง    | 4xx ส่งซ้ำก็ได้คำตอบเดิม และทำให้ผู้ใช้รอ error นานขึ้น · POST ซ้ำอาจอนุมัติซ้ำ ([notes](docs/notes/week1-day4.md))                                                   | ค่าเริ่มต้น retry 3 ครั้งทุก error                                                       |
| 2026-12-16 | ตารางใหญ่            | **Proposals เรียง/กรองที่เซิร์ฟเวอร์ · Exceptions โหลดครั้งเดียวแล้ว virtualize** ด้วย `<table>` จริง           | ตัดสินจาก "ข้อมูลทั้งหมดอยู่ในเครื่องหรือยัง" · `<table>` + แถวเว้นที่บน/ล่าง เก็บ semantics ของตารางไว้ให้ screen reader ([notes](docs/notes/week2-day3.md))            | วาดทุกแถว (500,122 node, 37fps) · `display: grid` + `position: absolute` ทุกแถว     |
| 2026-12-16 | ฟอร์มตัวเลข           | **เก็บเป็นข้อความ ให้ Zod แปลง** · error ข้ามฟิลด์ลงช่องเดียวกับที่เซิร์ฟเวอร์ใส่                                   | `type="number"` คืน `''` เมื่อพิมพ์ผิด บอกไม่ได้ว่าผิดตรงไหน · ตรงกับเซิร์ฟเวอร์ 2,000 กรณี ([notes](docs/notes/week2-day4.md))                                      | `type="number"`                                                                   |
| 2026-12-17 | Client state        | **Zustand 2 store แยกตามอายุข้อมูล** · store เก็บแค่ id                                                  | client state เหลือน้อยเพราะ server state อยู่ใน Query · gzip 2.1 kB ([LESSONS](docs/LESSONS.md))                                                          | Redux Toolkit (21 kB · เขียนเทียบไว้ใน `src/labs/redux/`) · Context (ไม่มี selector)   |
| 2026-12-18 | คีย์บอร์ดในตาราง       | **`role="grid"` แบบ roving tabindex**                                                               | จุดหยุด Tab 207 → 1 ต่อหน้า · flow อนุมัติ 10 แถว 86 → 22 Tab ([notes](docs/notes/week2-day6.md))                                                            | ตารางปกติที่ทุกปุ่มอยู่ในลำดับ Tab                                                         |
| 2026-12-19 | Bundle              | **`zod/mini` สำหรับ search params** · drawer เป็น `React.lazy` + โหลดล่วงหน้าเมื่อชี้                       | schema อยู่ใน route config = ทุกหน้าโหลด · entry 180.0 → 170.5 kB ([notes](docs/notes/week3-day2.md))                                                     | zod ตัวเต็มทุกที่                                                                      |
| 2026-12-20 | กราฟ                | **2 กราฟแทน 2 แกน Y** · รายสัปดาห์ = เฉลี่ยต่อวันที่มีข้อมูล · null ≠ 0                                        | หน่วยและสเกลต่างกัน · ผลรวมทำให้สัปดาห์ที่ขาดบางวันดูตก ([notes](docs/notes/week3-day3.md))                                                                     | กราฟเดียว 2 แกน · `granularity=week` ของ API (ผลรวม)                               |
| 2026-12-20 | ปุ่มที่ไม่มีสิทธิ์           | **`aria-disabled` + เหตุผลบนจอ** ตรงที่ผู้ใช้คาดว่าจะเจอ · ซ่อนในที่อื่น                                        | `disabled` หลุดจากลำดับ Tab ผู้ใช้คีย์บอร์ดไม่รู้ว่ามีปุ่ม · การบังคับจริงอยู่ที่ API (403) ([notes](docs/notes/week3-day4.md))                                             | `disabled` · tooltip (จอสัมผัสไม่มี hover)                                            |
| 2026-12-20 | Token               | **อยู่ใน memory · refresh เมื่อได้ 401 ครั้งเดียวแม้ชนกัน**                                                   | timer หยุดตอน laptop พับ และนาฬิกาไม่ตรงกับเซิร์ฟเวอร์ ยังต้องรับ 401 อยู่ดี ([notes](docs/notes/week3-day5.md))                                                    | `localStorage` · ตั้งเวลา refresh ล่วงหน้าอย่างเดียว                                    |
| 2026-12-21 | E2E                 | **production build + MSW ใน service worker** · Chrome ที่ติดตั้งอยู่ในเครื่อง, chromium ของ Playwright ใน CI | ทดสอบของที่จะ deploy จริง · ไม่ต้องดาวน์โหลดเบราว์เซอร์ในเครื่อง ([notes](docs/notes/week4-day2.md))                                                            | dev server · backend จริง                                                          |
| 2026-12-21 | Visual test         | **เฉพาะ dashboard** · `threshold: 0.05`, `maxDiffPixels: 100` จากการวัด                              | กราฟ SVG ตรวจด้วย role ไม่ได้ · ค่าเริ่มต้นมองฟ้ากับเขียวเป็นสีเดียวกัน ([notes](docs/notes/week4-day2.md))                                                         | ทุกหน้า · ค่าเริ่มต้น `threshold: 0.2`                                                  |
| 2026-12-21 | Design system       | **component กลางชิ้นเล็ก + `DataTable` สำหรับตารางอ่านอย่างเดียว** · tone แทนชื่อสี                           | ตารางใหญ่มีพฤติกรรมเฉพาะ รวมเป็นตัวเดียวได้ props หลายสิบตัว ([notes](docs/notes/week4-day4.md))                                                               | `DataTable` ตัวเดียวทุกตาราง                                                         |
| 2026-12-21 | CI/CD               | **รันทุก push ทุก branch · แยก job · preview บน Netlify**                                              | CI เดิมรันแค่ PR/main → install พังตั้งแต่วัน 4 โดยไม่มีใครรู้ ([notes](docs/notes/week4-day5.md))                                                                | รันเฉพาะ PR · job เดียว                                                             |
| 2026-12-21 | GIF เดโม            | **อัดด้วย Playwright จากสคริปต์** (`pnpm demo:gif`)                                                     | อัดใหม่ได้ภาพเดิมทุกครั้งที่หน้าตาเปลี่ยน · สคริปต์ล้มถ้าหาปุ่มไม่เจอ แทนที่จะอัดภาพผิด ([notes](docs/notes/week4-day6.md))                                                  | อัดหน้าจอด้วยมือ                                                                      |
| 2026-12-23 | test ที่ล้มแบบสุ่ม       | **เพิ่มหลักฐานที่เห็นตอนล้ม ไม่เพิ่ม retry/timeout** · unit: ท้าย log เป็น annotation · e2e: `mswStarted`       | ทำซ้ำไม่ได้และไม่รู้สาเหตุ · retry ซ่อนปัญหา · reporter เดิมไม่รายงาน worker ที่ตาย ([notes](docs/notes/week4-followup.md))                                        | `retries` ใน config · ขยาย timeout                                                |
| 2026-12-23 | ภาพต้นแบบ Linux      | **E2E บน CI รันใน image ของ Playwright** · ภาพสร้างในเครื่องด้วย `pnpm e2e:baseline:linux`               | ภาพที่สร้างใน image ต่างจากเครื่องของ GitHub 22,128 pixel (font) · image เดียวกัน = ได้ภาพเดียวกันทุก byte ([notes](docs/notes/week4-followup.md))                | ให้ CI สร้างภาพเอง (เทียบกับตัวเอง = ไม่ได้ตรวจอะไร) · ใส่ web font ในแอป (bundle ใหญ่ขึ้น)  |
| 2026-12-23 | เซลล์ตาราง Proposals | **เซลล์ข้อมูลเป็น `<td>` ธรรมดา · style อยู่ที่ตารางครั้งเดียว** (หัวตารางยังเป็น `TableCell`)                    | ข้อมูลใหม่มาถึง: component −32% · หน้าตาเท่าเดิม (ภาพ 0 pixel ต่าง) · ราคา: แก้ `MuiTableCell` ใน theme ต้องแก้ตามที่ตาราง ([notes](docs/notes/week4-followup.md)) | virtualize · `useDeferredValue` · ย้ายแค่ `sx` (วัดแล้วไม่มีผล)                         |
| 2026-12-23 | ได้ 403 ระหว่างใช้งาน  | **โหลดผู้ใช้ใหม่จาก `/api/me` ก่อนส่ง error ต่อ** · mock เก็บบทบาทที่เซิร์ฟเวอร์ (`mock.roleChanges`)            | สิทธิ์ถูกเปลี่ยนระหว่างใช้งาน → ปุ่มหายพร้อมข้อความ ไม่ต้อง reload · `/api/me` มีอยู่แล้วและไม่หมุน token ([notes](docs/notes/week4-followup.md))                         | refresh token เมื่อได้ 403 · logout · ส่ง request ซ้ำ                                  |
