# Mock API contract (MSW)

ทุก endpoint อยู่ใต้ `/api` ตอบเป็น JSON และต้องมี header `Authorization: Bearer <token>` (ยกเว้น `/api/auth/*`)

## รูปแบบทั่วไป

**รายการแบบแบ่งหน้า**

```
GET /api/<resource>?page=1&pageSize=50&sort=createdAt:desc&search=...&<filter>=...
```

```json
{ "items": [ ... ], "page": 1, "pageSize": 50, "total": 20000 }
```

**Error**

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "อ่านเข้าใจได้",
    "fields": { "maxStock": "ต้องมากกว่า reorderPoint" },
    "requestId": "req_abc123"
  }
}
```

| status    | code                       | เมื่อไร                                      |
| --------- | -------------------------- | ------------------------------------------ |
| 400       | `VALIDATION_FAILED`        | ข้อมูลไม่ผ่านกฎใน DOMAIN.md                    |
| 401       | `UNAUTHENTICATED`          | ไม่มี token หรือ token ใช้ไม่ได้ → ให้ไปหน้า login |
| 401       | `TOKEN_EXPIRED`            | token หมดอายุ (ใช้ฝึก refresh)                |
| 403       | `FORBIDDEN`                | บทบาทไม่มีสิทธิ์                                |
| 404       | `NOT_FOUND`                |                                            |
| 409       | `VERSION_CONFLICT`         | `version` ไม่ตรง เพราะมีคนแก้ก่อนแล้ว           |
| 409       | `INVALID_TRANSITION`       | สถานะปัจจุบันไม่อนุญาต เช่น มีคนอนุมัติไปก่อนแล้ว      |
| 429       | `RATE_LIMITED`             | มี header `Retry-After`                     |
| 500 / 503 | `INTERNAL` / `UNAVAILABLE` | error แบบสุ่มไว้ฝึก retry                      |

ทุก response มี header `x-request-id` ตรงกับ `error.requestId` (ใช้แสดงใน UI ตอน error และใช้ไล่ปัญหา)

**ลำดับการตรวจ** (ทุก endpoint ที่ต้อง login): token (401) → สิทธิ์ของบทบาท (403) → แล้วจึงค้นข้อมูลและตรวจกฎของ endpoint นั้น (404 / 409 / 400)
ตรวจสิทธิ์ก่อนค้นข้อมูล: บทบาทที่ไม่มีสิทธิ์ได้ 403 เสมอแม้ id ไม่มีอยู่จริง จึงใช้ 404/409 เดาไม่ได้ว่า id ไหนมีอยู่และอยู่สถานะอะไร
ตารางว่า endpoint ไหนต้องใช้สิทธิ์อะไร อยู่ใน [rbac.test.ts](../src/mocks/rbac.test.ts) (ยิงทุก endpoint × ทุกบทบาท · เพิ่ม endpoint ใหม่โดยไม่ใส่ในตาราง test ล้ม)

**รูปร่างของ response** ตรวจใน [contract.test.ts](../src/mocks/contract.test.ts) (สัปดาห์ 4 วัน 3): ไล่ใบเสนอทุกใบ ตรวจ type และช่วงค่าด้วย zod · ข้อมูลที่ API ส่งออกต้องผ่านกฎเดียวกับที่ API บังคับตอนรับ (เช่น `finalQty` ไม่ติดลบ · ต่างจาก `suggestedQty` เกิน 30% ต้องมี `reason`)

**สวิตช์สำหรับฝึก** (อ่านจาก `localStorage` ตอน handler ทำงาน)

- `mock.latency` = `"0" | "random" | "slow"`
- `mock.errorRate` = `0`–`1`
- `mock.tokenTtlSec` = จำนวนวินาทีก่อน access token หมดอายุ (มีผลตอน login / refresh ครั้งถัดไป)
- `mock.refreshTtlSec` = อายุของ refresh token (ค่าเริ่มต้น 1 วัน) · refresh แต่ละครั้งได้ใบใหม่ที่นับใหม่ จึงหมดเฉพาะเมื่อไม่ได้ใช้แอปนานเกินค่านี้ · ลองดู: `tokenTtlSec=5` + `refreshTtlSec=20` แล้วรอเกิน 20 วินาที
- `mock.searchRace` = `"true"` ทำให้ `GET /api/proposals` ที่มี `search` **ยิ่งคำสั้นยิ่งตอบช้า** (`max(400, 1900 − ความยาว × 300)` ms) คำเก่าที่พิมพ์ก่อนจึงตอบกลับทีหลังคำใหม่เสมอ ใช้ฝึก race condition (มีสวิตช์ให้ในหน้า Race Lab)
- `mock.forceError` = `"400" | "403" | "404" | "429" | "500" | "503" | "network"` บังคับให้ทุก endpoint ที่ต้อง login ตอบ error ชนิดนั้น**ทุกครั้ง** (`/api/auth/*` ไม่โดน จึงยัง login ได้) · `network` = ปิด connection โดยไม่ตอบ (fetch throw `TypeError`) · `429` ส่ง `Retry-After: 2` · ลบ key ออกเพื่อปิด (มีตัวเลือกให้ในแผง Error lab หน้า Proposals)
- `mock.roleChanges` = JSON `{ "<ชื่อที่ใช้ login>": "<บทบาทตอนนี้>" }` เช่น `{"approver":"viewer"}` เปลี่ยนบทบาทที่เซิร์ฟเวอร์**ทันที** แม้ token ออกไปแล้ว (บทบาทไม่ได้อยู่ใน token: token เป็น `mock.<ชื่อที่ใช้ login>.<หมดอายุ>`) · จำลองแอดมินเปลี่ยนสิทธิ์ระหว่างที่ผู้ใช้เปิดหน้าอยู่ · คู่ที่ไม่ใช่บทบาทถูกข้าม · ลบ key ออกเพื่อกลับเป็นบทบาทเดิม

## Endpoints

### Auth

| method | path                | หมายเหตุ                                                                                                                                                                                      |
| ------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/auth/login`   | body `{ "username": "planner" }` → `{ accessToken, refreshToken, user: { id, name, role } }` (ชื่อผู้ใช้กำหนดบทบาท ไม่มีรหัสผ่าน เพราะเป็น mock)                                                       |
| POST   | `/api/auth/refresh` | `{ refreshToken }` → `{ accessToken, refreshToken, user }` (ใบใหม่ทั้งคู่ · user มาด้วยเพราะบทบาทอาจเปลี่ยน) · refresh token ใช้ไม่ได้/หมดอายุ → 401 · ใบเก่ายังใช้ได้จนหมดอายุ (mock ไม่ได้ทำ reuse detection) |
| GET    | `/api/me`           | ผู้ใช้ปัจจุบัน (บทบาทตอนนี้) + permissions · client เรียกเมื่อได้ 403 เพื่อให้หน้าจอตรงกับสิทธิ์ปัจจุบัน                                                                                                            |

### Proposals

| method | path                          | หมายเหตุ                                                                                                                            |
| ------ | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/proposals`              | filter: `status`, `locationId`, `category`, `search` (sku/name)                                                                    |
| GET    | `/api/proposals/:id`          | รายละเอียด + ประวัติ forecast 30 วัน                                                                                                   |
| PATCH  | `/api/proposals/:id`          | `{ finalQty, reason, version }` (planner)                                                                                          |
| POST   | `/api/proposals/:id/submit`   | planner                                                                                                                            |
| POST   | `/api/proposals/:id/approve`  | approver                                                                                                                           |
| POST   | `/api/proposals/:id/reject`   | approver · body `{ reason }`                                                                                                       |
| POST   | `/api/proposals/bulk-approve` | `{ ids: string[] }` → `{ succeeded: [], failed: [{ id, error }] }` (id ที่ลงท้ายด้วย `7` ล้มด้วย `LOCKED` เสมอ ไว้ฝึกแสดงผลแบบสำเร็จบางส่วน) |

### Locations

| method | path             | หมายเหตุ                                                               |
| ------ | ---------------- | --------------------------------------------------------------------- |
| GET    | `/api/locations` | สาขาและ DC ทั้งหมด `[{ id, type, name, region }]` ใช้เติม dropdown ฟิลเตอร์ |

### Parameters

| method | path                               | หมายเหตุ                                     |
| ------ | ---------------------------------- | ------------------------------------------- |
| GET    | `/api/parameters`                  | filter: `locationId`, `sku`, `missing=true` |
| PUT    | `/api/parameters/:sku/:locationId` | ต้องส่ง `version` · ได้ 409 เมื่อชนกัน            |

### Exceptions

| method | path                              | หมายเหตุ                                                              |
| ------ | --------------------------------- | -------------------------------------------------------------------- |
| GET    | `/api/exceptions`                 | ใช้แบบแบ่งหน้า หรือ `?all=true` (ส่งทั้ง 50,000 รายการ ใช้ฝึก virtualization) |
| POST   | `/api/exceptions/:id/acknowledge` |                                                                      |
| POST   | `/api/exceptions/:id/resolve`     |                                                                      |

### Dashboard

| method | path                                                                       | หมายเหตุ                                                                        |
| ------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| GET    | `/api/dashboard/summary`                                                   | จำนวน proposal แยกตามสถานะ, exception แยกตาม type/severity                     |
| GET    | `/api/dashboard/forecast?sku=&locationId=&from=&to=&granularity=day\|week` | `[{ date, forecast, actual \| null, onHand }]` · ให้มีบางวันที่ `actual` เป็น `null` |

> `granularity=week` รวม forecast ทุกวัน แต่รวม actual เฉพาะวันที่มีข้อมูล (สัปดาห์ที่ขาดข้อมูลและสัปดาห์หัวท้ายช่วงจึงดูขายตก) · หน้า Dashboard ขอรายวันแล้วเฉลี่ยต่อวันเอง (docs/notes/week3-day3.md ข้อ 2.3)
