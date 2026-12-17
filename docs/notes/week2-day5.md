# สัปดาห์ 2 วัน 5: Client state (บันทึกไว้ทบทวน)

งานตาม PLAN: ใช้ Zustand เก็บแถวที่เลือก, density ของตาราง และ drawer รายละเอียด · ลองเขียน slice เดียวกันด้วย Redux Toolkit แล้วจดข้อดีข้อเสียลง LESSONS

> **สรุปสั้น:** ทำ store 2 ตัวแยกตามอายุของข้อมูล คือ `tablePrefs` (density อยู่ข้าม refresh) กับ `proposalWorkspace` (ที่เลือก + drawer อยู่จนเปลี่ยนผู้ใช้) และย้าย session ไป Zustand โดย API เดิมไม่เปลี่ยน · drawer เก็บแค่ **id** ตัวข้อมูลยังเป็นของ Query · Redux Toolkit เขียน slice เดียวกันใน `src/labs/redux/` แล้วรัน test ชุดเดียวกัน 14 ข้อผ่านทั้งสองแบบ
> สิ่งที่ควรจำที่สุด: (1) store อยู่นอก React จึง**ไม่หายเอง** ทั้งตอนเปลี่ยนผู้ใช้ (ต้องล้างเอง) และระหว่าง test (ต้องล้างใน setup) · (2) test ของผมเองผิด 2 ครั้ง ครั้งแรกเป็นที่ harness ครั้งที่สองคือ `toMatchObject({ selection: {} })` ซึ่งผ่านทุกค่า จนมี mutation รอด (ข้อ 4.3)

## 1. อ่านโค้ดตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                                                 | สิ่งที่ควรสังเกต                                                                                                      |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1    | [session.ts](../../src/features/session/session.ts)                                                                                 | เทียบกับ `git show d0067ce:src/features/session/session.ts` · API ภายนอกเหมือนเดิม · `useCan` ใช้ selector คืน boolean |
| 2    | [tablePrefs.ts](../../src/stores/tablePrefs.ts)                                                                                     | `persist` + `partialize` + `merge` (ค่าเริ่มต้นของ merge ไม่ตรวจอะไร) · ทำไมแยกจาก workspace                          |
| 3    | [proposalWorkspace.ts](../../src/features/proposals/proposalWorkspace.ts)                                                           | กฎของที่เลือกจากวัน 2 ในรูปแบบ store · `subscribe(state, prev)` ล้างเมื่อผู้ใช้เปลี่ยน · `deselect` คืน `s` เดิม                |
| 4    | [ProposalDrawer.tsx](../../src/features/proposals/ProposalDrawer.tsx)                                                               | ตารางคอมเมนต์ต้นไฟล์ "ข้อมูลแต่ละอย่างมาจากไหน" · `shownId` ตอนเลื่อนปิด                                                   |
| 5    | [useProposalDecision.ts](../../src/features/proposals/useProposalDecision.ts) (`updateProposalInCache`, `invalidateAfterLastWrite`) | แก้ทั้ง list และ detail ในฟังก์ชันเดียว ผู้เรียกไม่ต้องรู้ว่ามี drawer                                                           |
| 6    | [ExceptionTable.tsx](../../src/features/exceptions/ExceptionTable.tsx) (`useLayoutEffect` ใต้ `useVirtualizer`)                      | เปลี่ยนความสูงแถวระหว่างเลื่อน: `measure()` + แปลง `scrollTop`                                                         |
| 7    | [labs/redux/](../../src/labs/redux/) ทั้ง 4 ไฟล์                                                                                       | อ่านคู่กับข้อ 2–3 · คอมเมนต์ต้น `workspaceSlice.ts` บอกจุดที่ต้องเปลี่ยน API                                                  |
| 8    | [workspaceContract.test.ts](../../src/labs/workspaceContract.test.ts)                                                               | Harness เดียว 2 แบบ · `listen` ของ Redux ต้องเทียบ reference เอง                                                    |
| 9    | [selectorPitfalls.test.tsx](../../src/labs/selectorPitfalls.test.tsx)                                                               | selector คืน object ใหม่: Zustand v5 วนไม่จบ · react-redux render ทุก dispatch                                       |

## 2. การตัดสินใจที่ควรเข้าใจ

### 2.1 ข้อมูลแต่ละอย่างในหน้า Proposals อยู่ที่ไหน (เกณฑ์ผ่านของสัปดาห์ 2)

| ข้อมูล                              | ชนิด                   | อยู่ที่                                | เพราะ                                                                                                         |
| --------------------------------- | --------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| รายการ proposal, รายละเอียด, ประวัติ | server                | TanStack Query                     | เจ้าของคือเซิร์ฟเวอร์ ต้องโหลดใหม่ ยกเลิก cache ได้ · คนอื่นแก้ได้                                                         |
| ตัวกรอง, หน้า, การเรียง              | client (แชร์ได้)        | URL                                | แชร์ลิงก์ได้ กด back ได้ (วัน 1)                                                                                    |
| แถวที่เลือก                          | client                | Zustand (memory)                   | ชั่วคราว ผูกกับชุดตัวกรอง · ต้องอยู่ข้ามการออกจากหน้า (useState หาย) · ไม่ควรอยู่ใน URL (ลิงก์ที่แชร์แล้วมีแถวถูกเลือกไว้ = อนุมัติผิดได้) |
| drawer เปิดตัวไหน                   | client                | Zustand (memory)                   | ตาม PLAN · อีกทางคือ URL (ข้อ 2.4)                                                                               |
| density                           | client (ความชอบ)      | Zustand + localStorage             | ความชอบของเครื่อง อยู่ข้าม refresh และ logout (เหมือน columnPrefs)                                                  |
| ความกว้าง/การซ่อนคอลัมน์              | client (ความชอบ)      | useState + localStorage (วัน 2)     | ใช้ในตารางเดียว ไม่มีใครอื่นอ่าน → ไม่ย้าย (ข้อ 2.5)                                                                    |
| ผู้ใช้ปัจจุบัน                          | client                | Zustand (`sessionStore`)           | ทุก route อ่าน · ต้องอ่านนอก React ได้ (api client, test)                                                          |
| "กำลังบันทึก" ของแถว                 | server (สถานะของคำสั่ง) | MutationCache (`useMutationState`) | Query รู้อยู่แล้ว ไม่ต้องเก็บซ้ำ                                                                                       |
| ข้อความ "บันทึกไม่สำเร็จ"              | client                | useState ใน `useProposalDecision`  | ใช้ที่เดียว                                                                                                       |

### 2.2 store 2 ตัว ไม่ใช่ตัวเดียว

density อยู่ข้าม refresh และข้ามผู้ใช้ · ที่เลือกและ drawer ต้องหายเมื่อเปลี่ยนผู้ใช้และหายเมื่อ refresh · ถ้ารวมกัน ต้องเขียน `partialize` เลือกบางส่วนลง localStorage และ `reset` แบบเลือกบางส่วน · แยกกันแล้วแต่ละตัวมีกฎเดียว · (Redux ใช้ store เดียวหลาย slice ผลเหมือนกันแต่ทุก slice อยู่ใน dispatch เดียวกัน)

### 2.3 drawer เก็บแค่ id

ตัว proposal อยู่ใน Query (`proposalDetailQuery`) · ถ้า copy ลง store กดอนุมัติแล้ว `useProposalDecision` แก้ cache ของ Query ไม่ได้แก้ store → drawer ค้างสถานะเก่า · จึงแก้ให้ `updateProposalInCache` แก้ทั้ง list และ detail และ invalidate ทั้ง prefix `['proposals']` · test: อนุมัติใน drawer แล้วสถานะเปลี่ยนทั้งสองที่ และระหว่างรอเซิร์ฟเวอร์ drawer ก็เปลี่ยนทันที (M3, M4)

### 2.4 ทำไม drawer ไม่อยู่ใน URL (ทั้งที่ทำได้)

URL: แชร์ลิงก์ที่เปิด drawer ได้ · back ปิด drawer · refresh แล้วยังเปิด · แต่เปิด/ปิด drawer = 1 history entry (กด back 5 ครั้งเพื่อออกจากหน้า) และต้องตัดสินว่า id ใน URL ที่ไม่มีแล้วทำอย่างไร · PLAN ให้ใช้ Zustand ฝึก · ถ้าผู้ใช้จริงต้องส่งลิงก์ "ดูรายการนี้" ให้กัน ควรย้ายไป URL (แบบฝึกข้อ 3)

### 2.5 ไม่ย้ายทุกอย่างไป store

columnPrefs, ข้อความ error ของคำสั่ง, staleTime ของ QueryLab ยังเป็น useState · store มีต้นทุน: ต้องล้างเอง (logout, test) และใครก็แก้ได้จากทุกที่ · ย้ายเมื่อมีเหตุผล: อยู่นานกว่า component หรือหลายที่ต้องอ่าน

### 2.6 ล้างเมื่อ "ผู้ใช้" เปลี่ยน ไม่ใช่เมื่อ "session" เปลี่ยน

`sessionStore.subscribe((state, prev) => state.user?.id !== prev.user?.id && reset())` · สัปดาห์ 3 วัน 5 refresh token จะตั้ง session ใหม่ด้วยผู้ใช้เดิม → ต้องไม่ล้างที่เลือก · test มีทั้ง logout, login คนอื่นโดยไม่ logout, refresh token (M1, M2)

### 2.7 density ในตาราง virtualization

ความสูงแถวมาจาก store · เปลี่ยนแล้วต้อง (1) `virtualizer.measure()` เพราะ virtual-core จำขนาดเดิมและ `estimateSize` ไม่อยู่ใน deps ของ memo (อ่านจาก `virtual-core/dist/esm/index.js` บรรทัด 833) (2) แปลง `scrollTop` ให้ยังอยู่แถวเดิม · ใช้ `useLayoutEffect` ผู้ใช้จึงไม่เห็นเฟรมที่อยู่ผิดแถว · ไม่ชนกับ scroll restoration ของ router (วัน 3) เพราะไม่เปลี่ยน URL

## 3. ผลการทดลอง

### 3.1 ลองในเบราว์เซอร์ (dev server · approver · `mock.latency=0` แล้วคืนเป็น `random` · ลบ `tablePrefs` ที่เพิ่มออก)

| ลอง                                                    | ผล                                                                                                                                                         |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| เลือก 2 แถว แล้วกด ID ของแถวแรก                          | drawer ขึ้นด้านขวา: จำนวน, พอขายอีก 15.7 วัน, parameter + ลิงก์ "แก้ parameter" (หน้าวัน 4), ประวัติ 7 วัน (28 พ.ย. "ไม่มีข้อมูล" ไม่ใช่ 0) ([ภาพ](img/w2d5-drawer.jpg))      |
| กด "อนุมัติ" ใน drawer                                    | drawer เป็น "อนุมัติแล้ว" · ตารางเหลือ "เลือกแล้ว 1 รายการ" (แถวที่อนุมัติแยกถูกเอาออกจากที่เลือก) · **focus อยู่ที่กรอบ drawer** (`DIV role=dialog`) เพราะปุ่มที่กดหายไป → งานวัน 6 |
| Escape → เมนู Exceptions → เลื่อนไปแถว 10,000 → กด "โปร่ง" | `scrollTop` 360,000 → **520,000** (= 10,000 × 52) · แถว 10,000 ยังอยู่ใต้หัวตารางพอดี · แถวสูง 52px · DOM 28 แถว · `scrollHeight` 2,600,038                       |
| กด back ของเบราว์เซอร์                                   | หน้า Proposals: "เลือกแล้ว 1 รายการ" ยังอยู่ · ตารางเป็นแบบโปร่ง (ตั้งจากหน้า Exceptions) ([ภาพ](img/w2d5-back-selection.jpg))                                        |
| ออกจากระบบ → login approver                            | "ยังไม่ได้เลือก"                                                                                                                                               |
| reload ทั้งหน้า → login                                   | ปุ่ม "โปร่ง" ยังถูกเลือก · เซลล์เป็น `MuiTableCell-sizeMedium` · localStorage `{"state":{"density":"comfortable"},"version":1}`                                    |

### 3.2 Mutation test (แก้ทีละจุด รัน test ทั้งหมด แล้วคืนค่า · สคริปต์ Python แทน sed เพราะบางจุดหลายบรรทัด)

| mutation                                            | ผล                                                                                                    |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| M1 ไม่ล้างเมื่อเปลี่ยนผู้ใช้                                 | ✅ ล้ม 3 (หน้าจอ 1 + contract 2)                                                                        |
| M2 ล้างทุกครั้งที่ session เปลี่ยน                          | ✅ ล้ม 1 (refresh token)                                                                               |
| M3 ไม่แก้ cache ของ detail ตอน optimistic             | ⚠️ รอบแรก**ไม่ล้ม** (invalidate หลังตอบโหลดค่าจริงมาให้) → เพิ่ม test กั้น response ✅ ล้ม 1                     |
| M4 = M3 + invalidate แค่ list (แบบก่อนวันนี้)            | ✅ ล้ม 1 (drawer ค้าง "รออนุมัติ")                                                                         |
| M5 ไม่มี effect `enterScope`                          | ✅ ล้ม 1 (test วัน 2: back กลับตัวกรองเดิม ที่เลือกโผล่กลับมา)                                                  |
| M6 อ่านที่เลือกโดยไม่เทียบ scope                          | ⚠️ รอบแรกไม่ล้ม (ผลสุดท้ายเหมือนกัน) → test ระดับ hook บันทึกทุก render ✅ ล้ม 1                                 |
| M7 `setSelection` ต่อจากที่เลือกของ scope เก่า           | ⚠️ รอด 2 รอบ (ข้อ 4.3) → ✅ ล้ม 1                                                                       |
| M8 ไม่เรียก `measure()`                               | ⚠️ ไม่ล้ม · ตอนนี้ให้ผลเท่ากัน (`getItemKey` เป็นฟังก์ชันใหม่ทุก render)                                           |
| M8b ไม่เรียก `measure()` + `getItemKey` คงที่ (useMemo) | ✅ ล้ม 1 (แถวเว้นที่ยาวผิด)                                                                                |
| M9 ไม่แปลง `scrollTop`                               | ✅ ล้ม 1 (รอบแรกล้ม 8 ตัวพร้อม timeout 60 วินาทีที่ไม่เกี่ยว ตอนเครื่องทำงานหนัก รันซ้ำเหลือ 1)                        |
| M10 `deselect` ห่อ object ใหม่เสมอ                    | ✅ ล้ม 1 (contract: ไม่มีอะไรเปลี่ยน = ไม่แจ้ง)                                                              |
| M11 ไม่มี `merge` ใน persist                          | ✅ ล้ม 1 (`{"density":"huge"}` เข้า state)                                                              |
| M12 ไม่ล้าง store ใน `setup.ts`                       | ✅ ล้ม 2 · **test ที่ล้มอยู่หน้า Exceptions** (density "โปร่ง" ค้างมาจาก test อื่นในไฟล์เดียวกัน ความสูงแถวเลยไม่ตรง) |
| M13 drawer ไม่จำ id ตอนปิด                            | ⚠️ ไม่ล้ม · ต่างแค่ภาพตอนเลื่อนออก ~200ms (jsdom ไม่มี transition)                                            |

### 3.3 selector ที่คืน object ใหม่ ([selectorPitfalls.test.tsx](../../src/labs/selectorPitfalls.test.tsx))

component เลือก `{ scope, drawerId }` แล้วเปลี่ยน density (ค่าที่ไม่ได้ใช้) 5 ครั้ง:

| แบบ                                            | render                                                    |
| ---------------------------------------------- | --------------------------------------------------------- |
| Zustand + `useShallow`                         | 1 (density อยู่อีก store จึงไม่แจ้ง component นี้เลย)             |
| Zustand ไม่มี `useShallow`                       | **throw "Maximum update depth exceeded"** ตั้งแต่ render แรก |
| react-redux คืน object ใหม่                      | **6** (ทุก dispatch) + เตือนใน console (dev)                |
| react-redux + `shallowEqual` หรือ selector ละค่า | 1                                                         |

### 3.4 Zustand กับ Redux Toolkit (slice เดียวกัน · test ชุดเดียวกัน 14 ข้อ × 2)

|                                                    | Zustand 5.1                  | Redux Toolkit 2.16 + react-redux 9.3           |
| -------------------------------------------------- | ---------------------------- | ---------------------------------------------- |
| บรรทัดโค้ด (ไม่นับคอมเมนต์/บรรทัดว่าง)                    | 82 (2 ไฟล์)                   | 115 (4 ไฟล์)                                    |
| ขนาด (build แบบ lib ไม่รวม React/TanStack วิธีเดียวกัน) | 5.3 kB · gzip **2.1 kB**     | 69.4 kB · gzip **21.0 kB**                     |
| Provider                                           | ไม่ต้อง                        | ต้อง `<Provider store>`                         |
| persist                                            | middleware ในตัว              | เขียนเอง (preloadedState + listener middleware) |
| updater ของ TanStack Table                         | ส่งต่อได้ตรงๆ                   | ต้องแปลงเป็นค่าก่อน (action ต้อง serializable)      |
| เปลี่ยนผู้ใช้                                           | subscribe ข้าม store          | `extraReducers` ฟัง action ของอีก slice          |
| "ไม่มีอะไรเปลี่ยน = ไม่แจ้ง"                             | ต้องคืน `s` เดิมเอง (M10)       | Immer ทำให้                                     |
| แต่ละ test ได้ store ใหม่                             | ต้องล้างใน setup.ts (M12)      | `makeStore()` ใหม่                              |
| DevTools / ดูย้อนหลังว่าใครแก้                          | ต้องเพิ่ม middleware `devtools` | มีในตัว (ทุกการเปลี่ยนเป็น action ที่มีชื่อ)              |

ในแอปตอนนี้ Redux ไม่อยู่ใน bundle (grep `configureStore` ใน `dist/assets` ไม่เจอ) · `@reduxjs/toolkit`, `react-redux` อยู่ใน devDependencies

## 4. เรื่องที่ไม่คาดคิด

1. **drawer เป็น modal: ส่วนอื่นของหน้าถูก `aria-hidden`** · test หาแถวในตารางด้วย role ไม่เจอระหว่างที่ drawer เปิด (ล้ม 2 ตัวครั้งแรก) · ถูกต้องแล้วสำหรับ screen reader · test ต้องปิด drawer ก่อนตรวจตาราง
2. **ปุ่มอนุมัติหายพร้อม focus** · focus หล่นไป `<body>` ซึ่งอยู่นอก Modal → Escape ไม่ทำงานชั่วขณะ · FocusTrap ของ MUI ดึงกลับทุก 50ms (`FocusTrap.js` บรรทัด 299) ในเบราว์เซอร์ไปอยู่ที่กรอบ drawer · test ต้องรอ · ที่ถูกควรย้าย focus ไปที่มีความหมาย → วัน 6
3. **test ของผมเองผิดจน mutation รอด 2 รอบ (M7)** · รอบแรก: harness ส่ง "ค่า" ไม่ใช่ "ฟังก์ชัน updater" จึงไม่เคยใช้ค่าเดิมใน store (Redux รับแต่ค่า ผมเลยออกแบบ harness ตาม) · รอบสอง: เขียน test เฉพาะ Zustand แล้วแต่ใช้ `toMatchObject({ selection: { y: true } })` ซึ่ง `{ x, y }` ก็ผ่าน (เทียบ object ข้างในแบบ "มีอย่างน้อย") · `toMatchObject({ selection: {} })` ใน contract จึง**ผ่านทุกค่า** มาตั้งแต่แรก · แก้เป็น `toEqual` ทั้ง snapshot
4. **Zustand `set` ที่คืน `{ selection }` เสมอ = แจ้งทุก subscriber** แม้ `without()` คืน object เดิม · contract จับได้เพราะ Redux (Immer) ผ่านแต่ Zustand ไม่ผ่าน · test เดียวกันกับ 2 implementation หาจุดแบบนี้เจอง่าย
5. **`setState` ผ่าน persist เขียนลง localStorage ทันที** · harness จำลอง refresh ด้วยการ reset state ก่อนอ่านใหม่ → เขียนค่าเริ่มต้นทับของที่บันทึกไว้ → ได้ "แน่น" เสมอ · และ setup.ts ต้อง `removeItem` หลัง reset
6. **`estimateSize` ไม่อยู่ใน deps ของ memo ใน virtual-core** แต่ที่ตอนนี้ถูกเพราะ `getItemKey` ที่เขียนเป็น arrow function ใหม่ทุก render ทำให้คำนวณใหม่เสมอ (บังเอิญ) · memo `getItemKey` เมื่อไร spacer ยาวผิด (M8b) → เรียก `measure()` ไว้
7. **เซลล์ ID กลายเป็นปุ่ม → test วันที่ 1 ที่ตรวจว่า "แถวอนุมัติแล้วไม่มีปุ่มเลย" ล้ม** · เจตนาคือไม่มีปุ่มอนุมัติ/ปฏิเสธ → แก้ให้ตรวจตามชื่อปุ่ม
8. **ชื่อ chunk ใน build หลอกอีกแล้ว** (เหมือนวัน 4) · `DensityToggle 48.8 kB` คือ chunk ที่เคยชื่อ `useTable` + ปุ่ม density · `locations` 0.2 → 3.6 kB มี Zustand อยู่ข้างใน
9. คำสั่งวัดขนาดค้างจน timeout: build แบบ lib ล้ม ไม่มีไฟล์ → `gzip -9c $f` ที่ `$f` ว่างรอ stdin ไม่จบ · ไฟล์ทดลองที่สร้างใน `src/zz-size/` เลยค้างอยู่ (ลบแล้ว) · ครั้งหน้าสร้างไฟล์ทดลองนอก `src/` ตั้งแต่แรก

## 5. ทบทวนตัวเอง

<details><summary>1. แยก server state กับ client state ด้วยคำถามอะไร</summary>

"ใครเป็นเจ้าของความจริง" · ถ้าเซิร์ฟเวอร์ (คนอื่นแก้ได้ ต้องโหลดใหม่ อาจเก่า) = server state ใช้ Query · ถ้าเครื่องนี้/ผู้ใช้คนนี้ = client state แล้วถามต่อว่า "ต้องแชร์ลิงก์ได้ไหม" (URL) "อยู่ข้าม refresh ไหม" (localStorage) "อยู่นานกว่า component ไหม / หลายที่อ่านไหม" (store) ถ้าไม่ใช่ทั้งหมด useState

</details>

<details><summary>2. ทำไม drawer เก็บ id ไม่เก็บ proposal</summary>

proposal เป็น server state · copy ลง store = มี 2 ความจริง และคำสั่งอนุมัติแก้แค่ที่เดียว (cache ของ Query) → drawer ค้าง · เก็บ id แล้วอ่านจาก Query: optimistic, invalidate, refetch ทุกอย่างใช้ได้กับ drawer ทันที

</details>

<details><summary>3. store อยู่นอก React มีผลอะไรที่ useState ไม่มี</summary>

ไม่หายเมื่อ component unmount (ข้อดี: กลับมาแล้วที่เลือกยังอยู่) · ไม่หายเมื่อเปลี่ยนผู้ใช้ (ต้องล้างเอง ไม่อย่างนั้นคนถัดไปเห็นของคนก่อน) · ไม่หายระหว่าง test ในไฟล์เดียวกัน (ต้องล้างใน setup.ts · M12 ล้มที่หน้าอื่นที่ไม่เกี่ยว) · อ่าน/เขียนนอก React ได้ (`getState()` ใน onClick ของ cell)

</details>

<details><summary>4. ทำไม selector ที่คืน object ใหม่ทำให้ Zustand v5 วนไม่จบ แต่ react-redux แค่ render เกิน</summary>

Zustand v5 ส่ง selector ให้ `useSyncExternalStore` เป็น getSnapshot ตรงๆ · getSnapshot ต้องคืนค่าเดิมถ้า store ไม่เปลี่ยน · object ใหม่ทุกครั้ง = React คิดว่าเปลี่ยนตลอด render ไม่จบ · react-redux 9 ครอบ selector ด้วย memo ของตัวเอง (ใช้ผลเดิมถ้า state reference เดิม) จึงไม่วน แต่ทุก dispatch ที่ state เปลี่ยนได้ object ใหม่ → render · ทั้งสองแก้ด้วย shallow compare หรือ selector ละค่า

</details>

<details><summary>5. เปลี่ยนความสูงแถวในตาราง virtualization ต้องทำอะไรบ้าง</summary>

(1) บอก virtualizer ความสูงใหม่ (`estimateSize`) (2) ล้างขนาดที่จำไว้ (`measure()`) (3) แปลงตำแหน่ง: px เดิม ÷ ความสูงเดิม × ความสูงใหม่ (4) ทำใน layout effect ก่อนวาด · และ CSS ของแถวต้องตรงกับตัวเลข (ตอนนี้ใช้ค่าเดียวกันจาก `ROW_HEIGHTS`)

</details>

<details><summary>6. Redux Toolkit คุ้มเมื่อไร</summary>

เมื่อ client state เยอะ มีหลายทีม และต้องการรู้ว่า "ใครเปลี่ยนอะไรเมื่อไร" (action มีชื่อ DevTools เล่นย้อนได้) · เมื่อ slice ต้องรู้เหตุการณ์ของกันและกัน (extraReducers) · เมื่อใช้ RTK Query แทน TanStack Query · แอปนี้ server state อยู่ใน Query แล้ว client state เหลือน้อย → Zustand เล็กกว่า 10 เท่าและไม่ต้องมี Provider

</details>

<details><summary>7. ทำไม test ด้วย toMatchObject ถึงพลาด</summary>

`toMatchObject` เทียบแบบ "อย่างน้อยต้องมี" ลงไปทุกชั้น · `{}` ตรงกับทุก object และ `{ y: true }` ตรงกับ `{ x: true, y: true }` · ใช้ได้เมื่ออยากไม่สนฟิลด์อื่นจริงๆ · ถ้าสิ่งที่ตรวจคือ "ว่าง" หรือ "มีแค่นี้" ต้อง `toEqual`

</details>

## 6. ฝึกเองต่อ

1. เปลี่ยน `toEqual` ใน [workspaceContract.test.ts](../../src/labs/workspaceContract.test.ts) กลับเป็น `toMatchObject` แล้วลบบรรทัด `useProposalWorkspace.getState().reset()` ใน `proposalWorkspace.ts` (ตัวที่อยู่ใน subscribe) · ดูว่า test ไหนยังผ่านทั้งที่ไม่ควร แล้วเขียนกฎสั้นๆ ว่าเมื่อไรใช้ `toMatchObject` ได้
2. focus หลังกดอนุมัติ/ปฏิเสธใน drawer: ควรไปที่ไหน (หัวข้อ drawer, ป้ายสถานะ, ปุ่มปิด) · ทำและเขียน test (เตรียมสำหรับวัน 6)
3. ย้าย `drawerId` ไป URL (`?open=PRP-…`) · ตัดสินใจ: เปิด/ปิดใช้ `replace` หรือ `push` · id ที่ไม่มีแล้ว (404) แสดงอะไร · เทียบกับแบบ store ว่าเสียอะไรได้อะไร
4. RTK `useScopedSelection` ใน [labs/redux/useScopedSelection.ts](../../src/labs/redux/useScopedSelection.ts) ใช้ `selection` จาก render ล่าสุดคำนวณค่าใหม่ · ถ้ามีการเลือก 2 ครั้งก่อน render ใหม่จะเกิดอะไร · แก้ด้วย thunk ที่อ่าน `getState()` (Zustand ไม่เป็นเพราะคำนวณใน `set`)
5. เพิ่ม `devtools` middleware ของ Zustand ให้ `proposalWorkspace` (dev เท่านั้น) แล้วดูใน Redux DevTools extension ว่าเห็นอะไรต่างจาก RTK
6. density ของหน้า Exceptions ตอนอยู่แถวท้ายสุด (50,000) แล้วเปลี่ยนเป็น "แน่น" · ตำแหน่งที่คำนวณเกิน `scrollHeight` ไหม เบราว์เซอร์ทำอะไร

## 7. ตัวเลข bundle (production · `vite build --manifest` รวม chunk ที่ route โหลด)

| หน้า                            | วัน 4                  | วัน 5                      | ต่าง                  |
| ------------------------------ | --------------------- | ------------------------- | -------------------- |
| `/proposals`                   | 853.7 kB (gzip 266.4) | **873.6 kB** (gzip 272.9) | +19.9 kB (+6.5 gzip) |
| `/exceptions`                  | 796.6 kB (gzip 248.8) | 800.8 kB (gzip 250.7)     | +4.2 kB              |
| `/parameters/$sku/$locationId` | 759.4 kB (gzip 240.9) | 760.5 kB (gzip 241.4)     | +1.1 kB              |

- proposals +19.9 kB: drawer (โค้ด + Drawer/ToggleButton ของ MUI) + query รายละเอียด · proposals chunk 105.7 → 118.3 kB
- Zustand ทั้งหมด ~3.4 kB อยู่ใน chunk ร่วม (`locations` 0.2 → 3.6 kB) · index +1.1 kB (session ใช้ `create`)
- ถ้าใช้ Redux Toolkit แทนจะเพิ่มอีกราว 64 kB (gzip ~19 kB) ข้อ 3.4

test: 209 → **252** (contract 28 · selector 4 · store 3 · หน้าจอ 7 · exceptions 1) · `pnpm check` ผ่าน
