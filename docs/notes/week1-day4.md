# สัปดาห์ 1 วัน 4: Error + retry (บันทึกไว้ทบทวน)

> วันนี้ Claude เป็นคนเขียนโค้ดอีกวัน ลำดับการอ่านเหมือนเดิม: ข้อ 1 อ่านโค้ด → ข้อ 3 ทำการทดลองซ้ำ → ข้อ 5 ตอบคำถาม → ข้อ 6 ลงมือเอง
>
> **เริ่มที่หน้า Proposals:** แผง **Error lab** (มีเฉพาะตอน dev) เลือก `mock.forceError` เป็น `503` แล้วกด "ล้าง cache แล้วโหลดใหม่" พร้อมเปิดแท็บ Network ไว้

## 1. อ่านโค้ดตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                                                                                                                       | สิ่งที่ควรสังเกต                                                                                                                                                        |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | [src/api/client.ts](../../src/api/client.ts)                                                                                                                                                              | `NetworkError` ใหม่: ห่อ `TypeError` ของ fetch ไว้ เพื่อแยก "เน็ตหลุด" ออกจาก "บั๊กในโค้ด" · `retryAfterMs` อ่านจาก header `Retry-After` · abort ยังปล่อย `AbortError` เดิมออกไป |
| 2    | [src/api/retryPolicy.ts](../../src/api/retryPolicy.ts)                                                                                                                                                    | ตารางในหัวไฟล์คือหัวใจของวันนี้ · `shouldRetry` ตัดสินจากชนิด error · `retryDelay` เชื่อ `Retry-After` ก่อน ไม่มีค่อยใช้ backoff + jitter                                           |
| 3    | [src/api/queryClient.ts](../../src/api/queryClient.ts)                                                                                                                                                    | ใส่นโยบายเป็นค่าเริ่มต้นของทั้งแอป · รับ `overrides` ให้ test ใช้นโยบายจริงแต่ไม่ต้องรอ                                                                                           |
| 4    | [src/components/ErrorBoundary.tsx](../../src/components/ErrorBoundary.tsx)                                                                                                                                | Error Boundary เขียนเอง (~60 บรรทัด ยังต้องเป็น class) · `resetKeys` · สิ่งที่ boundary จับไม่ได้ (หัวไฟล์)                                                                      |
| 5    | [src/components/QueryBoundary.tsx](../../src/components/QueryBoundary.tsx)                                                                                                                                | `QueryErrorResetBoundary` + `ErrorBoundary` + `ErrorState` · **ทำไมต้อง reset** อธิบายไว้ในหัวไฟล์                                                                      |
| 6    | [ProposalsPage.tsx](../../src/features/proposals/ProposalsPage.tsx)                                                                                                                                       | แยก `ProposalsResults` ออกมาให้อยู่ใน boundary · `throwOnError: (_e, q) => q.state.data === undefined` · `resetKeys` = hash ของ query key                             |
| 7    | [describeError.ts](../../src/components/describeError.ts) + [ErrorState.tsx](../../src/components/ErrorState.tsx)                                                                                         | แยก 3 กลุ่ม (API / network / บั๊ก) · 429 บอกจำนวนวินาที · ปุ่มคัดลอกรหัสอ้างอิง                                                                                                |
| 8    | [RouteError.tsx](../../src/components/RouteError.tsx) + [router.tsx](../../src/router.tsx)                                                                                                                | `defaultErrorComponent` ด่านสุดท้ายของทุก route แทน "Something went wrong!"                                                                                            |
| 9    | [src/mocks/http.ts](../../src/mocks/http.ts) + [ErrorLab.tsx](../../src/features/proposals/ErrorLab.tsx)                                                                                                  | สวิตช์ `mock.forceError` · แผงทดลองอยู่ "นอก" boundary ตั้งใจ                                                                                                            |
| 10   | test: [retryPolicy.test.ts](../../src/api/retryPolicy.test.ts), [ProposalsPage.error.test.tsx](../../src/features/proposals/ProposalsPage.error.test.tsx), [client.test.ts](../../src/api/client.test.ts) | test หน้าเว็บใช้ `createQueryClient({ queries: { retryDelay: 0 } })` = นโยบายจริงแต่ไม่รอ · นับ request ด้วย `server.events`                                               |

## 2. การตัดสินใจที่ควรเข้าใจ

**retry เฉพาะ error ที่ลองอีกทีอาจผ่าน**

| error                            | retry                                          | เหตุผล                                                                                                |
| -------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 5xx, 408                         | 2 ครั้ง (รวม 3 request)                          | เซิร์ฟเวอร์ล่มชั่วคราว / กำลัง deploy                                                                       |
| 429                              | 2 ครั้ง รอตาม `Retry-After` (ถ้าให้รอเกิน 30s ไม่รอ) | เซิร์ฟเวอร์บอกเองว่าเมื่อไรพร้อม · ยิงเร็วกว่านั้นยิ่งโดนบล็อกนาน                                                   |
| ส่งไม่ถึงเซิร์ฟเวอร์                   | 2 ครั้ง                                          | เน็ตหลุดแป๊บเดียวเป็นเรื่องปกติ                                                                              |
| 4xx อื่น (400, 401, 403, 404, 409) | ไม่ retry                                       | ส่งซ้ำก็ได้คำตอบเดิม และผู้ใช้ต้องรอ error นานขึ้น 3 วินาทีฟรีๆ (ค่าเริ่มต้นของไลบรารี retry 3 ครั้งทุก error = รอ 7 วินาที) |
| บั๊ก (TypeError, parse)            | ไม่ retry                                       | ผลเหมือนเดิมทุกครั้ง                                                                                      |

ทำไมต้องมี `NetworkError`: ถ้าใช้ `error instanceof TypeError` แทน บั๊กอย่าง `Cannot read properties of undefined` ก็เป็น TypeError จะถูก retry และหน้าจอจะบอกผู้ใช้ว่า "ตรวจสอบอินเทอร์เน็ต" ทั้งที่โค้ดเราพัง

**jitter:** backoff ปกติคือ 1s → 2s → 4s ถ้าเซิร์ฟเวอร์ restart แล้ว client หลายพันเครื่องล้มพร้อมกัน ทุกเครื่องจะกลับมายิงพร้อมกันเป๊ะอีกรอบ (thundering herd) จึงสุ่มในช่วงครึ่งบนของแต่ละขั้น (0.5–1s, 1–2s)

**mutation ยังไม่ retry** (ค่าเริ่มต้น 0): POST ซ้ำอาจอนุมัติซ้ำหรือสร้างข้อมูลซ้ำ ถ้าจะ retry ต้องมี idempotency key ก่อน · วันที่ 5 คุยเรื่องนี้

**เมื่อไร throw ไปที่ boundary เมื่อไรแสดงในหน้าเอง**

- `throwOnError: (_e, query) => query.state.data === undefined`
- **ไม่มีข้อมูลเลย** (โหลดครั้งแรกล้ม หรือเปลี่ยนหน้าแล้วหน้าใหม่ล้ม) → throw → boundary แทนที่ทั้งส่วนผลลัพธ์ด้วยหน้าจอ error + ปุ่มลองใหม่
- **มีข้อมูลแล้ว** (รีเฟรชเบื้องหลังล้ม) → ไม่ throw → ตารางเดิมอยู่ต่อ + แถบเตือนสีส้ม · การลบข้อมูลที่ผู้ใช้กำลังดูอยู่ทิ้งเพราะรีเฟรชไม่ได้คือ UX ที่แย่
- throw เกิด**หลัง retry ครบแล้ว**เท่านั้น ระหว่าง retry ยังเป็น pending และแสดง skeleton

**boundary ครอบเฉพาะส่วนผลลัพธ์ ไม่ครอบทั้งหน้า**
ช่องค้นหา ฟิลเตอร์ และเมนูยังใช้ได้ ผู้ใช้จึงหนีจาก error ได้เอง (เปลี่ยนฟิลเตอร์ หรือไปหน้าอื่น)
เพราะ throw เกิดใน component ที่เรียก `useQuery` ต้องย้าย `useQuery` ลงไปไว้ใน `ProposalsResults` ซึ่งอยู่**ใน** boundary (ถ้าเรียกใน `ProposalsPage` ตามเดิม error จะหลุดไปถึง boundary ระดับ route และทั้งหน้าหายไป)

**`resetKeys` = query key:** error เป็นของข้อมูลชุดหนึ่ง ถ้าผู้ใช้เปลี่ยนฟิลเตอร์ไปขอชุดใหม่ ควรลองโหลดเลยไม่ต้องกดปุ่ม

**ทำไมกดลองใหม่แล้วต้อง `reset()` ของ `QueryErrorResetBoundary`**
query ที่ throw แล้วยังมีสถานะ error ค้างอยู่ใน cache · ตอน mount ใหม่ Query **จงใจไม่ยิงใหม่** (กันวน mount → ล้ม → throw → mount) แล้ว throw error เดิมกลับมาทันที ปุ่มจึงดูเหมือนไม่ทำอะไร · `reset()` คือการบอกว่า "ผู้ใช้ขอลองใหม่แล้ว" (อ่านได้ใน `errorBoundaryUtils.js` → `ensurePreventErrorBoundaryRetry`)

**error มี 3 ชั้น ดักจากในออกนอก**

1. แสดงในหน้าเอง: รีเฟรชเบื้องหลังล้ม, dropdown สาขาโหลดไม่ได้ (ส่วนที่ไม่สำคัญพอจะแทนที่ทั้ง section)
2. `QueryBoundary`: ส่วนผลลัพธ์โหลดไม่ได้เลย หรือ render พังเพราะข้อมูลแปลก
3. `RouteError` (`defaultErrorComponent`): error ที่ไม่มีใครดักไว้ในแต่ละ route · เมนูด้านบนยังอยู่ · ล้างตัวเองเมื่อเปลี่ยน URL

## 3. ผลการทดลองในเบราว์เซอร์จริง (2026-12-15 · `mock.latency = 0`)

นับด้วย `performance.getEntriesByType('resource')` กรอง `pathname === '/api/proposals'` · เวลาคือจุดเริ่มของแต่ละ request นับจาก request แรก

| `mock.forceError`              | request ที่ยิง | เวลาเริ่ม (ms)    | หน้าจอ                                                                                     |
| ------------------------------ | ----------- | --------------- | ----------------------------------------------------------------------------------------- |
| 500                            | 3           | 0 · 883 · 2560  | boundary: "ระบบขัดข้องชั่วคราว" + `req_00008` (id ของครั้งที่ 3) + ลองใหม่                         |
| 503                            | 3           | 0 · 885 · 2607  | เหมือน 500                                                                                 |
| 404                            | 1           | 0               | "ไม่พบข้อมูล" **ไม่มี**ปุ่มลองใหม่                                                                |
| network                        | 3           | 0 · 830 · 2671  | "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้" ไม่มีรหัสอ้างอิง (เซิร์ฟเวอร์ไม่เคยได้รับ)                                      |
| 429                            | 3           | 0 · 2009 · 4015 | ห่างกัน 2 วินาทีพอดีตาม `Retry-After: 2` · "รอประมาณ 2 วินาทีแล้วลองใหม่"                          |
| 500 ตอนมีข้อมูลแล้ว (รีเฟรชเบื้องหลัง) | 3           | 0 · 1022 · 2465 | ตารางเดิมยังอยู่ (`PRP-010518`) + แถบเตือนสีส้ม · Query lab: `status: error` + `failureCount: 3` |

- ช่วงห่างครั้งแรก 830–1022ms และครั้งที่สอง 1440–1840ms อยู่ในช่วง jitter (0.5–1s และ 1–2s) บวกเวลาของ request เอง
- ตอนทดลองผ่านการเปลี่ยนฟิลเตอร์ จะเห็น request เกินมา 1 ตัวที่เวลา 0 และถูกยกเลิก (status 0) คือ StrictMode mount สองรอบแบบเดียวกับวันที่ 1 ตัดออกจากตารางแล้ว
- ปุ่มคัดลอกรหัสอ้างอิงเปลี่ยนเป็น "คัดลอกแล้ว"

![boundary แทนที่ส่วนผลลัพธ์ ฟิลเตอร์ยังอยู่](img/w1d4-boundary-503.jpg)

![รีเฟรชเบื้องหลังล้ม ตารางเดิมยังอยู่](img/w1d4-background-error.jpg)

**test ที่ลองทำให้ผิดแล้วต้องล้ม** (ล้มทุกข้อ คืนโค้ดกลับหลังลองทุกข้อ)

| แก้โค้ดให้ผิด                                  | test ที่ล้ม                                                       |
| ------------------------------------------ | -------------------------------------------------------------- |
| ไม่ส่ง `reset` ของ `QueryErrorResetBoundary` | กดลองใหม่แล้วไม่ยิง request ใหม่ (2 test รวม test ของวันที่ 1)         |
| เอา `throwOnError` ออก                     | error แทนที่ทั้งส่วนผลลัพธ์ (แผง Query lab ยังอยู่ = ไม่ได้มาจาก boundary) |
| `throwOnError: true` (throw ทุกครั้ง)         | รีเฟรชเบื้องหลังล้มแล้วตารางหาย (2 test)                             |
| เอา `resetKeys` ออก                        | เปลี่ยนคำค้นตอน error แล้วไม่โหลดใหม่                                |
| ไม่ห่อ `NetworkError`                        | เน็ตหลุดไม่ retry และข้อความผิด (2 test)                            |
| `MAX_RETRIES = 3`                          | 5 test ที่นับจำนวน request                                        |
| เอา `defaultErrorComponent` ออก            | บั๊กนอก boundary แสดง "Something went wrong!"                    |

## 4. เรื่องที่ไม่คาดคิด

**1) `refetchQueries` ยิงใหม่ทุก key ใน cache ไม่ใช่แค่หน้าที่เปิดอยู่**
ปุ่ม "รีเฟรชเบื้องหลัง" รุ่นแรกยิงไป **12 request** แทนที่จะเป็น 3 เพราะใน cache มี list ค้างอยู่ 4 key (จากการลองเปลี่ยนฟิลเตอร์) × 3 ครั้งต่อ key
ค่าเริ่มต้นของ `refetchQueries` คือ `type: 'all'` ส่วน `invalidateQueries` และ `resetQueries` ยิงใหม่เฉพาะ `'active'` (ดู `queryClient.js`) · แก้เป็น `type: 'active'` แล้วเหลือ 3

**2) ตอน boundary แสดง error อยู่ query ไม่ active**
กด "ล้าง cache แล้วโหลดใหม่" ระหว่างที่ boundary แสดง error อยู่ จะไม่มี request ออกไปเลย เพราะ component ที่เรียก `useQuery` ถูกถอดออกไปแล้ว query จึงไม่มี observer · ต้องกด "ลองใหม่" ของ boundary หรือเปลี่ยนฟิลเตอร์แทน

**3) assertion ที่ผ่านเสมอ**
ตอนแรกเขียน `queryByRole('region', { name: 'Query lab' })` ไว้ตรวจว่าแผงหายไป แต่ `Paper` ที่มีแค่ `aria-label` ไม่มี role `region` ผลจึงเป็น `null` เสมอ test ผ่านทุกกรณี · เปลี่ยนเป็น `queryByLabelText` แล้วลองเอา `throwOnError` ออก test ล้มจริง

**4) ช่อง select ที่ค่าเป็น `''`**
MUI ถือว่าค่าว่างคือ "ยังไม่เลือก" จึงไม่แสดง "ปิด" และ label ทับช่อง ต้องใส่ `displayEmpty` และ `shrink`

## 5. ทบทวนตัวเอง

<details><summary>1. retry ทุก error ได้ไหม (INTERVIEW ข้อ 5)</summary>

- ไม่ได้ · 4xx คือ request ผิดหรือไม่มีสิทธิ์ ส่งซ้ำก็ได้ผลเดิม และทำให้ผู้ใช้รอ error นานขึ้น
- retry เฉพาะ error ชั่วคราว: 5xx, 408, เน็ตหลุด และ 429 (ต้องรอตาม `Retry-After`)
- ใช้ exponential backoff + jitter กันไม่ให้ client ทุกเครื่องกลับมายิงพร้อมกัน
- POST / mutation ไม่ควร retry เอง เว้นแต่มี idempotency key (ส่ง key เดิมซ้ำ เซิร์ฟเวอร์รู้ว่าเป็นคำสั่งเดิม ไม่ทำซ้ำ)
- หลักฐาน: 500 → 3 request · 404 → 1 request · 429 → ห่างกัน 2 วินาทีพอดี (ข้อ 3)

</details>

<details><summary>2. Error Boundary จับอะไรไม่ได้ และ TanStack Query แก้อย่างไร</summary>

จับไม่ได้: error ใน event handler, async code (promise, setTimeout), SSR และ error ของตัว boundary เอง · request ที่ล้มคือ async boundary จึงไม่เห็น
`throwOnError` ทำให้ `useQuery` เอา error ที่เก็บไว้มา **throw ระหว่าง render** boundary จึงจับได้

</details>

<details><summary>3. ทำไมต้องแยก NetworkError ออกจาก TypeError</summary>

fetch throw `TypeError` เมื่อส่งไม่ถึงเซิร์ฟเวอร์ แต่บั๊กอย่างอ่าน property ของ undefined ก็เป็น `TypeError` · ถ้าไม่แยก บั๊กจะถูก retry ฟรี และหน้าจอโทษเน็ตของผู้ใช้ ซึ่งทำให้ผู้ใช้แจ้งปัญหาผิด และทีมหาสาเหตุผิดทาง

</details>

<details><summary>4. ถ้ากดลองใหม่แล้วไม่มี request ออกไปเลย น่าจะเป็นเพราะอะไร</summary>

ลืม `reset()` ของ `QueryErrorResetBoundary` · Query ปิด `retryOnMount` ให้ query ที่ throw ไป boundary จนกว่าจะ reset จึง throw error เดิมกลับมาทันทีโดยไม่ยิง (ลองทำให้ผิดแล้ว test ล้มจริง)

</details>

<details><summary>5. หลัง retry 3 ครั้ง รหัสอ้างอิงที่แสดงเป็นของ request ไหน และควรเป็นแบบนั้นไหม</summary>

ของครั้งสุดท้าย (`req_e3` ใน test) เพราะ error ที่ Query เก็บไว้คือ error ล่าสุด · พอใช้ได้ เพราะทีม support หา log ด้วย id นี้แล้วจะเห็นว่า user เดียวกันยิงมาหลายครั้ง · ถ้าอยากได้ id เดียวทั้งชุด ให้ client สร้าง correlation id เองแล้วส่งเป็น header ทุกครั้งที่ retry (แบบฝึกข้อ 4)

</details>

<details><summary>6. รีเฟรชเบื้องหลังล้ม ควรทิ้งข้อมูลเดิมไหม</summary>

ไม่ควร · ข้อมูลเดิมยังมีประโยชน์และผู้ใช้กำลังดูอยู่ แสดงต่อพร้อมแถบเตือนว่าอาจไม่ล่าสุด · Query เก็บ `data` ไว้ให้อยู่แล้ว (status เป็น error แต่ data ยังอยู่) ที่ต้องทำคืออย่า throw ในกรณีนี้

</details>

## 6. ฝึกเองต่อ

1. **401:** ตอนนี้ 401 ขึ้น "เซสชันหมดอายุ" เฉยๆ ลองให้ 401 ล้าง session แล้วแสดงหน้า login (ใช้ `QueryCache({ onError })` ใน `createQueryClient`) · ของจริงทำสัปดาห์ 3 วัน 4–5
2. **toast ตอนรีเฟรชเบื้องหลังล้ม:** ย้ายแถบเตือนไปเป็น toast ด้วย `QueryCache({ onError })` โดยเช็ก `query.state.data !== undefined` (วิธีที่ TkDodo แนะนำ) เทียบข้อดีข้อเสียกับแถบในหน้า
3. **นับถอยหลัง 429:** ปุ่มลองใหม่ของ 429 ให้กดไม่ได้จนกว่าจะครบเวลา `Retry-After` และแสดงวินาทีที่เหลือ
4. **correlation id:** สร้าง id ฝั่ง client (`crypto.randomUUID()`) ส่งเป็น header `x-correlation-id` ให้ทุกครั้งที่ retry ใช้ id เดียวกัน แล้วให้ mock ตอบกลับมา
5. **offline:** ปิด Wi-Fi (หรือ DevTools → Network → Offline) แล้วดูว่า Query ทำอะไร (คำใบ้: `networkMode: 'online'` จะ pause ไม่ retry และ `fetchStatus` เป็น `paused`) แล้วแสดงข้อความให้เหมาะ
6. **จด LESSONS.md** ด้วยคำพูดของตัวเอง

## 7. ตัวเลข bundle (production · ยังไม่ได้ปรับ)

| เวลา                                        | chunk ที่โหลดตอนเปิด `/proposals`                                  | gzip                               |
| ------------------------------------------- | --------------------------------------------------------------- | ---------------------------------- |
| วัน 3                                        | 546.9 + 116.9 + 73.4 = **737.1 kB**                             | 172.9 + 35.8 + 23.3 = **231.9 kB** |
| วัน 4 (+ retry policy, boundary, RouteError) | 564.4 (index) + 101.4 (ใช้ร่วม) + 74.4 (proposals) = **740.2 kB** | 178.1 + 31.1 + 23.5 = **232.7 kB** |

chunk หลักโตขึ้น 17.5 kB เพราะ `router.tsx` import `RouteError` → `ErrorState` → `Alert` ของ MUI ซึ่งต้องโหลดตั้งแต่แรก (ส่วนที่ใช้ร่วมจึงเล็กลง) รวมทั้งหมดเพิ่ม 3.1 kB · grep แล้ว**ไม่พบ** `ErrorLab` และ `mock.forceError` ใน production bundle (`import.meta.env.DEV` ถูกตัดทิ้งตอน build)
