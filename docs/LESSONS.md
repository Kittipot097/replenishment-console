# บันทึกการเรียนรู้

จดทุกวัน แม้มีแค่บรรทัดเดียว ปัญหาที่เคยติดจะกลายเป็นเรื่องที่เล่าตอนสัมภาษณ์ได้ดีที่สุด

## แม่แบบ

```
### YYYY-MM-DD · สัปดาห์ X วัน Y · <หัวข้อ>
- เจออะไร:
- สาเหตุจริง:
- แก้อย่างไร:
- หาเจอด้วยวิธีไหน (Network / DevTools / Profiler / อ่านเอกสาร):
- ครั้งหน้าจะทำต่างไปอย่างไร:
```

---

<!-- เริ่มจดด้านล่างนี้ -->

### 2026-12-14 · สัปดาห์ 0 · ตั้งโปรเจกต์ + mock API

- เจออะไร: (1) typecheck ล้มเพราะใช้ `worker.start({ onUnhandledRequest })` ไม่ได้ (2) รัน `pnpm add` แล้ว script ที่เพิ่งเพิ่มใน `package.json` หายไป (3) pnpm ค้างไม่ขยับ
- สาเหตุจริง: (1) MSW 3 เปลี่ยนชื่อ option เป็น `onUnhandledFrame` (2) `pnpm add` ที่รันอยู่อ่าน `package.json` ตอนเริ่ม แล้วเขียนทับตอนจบ ทำให้ที่แก้ไประหว่างนั้นหายหมด (3) น่าจะค้างเพราะรอให้ตอบคำถามใน terminal แต่ยังไม่ได้ยืนยันสาเหตุ
- แก้อย่างไร: (1) อ่าน type ใน `node_modules/msw/lib/**/index.d.ts` แล้วเปลี่ยนชื่อตาม (2) ใส่ script ใหม่หลัง pnpm ทำงานเสร็จ (3) รันใหม่โดยใส่ `CI=true`
- หาเจอด้วยวิธีไหน: ข้อความ error ของ `tsc` → อ่านไฟล์ `.d.ts`
- ครั้งหน้าจะทำต่างไปอย่างไร: พอขึ้นเวอร์ชัน major ให้อ่าน type หรือ migration guide ก่อนเขียนจากความจำ · test ผ่านตั้งแต่รอบแรกยังไว้ใจไม่ได้ ต้องลองทำให้มันล้ม (ลบการเช็ก `version` ออกแล้ว test ล้มจริง จึงเชื่อได้)

### 2026-12-15 · สัปดาห์ 1 วัน 1 · พื้นฐาน TanStack Query (Claude เขียน · รายละเอียดอยู่ใน docs/notes/week1-day1.md)

- เจออะไร: (1) ตอน dev หน้า Proposals ยิง `/api/proposals` 2 ครั้งพร้อมกัน (2) test ผ่านทีละตัว แต่พอรันทั้งชุดเจอ "multiple elements with role alert"
- สาเหตุจริง: (1) StrictMode ทำ mount → unmount → mount และเมื่อ queryFn อ่าน `signal` ไปแล้ว การที่ observer หายหมดทำให้ request ถูกยกเลิก (`query.js` → `removeObserver`) แล้วยิงใหม่ตอน mount รอบสอง · production ยิงครั้งเดียว (2) Testing Library จะ cleanup เองเฉพาะเมื่อเปิด Vitest `globals`
- แก้อย่างไร: (1) ไม่ต้องแก้ เพราะเป็นพฤติกรรมที่ถูกต้อง (2) เรียก `cleanup()` ใน `afterEach` ของ setup
- หาเจอด้วยวิธีไหน: (1) `performance.getEntriesByType('resource')` เห็นเวลาห่างกัน 1ms → อ่าน source ของ query-core (2) อ่านข้อความ error แล้วเห็นว่ามี DOM จาก test ก่อนค้างอยู่
- ครั้งหน้าจะทำต่างไปอย่างไร: ตอนนับ request ด้วย `performance` ต้องกรองด้วย `pathname ===` เพราะ `includes('/api/proposals')` ไปเจอไฟล์ `/src/api/proposals.ts` ด้วย ทำให้นับเกิน
- ⬜ (ของคุณ) เขียนด้วยคำพูดของตัวเองหลังทำแบบฝึกข้อ 6 ใน notes:

### 2026-12-15 · สัปดาห์ 1 วัน 2 · Pagination + ฟิลเตอร์ใน URL (Claude เขียน · รายละเอียดอยู่ใน docs/notes/week1-day2.md)

- เจออะไร: test ของ URL ล้ม 5 ตัวพร้อมกัน ทุกตัวบอกว่าได้ `undefined` แทนค่าเริ่มต้น เช่น `page`
- สาเหตุจริง: test อ่าน `router.state.location.search` ซึ่งเป็นค่าใน URL หลัง `stripSearchParams` (ค่าเริ่มต้นถูกตัดทิ้ง) แอปทำงานถูกต้อง แต่ test อ่านผิดที่
- แก้อย่างไร: อ่านจาก `router.state.matches.at(-1).search` ซึ่งผ่าน schema แล้ว
- หาเจอด้วยวิธีไหน: ข้อความ error ของ assertion (`expected {} to match { page: 1 }`) → นึกได้ว่า URL ถูก strip
- ครั้งหน้าจะทำต่างไปอย่างไร: เวลามีการแปลงข้อมูลหลายชั้น (URL ดิบ → middleware → schema) ให้รู้ก่อนว่ากำลังอ่านจากชั้นไหน
- ⬜ (ของคุณ) เขียนด้วยคำพูดของตัวเองหลังทำแบบฝึกข้อ 6 ใน notes:
