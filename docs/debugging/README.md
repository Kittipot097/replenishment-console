# แล็บ debugging (สัปดาห์ 4 วัน 3)

มี bug 3 ตัวเก็บไว้เป็น patch · ใส่ทีละตัว แล้วหาสาเหตุ**จากอาการ**ด้วยเครื่องมือ เหมือนตอนได้รับรายงานจากผู้ใช้

> **ห้ามเปิดไฟล์ `.patch` หรือ `git diff` ก่อนหาเจอ** · นั่นคือเฉลย · ในงานจริงไม่มีใครบอกว่าโค้ดเปลี่ยนตรงไหน

## วิธีเล่น

```bash
git status                                  # ต้องสะอาดก่อน
git apply docs/debugging/bug-1.patch        # ใส่ bug (ทีละตัว)
pnpm dev                                    # เปิดแอป แล้วทำตาม "อาการ" ข้างล่าง
# ... หาสาเหตุ จดลงตารางข้อ 3 ...
git apply -R docs/debugging/bug-1.patch     # เอาออก (หรือ git checkout -- . ถ้าแก้ไฟล์ไปด้วย)
```

ถ้า `git apply` ไม่ผ่าน แปลว่าโค้ดตรงนั้นเปลี่ยนไปแล้ว · ดู `git log` ของไฟล์ในหัว patch

## 1. เครื่องมือ

| เครื่องมือ                        | เปิดอย่างไร                                            | ตอบคำถามอะไร                                                             |
| ------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------ |
| Network (DevTools)             | `F12` → Network → กรอง `/api/`                       | ยิง request อะไรบ้าง กี่ครั้ง ไป URL ไหน · เซิร์ฟเวอร์ตอบอะไรกลับมาจริงๆ            |
| Console                        | `F12` → Console                                      | error / warning ที่ React และโค้ดเราพิมพ์ไว้                                   |
| React Query Devtools           | ปุ่มดอกไม้มุมขวาล่าง (เฉพาะ `pnpm dev`)                   | มี query อะไรใน cache · key หน้าตาอย่างไร · ใครใช้อยู่ (observers) · ข้อมูลข้างใน |
| React DevTools (extension)     | ติดตั้งจาก Chrome Web Store → แท็บ Components / Profiler | props / state ของแต่ละ component · ใคร render กี่ครั้ง ทำไม                   |
| `pnpm lint` / `pnpm typecheck` | terminal                                             | เรื่องที่ดูจากโค้ดได้โดยไม่ต้องรัน                                                 |

## 2. อาการ (แบบที่ผู้ใช้แจ้งมา)

**bug 1 · planner แจ้ง:** "หน้า Parameters รายการ 'ยังไม่มี parameter (สร้างใหม่)' ขึ้นคู่ SKU × สาขาชุดเดียวกับฝั่ง 'มี parameter แล้ว' ทุกรายการ · กดเข้าไปแล้วเจอค่าที่มีอยู่แล้ว ไม่ใช่ฟอร์มสร้างใหม่"

**bug 2 · viewer แจ้ง:** "หน้า Dashboard ส่วนกราฟคาดการณ์ขึ้นกล่องแดง 'เกิดข้อผิดพลาดที่ไม่คาดคิด' กดลองใหม่ก็ไม่หาย · ตัวเลขด้านบนกับกราฟแท่งปกติ"

**bug 3 · approver แจ้ง:** "สาขา ST-007 (และอีกหลายสาขา) คงเหลือเป็น 0 ทุกรายการ แต่ระบบแนะนำให้สั่ง 0 บ้าง · เปิดรายละเอียดบอก 'พอขายอีก 0 วัน' · ไม่มี error อะไรเลย"

## 3. จดผลของคุณ (เกณฑ์ผ่านสัปดาห์ 4: อธิบายได้ว่าใช้เครื่องมืออะไรหาเจอ)

| bug | เครื่องมือแรกที่ใช้ | เห็นอะไร (สัญญาณ) | สาเหตุ (ไฟล์/บรรทัด) | แก้อย่างไร | test ไหนกันกลับ | ใช้เวลา |
| --- | ------------- | --------------- | ----------------- | -------- | ------------- | ------ |
| 1   |               |                 |                   |          |               |        |
| 2   |               |                 |                   |          |               |        |
| 3   |               |                 |                   |          |               |        |

## 4. เฉลย (เปิดหลังหาเจอ หรือหลังพยายามแล้ว 30 นาที)

Claude หาเองด้วยวิธีเดียวกัน (Chrome คุมด้วย Playwright เพราะ extension ไม่ได้เชื่อมต่อวันนั้น) · ตัวเลขข้างล่างวัดจริง

<details>
<summary>bug 1: query key ชนกัน → cache ปนกัน</summary>

**สาเหตุ:** `parameterKeys.list` ใน `src/api/queryKeys.ts` ใส่แค่ `{ pageSize }` ลง key · ลืม `missing` · ตัวอย่างสองชุดต่างกันที่ `missing` อย่างเดียว → key เดียวกัน → ใช้ cache ก้อนเดียวกัน · ชุดไหนโหลดก่อนชนะ

**หาเจออย่างไร (ตามลำดับที่ได้เบาะแสมากที่สุด):**

1. **Network:** มีแต่ `GET /api/parameters?pageSize=5` ไม่มี request ที่มี `missing=true` เลย · query ของชุดที่สอง "ไม่ยิงของตัวเอง" = มันเชื่อว่ามีข้อมูลแล้ว → สงสัย key
2. **React Query Devtools:** บนจอมีสองรายการ แต่มี query ของ parameters ตัวเดียว `["parameters","list",{"pageSize":5}]` · key ไม่มี `missing` → ยืนยัน

![Query Devtools: มี query ของ parameters ตัวเดียว key ไม่มี missing](img/bug-1-query-devtools.jpg)

**ทำไม compile ผ่าน:** `filters` ยังถูกใช้ (`filters.pageSize`) · ถ้าเขียนแบบ "รับ `missing` แต่ไม่ใช้" TypeScript (`noUnusedParameters`) จะจับได้ · ลองตอนเตรียมแล็บแล้วจริง จึงต้องเปลี่ยนเป็นแบบนี้

**แก้:** ใส่ทุกค่าที่ queryFn ใช้ลงใน key (`filters` ทั้งก้อน) · กฎ: **ทุกตัวแปรที่ queryFn อ่าน ต้องอยู่ใน key**

**กันกลับ:** [ParameterLookupPage.test.tsx](../../src/features/parameters/ParameterLookupPage.test.tsx) ตรวจว่าสองชุดไม่ซ้ำกัน และกดชุด "ยังไม่มี" แล้วได้ฟอร์มสร้างใหม่ · ก่อนวันนี้ไม่มี test ไหนจับได้ (unit 427 + E2E 16 ผ่านหมด)

</details>

<details>
<summary>bug 2: effect วนลูป</summary>

**สาเหตุ:** `ForecastBody` ใน `src/features/dashboard/DashboardPage.tsx` เปลี่ยนจาก `useMemo` เป็น state + `useEffect` ที่มี `options` (object ที่สร้างใหม่ทุก render) ใน dependency · effect ทำงานทุก render → `setSeries(array ใหม่)` → render ใหม่ → `options` ใหม่ → effect อีก · React ตรวจพบว่าอัปเดตซ้อนกันไม่จบ แล้วโยน error → `QueryBoundary` แสดงกล่องแดง

**หาเจออย่างไร:**

1. **`pnpm lint`:** เตือน 2 ข้อตรงบรรทัดนั้น ("`options` changes every render" และ "setState synchronously within an effect") · ถูกที่สุด เร็วที่สุด · แต่เดิมเป็นแค่ warning ไม่มีใครเห็น (วันนี้เปลี่ยน `pnpm lint` เป็น `--deny-warnings` แล้ว)
2. **Console (dev):** `Error: Maximum update depth exceeded. This can happen when a component repeatedly calls setState…` · บอกชนิดของปัญหา (วนลูป) · ส่วนที่บอกว่า component ไหนให้อ่านจาก stack ใต้ข้อความ (ตอนหาวันนี้ไม่ได้อ่านส่วนนั้น เพราะ lint ชี้บรรทัดไว้แล้ว)
3. **Network:** `/api/dashboard/forecast` ได้ 200 ข้อมูลครบ → ไม่ใช่ปัญหาที่ API แม้กล่องแดงจะเหมือน error ของการโหลด
4. **React DevTools Profiler (ถ้าติดตั้ง · วันนี้ไม่ได้ใช้):** สิ่งที่ควรมองหาคือ commit ถี่ๆ ติดกันโดยไม่มีใครกดอะไร และ component ที่ render ทุก commit

![กล่องแดงในส่วนกราฟคาดการณ์ ส่วนอื่นของหน้าปกติ](img/bug-2-error-box.jpg)

**แก้:** ค่าที่คำนวณจาก props/state ไม่ต้องเป็น state และไม่ต้องใช้ effect · คำนวณตอน render (`useMemo` ถ้าแพง) · ถ้าจำเป็นต้องมี object ใน dependency ให้ใช้ค่าข้างใน (`search.granularity`) ไม่ใช่ object ที่สร้างใหม่

**กันกลับ:** `pnpm lint` (ตอนนี้ล้มเมื่อมี warning) · DashboardPage.test (3 ตัว) + accessibility.test (Dashboard) · E2E: axe Dashboard + visual snapshot

</details>

<details>
<summary>bug 3: API ส่ง field เป็น null</summary>

**สาเหตุ:** เซิร์ฟเวอร์ (mock, `src/mocks/db.ts`) เริ่มส่ง `onHand: null` ให้สาขาที่ลงท้ายด้วย 7 ("ยังไม่ได้นับสต๊อก") · ฝั่งแอปเชื่อ type `onHand: number` · `Intl.NumberFormat().format(null)` ได้ `"0"` · `(null + onOrder) / forecast` ได้ `onOrder / forecast` → "พอขายอีก 0 วัน" · **ไม่มี error สักบรรทัด**

**หาเจออย่างไร:**

1. **หน้าจอ:** ตัวเลขขัดกันเอง (คงเหลือ 0 แต่แนะนำ 0) · สงสัยว่าเลข 0 นั้นไม่ใช่ 0 จริง
2. **Network → Response:** `"onHand": null` · ยืนยันว่าเซิร์ฟเวอร์ส่ง null ไม่ใช่ 0
3. Console เงียบ (0 error) · type ใน TypeScript ช่วยไม่ได้เพราะไม่ได้ตรวจตอนรัน

![drawer บอกคงเหลือ 0 และพอขายอีก 0 วัน](img/bug-3-drawer.jpg)

**แก้ (ต้องตัดสินใจ ไม่ใช่แค่แก้โค้ด):**

- ถ้า null เป็นความผิดพลาดของเซิร์ฟเวอร์ → แจ้งทีม API · contract test จะล้มจนกว่าจะแก้
- ถ้า null คือความหมายใหม่ที่ตั้งใจ ("ยังไม่ได้นับ") → แก้สัญญา (API.md + `onHand: number | null`) แล้ว TypeScript จะชี้ทุกจุดที่ต้องรับ null: ตารางแสดง "ยังไม่ได้นับ" · drawer "พอขายอีก" = ไม่ทราบ · ระบบแนะนำควรคำนวณไหม (ถามเจ้าของงาน) · เรียงตามคงเหลือแล้ว null อยู่ไหน
- ทั้งสองกรณี: ไม่ให้ null กลายเป็น 0 เงียบๆ (กฎเดียวกับกราฟสัปดาห์ 3 วัน 3)

**กันกลับ:** [contract.test.ts](../../src/mocks/contract.test.ts) ไล่ใบเสนอทุกใบผ่าน API ตรวจรูปร่างด้วย zod · ล้มพร้อมบอก `PRP-…onHand: expected number, received null`

</details>

## 5. ต่อยอด

- ใส่ bug ทีละสองตัวพร้อมกัน (1 + 3) · อาการปนกันแล้วแยกได้ไหม
- เขียน bug ตัวที่ 4 ของคุณเองเป็น patch (เช่น ลืม `signal` ใน queryFn, retry ทุก error) · ให้คนอื่นหา
- ตรวจรูปร่าง response ตอนรันจริง (zod ใน `apiFetch` หรือใน queryFn) แทนที่จะรู้ตอนรัน test · ชั่งราคา: ขนาด bundle (zod ตัวเต็ม vs mini) และเวลาตรวจ 500 แถว
