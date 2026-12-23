# สัปดาห์ 1 วัน 1: พื้นฐาน TanStack Query (บันทึกไว้ทบทวน)

> วันนี้ Claude เป็นคนเขียนโค้ด ไฟล์นี้จึงเขียนไว้ให้คุณกลับมาอ่าน**แล้วทำความเข้าใจเอง** ไม่ได้มีไว้แค่ดูว่าทำอะไรไปบ้าง
> แนะนำลำดับ: ข้อ 1 อ่านโค้ดตามลำดับไฟล์ → ข้อ 3 ทำการทดลองซ้ำเอง → ข้อ 5 ตอบคำถามโดยไม่เปิดเฉลย → ข้อ 6 ลงมือแก้เอง

## 1. อ่านโค้ดตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                                                                                                                                                       | สิ่งที่ควรสังเกต                                                                                                                                                    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | [src/api/client.ts](../../src/api/client.ts)                                                                                                                                                                                              | ชั้นเดียวที่เรียก `fetch` · `ApiError` มี `status`, `code`, `requestId`, `fields` · ส่ง `signal` ต่อให้ fetch · ใช้ `new URL(path, origin)` ให้ใช้ได้ทั้งในเบราว์เซอร์และใน test |
| 2    | [src/api/queryKeys.ts](../../src/api/queryKeys.ts)                                                                                                                                                                                        | key เรียงเป็นลำดับชั้นจากกว้างไปแคบ `all → lists → list(filters)` ทำให้ invalidate ทีละกลุ่มได้                                                                           |
| 3    | [src/api/proposals.ts](../../src/api/proposals.ts)                                                                                                                                                                                        | ใช้ `queryOptions()` รวม key + fn ไว้ด้วยกัน แล้วใช้ซ้ำได้ทั้ง `useQuery`, `prefetchQuery` และ `getQueryData` โดย type ตามไปด้วย                                          |
| 4    | [src/api/queryClient.ts](../../src/api/queryClient.ts)                                                                                                                                                                                    | ตั้งใจใช้ค่าเริ่มต้นทั้งหมด พร้อมคอมเมนต์ว่าแต่ละค่าคืออะไร (อ่านมาจาก source)                                                                                                 |
| 5    | [src/AppProviders.tsx](../../src/AppProviders.tsx), [src/main.tsx](../../src/main.tsx)                                                                                                                                                    | สร้าง `QueryClient` **ครั้งเดียว** นอก component · ใส่ Devtools                                                                                                     |
| 6    | [src/features/proposals/ProposalsPage.tsx](../../src/features/proposals/ProposalsPage.tsx)                                                                                                                                                | แยก 4 สถานะ และ**ลำดับการเช็ก**ใน `ProposalsBody` (ดูข้อ 2)                                                                                                        |
| 7    | [src/features/proposals/QueryLab.tsx](../../src/features/proposals/QueryLab.tsx)                                                                                                                                                          | แผงแสดง `status`, `fetchStatus`, stale/fresh และ `failureCount` แบบ real-time                                                                                  |
| 8    | [src/features/session/LoginPanel.tsx](../../src/features/session/LoginPanel.tsx)                                                                                                                                                          | login ด้วย `useMutation` และ `removeQueries()` เมื่อเปลี่ยนผู้ใช้                                                                                                      |
| 9    | [src/components/](../../src/components/)                                                                                                                                                                                                  | `ErrorState`, `EmptyState`, `StatusChip` เป็นจุดเริ่มของ design system ในสัปดาห์ 4                                                                                   |
| 10   | test: [ProposalsPage.test.tsx](../../src/features/proposals/ProposalsPage.test.tsx), [client.test.ts](../../src/api/client.test.ts), [queryKeys.test.ts](../../src/api/queryKeys.test.ts), [src/test/utils.tsx](../../src/test/utils.tsx) | ทดสอบจากสิ่งที่ผู้ใช้เห็น · override handler ด้วย `server.use()` · เทียบให้เห็นว่าทำไม test ถึงปิด retry                                                                      |

## 2. การตัดสินใจที่ควรเข้าใจ

**ลำดับการเช็ก 4 สถานะ** ([ProposalsPage.tsx](../../src/features/proposals/ProposalsPage.tsx))

```tsx
if (query.isPending) return <TableSkeleton />          // ยังไม่มีข้อมูลเลย
if (!query.data) return <ErrorState ... />             // error และไม่มีข้อมูลเก่า
if (query.data.items.length === 0) return <EmptyState />
return <>{query.isError && <ErrorState compact />}<Table /></>  // มีข้อมูล · รีเฟรชล้มก็ยังแสดงข้อมูลเดิม
```

หลายคนเขียน `if (query.isError) return <ErrorState />` ไว้ก่อน แบบนั้นพอรีเฟรชเบื้องหลังล้มเหลว ตาราง 50 แถวที่ผู้ใช้กำลังดูอยู่จะหายไปทันที
ใน v5 ถ้า refetch ล้มเหลวทั้งที่มีข้อมูลเดิมอยู่ `status` จะเป็น `'error'` **แต่ `data` ยังอยู่**
ผมลองเปลี่ยนเป็นท่าที่ผิดดูแล้ว test `รีเฟรชเบื้องหลังล้มเหลว → ข้อมูลเดิมยังอยู่` ล้มจริง แปลว่า test นี้ป้องกันได้จริง

**`status` กับ `fetchStatus` เป็นคนละเรื่องกัน**

- `status`: **มีข้อมูลหรือยัง** (`pending`, `error`, `success`)
- `fetchStatus`: **queryFn กำลังทำงานอยู่ไหม** (`fetching`, `paused`, `idle`)
- จึงเป็นไปได้ว่า `status: success` + `fetchStatus: fetching` = มีข้อมูลแล้ว และกำลังรีเฟรชเบื้องหลัง → แสดงแค่แถบบางๆ (`isFetching`) ไม่ต้องขึ้น skeleton ใหม่

**`removeQueries()` ตอน login/logout:** cache เป็นข้อมูลของผู้ใช้คนก่อน ถ้าไม่ล้าง คนที่ login ต่อจะเห็นข้อมูลเก่าที่อาจไม่มีสิทธิ์ดู แม้จะเห็นแค่ชั่วครู่ก่อน refetch ก็ตาม

**ปุ่มลองใหม่แสดงเฉพาะ error ที่ลองแล้วมีโอกาสสำเร็จ:** 5xx, 429 และ network ล่มมีปุ่ม ส่วน 401, 403 และ 404 ไม่มี เพราะกดซ้ำผลก็เหมือนเดิม

## 3. ผลการทดลอง (วัดจริงในเบราว์เซอร์ วันที่ 2026-12-15 · `mock.latency = 0`)

จำลองการสลับกลับมาที่แท็บด้วย `window.dispatchEvent(new Event('visibilitychange'))` (ไลบรารีฟัง event นี้ อ่านได้ใน `focusManager.js`) แล้วนับ request ด้วย `performance.getEntriesByType('resource')`

| การทดลอง                                    | ผลที่ได้                                                                                                  | ความหมาย                                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| login แล้วเปิดหน้า Proposals                   | **2 request** ห่างกัน 1ms                                                                                | ดูข้อ 4 (StrictMode + `signal`)                                                            |
| `staleTime: 0` · กลับมาที่แท็บ 2 ครั้ง            | refetch **ครั้งละ 1** (รวม +2)                                                                           | ข้อมูลกลายเป็น stale ทันทีที่ได้มา จึง refetch ทุกครั้งที่กลับมาที่แท็บ                                    |
| เปลี่ยนเป็น `staleTime: 30s` · กลับมาที่แท็บ 3 ครั้ง | ครั้งแรก +1 แล้ว**ไม่ยิงอีก** · lab เปลี่ยนจาก `stale` เป็น `fresh`                                             | ข้อมูลเดิมเก่ากว่า 30s อยู่แล้ว จึงถือว่า stale และ refetch ครั้งแรก หลังจากนั้น fresh ไปอีก 30s จึงไม่ยิงซ้ำ |
| `mock.errorRate = 1` · กลับมาที่แท็บ            | **4 request** ห่างกัน **1035 / 2007 / 4005 ms**                                                          | retry เริ่มต้น = 3 ครั้ง · delay = `min(1000 × 2^n, 30000)`                                   |
| สถานะระหว่าง retry                           | `status: success` + `fetchStatus: fetching` + `failureCount` 1→2→3 · กลายเป็น `status: error` หลังครั้งที่ 4 | `isError` ยังไม่ขึ้นระหว่าง retry · ถ้าจะแสดงว่า "กำลังลองใหม่" ให้ดู `failureCount`                |
| หลัง error                                   | ตารางยังมี **50 แถว** + แถบเตือนสีส้มพร้อม `req_0000a`                                                       | ตรงกับข้อ 2                                                                                |

![รีเฟรชเบื้องหลังล้มเหลว: ข้อมูลเดิมยังอยู่ พร้อมคำเตือนและรหัสอ้างอิง](img/w1d1-background-error.jpg)

**เทียบกับ Playground:** ฟังก์ชัน `call()` ใน [PlaygroundPage.tsx](../../src/features/playground/PlaygroundPage.tsx) ยาว 27 บรรทัด และมี `useState` 8 ตัว แต่ยังไม่มี cache, ไม่ dedupe, ไม่ retry, ไม่ refetch ตอนกลับมาที่แท็บ และไม่กัน race condition
ส่วน `ProposalsPage` ดึงข้อมูลด้วย**บรรทัดเดียว** (`useQuery(...)`) ได้ครบทุกข้อที่ว่ามา ใช้เป็นคำตอบ INTERVIEW ข้อ 1 ได้

## 4. เรื่องที่ไม่คาดคิด (เอาไปเล่าตอนสัมภาษณ์ได้)

**1) ตอน dev request แรกยิง 2 ครั้ง**

- **สาเหตุ:** dev ใช้ `StrictMode` ซึ่ง mount → unmount → mount component ใหม่ เพื่อหา effect ที่ไม่ cleanup
- ใน `query.js` → `removeObserver()` ถ้า **queryFn อ่าน `signal` ไปแล้ว** และ observer ตัวสุดท้ายหายไป ไลบรารีจะ**ยกเลิก request ทันที** (`retryer.cancel`) แล้วพอ mount ใหม่ก็ยิงใหม่
- ถ้าไม่ได้อ่าน `signal` ไลบรารีจะปล่อย request เดิมให้ทำงานจนจบ (`cancelRetry` เท่านั้น)
- **production ยิงครั้งเดียว** ไม่ใช่ bug แต่ถ้าไม่รู้เรื่องนี้ อาจเสียเวลาไล่หาสาเหตุนาน
- ข้อดีของการส่ง `signal` คือ เปลี่ยนหน้าหรือเปลี่ยนฟิลเตอร์แล้ว request เก่าจะถูกยกเลิก ซึ่งเป็นพื้นฐานของวันที่ 3 (race condition)

**2) test ทีละตัวผ่าน แต่รันพร้อมกันแล้วล้ม เพราะ "เจอ table/alert หลายอัน"**

- **สาเหตุ:** Testing Library ล้าง DOM หลังแต่ละ test เอง**เฉพาะเมื่อ Vitest เปิด `globals: true`** โปรเจกต์นี้ไม่ได้เปิด หน้าจาก test ก่อนจึงค้างอยู่
- **แก้:** เรียก `cleanup()` ใน `afterEach` ของ [src/test/setup.ts](../../src/test/setup.ts)

**3) ของใหม่ใน v5.108 ที่บทความหรือคอร์สเก่ายังไม่พูดถึง** (เจอตอนอ่าน `queryClient.js`)

- `staleTime: 'static'` = ไม่ stale เลย แม้ถูก `invalidateQueries` และ `refetchQueries` ก็ข้ามไป เหมาะกับข้อมูลที่ไม่เปลี่ยน เช่น รายชื่อสาขา
- `queryClient.ensureQueryData()` ถูก deprecate แล้ว ให้ใช้ `queryClient.query({ ...options, staleTime: 'static' })` แทน (จะได้ใช้ใน `loader` ของ TanStack Router วันที่ 2)

## 5. ทบทวนตัวเอง (ตอบก่อน แล้วค่อยเปิดเฉลย)

<details><summary>1. ค่าเริ่มต้นของ <code>staleTime</code> คือเท่าไร หมายความว่าอะไร</summary>

`0` ข้อมูลกลายเป็น stale ทันทีที่ได้มา stale **ไม่ได้แปลว่าจะถูกลบ** แค่แปลว่า "ถ้ามีจังหวะที่ควร refetch ก็ให้ refetch" และระหว่างนั้นยังแสดงข้อมูลเดิมอยู่ (stale-while-revalidate)
</details>

<details><summary>2. refetch อัตโนมัติเกิดตอนไหนบ้าง (3 กรณี) และมีเงื่อนไขอะไร</summary>

`refetchOnMount` (component ใหม่เริ่มใช้ query), `refetchOnWindowFocus` (กลับมาที่แท็บ) และ `refetchOnReconnect` (เน็ตกลับมา) **ทั้งสามกรณีเกิดเฉพาะเมื่อข้อมูล stale** (ยกเว้นตั้งเป็น `'always'`) เพิ่มเติม: v5 มี `staleTime: 'static'` ที่ไม่ refetch อัตโนมัติเลย แม้จะสั่ง invalidate
</details>

<details><summary>3. <code>staleTime</code> ต่างจาก <code>gcTime</code> อย่างไร (INTERVIEW ข้อ 2)</summary>

- `staleTime` = ข้อมูล**สดอยู่ได้นานแค่ไหน** (ระหว่างนั้นไม่ refetch อัตโนมัติ)
- `gcTime` (ค่าเริ่มต้น 5 นาที) = query ที่**ไม่มีใครใช้แล้ว**เก็บไว้ใน cache นานแค่ไหนก่อนลบ
- นับเวลาต่างกัน: `staleTime` นับตั้งแต่ได้ข้อมูล ส่วน `gcTime` นับตั้งแต่ observer ตัวสุดท้ายหายไป
- ตัวอย่าง: ออกจากหน้า Proposals แล้วกลับมาภายใน 5 นาที จะเห็นข้อมูลเดิมทันที (เพราะ gcTime) พร้อมกับ refetch เบื้องหลัง (เพราะ stale)

</details>

<details><summary>4. retry เริ่มต้นทำงานอย่างไร ทำไมไม่เหมาะกับ 4xx</summary>

3 ครั้ง (ฝั่ง server = 0) ห่างกัน 1s, 2s, 4s (สูงสุด 30s) ใช้กับทุก error ซึ่งรวมถึง 401/403/404/400 ที่ลองซ้ำกี่ครั้งก็ได้ผลเหมือนเดิม ผู้ใช้จึงต้องรอ ~7 วินาทีกว่าจะเห็น error · วันที่ 4 จะตั้ง `retry` เป็นฟังก์ชันที่ดูจาก `error.status`
</details>

<details><summary>5. ทำไม test ต้องสร้าง QueryClient ใหม่ทุก test และปิด retry</summary>

สร้างใหม่ทุกครั้งเพื่อไม่ให้ cache จาก test ก่อนรั่วมา (test จะผ่านหรือล้มตามลำดับการรัน) · ปิด retry เพราะไม่อย่างนั้น test ที่จำลอง error จะรอ 7 วินาทีและอาจ timeout
</details>

<details><summary>6. ถ้าต้องการให้ทุกหน้าของ list โหลดใหม่หลัง approve แต่ไม่แตะ detail จะใช้ key ไหน</summary>

`queryClient.invalidateQueries({ queryKey: proposalKeys.lists() })` เพราะ TanStack Query จับคู่ key แบบ prefix ([queryKeys.test.ts](../../src/api/queryKeys.test.ts) ยืนยันไว้แล้ว)
</details>

<details><summary>7. ถ้าสร้าง <code>new QueryClient()</code> ไว้ในตัว component <code>App</code> จะเกิดอะไร</summary>

ทุกครั้งที่ `App` ถูกสร้างใหม่ (เช่น HMR หรือ StrictMode remount) จะได้ client ใหม่ที่ cache ว่าง ทำให้ข้อมูลหายและต้อง fetch ใหม่หมด ต้องสร้างไว้นอก component หรือใช้ `useState(() => new QueryClient())`
</details>

## 6. ฝึกเองต่อ (สำคัญที่สุด เพราะวันนี้ Claude เป็นคนเขียน)

ทำใน branch นี้หรือแตก branch ใหม่ก็ได้ แต่ละข้อใช้เวลา 5–15 นาที

1. **ลบ `signal`** ออกจาก `queryFn` ใน `proposals.ts` แล้วเปิดแท็บ Network ดูว่าตอน dev ยิงกี่ครั้ง จากนั้นใส่กลับคืน
2. **ทำ bug ด้วยมือตัวเอง:** เปลี่ยน `list: (filters) => [...lists()]` (ตัด `filters` ออกจาก key) แล้วนึกดูว่าวันที่ 2 ที่จะมีหลายหน้า จะเกิดอะไร (คำตอบ: ทุกหน้าใช้ cache เดียวกัน ข้อมูลหน้า 1 จะโผล่ในหน้า 2 ซึ่งตรงกับ bug ข้อ 1 ของสัปดาห์ 4)
3. **เขียน test เพิ่มเอง 1 ตัว:** API ตอบ 429 แล้วต้องเห็นข้อความ "เรียกข้อมูลถี่เกินไป" และมีปุ่ม "ลองใหม่" (ดูท่าจาก test 403)
4. **ปรับ QueryLab** ให้แสดงข้อความ "กำลังลองใหม่ครั้งที่ N" ระหว่าง retry (ใช้ `failureCount` และ `fetchStatus`)
5. เปิด **React Query Devtools** (ปุ่มขวาล่าง) แล้วกด "Trigger error" กับ "Restore loading" ของ query เพื่อดู state ต่างๆ โดยไม่ต้องแก้ mock
6. **จด LESSONS.md** ด้วยคำพูดของคุณเอง ว่าวันนี้เข้าใจอะไร

## 7. ตัวเลขเก็บไว้ใช้สัปดาห์ 3 (bundle)

| เวลา                                          | JS หน้าแรก (production) | gzip     |
| --------------------------------------------- | ---------------------- | -------- |
| สัปดาห์ 0 (React อย่างเดียว)                      | 223.6 kB               | 70.2 kB  |
| สัปดาห์ 1 วัน 1 (+ MUI, TanStack Query, Emotion) | 451.8 kB               | 139.4 kB |

ยังไม่ได้ทำ code split ใดๆ เลย ใช้เป็นตัวเลขก่อนปรับได้ทันที
