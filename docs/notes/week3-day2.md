# สัปดาห์ 3 วัน 2: Bundle (บันทึกไว้ทบทวน)

งานตาม PLAN: code split ตาม route ด้วย `React.lazy` · ดูขนาดด้วย `vite-bundle-visualizer` · หาไลบรารีที่ใหญ่เกินจำเป็น · ตั้ง `size-limit` ใน CI

> **สรุปสั้น:** route แยก chunk อยู่แล้วตั้งแต่สัปดาห์ 1 (`autoCodeSplitting` ของ router ทำ lazy ให้) · วันนี้จึงดูว่าในแต่ละหน้ายังมีอะไรเกิน
>
> - **zod ตัวเต็มอยู่ใน chunk หลักที่ทุกหน้าโหลด** (91 kB ก่อน gzip รวมโค้ดแปลงเป็น JSON Schema ที่ไม่ได้ใช้) เพราะ schema ของ search params อยู่ใน route config → เปลี่ยนเป็น `zod/mini`: chunk หลัก **−9.6 kB gzip**
> - **drawer รายละเอียด** เป็น `React.lazy` และโหลดล่วงหน้าเมื่อชี้หรือ focus ลิงก์ ID: หน้า proposals **−2.6 kB gzip**
>
> | หน้า                            | JS ที่โหลด (gzip)              |
> | ------------------------------ | ---------------------------- |
> | `/proposals` (หน้าแรก)          | **275.0 → 262.9 kB (−4.4%)** |
> | ก่อน gzip (ที่เบราว์เซอร์ต้อง parse) | 879.7 → 835.0 kB             |
>
> `pnpm size` (size-limit) ตรวจ 4 หน้าใน CI · ลองให้ล้มแล้ว: import zod ตัวเต็มกลับ 1 บรรทัด → เกิน 6.5–7.0 kB ใน 3 หน้า exit 1
> **สิ่งที่ควรจำที่สุด:** ไฟล์เล็กๆ ที่อยู่ใน route config (schema, ค่าคงที่) ถูกโหลดทุกหน้า ไม่ใช่แค่หน้านั้น · และ lazy ไม่ได้มีแต่ข้อดี มันเปลี่ยนจังหวะที่ component mount ซึ่งทำให้แอนิเมชันของ MUI หายไปโดยไม่มี test ไหนเห็น (ข้อ 4.3)

## เกณฑ์ผ่านของสัปดาห์ 3 (สถานะหลังวันนี้)

| เกณฑ์                                          | สถานะ | หลักฐาน                                                                                |
| --------------------------------------------- | ----- | ------------------------------------------------------------------------------------- |
| มีตัวเลขยืนยันว่าดีขึ้นจริงอย่างน้อย 2 ค่า                | ✅    | วัน 1: render ตอนเลือกแถว 29.5 → 10.5ms · วันนี้: JS หน้าแรก 275.0 → 262.9 kB gzip (ข้อ 3.1) |
| CI ล้มจริงเมื่อ bundle เกินเกณฑ์ (ลองทำให้ล้มดูหนึ่งครั้ง) | ½     | `pnpm size` อยู่ใน CI แล้ว · ล้มจริงในเครื่อง (ข้อ 3.3) · ล้มบน GitHub ต้องเปิด PR (แบบฝึกข้อ 1)   |
| viewer เห็นปุ่มอนุมัติแต่กดไม่ได้ และยิง API ตรงได้ 403  | ⬜    | วัน 4                                                                                  |

## 1. อ่านโค้ดตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                                             | สิ่งที่ควรสังเกต                                                              |
| ---- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 1    | [.size-limit.js](../../.size-limit.js)                                                                                          | หาไฟล์ของแต่ละหน้าจาก manifest (ไม่ใช่ glob) · เกณฑ์ +2 kB และเหตุผล            |
| 2    | [ci.yml](../../.github/workflows/ci.yml)                                                                                        | `pnpm size` ต่อจาก `pnpm build`                                           |
| 3    | [features/proposals/search.ts](../../src/features/proposals/search.ts) + [lib/withDefault.ts](../../src/lib/withDefault.ts)     | `.default(v).catch(v)` → `z.catch(z._default(s, v), v)` · ความหมายเดิม    |
| 4    | [columnPrefs.ts](../../src/features/proposals/columnPrefs.ts) · [exceptions/search.ts](../../src/features/exceptions/search.ts) | ไฟล์ที่อยู่ในหน้าแรกต้องเป็น mini ทั้งหมด (ตัวเดียวที่เป็นตัวเต็ม = ตัวเต็มทั้งก้อนกลับมา)      |
| 5    | [LazyProposalDrawer.tsx](../../src/features/proposals/LazyProposalDrawer.tsx)                                                   | `lazy` + `preloadProposalDrawer` · mount ตอนโหลดเสร็จ ไม่ใช่ตอนเปิด (ข้อ 4.3) |
| 6    | [proposalColumns.tsx](../../src/features/proposals/proposalColumns.tsx) คอลัมน์ ID                                                | `onPointerEnter` / `onFocus` เรียก preload                                |
| 7    | [LazyProposalDrawer.preload.test.tsx](../../src/features/proposals/LazyProposalDrawer.preload.test.tsx) + `.fallback.test.tsx`  | ทำไมต้องแยก 2 ไฟล์ (ข้อ 4.4)                                                |
| 8    | [vite.config.ts](../../vite.config.ts) `build.manifest` · [package.json](../../package.json) `size` / `analyze`                 |                                                                          |

## 2. การตัดสินใจที่ควรเข้าใจ

### 2.1 "code split ตาม route" มีอยู่แล้ว · วันนี้ใช้ `React.lazy` กับสิ่งที่อยู่ในหน้า

`tanstackRouter({ autoCodeSplitting: true })` (สัปดาห์ 0) แยก `component` ของทุก route ออกเป็น chunk ของตัวเอง:

- plugin เขียนโค้ดให้เป็น `lazyRouteComponent(() => import('./proposals.tsx?tsr-split=component'))`
- ทำงานแบบเดียวกับ `React.lazy` แต่ดีกว่าสำหรับ route: router เริ่มโหลดก่อน render และ preload เมื่อชี้ลิงก์ (`defaultPreload: 'intent'`)
- สิ่งที่**ไม่ถูกแยก** คือส่วนที่เหลือของ route: `validateSearch`, `beforeLoad`, `loader` · router ต้องใช้ตั้งแต่ก่อนรู้ว่าจะไปหน้าไหน จึงอยู่ใน chunk หลัก → นี่คือทางที่ zod เข้ามา (ข้อ 2.2)

ใส่ `React.lazy` ซ้ำที่ route จึงไม่ได้อะไร · ที่ยังได้คือ "ของในหน้าที่ไม่ได้ใช้ตอนเปิดหน้า"

ตัวเลือกที่ดู:

| อะไร                                           | ผู้ใช้เห็นตอนเปิดหน้าไหม | ได้เท่าไร                                                                                                                              | เลือก                                                                                     |
| ---------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| drawer รายละเอียด                               | ไม่ (คลิก ID ก่อน)    | −2.6 kB gzip                                                                                                                         | ✅                                                                                       |
| dialog ปฏิเสธ                                   | ไม่                 | ไม่ได้วัด · ส่วนที่แยกได้คือ RejectDialog 0.9 kB + chunk `DialogTitle-*.js` 6.7 kB (ก่อน gzip) · Modal ใช้ร่วมกับ Select ของ pagination ไม่หายอยู่ดี | ❌ ยังไม่ทำ: focus ตอนปิด dialog (วัน 6) ต้องลองใหม่ทั้งชุด · ทำหลังวัดว่าได้จริงเท่าไร                 |
| ProposalsPage ตอนยังไม่ login (เห็นแค่ LoginPanel) | ไม่                 | ทั้งตาราง                                                                                                                              | ❌ วัน 4 เปลี่ยน login เป็น route ของตัวเอง (`beforeLoad` redirect) ปัญหานี้หายไปเอง · แบบฝึกข้อ 4 |

### 2.2 zod → `zod/mini` เฉพาะ schema ที่อยู่ในหน้าแรก

zod ตัวเต็ม (`import { z } from 'zod'`) ติดเมธอดไว้กับทุก schema: `.default()`, `.optional()`, `.toJSONSchema()`... · bundler ไม่รู้ว่าเราไม่เรียกเมธอดไหน จึงต้องเก็บทั้งหมด รวม `to-json-schema.js` + `json-schema-processors.js` (17.6 kB ก่อน gzip) และข้อความ error ภาษาอังกฤษ (`locales/en.js`) ที่หน้า search ไม่เคยแสดง

`zod/mini` ใช้ฟังก์ชันแทนเมธอด (`z._default(schema, v)`, `z.string().check(z.trim())`) → ไม่ import = ไม่ติดมา

| zod ใน chunk หลัก (ก่อน gzip)        | ก่อน     | หลัง                                              |
| ---------------------------------- | ------- | ------------------------------------------------ |
| ทั้งหมด                              | 91.4 kB | **56.0 kB**                                      |
| classic + to-json-schema + locales | อยู่      | ย้ายไป chunk `schemas-*.js` (เฉพาะหน้า parameters) |

เปลี่ยนแค่ 3 ไฟล์ที่อยู่ในหน้าแรก (search 2 หน้า + columnPrefs) · ฟอร์ม parameter (วัน 4) ยังเป็นตัวเต็ม:

- ฟอร์มใช้ `superRefine` และข้อความ error ที่ผู้ใช้เห็น
- mini ไม่โหลด locale ให้เอง ต้องตรวจทุกข้อความใหม่
- ฟอร์มอยู่ในหน้าที่เปิดไม่บ่อย

ราคาที่จ่าย: หน้าแก้ parameter **+1.6 kB** (โหลดทั้ง mini จาก chunk หลักและตัวเต็มของฟอร์ม) · แลกกับทุกหน้าอื่น −9.5 kB · แบบฝึกข้อ 2 ลองเปลี่ยนฟอร์มด้วย

ความหมายของ schema ต้องเหมือนเดิมทุกตัว · ตรวจด้วย test เดิม (ค่าผิดใน URL ตกกลับเป็นค่าเริ่มต้น) และ mutation 6 จุด (ข้อ 3.4) · เจอว่าความยาวคำค้น (`maxLength(100)`) ไม่เคยมี test ตั้งแต่สัปดาห์ 2 → เพิ่มแล้ว

### 2.3 drawer: lazy + โหลดล่วงหน้าเมื่อ "ส่อว่าจะเปิด"

lazy อย่างเดียว = คลิกครั้งแรกต้องรอโหลดไฟล์ก่อน drawer ขึ้น (เน็ตช้า = กดแล้วไม่มีอะไรเกิดขึ้นครู่หนึ่ง) · จึงโหลดตั้งแต่สัญญาณก่อนคลิก:

- `pointerenter` ที่ลิงก์ ID: เกิดก่อน click เสมอ ทั้งเมาส์และนิ้ว (นิ้วแตะ = pointerenter → pointerdown → click)
- `focus` ที่ลิงก์ ID: คีย์บอร์ด (ลูกศรมาที่คอลัมน์ ID แล้วกด Enter · วัน 6)
- `import()` ครั้งที่สองขึ้นไปคืน promise เดิม ไม่ยิงซ้ำ

ตรวจในเบราว์เซอร์ (dev): เปิดหน้า = ไม่มี request ของ `ProposalDrawer.tsx` · ชี้ลิงก์ = มี 1 request · focus ลิงก์ = มี 1 request · คลิก = drawer เปิด focus ที่หัวเรื่อง · Escape = focus กลับที่ปุ่ม ID

### 2.4 size-limit: หาไฟล์ของแต่ละหน้าจาก manifest

glob (`dist/assets/proposals-*.js`) ใช้ไม่ได้:

- chunk ที่ใช้ร่วมกัน rolldown ตั้งชื่อตาม module แรกในนั้น (`LoginPanel-*.js` คือ MUI ที่หลายหน้าใช้ร่วม) · glob ตามชื่อหน้าจะไม่นับ
- `proposals-*.js` มี 2 ไฟล์ (ของหน้า กับของ API)

`vite build` เขียน `dist/.vite/manifest.json` (เปิด `build.manifest`) · `.size-limit.js` ไล่ import แบบ static จาก entry + chunk ของ route = สิ่งที่ต้องโหลดก่อนหน้านั้นแสดงได้ · ไม่นับ dynamic import (lazy, route อื่น, mock)

ตรวจว่านับถูกในเบราว์เซอร์: เปิด `/proposals` ใน `vite preview` → `performance.getEntriesByType('resource')` ได้ **11 ไฟล์ชุดเดียวกับที่ size-limit นับทุกไฟล์** · ขนาดที่ส่งจริง (gzip) 263.6 kB เทียบกับ size-limit 262.9 kB (ต่าง 0.7 kB จากระดับการบีบอัดของ server)

### 2.5 เกณฑ์ = ขนาดหลังแก้ + ~2 kB

| check                          | ขนาดตอนนี้ | เกณฑ์   |
| ------------------------------ | -------- | ------ |
| entry (ทุกหน้าโหลด)              | 170.5 kB | 173 kB |
| `/proposals`                   | 262.9 kB | 265 kB |
| `/exceptions`                  | 241.4 kB | 244 kB |
| `/parameters/$sku/$locationId` | 243.1 kB | 246 kB |

ทำไมไม่ +5% (ที่คิดไว้ตอนแรก): 5% ของหน้า proposals = 13 kB ใหญ่กว่า zod ตัวเต็มที่เพิ่งเอาออก (9.5 kB) → ใครเผลอ import กลับมา CI ก็ยังเขียว · ลองแล้วด้วย: import drawer แบบ static (ยกเลิก lazy) เกินเกณฑ์ 2 kB **แค่ 1.02 kB** (M9) · เกณฑ์ที่หลวมกว่านี้จับไม่ได้

ตั้งใจให้ใหญ่ขึ้น (เพิ่ม library กราฟในวัน 3) → แก้เกณฑ์ใน PR เดียวกัน · คนรีวิวเห็นตัวเลขกับเหตุผลพร้อมกัน

ใช้ gzip (`gzip: true`) ไม่ใช่ brotli ที่เป็นค่าเริ่มต้นของ size-limit: ตัวเลขใน notes ทุกวันเป็น gzip และ `vite preview` ส่ง gzip · server จริงอาจส่ง brotli (เล็กกว่า ~10–15%) แบบฝึกข้อ 6

### 2.6 เจอแล้วแต่ยังไม่แก้: Tooltip ของ pagination (~12.9 kB gzip)

- `TablePagination` ของ MUI v9 ใส่ `Tooltip` ให้ปุ่มหน้าถัดไป/ก่อนหน้า**เสมอ** → `Popper` → `@popperjs/core` (เครื่องคำนวณตำแหน่ง popup 20 kB ก่อน gzip) เพื่อ tooltip 2 อัน
- ใส่ `ActionsComponent` ของเราเองก็ไม่หาย: `TablePagination.mjs` import ตัว default ไว้แบบ static
- ทดลองเอา `TablePagination` ออกทั้งตัว: `/proposals` 262.9 → **250.0 kB** (−12.9 kB) · นี่คือเพดาน: ทำเองต้องเพิ่มโค้ด pagination กลับมา (Select ใช้ร่วมกับตัวกรองสาขา จึงไม่เพิ่ม)
- ไม่ทำวันนี้: เป็นการเปลี่ยน UI (tooltip หาย ใช้ `title` แทนได้) และต้องรักษาชื่อที่ screen reader อ่าน ("หน้าถัดไป", "แถวต่อหน้า") ที่ test วัน 2 และวัน 6 ใช้ · สัปดาห์ 4 วัน 4 ทำ `DataTable` กลางอยู่แล้ว ทำครั้งเดียวตอนนั้น (แบบฝึกข้อ 3)

ที่ดูแล้ว**ไม่ใช่ปัญหา**: devtools ของ Query และ Router อยู่ใน production **58 bytes** (export เป็นฟังก์ชันว่างเมื่อ `NODE_ENV=production`) · MSW อยู่ใน chunk แยกที่โหลดเฉพาะเมื่อ `VITE_ENABLE_MOCKS=true`

## 3. ผลการทดลอง

### 3.1 JS ที่แต่ละหน้าโหลด (size-limit · gzip · JS เท่านั้น)

| หน้า                            | ก่อน      | A: zod/mini | B: + drawer lazy | รวม                  |
| ------------------------------ | -------- | ----------- | ---------------- | -------------------- |
| entry (ทุกหน้า)                  | 180.0 kB | 170.4 kB    | 170.5 kB         | **−9.5 kB (−5.3%)**  |
| `/proposals` (หน้าแรก)          | 275.0 kB | 265.6 kB    | **262.9 kB**     | **−12.1 kB (−4.4%)** |
| `/exceptions`                  | 250.7 kB | 241.3 kB    | 241.4 kB         | −9.4 kB (−3.7%)      |
| `/parameters/$sku/$locationId` | 241.4 kB | 243.1 kB    | 243.1 kB         | **+1.7 kB** (ข้อ 2.2) |

drawer ย้ายไป `ProposalDrawer-*.js` 12.5 kB (gzip 4.8 kB) โหลดเมื่อจะใช้ · B เพิ่มที่ entry 0.1 kB (runtime ของ dynamic import ที่ rolldown แยกเป็น `rolldown-runtime-*.js`)

### 3.2 ในเบราว์เซอร์ (`vite preview` · โหลด `/proposals` · Resource Timing)

|     | จำนวนไฟล์ JS    | ก่อน gzip (`decodedBodySize`) | ส่งจริง (`encodedBodySize`, gzip) |
| --- | -------------- | ---------------------------- | ------------------------------- |
| ก่อน | 10             | 879.7 kB                     | 275.5 kB                        |
| หลัง | 11 (+ runtime) | **835.0 kB** (−44.7 kB)      | **263.6 kB** (−11.9 kB)         |

ก่อน gzip ลดมากกว่า (−5.1%) เพราะโค้ดที่เอาออก (zod classic) บีบอัดได้ดี · เบราว์เซอร์ต้อง parse ขนาดก่อน gzip

ไม่ได้วัดเวลาโหลด: เครื่องนี้ไม่มีตัวจำลองเน็ตช้าที่เครื่องมือใช้ได้ และ localhost ส่งเร็วจนต่างกันไม่ถึง ms · แบบฝึกข้อ 5

### 3.3 ทำให้ล้ม (ตามที่ PLAN สั่ง)

เปลี่ยน `import * as z from 'zod/mini'` เป็น `from 'zod'` ใน `proposals/search.ts` บรรทัดเดียว → `pnpm build && pnpm size`:

```
entry (ทุกหน้าโหลด)    exceeded by 6.89 kB   Size: 179.89 kB
/proposals (หน้าแรก)  exceeded by 7.02 kB   Size: 272.02 kB
/exceptions           exceeded by 6.5 kB    Size: 250.5 kB
/parameters/...       (ผ่าน 241.26 kB: หน้านั้นโหลดตัวเต็มอยู่แล้ว)
exit=1
```

ไฟล์เดียวทำให้ทั้ง 3 หน้าใหญ่ขึ้น เพราะอยู่ใน route config · คืนค่าแล้วกลับมา exit 0

### 3.4 Mutation test (ทำทีละจุด คืนค่าจาก backup · `diff -r` ตรงกัน)

| #   | เปลี่ยนอะไร                             | ผล                                         | จับได้ด้วย                                                                        |
| --- | ------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| M1  | `withDefault` ไม่มี `catch`             | ✅ ล้ม 11                                   | test URL ผิดรูป                                                                  |
| M2  | คำค้น proposals ไม่ `trim`              | ✅ ล้ม 1                                    | search.test                                                                    |
| M3  | `pageSize` รับเลขอะไรก็ได้               | ✅ ล้ม 2                                    | search.test + url.test                                                         |
| M4  | ความกว้างที่จำไว้ไม่ต้องเป็นบวก              | ✅ ล้ม 1                                    | columnPrefs.test                                                               |
| M5  | คำค้น exceptions ไม่จำกัดความยาว         | ⚠️ รอด → ✅                                | **ไม่เคยมี test ความยาว** (ตั้งแต่สัปดาห์ 2) · เพิ่มทั้ง 2 หน้า                            |
| M6  | mount drawer ตอนเปิด (ไม่ใช่ตอนโหลดเสร็จ) | ✅ ล้ม 1                                    | preload.test (ตรวจว่า mount ก่อนเปิด) · แอนิเมชันเองตรวจในเบราว์เซอร์                 |
| M7  | ไม่มีทาง "เปิดก่อนโหลดเสร็จ"               | ⚠️ รอด → ✅                                | รอดเพราะสถานะ "โหลดแล้ว" ค้างจาก test ก่อนหน้าในไฟล์เดียวกัน (ข้อ 4.4) · แยกไฟล์แล้วจับได้ |
| M8  | ไม่ preload ตอนชี้/focus                 | ✅ ล้ม 1                                    | preload.test                                                                   |
| M9  | import drawer แบบ static (ยกเลิก lazy) | test ผ่านหมด → **size-limit ล้ม** (+1.02 kB) | jsdom ไม่มี bundle · สิ่งที่จับได้คือ size-limit                                        |
| M10 | zod ตัวเต็มกลับมา (ข้อ 3.3)               | **size-limit ล้ม** 3 หน้า                    | เหมือน M9                                                                       |

M9 และ M10 คือเหตุผลที่ต้องมี size-limit: การถอยหลังเรื่องขนาดไม่ทำให้ test ไหนล้ม

## 4. เรื่องที่ไม่คาดคิด

1. **route แยก chunk อยู่แล้ว** · PLAN เขียนไว้ก่อนเลือก router · งานของวันนี้กลายเป็น "อะไรที่ไม่ได้ถูกแยก" แทน
2. **zod เข้า chunk หลักผ่านทางที่มองไม่เห็น.** ไม่มีหน้าไหนใช้ zod ตอน render · แต่ `validateSearch` อยู่ใน route config ซึ่ง router ต้องโหลดก่อนทุกอย่าง · เห็นจาก treemap ([ก่อน](img/w3d2-treemap-before.jpg) · [หลัง](img/w3d2-treemap-after.jpg)): กล่อง `zod/v4` ใหญ่อยู่ใน `index-*.js`
3. **lazy ทำให้แอนิเมชันเปิดครั้งแรกหายไป.** ตอนแรก mount drawer เมื่อกดเปิด · ในเบราว์เซอร์ drawer โผล่มาเฉยๆ (`transform: none` ตั้งแต่เฟรมแรก) ครั้งต่อไปถึงเลื่อนเข้า · เพราะ `Drawer.mjs` ของ MUI ข้ามแอนิเมชันถ้า mount มาพร้อม `open` (`appear: mounted.current`) · test ทุกตัวผ่าน (jsdom ไม่มีแอนิเมชัน) · แก้: mount ไว้ในสภาพปิดตั้งแต่โหลดเสร็จ → วัดใหม่ translateX 440 → 0 ใน 14 เฟรม
4. **สถานะระดับ module ค้างข้าม test ในไฟล์เดียวกัน.** "โหลดแล้ว" เก็บในตัวแปรของ module (ตั้งใจ: โหลดครั้งเดียวต่อการเปิดแอป) · Vitest แยก module ต่อ "ไฟล์" ไม่ใช่ต่อ test (แบบเดียวกับ store ของ Zustand ในวัน 5) → test ที่ควรเริ่มจาก "ยังไม่โหลด" เริ่มจาก "โหลดแล้ว" · M7 รอดเพราะเรื่องนี้ · แยกเป็น 2 ไฟล์
5. **test ของตัวเองมีบั๊ก.** เรียก `recording.stop()` ใน `waitFor` → รอบแรกหยุดอัด รอบต่อไปไม่เห็นอะไรเพิ่ม test ล้มทั้งที่โค้ดถูก · เพิ่ม `snapshot()` ใน renderCounter
6. **ตัวเลขครั้งแรกในเบราว์เซอร์ไม่ตรง** (`encodedBodySize` 635 กับ 275 kB) · โหลดซ้ำแล้วได้ค่าที่ตรงกับ size-limit · ไม่ใช้ค่าจากการวัดครั้งเดียว

## 5. ทบทวนตัวเอง

<details>
<summary>1. router แยก chunk ให้แล้ว ทำไม zod ยังอยู่ใน chunk หลัก</summary>

plugin แยกเฉพาะ `component` (และ loader ถ้าตั้ง) · `validateSearch` ต้องรันก่อน router รู้ว่าจะ render อะไร (ต้องแปลง URL เป็น search ก่อน) จึงอยู่ใน route tree ซึ่ง import จาก `main.tsx` แบบ static · ทุกอย่างที่ schema import ตามไปด้วย

</details>

<details>
<summary>2. ทำไม zod ตัวเต็ม tree-shake ไม่ได้ แต่ zod/mini ได้</summary>

ตัวเต็มติดเมธอดไว้บน prototype/instance ของ schema · bundler ดูไม่ออกว่าโค้ดเรียก `.toJSONSchema()` ที่ไหนหรือไม่ (เรียกผ่าน object ได้ทุกเมื่อ) จึงต้องเก็บทั้งหมด · mini เป็นฟังก์ชันที่ import แยก (`z._default`, `z.trim`) bundler เห็นว่าอะไรไม่ถูก import → ตัดทิ้ง

</details>

<details>
<summary>3. ทำไม preload ที่ pointerenter ไม่ใช่ตอน mount หน้า</summary>

ตอน mount หน้า = โหลดทุกครั้งที่เปิดหน้า แม้ไม่เคยเปิด drawer · ยังได้ประโยชน์เรื่องไม่บล็อกการแสดงตารางครั้งแรก แต่เสียเน็ตเท่าเดิม · pointerenter/focus = โหลดเฉพาะคนที่ "กำลังจะ" เปิด และยังเร็วพอ (มีเวลาระหว่างชี้กับคลิกเป็นร้อย ms) · ถ้าวัดแล้วพบว่าเกือบทุกคนเปิด drawer การโหลดตอน idle หลังเปิดหน้าก็เป็นทางเลือกที่ดี

</details>

<details>
<summary>4. ทำไมเกณฑ์ +2 kB ไม่ใช่ +5%</summary>

เกณฑ์ต้องเล็กกว่า "ความผิดพลาดที่อยากจับ" · ความผิดพลาดที่เจอจริงวันนี้มีขนาด 1–7 kB (ยกเลิก lazy 2.7 kB, zod ตัวเต็ม 7 kB) · +5% = 13 kB ปล่อยผ่านทั้งคู่ · +2 kB จับได้ทั้งคู่ (ตัวแรกเกินแค่ 1.02 kB)

</details>

<details>
<summary>5. ทำไม size-limit นับไฟล์จาก manifest แล้วต้องไปตรวจในเบราว์เซอร์อีก</summary>

ตัวเลขที่ CI ตรวจต้องเป็น "สิ่งที่ผู้ใช้โหลดจริง" · ถ้าสคริปต์นับผิด (ขาด chunk ร่วม หรือนับ dynamic import) CI จะเขียว/แดงผิดๆ ตลอดไปโดยไม่มีใครรู้ · เปิดหน้าจริงแล้วเทียบรายชื่อไฟล์ทีละไฟล์ (11 ไฟล์ตรงกัน) คือ test ของสคริปต์วัด

</details>

<details>
<summary>6. M9 (ยกเลิก lazy) test ผ่านหมด แปลว่า test ไม่ดีหรือเปล่า</summary>

ไม่ใช่: test ใน jsdom ตรวจพฤติกรรม ซึ่งเหมือนเดิมทุกอย่าง (drawer เปิดได้ focus ถูก) · สิ่งที่เปลี่ยนคือขนาด ซึ่งเป็นงานของเครื่องมืออีกตัว (size-limit) · คุณภาพแต่ละด้านต้องมีตัวตรวจของมัน: พฤติกรรม = test, ขนาด = size-limit, layout/แอนิเมชัน = เบราว์เซอร์จริง (ข้อ 4.3)

</details>

## 6. ฝึกเองต่อ

1. **ทำให้ CI บน GitHub ล้มจริง:**
   - เปิด PR ของ branch นี้ ดูว่า step `pnpm size` เขียว
   - push commit ที่เปลี่ยน `zod/mini` เป็น `zod` ใน `proposals/search.ts` → ดูว่า PR แดงที่ step ไหน และข้อความบอกอะไร
   - revert แล้วดูว่ากลับมาเขียว
   - เขียน LESSONS ช่อง ⬜ และเปลี่ยนเกณฑ์ผ่านข้อ 2 เป็น ✅
2. **ฟอร์ม parameter เป็น zod/mini:**
   - เปลี่ยน `parameterSchema.ts` และ `ParameterLookupPage.tsx`
   - ระวัง: mini ไม่โหลดข้อความภาษาอังกฤษให้ ข้อความที่ไม่ได้เขียนเองจะเป็น "Invalid input"
   - `superRefine` เขียนเป็น `.check(...)`
   - วัด `/parameters/$sku/$locationId` ด้วย `pnpm size` · test ฟอร์มวัน 4 ต้องผ่านหมด
3. **pagination ของเราเอง:** เป้าคือเอา `TablePagination` ออกโดย `/proposals` ลดใกล้ 12.9 kB (ข้อ 2.6) · ชื่อปุ่มและป้ายต้องเหมือนเดิม (test วัน 2, วัน 6 ใช้) · ปุ่มใช้ `title` แทน tooltip · ลด `limit` ใน `.size-limit.js` ตามที่ได้
4. **ยังไม่ login แต่โหลดทั้งตาราง:** `/proposals` ตอนยังไม่ login แสดงแค่ LoginPanel แต่โหลดโค้ดตารางทั้งหมด · ลอง `lazy` ProposalsPage ใน `ProposalsRoute` แล้ววัด · มี waterfall อะไรเกิดขึ้นตอน login แล้ว (route chunk → แล้วค่อย ProposalsPage chunk) · ทำไมวัน 4 แก้เรื่องนี้ได้ดีกว่า
5. **เน็ตช้า:** DevTools → Network → Slow 4G → เปิด `/proposals` แบบไม่มี cache · จดเวลาจนเห็นตารางก่อน/หลัง (เก็บ build ก่อนแก้ไว้อีกพอร์ตแบบวัน 1) · แล้วลองแตะ ID บนจอสัมผัส (DevTools device mode) ดูว่า drawer ขึ้นช้าไหม
6. **gzip กับ brotli:** เอา `gzip: true` ออกจาก `.size-limit.js` แล้วรัน `pnpm size` · ต่างกันกี่ % · server ที่จะ deploy (สัปดาห์ 4 วัน 5) ส่งแบบไหน แล้วเกณฑ์ควรวัดแบบไหน

## 7. ตัวเลข bundle (production · `vite build --manifest` รวม chunk + CSS ที่ route โหลด · วิธีเดียวกับวัน 1)

| หน้า                            | วัน 1 (สัปดาห์ 3)        | วัน 2                      | ต่าง                   |
| ------------------------------ | --------------------- | ------------------------- | --------------------- |
| `/proposals`                   | 880.6 kB (gzip 275.9) | **836.0 kB** (gzip 263.8) | −44.6 kB (−12.1 gzip) |
| `/exceptions`                  | 801.7 kB (gzip 251.7) | **768.1 kB** (gzip 242.3) | −33.6 kB (−9.4 gzip)  |
| `/parameters/$sku/$locationId` | 761.5 kB (gzip 242.3) | 763.5 kB (gzip 244.0)     | +2.0 kB (+1.7 gzip)   |

- เครื่องมือที่เพิ่ม (devDependencies): `size-limit`, `@size-limit/file`, `vite-bundle-visualizer` · ไม่อยู่ใน bundle
- `pnpm analyze` เปิด treemap (build พร้อม sourcemap ลง `dist` · รัน `pnpm build` ใหม่ก่อน `pnpm size`)
- `pnpm check` ผ่าน (รวม `pnpm size` แล้ว) · test 277 → **281** (ความยาวคำค้น 2 · drawer lazy 2)
