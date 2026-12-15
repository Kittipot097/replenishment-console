# สัปดาห์ 1 วัน 2: Pagination + ฟิลเตอร์ใน URL (บันทึกไว้ทบทวน)

> วันนี้ Claude เป็นคนเขียนโค้ดอีกวัน ลำดับการอ่านเหมือนวันที่ 1: ข้อ 1 อ่านโค้ด → ข้อ 3 ทำการทดลองซ้ำ → ข้อ 5 ตอบคำถาม → ข้อ 6 ลงมือเอง

## 1. อ่านโค้ดตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                                                                                                                        | สิ่งที่ควรสังเกต                                                                                                                                                                    |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | [src/features/proposals/search.ts](../../src/features/proposals/search.ts)                                                                                                                                 | **สัญญาของ URL** · Zod `.default()` ทำให้ไม่ต้องส่งทุกค่า ส่วน `.catch()` ทำให้ค่าที่ผิดตกกลับเป็นค่าเริ่มต้นโดยไม่ throw · `toProposalFilters` ตัดค่าว่างทิ้งและเรียง `status` ให้ query key เหมือนกันเสมอ |
| 2    | [src/routes/proposals.tsx](../../src/routes/proposals.tsx)                                                                                                                                                 | ส่ง Zod schema ให้ `validateSearch` ได้ตรงๆ (Zod 4 เป็น Standard Schema) · `stripSearchParams` เอาค่าที่เท่ากับค่าเริ่มต้นออกจาก URL                                                        |
| 3    | [src/routes/\_\_root.tsx](../../src/routes/__root.tsx)                                                                                                                                                     | layout + `<Outlet />` · ใช้ `createLink(Button)` ทำปุ่ม MUI ให้เป็นลิงก์ของ router แบบ type-safe · `activeProps`                                                                      |
| 4    | [src/router.tsx](../../src/router.tsx)                                                                                                                                                                     | factory `createAppRouter` ให้ test สร้าง router ที่ใช้ memory history ได้ · `context: { queryClient }` · ประกาศ type ผ่าน `Register`                                                  |
| 5    | [src/features/proposals/ProposalsPage.tsx](../../src/features/proposals/ProposalsPage.tsx)                                                                                                                 | `getRouteApi('/proposals')` ไม่ต้อง import ไฟล์ route (ไม่เกิด import วน) · `updateSearch` กลับไปหน้า 1 เมื่อฟิลเตอร์เปลี่ยน · `placeholderData: keepPreviousData` · empty state 3 แบบ      |
| 6    | [src/features/proposals/ProposalFilterBar.tsx](../../src/features/proposals/ProposalFilterBar.tsx)                                                                                                         | `<SearchBox key={value.search}>` sync ช่องค้นหากับ URL **โดยไม่ใช้ useEffect** · dropdown สาขารับมือกรณีโหลดไม่ได้ และกรณีค่าใน URL ไม่มีในรายการ                                            |
| 7    | [src/api/locations.ts](../../src/api/locations.ts)                                                                                                                                                         | `staleTime: 'static'` สำหรับข้อมูลอ้างอิงที่แทบไม่เปลี่ยน                                                                                                                                |
| 8    | [src/features/session/session.ts](../../src/features/session/session.ts)                                                                                                                                   | store ที่เขียนเองด้วย `useSyncExternalStore` (สัปดาห์ 2 วัน 5 จะเทียบกับ Zustand)                                                                                                       |
| 9    | test: [ProposalsPage.url.test.tsx](../../src/features/proposals/ProposalsPage.url.test.tsx), [search.test.ts](../../src/features/proposals/search.test.ts), [src/test/utils.tsx](../../src/test/utils.tsx) | `renderRoute(url)` render แอปทั้งตัวผ่าน router จริง · `server.events.on('request:start')` ดู query ที่ส่งไป API · ใช้ "ประตู" (promise ที่รอสั่งปล่อย) ทดสอบสถานะระหว่างโหลดโดยไม่ขึ้นกับเวลา      |

## 2. การตัดสินใจที่ควรเข้าใจ

**URL คือ state เพียงที่เดียวของหน้านี้**
`page`, `pageSize`, `search`, `status` และ `locationId` **ไม่มี `useState` ซ้ำ** อ่านจาก `useSearch()` และเปลี่ยนด้วย `navigate({ search })` เท่านั้น
ถ้ามีสองที่ (state + URL) ต้องคอย sync และสักวันจะไม่ตรงกัน เช่น กด back แล้ว URL เปลี่ยน แต่ state ไม่เปลี่ยน

ข้อยกเว้นข้อเดียวคือ**ข้อความที่กำลังพิมพ์ในช่องค้นหา** ซึ่งเป็น state ชั่วคราวของ input จนกว่าจะกด Enter
ใช้ `key={value.search}` สร้าง input ใหม่เมื่อ URL เปลี่ยนจากภายนอก (ทางเลือกอื่นคือ useEffect ซึ่งทำให้ render สองรอบ)

**เปลี่ยนฟิลเตอร์หรือขนาดหน้า → กลับไปหน้า 1 เสมอ**
ถ้าอยู่หน้า 37 แล้วกรองเหลือ 3 หน้า จะได้หน้าว่าง · เปลี่ยนแค่ `page` อย่างเดียวจึงคงค่าหน้าไว้

**`keepPreviousData` + ทำให้ตารางจาง + `aria-busy`**
key ใหม่ยังไม่มีข้อมูล ถ้าไม่ใส่ `placeholderData` ตารางจะกลายเป็น skeleton ทุกครั้งที่เปลี่ยนหน้า (กระพริบ และ layout กระโดด)
แต่ข้อมูลที่แสดงระหว่างนั้น**เป็นของหน้าก่อน** จึงต้องบอกผู้ใช้ด้วยความจาง และบอก screen reader ด้วย `aria-busy`

**ค่าที่ผิดใน URL ไม่ทำให้หน้าพัง**
URL คือข้อมูลจากผู้ใช้ (ลิงก์เก่า, พิมพ์เอง, แก้ใน bookmark) · `.catch()` ทำให้ `?page=-5&pageSize=7` กลายเป็น `page=1, pageSize=50`
ส่วน `page` ที่เกินจำนวนหน้าที่มีอยู่จริง schema รู้ไม่ได้ (ต้องรู้ `total` ก่อน) จึงจัดการที่ UI ด้วย empty state พร้อมปุ่ม "ไปหน้าแรก"

**รูปแบบของ status ใน URL** เป็น JSON: `?status=["PENDING_APPROVAL"]` (encode แล้วเป็น `%5B%22...%22%5D`)

- เป็นค่าเริ่มต้นของ TanStack Router ที่เก็บ array หรือ object ได้โดยไม่ต้องเขียน parser เอง
- ข้อเสีย: อ่านยาก และไม่ตรงกับรูปแบบที่ API ใช้ (`?status=A,B`)
- ถ้าอยากได้ URL ที่สวยกว่า ทำได้ด้วย `parseSearch`/`stringifySearch` ใน `createRouter` (แบบฝึกข้อ 4)

## 3. ผลการทดลองในเบราว์เซอร์จริง (2026-12-15 · `mock.latency = random`)

**back / forward (เกณฑ์ผ่านของสัปดาห์ 1)**

| ขั้น                    | URL                                                    | แถวแรก     | ปุ่ม "รออนุมัติ" |
| --------------------- | ------------------------------------------------------ | ---------- | ----------- |
| กรองรออนุมัติ แล้วไปหน้า 2 | `?status=[…]&page=2`                                   | PRP-011740 | กดอยู่        |
| back                  | `?status=[…]`                                          | PRP-011883 | กดอยู่        |
| back                  | `/proposals` (ไม่มี query เลย เพราะ `stripSearchParams`) | PRP-010518 | ไม่กด        |
| forward 2 ครั้ง         | `?status=[…]&page=2`                                   | PRP-011740 | กดอยู่        |

**keepPreviousData:** 80ms หลังกด "หน้าถัดไป" ตารางยังแสดงหน้า 1 (`PRP-011883`) พร้อม `aria-busy="true"` และไม่มี skeleton · พอข้อมูลมาก็เปลี่ยนเป็นหน้า 2 (`PRP-011740`) และ `aria-busy="false"`

> ข้อสังเกต: ระหว่างรอ หัวข้อเขียนว่า "หน้า 2 จาก 120" (อ่านจาก URL) แต่ตารางยังเป็นข้อมูลหน้า 1 ที่จางอยู่ ซึ่งพอรับได้เพราะตารางจาง แต่ถ้าอยากให้ตรงกันเป๊ะ ให้ใช้ `query.data.page` แทน `search.page` ตอนแสดงหัวข้อ (แบบฝึกข้อ 2)

![หน้า 2 ของรายการรออนุมัติ](img/w1d2-filters-page2.jpg)

**test ที่ลองทำให้ผิดแล้วต้องล้ม** (ลองแล้วล้มจริงทั้ง 3 ข้อ จากนั้นคืนโค้ดกลับ)

| แก้โค้ดให้ผิด                              | test ที่ล้ม                          |
| -------------------------------------- | --------------------------------- |
| ลบ `placeholderData: keepPreviousData` | ระหว่างรอหน้าใหม่ ข้อมูลหน้าเดิมยังแสดงอยู่ |
| ไม่กลับไปหน้า 1 ตอนเปลี่ยนฟิลเตอร์            | เปลี่ยนฟิลเตอร์ → กลับไปหน้า 1 เสมอ     |
| ลบ `key` ของ `SearchBox`               | ค่าในช่องค้นหาตามมาเมื่อกด back        |

## 4. เรื่องที่ไม่คาดคิด

**1) `router.state.location.search` ไม่ใช่ค่าที่ผ่าน schema**
ตอนแรก test 5 ตัวล้มเพราะอ่าน search จาก `location` ซึ่งเป็นค่า**ใน URL หลัง `stripSearchParams`** ค่าเริ่มต้นจึงหายไปเป็น `undefined`
ค่าที่ผ่าน schema และมีค่าเริ่มต้นครบอยู่ที่ `router.state.matches.at(-1).search` (ในแอปใช้ `useSearch()` ซึ่งได้ค่านี้อยู่แล้ว)

**2) TanStack Router + oxlint `only-export-components`**
ไฟล์ route ต้อง export `Route` (ไม่ใช่ component) จึงโดนเตือน แต่ plugin ของ router ที่เปิด `autoCodeSplitting` แยก component ออกเป็น chunk และจัดการ HMR เอง จึงปิดกฎนี้เฉพาะ `src/routes/**` ใน `.oxlintrc.json`

**3) `routeTree.gen.ts` ต้อง commit**
ไฟล์นี้ plugin สร้างตอน dev/build แต่ CI รัน `tsc -b` **ก่อน** `vite build` ถ้าไม่ commit ไว้ typecheck จะหาไฟล์ไม่เจอ · ตั้งค่าให้ Prettier และ oxlint ข้ามไฟล์นี้แล้ว

**4) test ล้มแบบสุ่ม 1 ครั้ง (ยังหาสาเหตุไม่เจอ)**

- ตอนรันทุกขั้นก่อน commit มีรอบหนึ่งที่ `pnpm test` ล้ม แต่ไม่ได้เก็บ log ไว้ จึงไม่รู้ว่าเป็น test ตัวไหน
- ลองรันซ้ำอีก 16 รอบ (ทีละรอบ, รันพร้อมกัน 3 ชุด และรันตามลำดับของ CI) ผ่านหมด
- ตัดสาเหตุหนึ่งออกได้แล้ว: การสร้าง mock DB ใหม่ทุก test ใช้แค่ ~100ms
- สมมติฐานที่เหลือ: ตอนเครื่องทำงานหนัก test ที่ใช้ router + userEvent เคยช้าถึง ~1.2s ซึ่งชนกับเวลารอเริ่มต้นของ `findBy`/`waitFor` ที่ 1s พอดี จึงขยายเป็น 3s ใน [setup.ts](../../src/test/setup.ts)
- **ถ้า CI ล้มแบบสุ่มอีก ให้เก็บชื่อ test ที่ล้มมาก่อน** (Vitest มี `--retry` และ `--sequence.shuffle` ช่วยหาได้) เพราะสมมติฐานนี้ยังไม่ได้พิสูจน์
- บทเรียน: เวลารันหลายคำสั่งต่อกัน อย่าโยน output ทิ้ง (`>/dev/null`) ให้เก็บ log ไว้ทุกครั้ง

## 5. ทบทวนตัวเอง

<details><summary>1. ทำไมเก็บฟิลเตอร์ไว้ใน URL (INTERVIEW ข้อ 6)</summary>

แชร์ลิงก์ให้เพื่อนร่วมงานเห็นหน้าจอเดียวกันได้ · bookmark ได้ · back/forward ทำงานตามที่ผู้ใช้คาด · refresh แล้วไม่หาย · เปิดหลายแท็บด้วยฟิลเตอร์ต่างกันได้ · และเป็น state ที่เดียว ไม่ต้อง sync สองที่
ข้อควรระวัง: URL คือ input จากผู้ใช้ ต้องตรวจทุกครั้ง · อย่าใส่ข้อมูลลับ · ข้อความที่กำลังพิมพ์ไม่ควรเปลี่ยน URL ทุกตัวอักษร (ประวัติจะยาวมาก และทุกตัวอักษรจะยิง request)
</details>

<details><summary>2. <code>placeholderData: keepPreviousData</code> ต่างจาก <code>initialData</code> อย่างไร</summary>

- `placeholderData` **ไม่ถูกเก็บลง cache** และไม่ทำให้ query ถือว่ามีข้อมูลจริง (ยังยิง request ตามปกติ และ `isPlaceholderData = true`)
- `initialData` **ถูกเก็บลง cache** เหมือนข้อมูลจริง (มีผลกับ staleTime และ `dataUpdatedAt`)
- ใช้ initialData กับ pagination เป็นความผิดพลาด เพราะ cache ของหน้า 2 จะได้ข้อมูลของหน้า 1 ไป

</details>

<details><summary>3. ทำไม status ต้องเรียงก่อนใส่ใน query key</summary>

`['DRAFT','APPROVED']` กับ `['APPROVED','DRAFT']` คือฟิลเตอร์เดียวกัน แต่ hash ของ array สนใจลำดับ ถ้าไม่เรียงจะได้ cache สองชุด และยิง request ซ้ำโดยไม่จำเป็น (object ไม่มีปัญหานี้ เพราะ hash เรียง key ให้)
</details>

<details><summary>4. เปลี่ยนหน้าควร push หรือ replace history</summary>

ที่นี่ใช้ **push** เพราะเกณฑ์ของโปรเจกต์คือกด back แล้วต้องกลับหน้าก่อน · ถ้าเป็นข้อความค้นหาที่เปลี่ยนทุกตัวอักษร (วันที่ 3) ควรใช้ `replace: true` ไม่อย่างนั้นต้องกด back เป็นสิบครั้ง
</details>

<details><summary>5. ถ้าผู้ใช้เปิด <code>?page=9999</code> ควรทำอะไร มีทางเลือกอะไรบ้าง</summary>

(ก) แสดง empty state + ปุ่ม "ไปหน้าแรก" (ที่ทำไว้ ผู้ใช้รู้ว่าเกิดอะไรขึ้น) · (ข) navigate ด้วย `replace` ไปหน้าสุดท้ายโดยอัตโนมัติ (สะดวกกว่า แต่ผู้ใช้อาจงงว่าทำไม URL เปลี่ยนเอง) · ไม่ควรให้ schema clamp ค่า เพราะ schema ไม่รู้ `total`
</details>

<details><summary>6. ทำไมใช้ <code>getRouteApi('/proposals')</code> ใน feature แทน <code>Route.useSearch()</code></summary>

ไฟล์ route import component ของ feature อยู่แล้ว ถ้า feature import `Route` กลับไปจะเกิด import วน (และทำให้ code splitting แยกไม่ออก) · `getRouteApi` อ้างถึง route ด้วย id และได้ type ครบผ่าน `Register`
</details>

## 6. ฝึกเองต่อ

1. **Prefetch หน้าถัดไป:** หลังได้ข้อมูลหน้า N ให้ `queryClient.prefetchQuery(proposalListQuery({ ...filters, page: N + 1 }))` แล้ววัดใน Network ว่ากดหน้าถัดไปแล้วข้อมูลขึ้นทันทีหรือไม่ (มี latency random ช่วยให้เห็นชัด)
2. **ทำให้หัวข้อตรงกับข้อมูล:** ระหว่าง placeholder ให้หัวข้อใช้ `query.data.page` แทน `search.page` แล้วเขียน test ยืนยัน
3. **คีย์ลัด:** กด `[` / `]` เพื่อเปลี่ยนหน้า (เตรียมไว้สำหรับ flow ที่ใช้คีย์บอร์ดอย่างเดียวในสัปดาห์ 2)
4. **URL ที่อ่านง่ายขึ้น:** ใช้ `parseSearch`/`stringifySearch` ใน `createRouter` ให้ status เป็น `?status=DRAFT,APPROVED` แล้วตรวจว่า test ทั้งหมดยังผ่าน
5. **Loader:** ย้ายการโหลดข้อมูลหน้าแรกไปไว้ใน `loader` ของ route ด้วย `loaderDeps: ({ search }) => search` และ `context.queryClient.query(...)` (API ใหม่แทน `ensureQueryData`) แล้วสังเกตว่า skeleton หายไปหรือไม่ (ต้องแก้ปัญหา login ก่อน ซึ่งเป็นเรื่องของสัปดาห์ 3)
6. **จด LESSONS.md** ด้วยคำพูดของตัวเอง

## 7. ตัวเลข bundle (production · ยังไม่ได้ปรับ)

| เวลา                                       | chunk ที่โหลดตอนเปิด `/proposals`                         | gzip                        |
| ------------------------------------------ | ------------------------------------------------------ | --------------------------- |
| สัปดาห์ 0                                    | 223.6 kB                                               | 70.2 kB                     |
| วัน 1 (+ MUI, Query)                        | 451.8 kB                                               | 139.4 kB                    |
| วัน 2 (+ Router, Zod · แยก chunk ตาม route) | 546.4 kB (index) + 190.4 kB (proposals) = **736.8 kB** | 172.7 + 58.1 = **230.8 kB** |

ยืนยันแล้วว่า Devtools ทั้งสองตัว**ไม่อยู่ใน** production bundle (grep หาชื่อแล้วไม่เจอ) · ตอนนี้ Vite เตือนว่า chunk เกิน 500 kB ซึ่งเป็นโจทย์ของสัปดาห์ 3 วัน 2
