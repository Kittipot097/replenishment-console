# คลังคำถามเทคนิค

ฝึกตอบออกเสียงข้อละ 2–3 นาที แล้วดูว่าครอบคลุม "ประเด็นที่ควรมี" ครบไหม ถ้าข้อไหนอ้างถึงโค้ดใน repo นี้ได้ ให้จดลิงก์ไฟล์ไว้ใต้ข้อนั้น

> **คำตอบตัวอย่าง (สัปดาห์ 4 วัน 6):** ทุกข้อมีคำตอบซ่อนไว้ใน "คำตอบตัวอย่าง" · **ตอบออกเสียงเองก่อนแล้วค่อยเปิด** ถ้าอ่านก่อนจะได้แค่ความรู้สึกว่าเข้าใจ
> คำตอบใช้โครงเดียวกันทุกข้อ: **หลักการ → ตัวอย่างจาก repo นี้ที่มีตัวเลข → ข้อแลกเปลี่ยน** · ตัวเลขทุกตัวมาจาก notes ของวันนั้น (วัดในเครื่องเดียว ตัวเลขเวลาแกว่งได้ จำนวนไม่แกว่ง)
> ข้อ 1–6 และ 13–19 มีเกณฑ์ให้คะแนนตัวเองใน [week1-review.md](notes/week1-review.md) และ [week3-review.md](notes/week3-review.md) ด้วย

## สัปดาห์ 1: Server state

1. **server state กับ client state ต่างกันอย่างไร ทำไมไม่เก็บข้อมูลจาก API ไว้ใน Redux ทั้งหมด**
   - ประเด็นที่ควรมี: server state มีเจ้าของคือเซิร์ฟเวอร์ ข้อมูลเก่าได้ (stale) ต้อง sync, cache, dedupe และ refetch · client state เป็นของ UI ล้วนๆ · ถ้าเก็บใน Redux เองต้องเขียนเรื่องพวกนี้ซ้ำเอง
   - โค้ดใน repo: [queryClient.ts](../src/api/queryClient.ts) · [queryKeys.ts](../src/api/queryKeys.ts) · client state: [session.ts](../src/features/session/session.ts) · [notes วัน 1](notes/week1-day1.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - **server state** = สำเนาของข้อมูลที่คนอื่นเป็นเจ้าของ: เก่าได้ทุกเมื่อ คนอื่นแก้ได้ ต้องตอบเรื่อง cache, โหลดซ้ำเมื่อไร, request ซ้ำกันรวมเป็นอันเดียว, retry, ยกเลิก · **client state** = ของ UI ล้วน ไม่มีใครแก้นอกจากเรา (แถวที่เลือก, density, drawer ไหนเปิดอยู่)
   - ใน repo นี้: ใบเสนอ, parameter, exception อยู่ใน TanStack Query ทั้งหมด · client state เหลือ 3 ที่: URL (ฟิลเตอร์), Zustand 2 store แยกตามอายุ ([tablePrefs.ts](../src/stores/tablePrefs.ts) อยู่ข้าม refresh · [proposalWorkspace.ts](../src/features/proposals/proposalWorkspace.ts) อยู่จนเปลี่ยนผู้ใช้) และ `useState` ในที่ใช้
   - กฎที่ใช้จริง: store **เก็บแค่ id** ไม่ copy ตัว proposal ไป · ถ้า copy กดอนุมัติแล้ว drawer ยังแสดงสถานะเก่า เพราะ mutation แก้ cache ของ Query ไม่ได้แก้ store ([notes สัปดาห์ 2 วัน 5 ข้อ 2.3](notes/week2-day5.md))
   - ทำไมไม่ Redux ทั้งหมด: ต้องเขียน loading/error/stale/dedupe/invalidate เองทุก endpoint · ใช้ RTK Query ได้ (แนวคิดเดียวกับ TanStack Query) แต่ไม่ใช่ "เก็บใน slice เอง"

   </details>

2. **`staleTime` กับ `gcTime` ต่างกันอย่างไร ตั้งค่าอย่างไรกับหน้าจอ proposal**
   - โค้ดใน repo: [QueryLab.tsx](../src/features/proposals/QueryLab.tsx) (สลับ staleTime ดูผลสด) · `staleTime: 'static'` ใน [locations.ts](../src/api/locations.ts) · ผลทดลอง focus refetch ใน [notes วัน 1](notes/week1-day1.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - `staleTime` = ข้อมูล "สด" ได้นานแค่ไหน · ระหว่างสดจะไม่ refetch เองตอน mount / focus / reconnect · `gcTime` = query ที่**ไม่มีใครใช้แล้ว**อยู่ใน cache ได้นานแค่ไหนก่อนถูกลบ (ค่าเริ่มต้น 5 นาที) · สองตัวไม่เกี่ยวกัน: ข้อมูลเก่าแล้วก็ยังอยู่ใน cache ให้แสดงก่อนระหว่างโหลดใหม่ได้
   - เลือกตามว่า "ข้อมูลเปลี่ยนเร็วแค่ไหน และโหลดแพงแค่ไหน":
     - proposals = `0` (ค่าเริ่มต้น): หลายคนอนุมัติพร้อมกัน ข้อมูลเก่าทำให้กดอนุมัติใบที่คนอื่นทำไปแล้ว · ใช้ `keepPreviousData` ให้ตารางไม่ว่างระหว่างเปลี่ยนหน้า
     - exceptions = 5 นาที: โหลดทีละ 13.2 MB ทุกครั้งที่สลับแท็บกลับมาไม่คุ้ม · มีปุ่ม "โหลดใหม่" ให้ผู้ใช้เลือกเอง ([exceptions.ts](../src/api/exceptions.ts))
     - สาขา = `'static'`: แทบไม่เปลี่ยน
   - ข้อแลกเปลี่ยน: staleTime ยาว = request น้อยลงแต่ผู้ใช้เห็นของเก่าได้ · ต้องบอกบนจอว่าข้อมูลของเวลาไหน (หน้า exceptions มี "ข้อมูลเมื่อ hh:mm")

   </details>

3. **ผู้ใช้พิมพ์ค้นหาเร็ว แล้วผลของคำเก่ามาถึงทีหลังและทับผลใหม่ จะป้องกันอย่างไร**
   - ประเด็นที่ควรมี: ใส่ค้นหาไว้ใน query key, debounce, AbortController/`signal`, ทำไม key ที่ถูกต้องแก้ปัญหานี้ได้
   - โค้ดใน repo: [RaceLabPage.tsx](../src/features/race-lab/RaceLabPage.tsx) (3 วิธีเทียบกัน) · [SearchBox.tsx](../src/components/SearchBox.tsx) · [useDebouncedCallback.ts](../src/hooks/useDebouncedCallback.ts) · [notes วัน 3](notes/week1-day3.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - ต้นเหตุ: เอาผลของ request ใส่ "ช่องเดียว" โดยไม่ดูว่าเป็นของคำไหน · request ไม่ได้ตอบตามลำดับที่ส่ง
   - Race Lab เปิด `mock.searchRace` (คำสั้นตอบช้ากว่า) แล้วเทียบ 3 วิธีพร้อมกัน:
     - A. `useEffect` + fetch เฉยๆ → ผลของ "S" ทับ "SKU" ได้ (บั๊ก)
     - B. `AbortController` ใน cleanup → ถูก แต่ต้องเขียนเองทุกที่
     - C. `useQuery` ที่ key มีคำค้น → ถูกโดยไม่ต้องเขียนอะไร: ผลของ "S" ลงที่ key ของ "S" · จอแสดง key ของคำปัจจุบันเสมอ
   - เพิ่ม: ส่ง `signal` ให้ fetch (ยกเลิก request ที่ไม่มีใครรอแล้ว ประหยัดเน็ต) · debounce ลดจำนวน request ไม่ใช่ตัวแก้ race (ยังมี 2 request ซ้อนกันได้) · state ของข้อความอยู่ใน `SearchBox` จึงพิมพ์แล้ว render แค่ช่องค้นหา (≤ 1.3ms · 26 component)

   </details>

4. **อธิบาย optimistic update ตั้งแต่ต้นจนจบ และเมื่อไรไม่ควรใช้**
   - ประเด็นที่ควรมี: `onMutate` (cancel query → snapshot → set) → `onError` (rollback) → `onSettled` (invalidate) · ไม่ควรใช้เมื่อผลลัพธ์ขึ้นกับการคำนวณฝั่งเซิร์ฟเวอร์ หรือเมื่อ rollback แล้วผู้ใช้จะสับสน
   - โค้ดใน repo: [useProposalDecision.ts](../src/features/proposals/useProposalDecision.ts) (rollback ทีละแถว ไม่ใช่ snapshot ทั้ง list) · [notes วัน 5](notes/week1-day5.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - `onMutate`: ยกเลิก refetch ที่ค้าง (ไม่อย่างนั้นข้อมูลเก่าที่มาทีหลังทับค่าที่เพิ่งเปลี่ยน) → จำค่าเดิม → เปลี่ยนใน cache ทุกที่ที่มีแถวนี้ (ทุก list + drawer) · `onError`: ย้อนกลับ + บอกผู้ใช้ว่าอะไรไม่สำเร็จ ตอนนี้จอเป็นอย่างไร ทำอะไรต่อได้ (ลองใหม่ / รหัสอ้างอิง) · `onSettled`: โหลดใหม่จากเซิร์ฟเวอร์
   - สิ่งที่ต่างจากตัวอย่างในเอกสาร: **ย้อนเฉพาะแถวที่ล้ม** ไม่ restore snapshot ทั้ง list · กด A แล้ว B ติดกัน A ล้ม → snapshot ของ A จะทำให้ B ย้อนด้วยทั้งที่ B ไม่ได้ล้ม · และโหลดใหม่เฉพาะเมื่อเป็นคำสั่งสุดท้ายที่ค้าง (`invalidateAfterLastWrite`) ไม่อย่างนั้นแถวที่ยังรอจะกระพริบกลับ
   - test: [approveFlow.test.tsx](../src/features/proposals/approveFlow.test.tsx) ล้มเมื่อลบ rollback ทิ้ง (เกณฑ์ผ่านสัปดาห์ 4) · แต่ต้องทำให้รายการที่โหลดใหม่มาช้าด้วย ไม่อย่างนั้นข้อมูลจริงมาถึงเร็วจน test ผ่านแม้ไม่มี rollback ([notes สัปดาห์ 4 วัน 1 ข้อ 4.2](notes/week4-day1.md))
   - ไม่ใช้เมื่อ: ผลขึ้นกับเซิร์ฟเวอร์ · **สำเร็จบางส่วนเป็นเรื่องปกติ** เช่น อนุมัติหลายรายการ ([useBulkApprove.ts](../src/features/proposals/useBulkApprove.ts)) ถ้าเปลี่ยนทั้ง 10 แถวก่อนแล้ว 2 แถวเด้งกลับ ผู้ใช้ต้องไล่หาเองว่าแถวไหน → แสดง "กำลังบันทึก" แล้วใส่เฉพาะผลที่เซิร์ฟเวอร์ยืนยัน

   </details>

5. **retry ทุก error ได้ไหม**
   - ประเด็นที่ควรมี: ไม่ควร retry 4xx · 429 ให้เคารพ `Retry-After` · exponential backoff · idempotency ของ POST
   - โค้ดใน repo: [retryPolicy.ts](../src/api/retryPolicy.ts) · [client.ts](../src/api/client.ts) (`NetworkError`, `retryAfterMs`) · [QueryBoundary.tsx](../src/components/QueryBoundary.tsx) · [notes วัน 4](notes/week1-day4.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - ไม่ได้ · retry เฉพาะที่ "ลองอีกทีอาจผ่าน": เน็ตหลุด, 5xx, 408, 429 · 400/401/403/404/409 ส่งซ้ำก็ได้คำตอบเดิม และทำให้ผู้ใช้รอ error นานขึ้น (ค่าเริ่มต้นของ TanStack Query คือ retry 3 ครั้งทุก error = 4 request)
   - repo นี้: สูงสุด 2 ครั้ง (รวม 3 request) · backoff เพิ่มเป็นสองเท่า · 429 รอตาม `Retry-After` ถ้าเกิน 30 วินาทีไม่รอ แสดง error ให้ผู้ใช้ตัดสินใจเอง
   - mutation ไม่ retry เอง: POST ซ้ำอาจทำซ้ำ (อนุมัติสองครั้ง, สั่งของสองรอบ) · ถ้าจะ retry ต้องมี idempotency key ให้เซิร์ฟเวอร์รู้ว่าเป็นคำสั่งเดิม · ข้อยกเว้นที่ทำ: 401 ตอน token หมด ส่งซ้ำ 1 ครั้งหลัง refresh เพราะเซิร์ฟเวอร์ยังไม่ได้ทำอะไรเลย (ข้อ 19)
   - ระหว่าง retry: มีข้อมูลเก่าอยู่แล้ว → แสดงข้อมูลเก่า + แถบเตือนเล็ก ไม่แทนทั้งหน้าด้วย error ([QueryBoundary.tsx](../src/components/QueryBoundary.tsx))

   </details>

6. **ทำไมเก็บฟิลเตอร์ไว้ใน URL**
   - โค้ดใน repo: [search.ts](../src/features/proposals/search.ts) (Zod schema) · [routes/proposals.tsx](../src/routes/_authenticated/proposals.tsx) · [notes วัน 2](notes/week1-day2.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - ส่งลิงก์ให้เพื่อนร่วมงานแล้วเห็นชุดเดียวกัน · กด back/forward ได้ · reload ไม่หาย · login หมดอายุแล้วกลับมาพร้อมฟิลเตอร์เดิม (`?redirect=` · E2E ของ viewer ตรวจเส้นนี้)
   - URL เป็น**ข้อมูลจากผู้ใช้** ต้องตรวจ: schema ของ Zod ให้ค่าเริ่มต้นเมื่อค่าผิด (`?page=abc` ไม่ทำให้หน้าพัง) · TanStack Router ให้ type ของ search params
   - ตารางไม่ถือ state ของการเรียง/หน้า/ตัวกรองเอง อ่านจาก URL (controlled) · state เดียวไม่ต้อง sync สองที่
   - ราคา: ทุกการเปลี่ยนคือ navigation → ต้องระวัง render ทั้งหน้า (สัปดาห์ 3 วัน 1: URL เปลี่ยนครั้งเดียว ~6,000 component · ย้ายจุดที่อ่าน URL ลงไปใกล้ที่ใช้แล้วเหลือ 512) · ของที่ไม่ควรแชร์ (แถวที่เลือก, drawer) ไม่อยู่ใน URL

   </details>

## สัปดาห์ 2: ตาราง ฟอร์ม และ state

7. **ต้องแสดง 100,000 แถว จะทำอย่างไร**
   - ประเด็นที่ควรมี: ถามก่อนว่าผู้ใช้ต้องเห็นทั้งหมดจริงไหม · ใช้ server-side pagination เป็นค่าเริ่มต้น · ถ้าต้องโหลดมาฝั่ง client จริงให้ใช้ virtualization (ขนาดแถวคงที่หรือวัดเอา, overscan) · sort/filter ใน worker หรือที่ server · ปัญหาที่ตามมาคือ Ctrl+F ใช้ไม่ได้และ screen reader อ่านไม่ครบ
   - โค้ดใน repo: [ExceptionTable.tsx](../src/features/exceptions/ExceptionTable.tsx) · [exceptionColumns.tsx](../src/features/exceptions/exceptionColumns.tsx) · [notes สัปดาห์ 2 วัน 3](notes/week2-day3.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - ถามก่อน: ผู้ใช้ทำอะไรกับ 100,000 แถว · ส่วนใหญ่ต้องการ "หาแถวที่ต้องทำ" → กรอง/แบ่งหน้าที่เซิร์ฟเวอร์ (หน้า Proposals 20,000 รายการทำแบบนี้)
   - ถ้าต้องอยู่ในเครื่องจริง (ไล่ดู เรียงได้ทุกคอลัมน์ทันที) → virtualization · หน้า Exceptions 50,000 แถว วัดก่อน/หลัง: node ทั้งหน้า 500,122 → **451** · เลื่อน 37fps → **60fps** · เปลี่ยนการเรียง 20.9 วินาที → **30–88ms**
   - รายละเอียดที่ทำ: `<table>` จริง + แถวเว้นที่บน/ล่าง (ไม่ใช่ทุกแถว `position: absolute`) จึงใช้ semantics ของตารางได้ · ความสูงแถวตายตัวตาม density · `aria-rowcount` / `aria-rowindex` บอก screen reader ว่ามีทั้งหมดกี่แถว · กล่องที่เลื่อนได้ต้อง focus ได้ (`tabIndex=0`)
   - ราคา: Ctrl+F หาแถวที่ไม่ได้วาดไม่เจอ (ต้องมีช่องค้นหาเอง) · โหลดครั้งละ 13.2 MB (`staleTime` 5 นาที) · 100,000 แถวขึ้นไป: เรียง/กรองใน Web Worker หรือย้ายไปเซิร์ฟเวอร์
   - บั๊กที่ควรเล่า: ได้ 0 แถวเพราะ virtualizer อยู่คนละ component กับกล่องที่เลื่อน (ลำดับการผูก ref) และ router เขียนตำแหน่ง scroll เดิมทับ · ทั้งสองไม่ได้อยู่ในโค้ด virtualization เลย

   </details>

8. **sort/filter ฝั่ง server กับฝั่ง client เลือกอย่างไร**
   - โค้ดใน repo: server: [proposalColumns.tsx](../src/features/proposals/proposalColumns.tsx) (`manual*`) · client: [exceptionColumns.tsx](../src/features/exceptions/exceptionColumns.tsx) (`filteredRowModel` + `sortedRowModel`) · [notes สัปดาห์ 2 วัน 1](notes/week2-day1.md) · [วัน 3 ข้อ 2](notes/week2-day3.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - คำถามเดียวที่ตัดสิน: **ข้อมูลทั้งหมดอยู่ในเครื่องแล้วหรือยัง** · ถ้ามีแค่หน้าเดียว เรียงในเครื่อง = เรียงแค่ 50 แถวที่เห็น ผิด
   - repo นี้ทำทั้งสองแบบ:

     |             | Proposals (server)             | Exceptions (client)                       |
     | ----------- | ------------------------------ | ----------------------------------------- |
     | ข้อมูล        | 20,000 · เปลี่ยนบ่อย (หลายคนอนุมัติ) | 50,000 · โหลดครั้งเดียว                      |
     | เรียงได้      | เฉพาะคอลัมน์ที่เซิร์ฟเวอร์รองรับ       | ทุกคอลัมน์ · ความรุนแรงเรียงตามอันดับ ไม่ใช่ตัวอักษร |
     | เปลี่ยนตัวกรอง | request ใหม่                    | ไม่มี request (test ตรวจ)                   |
     | ความสด      | ใหม่เสมอ                        | เก่าได้ 5 นาที + ปุ่มโหลดใหม่                   |

   - เลือก server เมื่อ: ข้อมูลใหญ่, เปลี่ยนบ่อย, ต้องการสิทธิ์ต่อแถว · เลือก client เมื่อ: ชุดจำกัดและโหลดครั้งเดียวได้, ผู้ใช้สลับเรียง/กรองบ่อยและอยากได้ผลทันที
   - กับดัก: ค่าเริ่มต้นของ TanStack Table ค้นทุกคอลัมน์ที่เป็น string รวม ID และวันที่ ISO → พิมพ์ "2026" เจอทุกแถว · จึงจำกัดช่องค้นหาเฉพาะ SKU และรายละเอียด

   </details>

9. **validation ข้ามฟิลด์ และ error จากเซิร์ฟเวอร์ ควรแสดงอย่างไร**
   - โค้ดใน repo: [parameterSchema.ts](../src/features/parameters/parameterSchema.ts) · [ParameterForm.tsx](../src/features/parameters/ParameterForm.tsx) (`applyServerError`) · [notes สัปดาห์ 2 วัน 4](notes/week2-day4.md)

   <details><summary>คำตอบตัวอย่าง</summary>

   - กฎ `min ≤ จุดสั่งซื้อ ≤ max` อยู่ใน Zod `superRefine` · error ไปลง**ช่องเดียวกับที่เซิร์ฟเวอร์ใส่** (จุดสั่งซื้อ > max → ที่ maxStock) · test เทียบกับ `validateParameter` ของเซิร์ฟเวอร์ 2,000 กรณี ตรงกันทุกกรณี
   - จังหวะ: `mode: 'onTouched'` ไม่เตือนระหว่างพิมพ์ครั้งแรก (พิมพ์ "1" ของ "150" แล้วโดนเตือนว่าน้อยไป) · `deps` ให้แก้ช่องหนึ่งแล้วตรวจช่องที่เกี่ยวข้องใหม่
   - error จากเซิร์ฟเวอร์: 400 + `fields` → ใต้ช่องนั้น เรียงตามลำดับบนจอ และ focus ช่องบนสุด · field ที่ไม่ใช่ช่องในฟอร์ม + ข้อความรวม → บนฟอร์ม · 409 → ข้อ 12 · 500/เน็ตหลุด → ข้อความพร้อมรหัสอ้างอิง
   - ช่องตัวเลขเก็บเป็นข้อความแล้วให้ Zod แปลง ไม่ใช้ `type="number"` (คืน `''` เมื่อพิมพ์ผิด บอกผู้ใช้ไม่ได้ว่าผิดตรงไหน · หมุนล้อเมาส์แล้วค่าเปลี่ยน)
   - mutation test: รอบแรกรอด 5 จาก 10 ทั้งที่ test ผ่านหมด · ตัวอันตราย: ลบ `when` ออกจาก `superRefine` แล้วช่องที่กรอกถูกได้ error ของช่องอื่น

   </details>

10. **Zustand, Redux Toolkit, Context เลือกอย่างไร**
    - โค้ดใน repo: [proposalWorkspace.ts](../src/features/proposals/proposalWorkspace.ts) (Zustand) · [labs/redux/](../src/labs/redux/) (ตัวเดียวกันด้วย RTK) · [workspaceContract.test.ts](../src/labs/workspaceContract.test.ts) · [LESSONS สัปดาห์ 2 วัน 5](LESSONS.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - ก่อนเลือก store: ถามว่ามันเป็น client state จริงไหม · ใน repo นี้ข้อมูลส่วนใหญ่เป็น server state (Query) หรือ URL · client state ที่ต้องอยู่นานกว่า component เหลือแค่แถวที่เลือก, drawer, density, session
    - **Context**: ค่าที่เปลี่ยนไม่บ่อยและทุกคนใต้ provider อ่านทั้งก้อน (theme, QueryClient) · ทุกคนที่ใช้ render ใหม่เมื่อค่าเปลี่ยน ไม่มี selector
    - **Zustand** (gzip 2.1 kB): ไม่ต้องมี Provider · selector เลือกเฉพาะส่วน · `persist` ในตัว · ส่ง updater ของ TanStack Table ต่อได้ตรงๆ · ต้องจำเอง: คืน state เดิมเมื่อไม่มีอะไรเปลี่ยน, ล้าง store ระหว่าง test, ล้างเมื่อเปลี่ยนผู้ใช้
    - **Redux Toolkit** (gzip 21 kB): ทุกการเปลี่ยนเป็น action ที่มีชื่อ (DevTools ดูย้อนหลังได้) · slice ฟังเหตุการณ์ของกัน · action ต้อง serializable (แปลง updater เอง)
    - เลือก Zustand เพราะ client state เหลือน้อยและไม่ซับซ้อน · ถ้าโตจนต้องตามว่า "ใครเปลี่ยนอะไรเมื่อไร" ค่อยพิจารณา RTK · กับดักที่เจอจริง: selector คืน object ใหม่ทุกครั้ง → Zustand v5 วนไม่จบ, react-redux render ทุก dispatch ([selectorPitfalls.test.tsx](../src/labs/selectorPitfalls.test.tsx))

    </details>

11. **ทำให้ตารางใช้ด้วยคีย์บอร์ดได้อย่างไร**
    - โค้ดใน repo: [useGridNavigation.ts](../src/hooks/useGridNavigation.ts) · [useFocusRescue.ts](../src/hooks/useFocusRescue.ts) · [ProposalsPage.keyboard.test.tsx](../src/features/proposals/ProposalsPage.keyboard.test.tsx) · [notes สัปดาห์ 2 วัน 6](notes/week2-day6.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - ตารางที่มีปุ่มทุกแถวแบบธรรมดา = กด Tab ผ่านทุกปุ่ม · หน้า Proposals เดิมมีจุดหยุด Tab **207 จุดต่อหน้า**
    - ทำเป็น `role="grid"` แบบ roving tabindex: ทั้งตารางเป็นจุดหยุด Tab **จุดเดียว** ข้างในเลื่อนด้วยลูกศร / Home / End · เซลล์ที่มีหลายปุ่ม: Enter เข้า, ←→ เลือกปุ่ม, Escape ออก
    - focus ต้องไม่หาย: ทุกครั้งที่ปุ่มที่เพิ่งกดหายไปหรือถูก disabled focus หล่นไปที่ `<body>` โดยไม่มีอะไรเตือน (สัปดาห์ 2 วัน 6 เจอ 4 ทาง เช่น ปุ่มในแถว, ปุ่มใน drawer, dialog ปฏิเสธ) → `useFocusRescue` ย้าย focus ไปที่ใกล้ที่สุด · เปิด drawer แล้วปิด focus กลับที่เดิม
    - ผล: "กรอง → เลือก 10 แถว → อนุมัติ" ด้วยคีย์บอร์ดอย่างเดียว จาก 86 Tab เหลือ 22 · test ทำด้วยคีย์บอร์ดอย่างเดียว · E2E ตรวจว่า focus ring มองเห็นจริง (`.focus()` ใน test ไม่เหมือนกด Tab: `:focus-visible` ต่างกัน)

    </details>

12. **บันทึก parameter แล้วได้ 409 จะออกแบบ UX อย่างไร**
    - โค้ดใน repo: [ParameterForm.tsx](../src/features/parameters/ParameterForm.tsx) (`ConflictPanel`, `base` / `latest`) · [ParameterEditPage.tsx](../src/features/parameters/ParameterEditPage.tsx) · [notes สัปดาห์ 2 วัน 4 ข้อ 2](notes/week2-day4.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - 409 = มีคนบันทึกก่อน (version ไม่ตรง) · ห้าม: บันทึกทับเงียบๆ (งานของอีกคนหาย) และห้ามล้างที่ผู้ใช้พิมพ์ (งานของเราหาย)
    - ทำ: โหลดค่าล่าสุด → แสดงตาราง**เฉพาะช่องที่ต่าง** (ค่าของคุณ / ค่าในระบบ) → ให้เลือก "ใช้ค่าในระบบ (ทิ้งที่ฉันแก้)" หรือ "เก็บค่าของฉันไว้ แล้วบันทึกทับ" · ปุ่มบันทึก disabled จนกว่าจะเลือก
    - กลไก: ฟอร์มจำ `base` (version ตอนเริ่มแก้ ใช้ตอนบันทึก) แยกจาก `latest` (ค่าล่าสุดจาก query) · `key` ของฟอร์มเป็น `sku|สาขา` **ไม่มี version** · ถ้าใส่ version: 409 → refetch → version ใหม่ → ฟอร์ม mount ใหม่ → ที่พิมพ์หายตรงจังหวะที่ผู้ใช้ต้องการมันที่สุด
    - ที่ไปต่อได้: แสดงว่าใครแก้เมื่อไร · ถ้าช่องที่ต่างไม่ทับกัน รวมให้อัตโนมัติ (merge) · test ทำ 409 ด้วยการแก้ db ระหว่าง test ไม่ใช่ mock คำตอบ

    </details>

## สัปดาห์ 3: Performance, กราฟ, RBAC

13. **component จะ re-render เมื่อไร**
    - ประเด็นที่ควรมี: state ของตัวเองเปลี่ยน, parent render, context เปลี่ยน · props ที่ไม่เปลี่ยนไม่ได้ทำให้ข้ามการ render โดยอัตโนมัติ ถ้าไม่ได้ใช้ `memo`
    - โค้ดใน repo: [ProposalTable.tsx](../src/features/proposals/ProposalTable.tsx) (`ProposalRow` เป็น `memo`) · [renderCounter.ts](../src/test/renderCounter.ts) · [ProposalsPage.renders.test.tsx](../src/features/proposals/ProposalsPage.renders.test.tsx) · [notes สัปดาห์ 3 วัน 1](notes/week3-day1.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - 4 สาเหตุ: state ของตัวเอง · parent render (**ทุกลูก** ไม่ว่า prop จะเปลี่ยนไหม ถ้าไม่ได้ `memo`) · context ที่อ่านอยู่เปลี่ยน · store ภายนอกที่ subscribe (selector คืนค่าใหม่)
    - render ≠ แก้ DOM: React เรียกฟังก์ชันทั้งกิ่งแล้วแก้เฉพาะที่ต่าง · ต้นทุนคือเวลาเรียกฟังก์ชัน ซึ่งกับตาราง MUI 50 แถวคือ ~6,000 component
    - ตัวอย่าง: เลือก 1 แถว render ใหม่ทั้งหน้า 5,961 component เพราะ**หน้า**อ่านแถวที่เลือก · ย้ายจุดที่อ่านลงไปที่แถว + แถวเป็น `memo` → 495
    - กันไม่ให้กลับมา: test นับ render ([ProposalsPage.renders.test.tsx](../src/features/proposals/ProposalsPage.renders.test.tsx)) · mutation test ยืนยันว่าเอา `memo` ออกจากแถวแล้ว test ล้ม 3 ตัว · เอา `useMemo` ของ `actions` ออกแล้วล้ม 1 ตัว

    </details>

14. **ใช้ `useMemo` / `useCallback` ทุกที่ได้ไหม ถ้าใช้ React Compiler แล้วยังต้องใช้อยู่ไหม**
    - โค้ดใน repo: [ProposalsPage.tsx](../src/features/proposals/ProposalsPage.tsx) (`useMemo` ตัวเดียว) · [notes สัปดาห์ 3 วัน 1 ข้อ 2.5](notes/week3-day1.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - กฎ: มีประโยชน์ก็ต่อเมื่อปลายทางเป็น `memo` component หรือเป็น deps ของ effect / memo อื่น หรือเป็นงานคำนวณที่แพงจริง · ทุกตัวที่เพิ่มต้องชี้ได้ว่าปลายทางคือใคร · ใส่ทุกที่ = โค้ดยาวขึ้น + deps ที่ต้องดูแล โดยไม่ลด render สักครั้ง
    - repo นี้: หน้า Proposals ใช้ `useMemo` **ตัวเดียว** (`actions` ที่ส่งถึงทุกแถว · ไม่มี = เปิด dialog ปฏิเสธแล้ว 50 แถว render ตาม) · `useCallback` **ไม่มีเลย** เพราะผู้รับไม่ได้เป็น memo
    - ลำดับที่ได้ผล: ย้าย state ลงไปใกล้ที่ใช้ก่อน (ลดได้ 4%) → แล้ว `memo` (ลดได้ 92%) · `memo` ได้ผลเพราะขั้นแรกทำให้**ทุก** prop ของแถวคงที่
    - React Compiler: memo ให้อัตโนมัติ ไม่ต้องเขียนเอง · แต่ไม่ได้ย้าย state ให้ (หน้าที่อ่านแถวที่เลือกยัง render ทั้งหน้า) และข้ามบาง component เช่น ที่ใช้ `useVirtualizer` (lint เตือน `incompatible-library`) · repo นี้ยังไม่เปิด compiler

    </details>

15. **เล่าตัวอย่างที่หาจุดช้าด้วย Profiler แล้วแก้ได้ มีตัวเลขก่อนและหลัง** ← ใช้งานจริงจากสัปดาห์ 3
    - โค้ดใน repo: [README หัวข้อ Performance](../README.md#performance) · [profile-capture.js](notes/scripts/profile-capture.js) · [notes สัปดาห์ 3 วัน 1](notes/week3-day1.md) · [วัดซ้ำวัน 6](notes/week3-review.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - **วัดก่อนเดา:** production build ที่เปิด Profiler · บันทึก 3 สถานการณ์ · ระหว่างพิมพ์ถูกอยู่แล้ว (0.9ms · 26 component) · ที่แพงคือหลังพิมพ์ (URL เปลี่ยน) และตอนเลือกแถว: ~6,000 component ทุกครั้ง ทั้งที่แถวที่เห็นเป็นชุดเดิม
    - **สาเหตุ:** หน้าอ่าน URL และแถวที่เลือกเอง → ทุกการเปลี่ยน render ทั้งหน้า
    - **แก้ 2 ขั้น:** ย้ายจุดที่อ่านลงไปใกล้ที่ใช้ → `ProposalRow` เป็น `memo` · เลือก 1 แถว: 5,961 → **495** component · 68.4ms → **9.6ms** (−86%, ค่ากลาง 3 รอบ วัดสลับกันในแท็บเดียว) · URL เปลี่ยน: 5,977 → 512 component
    - **ที่ยังไม่ได้แก้และบอกได้ว่าทำไม:** ตอนข้อมูลชุดใหม่มาถึง ~80ms เพราะ 50 แถวใหม่ต้อง render จริง · ทางต่อ: ลด component ต่อ cell, virtualize, `useDeferredValue`
    - **ทำต่อทีหลัง (2026-12-23):** ลด component ต่อ cell: เซลล์ข้อมูลเป็น `<td>` ธรรมดา style อยู่ที่ตารางครั้งเดียว · 6,100 → **4,150** component (−32%) · ขั้นแรกที่เดาไว้ (ย้าย `sx` อย่างเดียว) วัดแล้วไม่มีผล · ตรวจหน้าตาด้วยภาพ (0 pixel ต่าง) และ computed style · วันนั้นโค้ดเดิมวัดได้ ~19ms ไม่ใช่ ~80ms จึงพูดเป็นจำนวน component ([notes ติดตามงานสัปดาห์ 4 ข้อ 9](notes/week4-followup.md))
    - **ซื่อตรงกับตัวเลข:** เวลาแกว่ง 2–3 เท่าระหว่างวัน (วัน 1 วัดได้ 29.5 → 10.5ms) จึงรายงานจำนวน component คู่กับเวลา และวัดก่อน/หลังสลับกันในช่วงเดียวกันเสมอ

    </details>

16. **ลดขนาด bundle อย่างไร และกันไม่ให้กลับมาใหญ่อีกได้อย่างไร**
    - โค้ดใน repo: [.size-limit.js](../.size-limit.js) · [LazyProposalDrawer.tsx](../src/features/proposals/LazyProposalDrawer.tsx) · [search.ts](../src/features/proposals/search.ts) (`zod/mini`) · [notes สัปดาห์ 3 วัน 2](notes/week3-day2.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - **ดูก่อน:** treemap (`pnpm analyze`) + นับต่อหน้าจาก manifest ของ Vite · route แยก chunk อยู่แล้ว (`autoCodeSplitting` ของ router) จึงดูว่าในแต่ละหน้ามีอะไรเกิน
    - **เจอ 2 อย่าง:** zod ตัวเต็มอยู่ใน chunk ที่ทุกหน้าโหลด (schema ของ search params อยู่ใน route config) → `zod/mini` −9.5 kB gzip · drawer รายละเอียด → `React.lazy` + โหลดล่วงหน้าเมื่อชี้/focus ลิงก์ (ผู้ใช้ไม่รอ) −2.6 kB · entry 180.0 → 170.5 kB
    - **ไม่ลดของที่ต้องใช้:** Recharts (~130 kB gzip) อยู่เฉพาะ chunk ของ `/dashboard` · หน้าอื่นไม่โหลด
    - **กันไม่ให้กลับมา:** `size-limit` เกณฑ์ต่อหน้า ล้มใน CI (job `build + size-limit`) · ขยับเกณฑ์ได้ แต่ต้องอยู่ใน commit เดียวกับเหตุผล · ตัวอย่าง: สัปดาห์ 3 วัน 4 entry เกินเพราะงานใหม่ → ย้ายโค้ดออกจาก entry แทนการขยับเกณฑ์

    </details>

17. **กราฟ forecast เทียบยอดจริง มีกับดักอะไรบ้าง**
    - ประเด็นที่ควรมี: ช่วงที่ไม่มีข้อมูลกับค่าศูนย์ไม่เหมือนกัน · แกน Y · เขตเวลา · การรวมข้อมูล (ผลรวมหรือค่าเฉลี่ย) · สีที่คนตาบอดสีแยกได้
    - โค้ดใน repo: [chartData.ts](../src/features/dashboard/chartData.ts) · [ForecastChart.tsx](../src/features/dashboard/ForecastChart.tsx) · [chartColors.ts](../src/features/dashboard/chartColors.ts) · [notes สัปดาห์ 3 วัน 3](notes/week3-day3.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - **null ≠ 0:** ยอดขายวันที่ไม่มีข้อมูล = ไม่รู้ → เส้นขาด ตารางเขียน "ไม่มีข้อมูล" · แต่ exception ประเภทที่ไม่มีใน response = นับแล้วได้ 0 → ต้องเติม 0 ให้ครบทุกประเภท · ความหมายของ "ไม่มี" ต่างกันในสองกราฟ
    - **ไม่ทำ 2 แกน Y:** ยอดขาย/คาดการณ์ (ชิ้นต่อวัน) กับสต๊อกคงเหลือ (ชิ้น) สเกลต่างกันมาก → 2 กราฟ · แกนเริ่มที่ 0 ทุกกราฟ (test ตรวจตัวเลขบนแกนที่ Recharts วาดจริง)
    - **รวมรายสัปดาห์ = เฉลี่ยต่อวันที่มีข้อมูล** ไม่ใช่ผลรวม: ผลรวมทำให้สัปดาห์ไม่ครบและสัปดาห์ที่ขาดบางวันดูตก · ซ่อนสัปดาห์ที่ขาดไม่ได้ เพราะราว 30% ของสัปดาห์ขาดอย่างน้อย 1 วัน · แต่คงเหลือ (ค่า ณ เวลาหนึ่ง) รายสัปดาห์ = ค่าของวันสุดท้าย ไม่ใช่เฉลี่ยหรือผลรวม
    - **เขตเวลา:** `'YYYY-MM-DD'` คือวันในปฏิทิน · `new Date('2026-12-01')` เป็นเที่ยงคืน UTC → แสดงในเขตเวลาอเมริกาเป็นวันก่อนหน้า · คำนวณและแสดงด้วย UTC เท่านั้น · test รันด้วย TZ อเมริกาเพื่อจับเรื่องนี้
    - **สี:** ตรวจด้วยสคริปต์ (คนตาบอดสีแยกได้) · ส้มได้ contrast 2.88:1 กับพื้นขาว → ต้องมีชื่อเส้นที่ไม่พึ่งสี: legend + ป้ายปลายเส้น + ตารางข้อมูล · visual test จับการเปลี่ยนสีได้หลังตั้ง `threshold` ใหม่ (ข้อ 23)

    </details>

18. **frontend ทำ RBAC ได้แค่ไหน**
    - ประเด็นที่ควรมี: ทำได้แค่เรื่อง UX การบังคับสิทธิ์จริงอยู่ที่ API · กำหนด permission เป็น action ไม่ผูกกับชื่อบทบาท · ตอบ 403 แล้วควรแสดงอะไร
    - โค้ดใน repo: [permissions.ts](../src/domain/permissions.ts) · [GuardedButton.tsx](../src/components/GuardedButton.tsx) · [deniedReason.ts](../src/domain/deniedReason.ts) · [_authenticated.tsx](../src/routes/_authenticated.tsx) · [rbac.test.ts](../src/mocks/rbac.test.ts) · [notes สัปดาห์ 3 วัน 4](notes/week3-day4.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - frontend ทำได้แค่ **UX**: ไม่แสดงสิ่งที่ทำไม่ได้ให้ดูเหมือนทำได้ · การบังคับจริงอยู่ที่ API (E2E ของ viewer ยิง API ตรงแล้วได้ 403) · test ของ mock เทียบตารางสิทธิ์ทุกบทบาท × ทุก endpoint
    - ถามสิทธิ์เป็น action (`can('proposal:approve')`) ไม่ถามชื่อบทบาท · เพิ่มบทบาทใหม่แก้ตารางที่เดียว · role มาจากเซิร์ฟเวอร์ ไม่ถอดจาก token เอง
    - ซ่อนหรือ disable: ดูว่าผู้ใช้คาดว่าจะเจอการกระทำนั้นตรงไหน · ปุ่มอนุมัติใน drawer ใบที่รออนุมัติ → แสดงจางแต่ focus ได้ (`aria-disabled` ไม่ใช่ `disabled`) พร้อมเหตุผล "อนุมัติได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer" · ข้อความคำนวณจากตารางสิทธิ์ ไม่เขียนมือ
    - route guard สองชั้น: `beforeLoad` (ก่อนเข้าหน้า) + ตรวจตอน render (session หมดกลางหน้า) · `?redirect=` เป็นข้อมูลจากผู้ใช้ → ยอมเฉพาะ path ในแอป (`safeRedirect`) กัน open redirect
    - ได้ 403 จาก API ทั้งที่ UI ให้กด (เช่น สิทธิ์ถูกเปลี่ยนระหว่างใช้งาน) → บอกว่า "ไม่มีสิทธิ์เข้าถึง" ไม่มีปุ่มลองใหม่ เพราะลองกี่ทีก็เหมือนเดิม ([describeError.ts](../src/components/describeError.ts)) · และโหลดผู้ใช้ใหม่จาก `/api/me` ก่อนส่ง error ต่อ ปุ่มที่ไม่มีสิทธิ์แล้วจึงหายไปพร้อมกับที่ข้อความขึ้น ไม่ต้อง reload หน้า (ทำเพิ่ม 2026-12-23 · [client.ts](../src/api/client.ts) `reloadUser` · [notes ติดตามงานสัปดาห์ 4 ข้อ 10](notes/week4-followup.md))
    - API ตรวจสิทธิ์**ก่อน**หาข้อมูล: บทบาทที่ไม่มีสิทธิ์ได้ 403 แม้ id ไม่มีอยู่จริง ไม่ใช่ 404 · ไม่อย่างนั้นเดาได้ว่า id ไหนมีอยู่

    </details>

19. **token หมดอายุพร้อมกันหลาย request จะ refresh อย่างไรให้เรียกแค่ครั้งเดียว**
    - โค้ดใน repo: [client.ts](../src/api/client.ts) · [client.refresh.test.ts](../src/api/client.refresh.test.ts) · [tokenRefresh.test.tsx](../src/features/session/tokenRefresh.test.tsx) · [notes สัปดาห์ 3 วัน 5](notes/week3-day5.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - refresh ตอนได้ 401 · ตั้ง timer จาก `expiresIn` ก็ได้ แต่ยังต้องรับ 401 อยู่ดี: laptop ที่พับไว้ timer ไม่เดิน · นาฬิกาเครื่องกับเซิร์ฟเวอร์ไม่ตรงกัน
    - **promise ร่วม (single-flight):** request แรกที่ได้ 401 เริ่ม refresh · ตัวอื่นที่ได้ 401 ระหว่างนั้นรอ promise ตัวเดียวกัน แล้วส่งซ้ำ 1 ครั้งด้วย token ใหม่ · ตัวที่ได้ 401 ช้าหลัง refresh เสร็จ ดูว่า token เปลี่ยนแล้วหรือยัง (generation counter) ถ้าเปลี่ยนแล้วส่งซ้ำเลย ไม่ refresh ซ้ำ
    - **refresh ล้มมี 2 แบบ:** ถูกปฏิเสธ (401) = session จบ → logout แล้วหน้า login บอกว่า "เซสชันหมดอายุ" กลับหน้าเดิมได้ · เน็ตหลุด/เซิร์ฟเวอร์ล่ม = **ไม่** logout ส่ง error ให้ retry policy เดิม (เน็ตหลุดแป๊บเดียวแล้วโดนเตะออกคือ UX ที่แย่)
    - POST ส่งซ้ำได้เพราะ 401 = เซิร์ฟเวอร์ยังไม่ได้ทำอะไร · แต่ต้องเป็น session เดิม (logout แล้ว login คนอื่นระหว่างรอ → ห้ามส่งคำสั่งของคนก่อน)
    - token อยู่ใน memory เท่านั้น (reload = login ใหม่) · ทำให้ component และ query ไม่ต้องรู้เรื่องนี้เลย

    </details>

## สัปดาห์ 4: Testing, debugging, CI/CD

20. **unit, integration, E2E แบ่งสัดส่วนอย่างไร ทำไม**
    - โค้ดใน repo: unit: [retryPolicy.test.ts](../src/api/retryPolicy.test.ts) · [parameterSchema.test.ts](../src/features/parameters/parameterSchema.test.ts) · integration: [approveFlow.test.tsx](../src/features/proposals/approveFlow.test.tsx) · E2E: [e2e/](../e2e/) · [notes สัปดาห์ 4 วัน 2](notes/week4-day2.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - แบ่งตาม**สิ่งที่แต่ละชั้นพิสูจน์ได้** ไม่ใช่ตามสัดส่วนตายตัว · repo นี้ (ณ สัปดาห์ 4 วัน 6): Vitest 458 test ใน 45 ไฟล์ · Playwright 17 test ใน 4 ไฟล์ (ไม่นับสคริปต์อัด GIF เดโม)
    - **unit** (Node ล้วน · เร็ว): logic ที่มีหลายกรณี เช่น นโยบาย retry ทุก status, schema ฟอร์มเทียบกับกฎของเซิร์ฟเวอร์ 2,000 กรณี, การรวมข้อมูลกราฟ, query key
    - **integration** (jsdom + MSW · ส่วนใหญ่ของ repo): ทั้งหน้าผ่าน router จริง + Query จริง คุมแค่เซิร์ฟเวอร์ · จับเรื่องที่เกิดจากชิ้นส่วนทำงานร่วมกัน (rollback, cache ปน, focus)
    - **E2E** (Chrome จริง + production build + service worker): เฉพาะที่ jsdom พิสูจน์ไม่ได้: layout, สีจริง (axe color-contrast), focus ring, service worker, dialog กันออกจากหน้า · 3 flow หนึ่งเส้นต่อบทบาท + axe ทุกหน้า + ภาพ dashboard
    - ราคา: E2E ช้าและพังได้ด้วยเหตุนอกโค้ด (เคยค้างทั้งชุดแบบหาสาเหตุไม่ได้ · ทำซ้ำไม่ได้ จึงเพิ่มหลักฐานที่แนบเมื่อล้มแทนการเดา: [week4-followup.md](notes/week4-followup.md)) → เก็บให้น้อยและเลือกเส้นที่คุ้ม · ไม่ retry ใน config เพื่อไม่ซ่อน test ที่ล้มแบบสุ่ม

    </details>

21. **test แบบไหนที่เปราะ แล้วแก้อย่างไร**
    - ประเด็นที่ควรมี: ไม่ทดสอบรายละเอียดภายใน · ใช้ query ตาม role · mock ที่ชั้น network (MSW) แทนการ mock module
    - โค้ดใน repo: [approveFlow.test.tsx](../src/features/proposals/approveFlow.test.tsx) (ไม่ import อะไรจากแอปเลย) · [test/utils.tsx](../src/test/utils.tsx) (`rowOf`, `cellText`) · [notes สัปดาห์ 4 วัน 1](notes/week4-day1.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - **เปราะ = ล้มเมื่อโค้ดเปลี่ยนแต่พฤติกรรมไม่เปลี่ยน:** หา element ด้วย class / `td:nth-child(3)` / test id · mock module ของตัวเอง (`vi.mock('./api')`) · ตรวจ state ภายใน (cache, store) แทนสิ่งที่ผู้ใช้เห็น · รอด้วย `sleep`
    - **แก้:** `getByRole` + ชื่อที่อ่านออกเสียง (ถ้าหาไม่เจอแปลว่า a11y มีปัญหาด้วย) · helper หาเซลล์จาก**หัวคอลัมน์** ไม่ใช่ตำแหน่ง (ย้าย/ซ่อนคอลัมน์ test ไม่พัง) · MSW ที่ชั้น network (โค้ด fetch จริงถูกทดสอบด้วย) · รอเงื่อนไข (`findBy`, `expect.poll`)
    - **อีกด้านที่สำคัญกว่า: test ที่ผ่านทั้งที่โค้ดผิด** · ใช้ mutation test ทุกวัน (ลบ/แก้โค้ดทีละจุดแล้วดูว่า test ล้มไหม) · ตัวอย่างจริง:
      - `toMatchObject` เทียบแบบ "มีอย่างน้อย" → `selection: {}` ผ่านทุกค่า (สัปดาห์ 2 วัน 5) → ใช้ `toEqual`
      - test rollback ผ่านแม้ลบ rollback ถ้าไม่ทำให้รายการโหลดใหม่มาช้า (สัปดาห์ 4 วัน 1)
      - visual test ผ่านแม้เปลี่ยนสีกราฟทั้งเส้น (สัปดาห์ 4 วัน 2 · ข้อ 23)
    - **ล้มแบบสุ่ม:** axe วัดสีกลาง CSS transition → รอ transition จบก่อนตรวจ · ไม่แก้ด้วย retry

    </details>

22. **ผู้ใช้แจ้งว่า "กดอนุมัติแล้วไม่ขึ้น" จะ debug อย่างไรทีละขั้น**
    - ประเด็นที่ควรมี: เริ่มจากทำให้เกิดซ้ำ → ดูแท็บ Network (request ถูกยิงไหม, status, payload) → Query Devtools (cache ถูก invalidate ไหม) → React DevTools → log + request id → แยกให้ได้ว่าปัญหาอยู่ที่ UI, network หรือ API
    - โค้ดใน repo: [แล็บ debugging](debugging/README.md) (bug 3 ตัวให้หาเอง) · [ErrorState.tsx](../src/components/ErrorState.tsx) (รหัสอ้างอิง) · [notes สัปดาห์ 4 วัน 3](notes/week4-day3.md)

    <details><summary>คำตอบตัวอย่าง (ไม่เฉลยแล็บ)</summary>

    1. **ถามให้ได้อาการที่ชัด:** ใคร (บทบาท) หน้าไหน ฟิลเตอร์อะไร (ขอลิงก์ เพราะฟิลเตอร์อยู่ใน URL) "ไม่ขึ้น" คืออะไร: ปุ่มกดไม่ได้ / กดแล้วไม่มีอะไรเกิด / สถานะเปลี่ยนแล้วเด้งกลับ / หายจากรายการ · มีรหัสอ้างอิงจากข้อความ error ไหม
    2. **ทำให้เกิดซ้ำ** ด้วยบทบาทและลิงก์เดียวกัน · ถ้าไม่เกิด ลอง `mock.latency=slow` / `mock.errorRate` (หรือ throttle เน็ต) เพราะบั๊กเรื่องจังหวะเกิดแค่ตอนช้า
    3. **Network:** มี POST ไหม → ไม่มี = ปัญหาที่ UI (สิทธิ์, ปุ่ม disabled, handler) · มี → status, payload ถูก id ไหม · response บอกอะไร · มี GET รายการตามมาหลัง POST ไหม
    4. **Query Devtools:** cache ของ key ที่จอแสดงอยู่ถูกแก้/invalidate ไหม · key ตรงกับที่ invalidate ไหม (prefix) · มี query ที่ค้าง fetching
    5. **React DevTools:** component อ่านข้อมูลจากที่ถูกไหม (cache หรือสำเนาใน state/store ที่ไม่ถูกอัปเดต) · render ซ้ำไม่หยุดไหม (Profiler)
    6. **ฝั่ง API:** ใช้รหัสอ้างอิง (`x-request-id`) หา log ของเซิร์ฟเวอร์
    7. **สรุปว่าอยู่ชั้นไหน** (UI / network / API / ข้อมูล) → เขียน test ที่ล้มก่อนแก้ → แก้ → test ผ่าน · จดใน LESSONS ว่าหาเจอด้วยเครื่องมืออะไร

    ฝึกจริงกับ [แล็บ debugging](debugging/README.md): ใส่ bug ทีละตัวแล้วหาจากอาการ (เกณฑ์ผ่านสัปดาห์ 4)

    </details>

23. **กัน UI regression อย่างไร**
    - โค้ดใน repo: [visual.e2e.ts](../e2e/visual.e2e.ts) · [a11y.e2e.ts](../e2e/a11y.e2e.ts) · [storybook.e2e.ts](../e2e/storybook.e2e.ts) · [stories.test.tsx](../src/components/stories.test.tsx) · [playwright.config.ts](../playwright.config.ts) · [notes สัปดาห์ 4 วัน 2](notes/week4-day2.md) · [วัน 4](notes/week4-day4.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - หลายชั้น เพราะแต่ละชั้นเห็นคนละอย่าง:
      - **test ตาม role** (Vitest): โครงและข้อความที่ผู้ใช้เห็น · ไม่เห็นสีและ layout
      - **axe ใน Chrome จริงทุกหน้า + ทุก story**: contrast, ชื่อปุ่ม, โครงหน้า · story เจอปัญหาที่หน้าจริงแทบไม่แสดง (ชิป tone `info` 3.86:1 ก่อนมีหน้าไหนใช้)
      - **visual snapshot เฉพาะ dashboard**: กราฟเป็น SVG ที่ jsdom วาดไม่ได้ · หน้าอื่นตรวจด้วย role ได้อยู่แล้ว
      - **Storybook ทุกสถานะ** (loading, empty, error, success) เป็นเอกสาร + ที่ตรวจ
    - **ตั้งเกณฑ์ของ visual test จากการวัด ไม่ใช่ค่าเริ่มต้น:** `threshold` 0.2 นับฟ้า `#257de0` กับเขียว `#00b894` เป็นสีเดียวกัน → เปลี่ยนสีกราฟทั้งเส้นแล้ว test ผ่าน → 0.05 · `maxDiffPixelRatio` 0.2% (~3,500 pixel) ไม่เห็นเมนูทั้งแถบเปลี่ยนตัวพิมพ์ (2,462 pixel) → วัดสัญญาณรบกวนจริงได้ 0 pixel 5 รอบ → `maxDiffPixels: 100`
    - ภาพต้นแบบแยกตาม OS (font ของ macOS กับ Linux ต่างกัน) · CI ไม่สร้างภาพเองระหว่างรัน (จะผ่านทุกครั้งโดยไม่ได้เทียบอะไร) · อัปเดตภาพเมื่อตั้งใจเปลี่ยนแล้วดูภาพใน diff ก่อน commit
    - design system ลดโอกาสตั้งแต่ต้น: tone แทนชื่อสี (`tone="pending"`) เปลี่ยนสีทั้งแอปที่เดียว

    </details>

24. **CI ของ frontend ควรมีขั้นไหนบ้าง และเรียงลำดับอย่างไร**
    - โค้ดใน repo: [ci.yml](../.github/workflows/ci.yml) · [visual-baseline.yml](../.github/workflows/visual-baseline.yml) · [README หัวข้อ CI/CD](../README.md#cicd) · [notes สัปดาห์ 4 วัน 5](notes/week4-day5.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - **ถูกและเร็วก่อน แพงทีหลัง แยก job ให้รู้ทันทีว่าล้มที่ด่านไหน:** lint + typecheck (ขนานกัน) → unit + build/size-limit (ขนานกัน) → E2E · preview deploy ของ PR หลัง unit ผ่าน
    - แต่ละด่าน: lint (warning ก็ล้ม) + format · `tsc -b` ทุก project (แอป, config, E2E) · unit (test ที่ล้มขึ้นเป็น annotation ใน PR) · build + ขนาด JS ต่อหน้า · E2E กับ production build (flow, axe, ภาพ) + เก็บ report/trace เมื่อล้ม
    - **รันทุก push ทุก branch ไม่ใช่แค่ main:** เดิม CI รันแค่ PR/main → install พังมาตั้งแต่วัน 4 โดยไม่มีใครรู้ (pnpm 12 ล้มเพราะ build script ของ esbuild) · ในเครื่องผ่านเพราะติดตั้งไว้แล้ว
    - **ด่านที่ผ่านแบบไม่มีความหมายแย่กว่าไม่มี:** ตอนที่ visual test บน Linux ยังไม่มีภาพต้นแบบ → ข้ามพร้อมเหตุผล (เห็นเป็น skipped) ไม่ใช่สร้างภาพใหม่แล้วผ่าน · ตอนนี้มีภาพแล้ว (สร้างใน image เดียวกับ CI · ภาพแรกที่สร้างใน Docker ตอนที่ CI ยังไม่ได้ใช้ image ต่างกัน 22,128 pixel เพราะ font) · ไม่ retry test ที่ล้ม
    - อื่นๆ: concurrency ยกเลิกรอบเก่าของ branch เดียวกัน · `permissions: contents: read` · secrets เฉพาะ job ที่ใช้ (preview) · composite action สำหรับ setup ที่ซ้ำกัน

    </details>

## ออกแบบระบบ (ตอบด้วยการวาดบนกระดาน)

25. **ออกแบบหน้า "ตรวจและอนุมัติ proposal" สำหรับผู้ใช้ 200 คน ที่ต้องอนุมัติวันละ 5,000 รายการ**
    - ประเด็นที่ควรมี: แบ่งโครงสร้าง component · server state กับ client state · bulk action ที่สำเร็จบางส่วน · concurrency (มีคนอนุมัติไปก่อนแล้ว) · audit · คีย์ลัด · performance · วิธีทดสอบ
    - โค้ดใน repo: หน้า Proposals ทั้งหน้าคือคำตอบรุ่นเล็ก · [README หัวข้อ Architecture](../README.md#architecture)

    <details><summary>คำตอบตัวอย่าง</summary>

    - **ตัวเลขก่อน:** 5,000 ต่อวัน / 200 คน = ~25 รายการต่อคนต่อวัน แต่ไม่กระจายเท่ากัน · ถามว่าคนที่อนุมัติเยอะสุดทำวันละกี่รายการ และใช้เวลาตัดสินใจต่อรายการนานแค่ไหน → ตัดสินว่าต้องเน้น bulk หรือเน้นดูรายละเอียดทีละใบ
    - **โครง:** `FilterBar` (สถานะ, สาขา, ค้นหา · ใน URL แชร์ได้) → ตาราง (แบ่งหน้าที่เซิร์ฟเวอร์, เรียงตามความเร่งด่วน) → แถบ bulk action → drawer รายละเอียด (ยอดขายเทียบคาดการณ์, parameter) · component กลาง: `DataTable`/`StatusChip`/`EmptyState`/`ErrorState`
    - **state:** รายการ = Query (`staleTime` 0) · แถวที่เลือก + drawer = client store (ล้างเมื่อเปลี่ยนตัวกรองหรือผู้ใช้) · ฟิลเตอร์ = URL
    - **concurrency:** อนุมัติทีละใบ = optimistic + rollback ทีละแถว · เซิร์ฟเวอร์ตอบ 409 เมื่อสถานะเปลี่ยนไปแล้ว ("มีคนอนุมัติไปก่อน") → บอกว่าใครทำ ไม่ใช่ error สีแดง · ส่ง `version` ไปด้วยถ้าแก้จำนวน · ทางเลือก: ล็อกเบาๆ "กำลังดูโดย…" ถ้าชนกันบ่อย
    - **bulk:** สำเร็จบางส่วนเป็นเรื่องปกติ → ไม่ optimistic · ผลแยก สำเร็จ/ล้มพร้อมเหตุผล · แถวที่ล้มยังเลือกอยู่ให้ลองใหม่ · idempotency key กันกดซ้ำ
    - **audit:** ทุกการตัดสินใจบันทึกที่เซิร์ฟเวอร์ (ใคร, เมื่อไร, ค่าก่อน/หลัง, เหตุผลเมื่อปฏิเสธ) · UI แสดงประวัติใน drawer
    - **คีย์บอร์ด:** grid เลื่อนด้วยลูกศร · คีย์ลัดอนุมัติ/ปฏิเสธ/ถัดไป (ประกาศด้วย `aria-keyshortcuts`, ไม่ชนกับ screen reader) · focus ไม่หลุดเมื่อแถวหาย
    - **performance:** แบ่งหน้า 50–100 แถว · แถว `memo` · ถ้าต้องไล่ดูยาว → virtualize · real-time: polling เบาๆ หรือ SSE แจ้ง "มี N รายการเปลี่ยน" แทนการเปลี่ยนตารางใต้มือผู้ใช้
    - **ทดสอบ:** unit กฎสถานะ · integration flow อนุมัติ/rollback/bulk บางส่วน/409 ด้วย MSW · E2E หนึ่งเส้นต่อบทบาท + axe · contract test ระหว่าง mock กับ API จริง · RBAC ที่ API

    </details>

26. **ออกแบบ design system สำหรับทีม 5 ทีม** ให้ครอบคลุม token, component, เอกสาร, เวอร์ชัน และการย้ายจากของเก่า
    - โค้ดใน repo: [theme.ts](../src/theme.ts) · [StatusChip.tsx](../src/components/StatusChip.tsx) (tone) · [DataTable.tsx](../src/components/DataTable.tsx) · story ใน [src/components/](../src/components/) · [notes สัปดาห์ 4 วัน 4](notes/week4-day4.md)

    <details><summary>คำตอบตัวอย่าง</summary>

    - **token 3 ชั้น:** ค่าดิบ (สี, ระยะ, font) → ความหมาย (`tone.pending`, `surface`, `text.secondary`) → component · ทีมใช้แค่ชั้นความหมาย · repo นี้: `tone="pending"` แทน `color="warning"` เปลี่ยนสีทั้งแอปที่เดียว · ตรวจ contrast ตอนกำหนด token ไม่ใช่ตอนใช้ (`warning` → `#b45309`, `info` → `#036ba8`)
    - **component:** เริ่มจากที่ซ้ำจริงใน 2–3 ทีม (สถานะ, ว่าง, error, ตัวกรอง, ตารางอ่านอย่างเดียว) · ไม่ทำ component ที่ครอบทุกกรณี: `DataTable` ไม่ได้แทนตาราง Proposals/Exceptions เพราะจะได้ props หลายสิบตัวที่แต่ละหน้าใช้ไม่กี่ตัว → ตารางใหญ่ประกอบจากชิ้นกลางแทน · ทุก component มีสถานะครบ loading/empty/error/success
    - **เอกสาร = Storybook:** story ทุกสถานะ + ตัวอย่างที่ copy ได้ + ข้อห้าม · story เป็น test ด้วย (render + axe ใน CI) จึงไม่ล้าสมัยเงียบๆ
    - **เวอร์ชัน:** package แยก + semver + changelog · เปลี่ยน API = major พร้อม codemod หรือคู่มือย้าย · visual test ของ story ทุกตัวกันเปลี่ยนหน้าตาโดยไม่ตั้งใจ · ทีมอัปเดตตามจังหวะของตัวเองได้ แต่มีกำหนดหยุดรองรับเวอร์ชันเก่า
    - **ย้ายจากของเก่า:** ไม่ big bang · ห่อของเก่าด้วย API ใหม่ก่อน → ย้ายทีละหน้า · lint rule ห้ามใช้ของเก่าในโค้ดใหม่ · วัดความคืบหน้า (นับจุดที่ยังใช้ของเก่า)
    - **คน:** เจ้าของชัด (ทีมเล็กหรือตัวแทนจากทุกทีม) · ทีมไหนต้องการของใหม่ทำใน repo ตัวเองก่อน ถ้าซ้ำ 2 ทีมค่อยยกเข้า design system

    </details>
