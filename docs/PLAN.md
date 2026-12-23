# แผนฝึก 4 สัปดาห์

ใช้เวลาวันละประมาณ 1–1.5 ชั่วโมง สัปดาห์ละ 5 วัน และใช้วันที่ 6 ทบทวน ถ้าวันไหนทำไม่ทันให้เลื่อนไปทำต่อ ไม่ต้องข้าม เพราะแต่ละสัปดาห์ต่อยอดจากสัปดาห์ก่อนหน้า

ทุกวันมีโครงเดียวกัน: **อ่าน (15 นาที) → ลงมือทำ (45–60 นาที) → จด LESSONS.md (5 นาที)**

---

## สัปดาห์ 0: ตั้งโปรเจกต์ (1–2 วัน)

- [x] สร้างโปรเจกต์ Vite + React + TS และเปิด `strict: true` ใน tsconfig
- [x] ติดตั้ง ESLint + Prettier + Vitest แล้วตั้ง script `lint`, `typecheck`, `test` (ใช้ **oxlint** แทน ESLint ตาม template ของ Vite ตอนนี้ · README หัวข้อ Decisions)
- [x] ติดตั้ง MSW และเขียนตัวสร้างข้อมูลตาม [DOMAIN.md](DOMAIN.md): สินค้า 5,000 SKU, สาขา 50 แห่ง, proposal 20,000 รายการ
  - ใช้ seed ตายตัว เช่น `@faker-js/faker` + `faker.seed(42)` ข้อมูลจะออกมาเหมือนเดิมทุกครั้ง ทำให้เทสต์และการวัดผลเทียบกันได้
- [x] เขียน handler ตาม [API.md](API.md) โดยมีโหมด **ช้าแบบสุ่ม (200–1500ms)** และ **error แบบสุ่ม** ปรับค่าได้ผ่าน `localStorage` หรือ query string
- [x] ตั้ง GitHub Actions ที่รัน lint, typecheck และ test

✅ **ผ่านเมื่อ:** รัน `pnpm dev` แล้วเรียก `/api/proposals?page=1` ได้ข้อมูลกลับมา และ CI เขียว

---

## สัปดาห์ 1: Server state ด้วย TanStack Query

**เป้าหมาย:** แยก server state ออกจาก UI ได้ จัดการ cache, retry, error และ race condition ได้ถูกต้อง

| วัน  | หัวข้อ                         | งานที่ต้องทำ                                                                                                                                 |
| --- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | พื้นฐาน Query                  | ตั้ง `QueryClient` · หน้า Proposals ดึงหน้าแรกมาแสดง · ออกแบบ query key ให้เป็นระบบ (ทำ query key factory)                                       |
| 2   | Pagination + ฟิลเตอร์ใน URL    | ทำ page, pageSize, search, status, store · เก็บไว้ใน URL search params · ใช้ `placeholderData: keepPreviousData` ให้ตารางไม่กระพริบ             |
| 3   | Race condition + ค้นหา        | debounce ช่องค้นหา (300ms) · ส่ง `signal` เข้า fetch ให้ยกเลิก request เก่าได้ · ทดลองพิมพ์เร็วๆ แล้วดูแท็บ Network                                     |
| 4   | Error + retry                | ตั้ง retry แยกตามชนิด error (4xx ไม่ retry, 5xx retry 2 ครั้ง) · ใช้ Error Boundary คู่กับ `throwOnError` · มีปุ่ม "ลองใหม่" · แสดง request id ใน error |
| 5   | Mutation + optimistic update | ปุ่ม Approve / Reject แบบ optimistic → rollback ใน `onError` → invalidate ใน `onSettled` · ทดสอบโดยเปิด error 50%                            |
| 6   | ทบทวน                        | ตอบคำถามสัปดาห์ 1 ใน [INTERVIEW.md](INTERVIEW.md) ให้ได้โดยไม่เปิดดูโค้ด                                                                          |

✅ **ผ่านเมื่อ:**

- กด back/forward ในเบราว์เซอร์แล้วฟิลเตอร์กับหน้าที่อยู่กลับมาถูกต้อง
- พิมพ์ค้นหาเร็วๆ แล้วผลลัพธ์ตรงกับคำล่าสุดเสมอ
- กด Approve ตอน API error แล้ว UI ย้อนกลับเป็นสถานะเดิม พร้อมแสดงข้อความที่ผู้ใช้อ่านเข้าใจ

📚 tanstack.com/query (Guides: Query Keys, Paginated Queries, Optimistic Updates, Query Cancellation)

---

## สัปดาห์ 2: ตาราง, virtualization, ฟอร์ม และ client state

**เป้าหมาย:** ทำหน้าจอข้อมูลเยอะที่ใช้งานลื่นและใช้ด้วยคีย์บอร์ดได้

| วัน  | หัวข้อ                   | งานที่ต้องทำ                                                                                                                                                            |
| --- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | TanStack Table         | นิยามคอลัมน์แบบ type-safe · sort และ filter แบบ **server-side** (`manualSorting`, `manualFiltering`, `manualPagination`)                                                |
| 2   | ฟีเจอร์ตาราง             | เลือกหลายแถว + bulk approve · ปักหมุดคอลัมน์ SKU · ซ่อนหรือแสดงคอลัมน์ · จำความกว้างคอลัมน์ไว้                                                                                    |
| 3   | Virtualization         | หน้า "All exceptions" ดึงข้อมูล 50,000 แถวมาไว้ฝั่ง client · ใช้ TanStack Virtual · วัด FPS ก่อนและหลัง (Chrome Performance panel)                                              |
| 4   | ฟอร์ม                   | หน้าแก้ Replenishment Parameter ด้วย React Hook Form + Zod · validation ข้ามฟิลด์ (`min ≤ reorderPoint ≤ max`) · แสดง error จาก server ตรงฟิลด์ที่ผิด · เตือนเมื่อปิดหน้าโดยยังไม่บันทึก |
| 5   | Client state           | ใช้ Zustand เก็บแถวที่เลือก, density ของตาราง และ drawer รายละเอียด · ลองเขียน slice เดียวกันด้วย Redux Toolkit แล้วจดข้อดีข้อเสียลง LESSONS                                        |
| 6   | Accessibility ของตาราง | เลื่อนด้วยปุ่มลูกศร (role `grid`) · จัด focus ตอนเปิดและปิด drawer · รัน axe                                                                                                   |

✅ **ผ่านเมื่อ:**

- ตาราง 50,000 แถวเลื่อนได้ราว 60fps และ DOM มีแถวไม่เกินประมาณ 50 แถวในแต่ละช่วงเวลา
- ทำ flow "ฟิลเตอร์ → เลือก 10 แถว → อนุมัติ" ได้ด้วยคีย์บอร์ดอย่างเดียว
- อธิบายได้ว่าข้อมูลแต่ละอย่างในหน้านี้เป็น server state หรือ client state เพราะอะไร

📚 tanstack.com/table · tanstack.com/virtual · react-hook-form.com · zod.dev · zustand docs

---

## สัปดาห์ 3: Performance, กราฟ และ RBAC

**เป้าหมาย:** วัดผลก่อนปรับเสมอ แสดงข้อมูลในกราฟให้ถูกต้อง และคุมสิทธิ์ตามบทบาทได้

| วัน  | หัวข้อ           | งานที่ต้องทำ                                                                                                                                                                                |
| --- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | React Profiler | บันทึกการ re-render ตอนพิมพ์ในช่องฟิลเตอร์ · หาจุดที่ render เกินจำเป็น · แก้ด้วยการย้าย state ลงไปใกล้ที่ใช้ก่อน แล้วค่อยใช้ `memo` / `useMemo` · จดตัวเลขก่อนและหลัง                                             |
| 2   | Bundle         | code split ตาม route ด้วย `React.lazy` · ดูขนาดด้วย `vite-bundle-visualizer` · หาไลบรารีที่ใหญ่เกินจำเป็น · ตั้ง `size-limit` ใน CI                                                                 |
| 3   | กราฟ           | Dashboard: กราฟเส้น forecast เทียบสต๊อกจริงราย SKU · กราฟแท่งจำนวน exception แยกตามประเภท · ระวังเรื่องแกนเริ่มที่ 0, จุดที่ไม่มีข้อมูลห้ามวาดเป็นศูนย์, เขตเวลา และการรวมข้อมูลรายวันเป็นรายสัปดาห์                  |
| 4   | Auth + RBAC    | login ปลอม (MSW ออก token) · บทบาท `planner` / `approver` / `viewer` · route guard · ทำ hook `can('proposal:approve')` · ปุ่มที่ไม่มีสิทธิ์ให้ซ่อนหรือ disable พร้อมเหตุผล · ฝั่ง API ปลอมต้องตอบ 403 ด้วย |
| 5   | Token refresh  | จำลอง token หมดอายุ → refresh ครั้งเดียว แม้มีหลาย request ชนกัน → ถ้า refresh ไม่ผ่านให้ logout                                                                                                    |
| 6   | ทบทวน          | เขียนหัวข้อ "Performance" ใน README พร้อมตารางตัวเลขและภาพจาก Profiler                                                                                                                        |

✅ **ผ่านเมื่อ:**

- มีตัวเลขยืนยันว่าดีขึ้นจริง อย่างน้อย 2 ค่า เช่น เวลา commit ของ render และขนาด JS ของหน้าแรก
- CI ล้มจริงเมื่อ bundle เกินเกณฑ์ (ลองทำให้ล้มดูหนึ่งครั้ง)
- viewer เห็นปุ่มอนุมัติแต่กดไม่ได้ และถ้ายิง API ตรงๆ ก็ได้ 403

📚 react.dev (Render and Commit, You Might Not Need an Effect, `<Profiler>`) · web.dev (Web Vitals) · recharts.org

---

## สัปดาห์ 4: Testing, debugging, design system และ CI/CD

**เป้าหมาย:** ทำให้คุณภาพตรวจซ้ำได้อัตโนมัติ และหาสาเหตุปัญหาข้ามชั้นได้เป็นระบบ

| วัน  | หัวข้อ             | งานที่ต้องทำ                                                                                                                                                    |
| --- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Integration test | Testing Library + MSW: ทดสอบ flow "ฟิลเตอร์ → approve → error → rollback" · ทดสอบตามที่ผู้ใช้เห็น (`getByRole`) ไม่ทดสอบรายละเอียดภายใน                                |
| 2   | E2E + a11y       | Playwright: flow หลัก 3 เส้น + axe ทุกหน้า + visual snapshot ของ dashboard                                                                                       |
| 3   | Debugging        | ใส่ bug ไว้ 3 จุดแล้วหาเอง: (1) query key ผิดทำให้ cache ปนกัน (2) effect วนลูป (3) API ส่ง field เป็น `null` · จดวิธีที่หาเจอ เช่น Network, React DevTools, Query Devtools |
| 4   | Design system    | ทำ component กลาง ได้แก่ `DataTable`, `FilterBar`, `StatusChip`, `EmptyState`, `ErrorState` · ปรับ theme · ทำ Storybook ทุก state                                |
| 5   | CI/CD            | แยก job: lint → typecheck → unit → e2e → size-limit · preview deploy ทุก PR · มี badge ใน README                                                               |
| 6   | ปิดโปรเจกต์        | อัด GIF เดโม · README ส่วน Architecture, Decisions และ Performance · ตอบคำถามใน INTERVIEW.md ครบ                                                               |

✅ **ผ่านเมื่อ:**

- CI เขียวทุกขั้น และมี test ที่ล้มจริงเมื่อลบ rollback logic ทิ้ง
- Storybook แสดง component หลักครบทั้ง loading, empty, error และ success
- อธิบาย bug ทั้ง 3 จุดได้ว่าใช้เครื่องมืออะไรหาเจอ

📚 testing-library.com (Guiding Principles, Queries priority) · mswjs.io · playwright.dev · storybook.js.org

---

## ทบทวนแทรกได้ตลอด

- **CSS:** Grid, `minmax`, container queries, `position: sticky` สำหรับหัวตารางและคอลัมน์ที่ปักหมุด, ตารางกว้างบนจอเล็ก
- **อ่านโค้ดของไลบรารี:** เปิดดูว่า TanStack Query ตัดสินใจ refetch ตอนไหน (`staleTime`, window focus, reconnect)
- **เปลี่ยน UI library:** ลองเปลี่ยนจาก MUI เป็น Ant Design แค่หน้าเดียว ดูว่า component กลางที่ทำไว้ช่วยลดงานได้แค่ไหน
