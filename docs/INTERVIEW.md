# คลังคำถามเทคนิค

ฝึกตอบออกเสียงข้อละ 2–3 นาที แล้วดูว่าครอบคลุม "ประเด็นที่ควรมี" ครบไหม ถ้าข้อไหนอ้างถึงโค้ดใน repo นี้ได้ ให้จดลิงก์ไฟล์ไว้ใต้ข้อนั้น

## สัปดาห์ 1: Server state

1. **server state กับ client state ต่างกันอย่างไร ทำไมไม่เก็บข้อมูลจาก API ไว้ใน Redux ทั้งหมด**
   - ประเด็นที่ควรมี: server state มีเจ้าของคือเซิร์ฟเวอร์ ข้อมูลเก่าได้ (stale) ต้อง sync, cache, dedupe และ refetch · client state เป็นของ UI ล้วนๆ · ถ้าเก็บใน Redux เองต้องเขียนเรื่องพวกนี้ซ้ำเอง
   - โค้ดใน repo: [queryClient.ts](../src/api/queryClient.ts) · [queryKeys.ts](../src/api/queryKeys.ts) · client state: [session.ts](../src/features/session/session.ts) · [notes วัน 1](notes/week1-day1.md)
2. **`staleTime` กับ `gcTime` ต่างกันอย่างไร ตั้งค่าอย่างไรกับหน้าจอ proposal**
   - โค้ดใน repo: [QueryLab.tsx](../src/features/proposals/QueryLab.tsx) (สลับ staleTime ดูผลสด) · `staleTime: 'static'` ใน [locations.ts](../src/api/locations.ts) · ผลทดลอง focus refetch ใน [notes วัน 1](notes/week1-day1.md)
3. **ผู้ใช้พิมพ์ค้นหาเร็ว แล้วผลของคำเก่ามาถึงทีหลังและทับผลใหม่ จะป้องกันอย่างไร**
   - ประเด็นที่ควรมี: ใส่ค้นหาไว้ใน query key, debounce, AbortController/`signal`, ทำไม key ที่ถูกต้องแก้ปัญหานี้ได้
   - โค้ดใน repo: [RaceLabPage.tsx](../src/features/race-lab/RaceLabPage.tsx) (3 วิธีเทียบกัน) · [SearchBox.tsx](../src/components/SearchBox.tsx) · [useDebouncedCallback.ts](../src/hooks/useDebouncedCallback.ts) · [notes วัน 3](notes/week1-day3.md)
4. **อธิบาย optimistic update ตั้งแต่ต้นจนจบ และเมื่อไรไม่ควรใช้**
   - ประเด็นที่ควรมี: `onMutate` (cancel query → snapshot → set) → `onError` (rollback) → `onSettled` (invalidate) · ไม่ควรใช้เมื่อผลลัพธ์ขึ้นกับการคำนวณฝั่งเซิร์ฟเวอร์ หรือเมื่อ rollback แล้วผู้ใช้จะสับสน
   - โค้ดใน repo: [useProposalDecision.ts](../src/features/proposals/useProposalDecision.ts) (rollback ทีละแถว ไม่ใช่ snapshot ทั้ง list) · [notes วัน 5](notes/week1-day5.md)
5. **retry ทุก error ได้ไหม**
   - ประเด็นที่ควรมี: ไม่ควร retry 4xx · 429 ให้เคารพ `Retry-After` · exponential backoff · idempotency ของ POST
   - โค้ดใน repo: [retryPolicy.ts](../src/api/retryPolicy.ts) · [client.ts](../src/api/client.ts) (`NetworkError`, `retryAfterMs`) · [QueryBoundary.tsx](../src/components/QueryBoundary.tsx) · [notes วัน 4](notes/week1-day4.md)
6. **ทำไมเก็บฟิลเตอร์ไว้ใน URL**
   - โค้ดใน repo: [search.ts](../src/features/proposals/search.ts) (Zod schema) · [routes/proposals.tsx](../src/routes/_authenticated/proposals.tsx) · [notes วัน 2](notes/week1-day2.md)

## สัปดาห์ 2: ตาราง ฟอร์ม และ state

7. **ต้องแสดง 100,000 แถว จะทำอย่างไร**
   - ประเด็นที่ควรมี: ถามก่อนว่าผู้ใช้ต้องเห็นทั้งหมดจริงไหม · ใช้ server-side pagination เป็นค่าเริ่มต้น · ถ้าต้องโหลดมาฝั่ง client จริงให้ใช้ virtualization (ขนาดแถวคงที่หรือวัดเอา, overscan) · sort/filter ใน worker หรือที่ server · ปัญหาที่ตามมาคือ Ctrl+F ใช้ไม่ได้และ screen reader อ่านไม่ครบ
8. **sort/filter ฝั่ง server กับฝั่ง client เลือกอย่างไร**
9. **validation ข้ามฟิลด์ และ error จากเซิร์ฟเวอร์ ควรแสดงอย่างไร**
10. **Zustand, Redux Toolkit, Context เลือกอย่างไร**
11. **ทำให้ตารางใช้ด้วยคีย์บอร์ดได้อย่างไร**
12. **บันทึก parameter แล้วได้ 409 จะออกแบบ UX อย่างไร**

## สัปดาห์ 3: Performance, กราฟ, RBAC

13. **component จะ re-render เมื่อไร**
    - ประเด็นที่ควรมี: state ของตัวเองเปลี่ยน, parent render, context เปลี่ยน · props ที่ไม่เปลี่ยนไม่ได้ทำให้ข้ามการ render โดยอัตโนมัติ ถ้าไม่ได้ใช้ `memo`
14. **ใช้ `useMemo` / `useCallback` ทุกที่ได้ไหม ถ้าใช้ React Compiler แล้วยังต้องใช้อยู่ไหม**
15. **เล่าตัวอย่างที่หาจุดช้าด้วย Profiler แล้วแก้ได้ มีตัวเลขก่อนและหลัง** ← ใช้งานจริงจากสัปดาห์ 3
16. **ลดขนาด bundle อย่างไร และกันไม่ให้กลับมาใหญ่อีกได้อย่างไร**
17. **กราฟ forecast เทียบยอดจริง มีกับดักอะไรบ้าง**
    - ประเด็นที่ควรมี: ช่วงที่ไม่มีข้อมูลกับค่าศูนย์ไม่เหมือนกัน · แกน Y · เขตเวลา · การรวมข้อมูล (ผลรวมหรือค่าเฉลี่ย) · สีที่คนตาบอดสีแยกได้
18. **frontend ทำ RBAC ได้แค่ไหน**
    - ประเด็นที่ควรมี: ทำได้แค่เรื่อง UX การบังคับสิทธิ์จริงอยู่ที่ API · กำหนด permission เป็น action ไม่ผูกกับชื่อบทบาท · ตอบ 403 แล้วควรแสดงอะไร
19. **token หมดอายุพร้อมกันหลาย request จะ refresh อย่างไรให้เรียกแค่ครั้งเดียว**

## สัปดาห์ 4: Testing, debugging, CI/CD

20. **unit, integration, E2E แบ่งสัดส่วนอย่างไร ทำไม**
21. **test แบบไหนที่เปราะ แล้วแก้อย่างไร**
    - ประเด็นที่ควรมี: ไม่ทดสอบรายละเอียดภายใน · ใช้ query ตาม role · mock ที่ชั้น network (MSW) แทนการ mock module
22. **ผู้ใช้แจ้งว่า "กดอนุมัติแล้วไม่ขึ้น" จะ debug อย่างไรทีละขั้น**
    - ประเด็นที่ควรมี: เริ่มจากทำให้เกิดซ้ำ → ดูแท็บ Network (request ถูกยิงไหม, status, payload) → Query Devtools (cache ถูก invalidate ไหม) → React DevTools → log + request id → แยกให้ได้ว่าปัญหาอยู่ที่ UI, network หรือ API
23. **กัน UI regression อย่างไร**
24. **CI ของ frontend ควรมีขั้นไหนบ้าง และเรียงลำดับอย่างไร**

## ออกแบบระบบ (ตอบด้วยการวาดบนกระดาน)

25. **ออกแบบหน้า "ตรวจและอนุมัติ proposal" สำหรับผู้ใช้ 200 คน ที่ต้องอนุมัติวันละ 5,000 รายการ**
    - ประเด็นที่ควรมี: แบ่งโครงสร้าง component · server state กับ client state · bulk action ที่สำเร็จบางส่วน · concurrency (มีคนอนุมัติไปก่อนแล้ว) · audit · คีย์ลัด · performance · วิธีทดสอบ
26. **ออกแบบ design system สำหรับทีม 5 ทีม** ให้ครอบคลุม token, component, เอกสาร, เวอร์ชัน และการย้ายจากของเก่า
