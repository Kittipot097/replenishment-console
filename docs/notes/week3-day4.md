# สัปดาห์ 3 วัน 4: Auth + RBAC (บันทึกไว้ทบทวน)

งานตาม PLAN: login ปลอม (MSW ออก token) · บทบาท `planner` / `approver` / `viewer` · route guard · hook `can('proposal:approve')` · ปุ่มที่ไม่มีสิทธิ์ให้ซ่อนหรือ disable พร้อมเหตุผล · API ปลอมต้องตอบ 403 ด้วย

> **สรุปสั้น:** หลายส่วนมีมาตั้งแต่สัปดาห์ 1 แล้ว: mock ออก token, ตอบ 401/403, `useCan` · วันนี้ทำส่วนที่ยังขาด:
>
> - **route guard จริง:** หน้าที่ต้อง login ย้ายเข้า layout `_authenticated` (URL เหมือนเดิม) · ยังไม่ login → `/login?redirect=<หน้าเดิมพร้อมฟิลเตอร์>` · login แล้วกลับไปที่เดิม · session หายกลางหน้า → หน้าหายทันทีแล้วพาไป login
> - **ปุ่มที่กดไม่ได้แต่บอกเหตุผล:** viewer/planner เปิด drawer ของใบที่รออนุมัติ → เห็นปุ่มอนุมัติ/ปฏิเสธจางลง (`aria-disabled`) focus ได้ และมีข้อความ "อนุมัติหรือปฏิเสธใบเสนอได้เฉพาะบทบาท approver · คุณเข้าระบบเป็น viewer"
> - **ตารางสิทธิ์ของ API:** test ยิงทุก endpoint × ทุกบทบาท (66 กรณี) และล้มถ้ามี endpoint ใหม่ที่ไม่อยู่ในตาราง
> - **กัน open redirect:** `?redirect=` มาจาก URL ใครก็แต่งได้ · router กันให้แค่ `javascript:` กับ `//` · test เจอทางหลุด `/..//evil.example` ระหว่างเขียน
>
> **สิ่งที่ควรจำที่สุด:** ทุกอย่างในหน้าจอ (guard, ปุ่มจาง, เมนูที่ซ่อน) เป็น UX · การป้องกันจริงมีที่เดียวคือ API ตอบ 403 · และ "กดไม่ได้" ต้องตรวจทุกทางที่กดได้ (เมาส์, Enter, Space) เพราะ `aria-disabled` ไม่ได้กันอะไรให้เลย

## เกณฑ์ผ่านของสัปดาห์ 3 (สถานะหลังวันนี้)

| เกณฑ์                                         | สถานะ | หลักฐาน                                                                                                                                            |
| -------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| มีตัวเลขยืนยันว่าดีขึ้นจริงอย่างน้อย 2 ค่า               | ✅    | วัน 1 (render) · วัน 2 (JS หน้าแรก)                                                                                                                  |
| CI ล้มจริงเมื่อ bundle เกินเกณฑ์                   | ½     | วันนี้ล้มในเครื่องอีกครั้งโดยไม่ได้ตั้งใจ (`/proposals` เกิน 113 B · ข้อ 7) · บน GitHub ยังต้องเปิด PR (แบบฝึกข้อ 1 ของวัน 2)                                          |
| viewer เห็นปุ่มอนุมัติแต่กดไม่ได้ และยิง API ตรงได้ 403 | ✅    | [ProposalDrawer.rbac.test.tsx](../../src/features/proposals/ProposalDrawer.rbac.test.tsx) · [rbac.test.ts](../../src/mocks/rbac.test.ts) · ข้อ 3.1 |

![drawer ของ viewer: ปุ่มอนุมัติจางลงแต่มี focus ring และมีเหตุผลอยู่ใต้ปุ่ม](img/w3d4-viewer-drawer.jpg)

## 1. อ่านโค้ดตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                                                                      | สิ่งที่ควรสังเกต                                                                                   |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1    | [mocks/http.ts](../../src/mocks/http.ts) `route()` · [rbac.test.ts](../../src/mocks/rbac.test.ts)                                                        | ลำดับ 401 → 403 → business logic · ตาราง endpoint ↔ สิทธิ์ · test ข้อสุดท้ายเทียบกับรายการ handler จริง |
| 2    | [domain/permissions.ts](../../src/domain/permissions.ts) · [deniedReason.ts](../../src/domain/deniedReason.ts)                                           | `can` · เหตุผลคำนวณจาก `ROLE_PERMISSIONS` · ทำไมแยกเป็นสองไฟล์                                   |
| 3    | [routes/\_authenticated.tsx](../../src/routes/_authenticated.tsx)                                                                                        | กันสองชั้น: `beforeLoad` + เช็กใน component · ทำไมต้องมีทั้งคู่                                         |
| 4    | `useEffect` ใน [routes/\_\_root.tsx](../../src/routes/__root.tsx)                                                                                        | session เปลี่ยน → `router.invalidate()` · เทียบแค่ id + role                                      |
| 5    | [routes/login.tsx](../../src/routes/login.tsx) · [session/redirect.ts](../../src/features/session/redirect.ts)                                           | login แล้วไม่ navigate เอง · `safeRedirect` ให้ URL parser ตัดสิน แล้วยังต้องเช็ก `//` อีกชั้น            |
| 6    | [components/GuardedButton.tsx](../../src/components/GuardedButton.tsx)                                                                                   | `aria-disabled` แทน `disabled` · กันใน onClick เอง · focus ring ที่ MUI ลบทิ้ง                     |
| 7    | `Details` ใน [ProposalDrawer.tsx](../../src/features/proposals/ProposalDrawer.tsx) · [useDeniedReason.ts](../../src/features/session/useDeniedReason.ts) | ปุ่มแสดงตามสถานะ สิทธิ์ตัดสินแค่ว่ากดได้ไหม · เหตุผลประโยคเดียวของสองปุ่ม · selector คืน role ไม่ใช่ object    |
| 8    | [authGuard.test.tsx](../../src/features/session/authGuard.test.tsx) · [GuardedButton.test.tsx](../../src/components/GuardedButton.test.tsx)              | `act()` แบบ sync ใช้พิสูจน์ "ไม่รอ router" · ตรวจ Enter/Space/คลิก                                  |

## 2. การตัดสินใจที่ควรเข้าใจ

### 2.1 ซ่อนหรือ disable: ดูว่าผู้ใช้คาดว่าจะเจอการกระทำนั้นตรงไหน

PLAN ให้เลือก "ซ่อนหรือ disable พร้อมเหตุผล" · ใช้ทั้งสองแบบ แยกตามที่:

| ที่                        | viewer / planner เห็นอะไร                     | เพราะ                                                                                  |
| ------------------------ | -------------------------------------------- | -------------------------------------------------------------------------------------- |
| คอลัมน์ปุ่มในตาราง           | ไม่มีคอลัมน์ (ซ่อน · เหมือนเดิม)                    | ปุ่มจาง 50 แถวคือสิ่งรบกวน 50 จุด · คนที่ดูตารางกำลังหา/เทียบ ไม่ได้กำลังจะอนุมัติ                      |
| ช่องเลือกแถว + ปุ่มอนุมัติที่เลือก | ไม่มี (ซ่อน · เหมือนเดิม)                         | เลือกแถวไว้ทำอะไรต่อไม่ได้เลย                                                               |
| drawer ของใบที่รออนุมัติ      | ปุ่มอนุมัติ/ปฏิเสธ จางลง + เหตุผล (ใหม่)             | ที่ที่คนมาดูรายการเดียวแล้วถาม "จะอนุมัติตรงไหน" · คำตอบ "ต้องให้ approver ทำ" มีประโยชน์กว่าการไม่มีปุ่ม |
| ฟอร์ม parameter           | ช่องกรอก disabled + Alert "แก้ได้เฉพาะ planner" | มีมาตั้งแต่สัปดาห์ 2 วัน 4 · เหตุผลอยู่ระดับฟอร์ม ไม่ใช่รายปุ่ม                                        |

กติกาที่ใช้ตัดสิน: ถ้าผู้ใช้**จะมองหา**การกระทำนี้ตรงนั้น ให้แสดงแบบกดไม่ได้พร้อมบอกว่าใครทำได้ · ถ้าแสดงซ้ำๆ จนเป็นสิ่งรบกวน หรือทำต่อไม่ได้อยู่ดี ให้ซ่อน

### 2.2 `aria-disabled` ไม่ใช่ `disabled` และต้องจ่ายราคาเอง

| `<button disabled>`                                  | `<button aria-disabled="true">`                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------ |
| หลุดจากลำดับ Tab · ผู้ใช้คีย์บอร์ด/screen reader ไม่รู้ว่ามีปุ่มนี้อยู่ | focus ได้ · อ่านว่า "อนุมัติ, ปุ่ม, จางลง" แล้วอ่านเหตุผลต่อ (`aria-describedby`)    |
| เบราว์เซอร์กัน click / Enter / Space ให้                 | **ไม่กันอะไรเลย** ต้องกันใน onClick เอง                                      |
| MUI ใส่ `pointer-events: none` → tooltip ที่ห่อปุ่มไม่ทำงาน | ใช้ class `Mui-disabled` ได้หน้าตาเดียวกัน (ก็ได้ pointer-events: none เหมือนกัน) |

เหตุผลเป็นข้อความบนจอ ไม่ใช่ tooltip: จอสัมผัสไม่มี hover · และข้อความที่ต้องชี้ก่อนถึงจะเห็น คนส่วนใหญ่ไม่รู้ว่ามี

ราคาที่ต้องจ่ายเอง 2 อย่าง (มี test ทั้งคู่):

1. กดแล้วไม่ทำอะไร: `onClick={(e) => e.preventDefault()}` · test กด Enter, Space, คลิก แล้วนับ request (M3)
2. focus ring: MUI ไม่เคยคิดว่าปุ่ม disabled จะได้ focus · style ของ `Mui-disabled` ลบ focus ring ของปุ่มทิ้ง → ใส่ outline เอง (ข้อ 4.2 · M15)

### 2.3 route guard สองชั้น เพราะ session หมดได้สองแบบ

| สถานการณ์                                             | ใครจับ                             | ทำไมอีกชั้นไม่พอ                                                                                                |
| ---------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| เปิดหน้าโดยยังไม่ login (พิมพ์ URL, bookmark, reload)      | `beforeLoad` ของ `_authenticated` | ถ้ามีแค่ชั้น component: URL ค้างที่ `/proposals` หน้าว่าง ไม่มีใครพาไป login (M9)                                       |
| session หายกลางหน้า (ออกจากระบบ, วัน 5: refresh ไม่ผ่าน) | component เช็ก `user` ตอน render   | `beforeLoad` ทำงานแค่ตอนเปลี่ยนหน้า · `router.invalidate()` เป็น async → มีจังหวะที่หน้าเดิม render ต่อโดยไม่มี user (M7) |

ส่วนที่ต่อสองชั้นเข้าด้วยกัน: `__root.tsx` subscribe session แล้วสั่ง `router.invalidate()` เมื่อ user เปลี่ยน · ให้ `beforeLoad` ของหน้าปัจจุบันทำงานซ้ำ:

- ออกจากระบบที่ `/proposals` → `_authenticated` พาไป `/login?redirect=/proposals`
- login ที่ `/login` → `login.tsx` พากลับไปหน้าใน redirect

หน้า login จึงไม่ต้อง `navigate()` เอง · กฎ "login แล้วห้ามอยู่หน้า login" มีที่เดียว ใช้ได้ทั้งตอนเพิ่ง login และตอนเปิด `/login` ทั้งที่ login อยู่แล้ว

ทำไมเช็กแค่ "login หรือยัง" ไม่เช็กสิทธิ์รายหน้า: ทั้ง 3 บทบาทอ่านได้ทุกหน้า (DOMAIN.md) · สิทธิ์ต่างกันที่การกระทำ จึงคุมที่ปุ่มกับ API · ถ้ามีหน้าที่บางบทบาทห้ามเข้า ดูแบบฝึกข้อ 4

### 2.4 `?redirect=` เป็นข้อมูลจากผู้ใช้

ลิงก์ `https://ของเรา/login?redirect=https://ของปลอม` ดูน่าเชื่อเพราะโดเมนแรกเป็นของเราจริง · login สำเร็จแล้วถูกส่งไปหน้าปลอมที่หน้าตาเหมือนเดิม และขอให้ "login อีกครั้ง" (open redirect)

TanStack Router กันให้บางส่วน (อ่านจาก `resolveRedirect` ใน router-core): บล็อก protocol ที่ไม่อยู่ใน allowlist (`javascript:`) และ `//evil` · แต่ `https://evil.example` ถือเป็นลิงก์ภายนอกที่ตั้งใจ → reload ไปเลย · router ไม่รู้ว่าค่านี้มาจาก URL

`safeRedirect` ให้ `new URL(target, origin)` ของเบราว์เซอร์ตัดสิน ไม่เขียน regex เอง · parser ตัด tab/ขึ้นบรรทัดทิ้งและอ่าน `\` เป็น `/` · `/\evil.example` จึงกลายเป็น `//evil.example` · regex ที่เช็กแค่ "ขึ้นต้นด้วย `/` ตัวเดียว" ปล่อยผ่านทั้งหมด · แล้วยังต้องเช็กผลลัพธ์อีกชั้น (ข้อ 4.1)

### 2.5 ข้อความเหตุผลคำนวณจากตารางสิทธิ์

`explainDenied(role, permissions)` อ่าน `ROLE_PERMISSIONS` ตัวเดียวกับที่ mock ใช้ตอบ 403 · ไม่มีชื่อบทบาทเขียนตายไว้ใน component · test ลองเพิ่มสิทธิ์อนุมัติให้ planner แล้วข้อความเปลี่ยนเป็น "planner หรือ approver" เอง

label แยกเป็น [กริยา, กรรม] เพื่อรวมสองปุ่มเป็นประโยคเดียว: "อนุมัติหรือปฏิเสธใบเสนอได้เฉพาะบทบาท approver" · ตอนแรกเป็นข้อความเดียวต่อสิทธิ์ ได้สองประโยคที่ต่างกันแค่คำแรก และ screen reader อ่านยาวสองเท่า (test จับได้ เพราะ `toHaveAccessibleDescription` ได้ข้อความต่อกันยาว)

### 2.6 role มาจากเซิร์ฟเวอร์ ไม่ได้ถอดจาก token

token ของ mock คือ `mock.<role>.<expiresAt>` อ่านง่ายเพื่อ debug · แต่แอปไม่ได้อ่าน role จาก token เลย ใช้ `user` ใน response ของ login · token เป็นของที่ส่งกลับไปให้เซิร์ฟเวอร์ตรวจ

ข้อควรรู้: token แบบนี้ปลอมได้ (`mock.approver.9999999999999`) · ของจริงเซ็นด้วยกุญแจของเซิร์ฟเวอร์ (เช่น JWT) ฝั่ง client ถอดอ่านได้แต่แก้ไม่ได้ · นี่คือเหตุผลที่ test ฝั่ง API สำคัญกว่าปุ่ม: ปุ่มป้องกันได้แค่คนที่ไม่ได้ตั้งใจ

## 3. ผลการทดลอง

### 3.1 สิ่งที่ตรวจในเบราว์เซอร์ (dev · Chrome)

| ตรวจ                                                  | ผล                                                                                                |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| ยังไม่ login เปิด `/proposals?search=SKU-0001`           | ไป `/login?redirect=%2Fproposals%3Fsearch%3DSKU-0001` · ไม่มีเมนู                                    |
| กด viewer                                             | กลับ `/proposals?search=SKU-0001` ฟิลเตอร์ครบ                                                        |
| ยิง API ตรงจาก console (login viewer เอง → approve)    | **403 `FORBIDDEN`** "บทบาท viewer ไม่มีสิทธิ์ proposal:approve" · ดึงใบเดิมซ้ำ สถานะยัง `PENDING_APPROVAL` |
| drawer ของ viewer                                     | ปุ่มทั้งสอง `aria-disabled` ชี้ไปที่เหตุผลประโยคเดียว · ภาพด้านบน                                            |
| กด Tab มาที่ปุ่มอนุมัติ                                      | ครั้งแรก **ไม่เห็น focus เลย** (`outline: 0`, `box-shadow: none`) → แก้แล้วเห็นกรอบน้ำเงิน (ข้อ 4.2)        |
| axe 4.14 ทั้งหน้า + drawer ของ viewer                    | ครั้งแรก color-contrast 7–8 จุด (ชิป "รออนุมัติ" 3.11:1 · ข้อ 4.3) → แก้แล้ว **0** ทั้งสองสภาพ                |
| กดออกจากระบบกลางหน้า                                   | ตารางหาย · ไป `/login?redirect=%2Fproposals%3Fsearch%3DSKU-0001`                                  |
| `/login?redirect=https://example.com/steal` แล้ว login | อยู่ที่ `http://localhost:5173/proposals` ไม่ออกนอกแอป                                                 |
| console                                               | ไม่มี error/warning                                                                                 |

### 3.2 test ใหม่ 108 ตัว (300 → 408)

| ไฟล์                                                                                       | จำนวน | ตรวจอะไร                                                                                                                                  |
| ----------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [rbac.test.ts](../../src/mocks/rbac.test.ts)                                              | 66    | 16 endpoint ไม่มี token → 401 · 16 × 3 บทบาท → 403 เฉพาะที่ไม่มีสิทธิ์ · ตารางครบทุก handler · viewer approve ผ่าน `apiFetch` → 403 และข้อมูลไม่เปลี่ยน   |
| [redirect.test.ts](../../src/features/session/redirect.test.ts)                           | 16    | path ในแอปคงไว้ · 12 แบบที่ต้องได้ fallback · ผลลัพธ์อยู่ origin เดิมเสมอ                                                                           |
| [authGuard.test.tsx](../../src/features/session/authGuard.test.tsx)                       | 9     | ไป login พร้อมจำหน้า (ไม่มี request ไม่มี token) · กลับหน้าเดิม · history ยาว 1 · Playground ไม่ต้อง login · redirect ร้าย 3 แบบ · session หายกลางหน้า |
| [permissions.test.ts](../../src/domain/permissions.test.ts)                               | 8     | ข้อความเหตุผล · รวมประโยค · แยกประโยคเมื่อคนละบทบาท · เปลี่ยนตามตาราง                                                                           |
| [ProposalDrawer.rbac.test.tsx](../../src/features/proposals/ProposalDrawer.rbac.test.tsx) | 5     | viewer/planner: เห็น จาง มีเหตุผล focus ได้ ไม่มี request · approver กดได้จริง                                                                    |
| [GuardedButton.test.tsx](../../src/components/GuardedButton.test.tsx)                     | 2     | สัญญาของปุ่มเอง (มี onClick จริงอยู่ข้างหลัง) · focus ring                                                                                         |
| [accessibility.test.tsx](../../src/features/accessibility.test.tsx)                       | +2    | axe: หน้า login · drawer ของ viewer                                                                                                        |

### 3.3 Mutation test (ทำทีละจุด คืนค่าจาก backup)

| จุดที่ทำให้ผิด                               | ผล                                                                                                        |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| M1 approve ไม่ตรวจสิทธิ์ (server)           | ❌ 3 ล้ม · viewer/planner × approve · test ผ่าน `apiFetch`                                                  |
| M2 ค้นข้อมูลก่อนตรวจสิทธิ์ (404 ก่อน 403)       | ❌ 6 ล้ม · ไม่มีสิทธิ์แต่ได้ 404 = บอกว่า id นี้ไม่มีอยู่                                                                |
| M3 ปุ่มที่ไม่มีสิทธิ์ยังเรียก onClick              | รอบแรก ✅ **รอด** → เพิ่ม GuardedButton.test → ❌ 1 ล้ม (ข้อ 4.4)                                             |
| M4 ใช้ `disabled` แทน `aria-disabled`    | ❌ 5 ล้ม · focus ไม่ได้ · ไม่มี aria-disabled                                                                  |
| M5 `safeRedirect` ไม่เช็ก pathname `//`   | ❌ 3 ล้ม · `/..//evil.example`                                                                             |
| M6 `safeRedirect` ไม่เช็ก origin          | ❌ 4 ล้ม · `//evil`, `/\evil`, tab, ขึ้นบรรทัด                                                                |
| M7 layout ไม่เช็ก user ตอน render         | ❌ 1 ล้ม · ตารางยังอยู่หลัง `act(() => logout())`                                                              |
| M8 ไม่ invalidate เมื่อ session เปลี่ยน      | ❌ 6 ล้ม · login แล้วค้างที่หน้า login                                                                          |
| M9 ไม่มี `beforeLoad` ใน `_authenticated` | ❌ 4 ล้ม · URL ไม่เปลี่ยนเป็น /login                                                                           |
| M10 login ใช้ redirect ดิบ                | ❌ 3 ล้ม · redirect ร้ายทั้ง 3 แบบ                                                                            |
| M11 selector คืน object ใหม่              | ❌ 5 ล้ม · "getSnapshot should be cached" + "Maximum update depth exceeded"                                |
| M12 redirect ไป login ไม่ใส่ `replace`    | ✅ รอด · **เทียบเท่าโค้ดเดิม**: router ใส่ replace ให้ทุก redirect อยู่แล้ว → ลบ `replace: true` ออกจากโค้ด (ข้อ 4.5) |
| M13 drawer ซ่อนปุ่มเมื่อไม่มีสิทธิ์ (แบบเดิม)      | ❌ 4 ล้ม                                                                                                   |
| M14 เพิ่ม endpoint ใหม่ไม่ใส่ในตาราง         | ❌ 1 ล้ม · test ตรวจความครบของตาราง                                                                        |
| M15 ไม่มี focus ring ของปุ่มที่กดไม่ได้         | ❌ 1 ล้ม                                                                                                   |

จับได้ 13 จาก 15 · M3 รอดรอบแรกแล้วแก้ test · M12 ไม่ใช่ช่องโหว่ของ test แต่เป็นโค้ดที่ไม่มีผล จึงลบโค้ดแทน

## 4. เรื่องที่ไม่คาดคิด

### 4.1 `/..//evil.example` ผ่านการเช็ก origin

`safeRedirect` รุ่นแรก: parse ด้วย `new URL(target, origin)` แล้วเช็กว่า origin ตรง · test ใส่ input แปลกๆ ทีละแบบ แล้วตรวจว่าผลลัพธ์อยู่ origin เดิม

`/..//evil.example` → parser ตัด `..` ออก เหลือ pathname `//evil.example` · ตอน parse origin ยังเป็นของเรา (ผ่าน) · แต่ฟังก์ชันคืนค่า `pathname + search + hash` = ข้อความ `//evil.example` · เบราว์เซอร์อ่านข้อความนี้เป็น URL ที่ไปโดเมนอื่น

แก้: เช็กผลลัพธ์อีกชั้นว่าไม่ขึ้นต้นด้วย `//` · บทเรียน: ตรวจ "สิ่งที่จะส่งต่อ" ไม่ใช่ "สิ่งที่ parse ได้ระหว่างทาง" (เขียนไว้ใน LESSONS)

### 4.2 ปุ่มได้ focus แต่มองไม่เห็น

test ผ่าน axe ผ่าน · พอกด Tab ในเบราว์เซอร์ `activeElement` คือปุ่มอนุมัติ มี `:focus-visible` และ class `Mui-focusVisible` แต่ `outline: 0` และ `box-shadow: none` · ผู้ใช้คีย์บอร์ดไม่รู้ว่า focus อยู่ไหน (WCAG 2.4.7)

สาเหตุ: `ButtonBase` ตั้ง `outline: 0` แล้วใช้ `box-shadow` เป็น focus ring ของปุ่ม contained · style ของ `Mui-disabled` ล้าง box-shadow · MUI ไม่ได้คาดว่าปุ่ม disabled จะได้ focus

ที่น่าสนใจ: jsdom อ่าน style ที่ emotion ใส่ได้ · test `toHaveStyle({ outlineStyle: 'solid' })` จับได้ (M15) · ที่ไม่เจอก่อนเพราะไม่ได้เขียน test ไม่ใช่เพราะ jsdom ทำไม่ได้ · axe ไม่ตรวจว่า focus มองเห็นได้หรือไม่ (เหมือนสัปดาห์ 2 วัน 6 ที่ axe ไม่เห็น focus หล่นไป body)

### 4.3 ชิป "รออนุมัติ" ตก contrast มาตั้งแต่สัปดาห์ 1

axe ในเบราว์เซอร์: ชิป outlined สี warning ใช้ `#ed6c02` เป็นสีตัวอักษร บนพื้นขาว = **3.11:1** (ต้อง 4.5) · สัปดาห์ 2 วัน 6 ตั้ง `contrastThreshold: 4.5` ซึ่งช่วยแค่ชิปแบบทึบ (MUI เลือกสีตัวอักษรบนพื้นสีให้) · ชิปแบบ outlined ไม่ได้ใช้ค่านั้น

วันนั้น axe อาจไม่เจอ เพราะชิปนี้ขึ้นเฉพาะแถวที่รออนุมัติ และไม่ได้บันทึกไว้ว่าหน้าที่ตรวจมีแถวแบบนั้นหรือเปล่า · วันนี้เปิดด้วย `search=SKU-0001` ซึ่งมี · แก้ใน theme: ตัวอักษร `#b45309` (ขาว 5.02 · แถบเทา 4.61) ขอบคงสีส้มเดิม (เส้นขอบต้องการแค่ 3:1)

บทเรียน: สภาพของข้อมูลบนหน้าตอนรัน axe สำคัญเท่ากับหน้าที่รัน · สถานะที่มีสีต่างกันต้องอยู่บนจอให้ครบทุกสถานะ

### 4.4 test ระดับหน้าพิสูจน์ "กดแล้วไม่ทำอะไร" ไม่ได้

M3 (ปุ่มที่ไม่มีสิทธิ์ยังเรียก onClick) รอด ทั้งที่ test drawer กด Enter/Space/คลิกแล้วนับ request · เพราะ viewer กับ planner ไม่มีสิทธิ์อนุมัติ**และ**ปฏิเสธ → `actions = null` → onClick ที่ส่งมาเรียก `actions?.onApprove` ซึ่งไม่ทำอะไรอยู่แล้ว · test ผ่านด้วยเหตุผลที่ผิด

วันที่มีบทบาทที่ปฏิเสธได้แต่อนุมัติไม่ได้ ปุ่มอนุมัติจะมี handler จริงอยู่ข้างหลัง · จึงเพิ่ม test ของ `GuardedButton` เองที่ส่ง onClick จริง (`vi.fn()`)

### 4.5 `replace: true` ที่ไม่มีผล

ใส่ `replace: true` ให้ทุก redirect เพื่อไม่ให้ `/login` ค้างใน history · M12 ลบออกแล้ว test history ยังผ่าน · อ่าน `followRedirect` ใน router-core: redirect ที่โยนจาก `beforeLoad` ใช้ `replace: true` เสมอ · โค้ดของเราซ้ำซ้อนและทำให้คนอ่านคิดว่าจำเป็น จึงลบ แล้วเขียนเหตุผลไว้แทน

### 4.6 `<main>` ซ้อนกันในหน้า Playground

`renderRoute` เปลี่ยนจากรอเมนู (ตอนนี้ซ่อนเมื่อยังไม่ login) มารอ `role="main"` · test ของ Playground ล้ม "Found multiple elements with the role main" · หน้า Playground (สัปดาห์ 0) มี `<main>` ของตัวเอง ซ้อนใน `<main>` ของ root layout (สัปดาห์ 2 วัน 6) · และ CSS `main { max-width: 960px }` ใน index.css ก็โดน main ของทุกหน้าด้วย (แต่ class ของ MUI Container ทับไว้จึงไม่เห็นผล) · แก้เป็น `<div className="playground">`

### 4.7 รายชื่อ chunk ขยับเพราะย้ายไฟล์

route ย้ายเข้า `_authenticated/` → route id เปลี่ยนเป็น `/_authenticated/proposals` · `getRouteApi('/proposals')` ใน 4 หน้าพัง (typecheck จับได้) · `<Link to="/proposals">` ไม่ต้องแก้ เพราะ `to` เป็น path ไม่ใช่ id · `.size-limit.js` ที่หา chunk จากชื่อไฟล์ route ก็พังด้วย (throw "ไม่พบ chunk") → แก้ให้รวม chunk ของ layout ด้วย

## 5. ทบทวนตัวเอง

<details>
<summary>1. ทำไมต้องมีทั้ง beforeLoad และการเช็กใน component · มีแค่อย่างใดอย่างหนึ่งเสียอะไร</summary>

`beforeLoad` ทำงานเฉพาะตอนเปลี่ยนหน้า: จับกรณีเปิดหน้าโดยยังไม่ login และพาไป login พร้อมจำหน้าเดิม ก่อนโหลดโค้ดหรือยิง request · แต่ session หายได้โดยไม่มีการเปลี่ยนหน้า (ออกจากระบบ, refresh ไม่ผ่าน) · `router.invalidate()` เป็น async จึงมีจังหวะที่หน้าเดิม render ต่อโดยไม่มี user และอาจยิง query ไม่มี token · การเช็กใน component ถอดหน้าออกใน render เดียวกัน

มีแค่ component: เปิด URL ตรงๆ ได้หน้าว่างค้าง ไม่มีใครพาไป login (M9) · มีแค่ beforeLoad: หน้ายังอยู่ช่วงสั้นๆ หลัง session หาย (M7)

</details>

<details>
<summary>2. viewer แก้โค้ดในเบราว์เซอร์ให้ useCan คืน true ได้ไหม · แล้วเกิดอะไรขึ้น</summary>

ได้ · ปุ่มอนุมัติกลายเป็นปุ่มปกติ กดแล้วยิง request ได้ · แต่เซิร์ฟเวอร์ตอบ 403 เพราะตรวจจาก token ไม่ใช่จากหน้าจอ · UI แสดง "ไม่มีสิทธิ์เข้าถึง" และ rollback สถานะที่เดาไว้ (สัปดาห์ 1 วัน 5) · สิ่งเดียวที่ป้องกันจริงคือ API · ทุกอย่างบนหน้าจอเป็น UX

</details>

<details>
<summary>3. ทำไมเซิร์ฟเวอร์ต้องตรวจสิทธิ์ก่อนค้นข้อมูล · ลองยกตัวอย่างข้อมูลที่รั่ว</summary>

ถ้าค้นก่อน viewer ยิง `POST /api/proposals/PRP-000123/approve` จะได้ 404 (ไม่มี) หรือ 409 (มีแต่สถานะไม่ใช่รออนุมัติ) หรือ 403 (มีและรออนุมัติ) · ไล่ id ไปเรื่อยๆ ก็รู้ว่า id ไหนมีอยู่และอยู่สถานะอะไร ทั้งที่ไม่มีสิทธิ์ทำอะไรเลย · ตรวจสิทธิ์ก่อน = ได้ 403 เหมือนกันทุกกรณี (M2)

</details>

<details>
<summary>4. ทำไมไม่ใช้ `<button disabled>` · และใช้ aria-disabled แล้วต้องทำอะไรเพิ่ม</summary>

disabled หลุดจากลำดับ Tab: ผู้ใช้คีย์บอร์ดและ screen reader ไม่เจอปุ่ม ไม่ได้ยินเหตุผล · aria-disabled ยัง focus ได้และอ่าน `aria-describedby` · ต้องทำเพิ่ม: กันการกดใน onClick เอง (เบราว์เซอร์ไม่กันให้) และใส่ focus ring เอง (style ของ Mui-disabled ลบทิ้ง)

</details>

<details>
<summary>5. `safeRedirect` ใช้ `new URL()` แล้วเช็ก origin · ทำไมยังไม่พอ</summary>

origin ที่เช็กคือของ URL ระหว่างทาง แต่ค่าที่ส่งต่อคือข้อความ `pathname + search + hash` · `/..//evil.example` parse แล้ว pathname เป็น `//evil.example` (origin เดิม) แต่ข้อความนี้เมื่อใช้เป็นลิงก์ไปโดเมนอื่น · ต้องตรวจสิ่งที่จะส่งต่อ ไม่ใช่สิ่งที่ parse ได้

</details>

<details>
<summary>6. ทำไม useDeniedReason ไม่คืน `{ role }` จาก selector</summary>

Zustand ใช้ `useSyncExternalStore` · selector ที่สร้าง object ใหม่ทุกครั้ง → React เห็น snapshot ไม่เท่าเดิมทุกรอบ → render ใหม่วนไม่จบ (M11: "getSnapshot should be cached" แล้ว "Maximum update depth exceeded") · คืน role (string) ซึ่งเทียบด้วยค่าได้ แล้วคำนวณข้อความนอก selector · ถ้าต้องการหลายค่าจริงๆ ใช้ `useShallow`

</details>

<details>
<summary>7. ทำไมแยก deniedReason.ts ออกจาก permissions.ts</summary>

`can` ใช้ใน `session.ts` ซึ่งอยู่ใน entry · ข้อความไทยของเหตุผลใช้แค่ใน drawer ที่ lazy · rolldown แบ่ง chunk ทีละ module ไม่ใช่ทีละ export ถ้าอยู่ไฟล์เดียวกัน ข้อความทั้งชุดติดไปกับ entry · ตอนรวมไว้ size-limit ของ `/proposals` เกิน 113 B · แยกแล้ว entry เล็กลง 0.41 kB และข้อความไปอยู่ใน chunk ของ drawer เท่านั้น (ข้อ 7)

</details>

## 6. ฝึกเองต่อ

1. **ทำให้ปุ่ม "กดได้" ด้วย DevTools แล้วดูว่า API กันจริง:** login เป็น viewer เปิด drawer · ใน Elements ลบ `aria-disabled` กับ class `Mui-disabled` ออกจากปุ่มอนุมัติ แล้วกด · จะไม่มีอะไรเกิด (onClick ของเราเป็น preventDefault) · ต่อด้วยยิง fetch เองจาก Console (ข้อ 3.1) แล้วดู 403 ในแท็บ Network
2. **บทบาทที่ปฏิเสธได้แต่อนุมัติไม่ได้:** เพิ่ม `proposal:reject` ให้ planner ชั่วคราวใน `ROLE_PERMISSIONS` · ดูว่า drawer ของ planner เปลี่ยนอย่างไร (ปุ่มไหนกดได้ เหตุผลเขียนว่าอะไร) · ตารางแสดงคอลัมน์ปุ่มไหม · rbac.test.ts ผลเปลี่ยนตรงไหน · นี่คือกรณีที่ทำให้ M3 รอด
3. **open redirect:** เปิด `/login?redirect=` ด้วยค่าต่างๆ เอง (`https://example.com`, `//example.com`, `/\example.com`, `/%2F%2Fexample.com`, `/..//example.com`) · ลบบรรทัดเช็ก `//` ใน `safeRedirect` แล้วลองอีกครั้ง · ดูใน Console ว่า router บล็อกตัวไหนเอง · เขียน LESSONS ช่อง ⬜ หลังข้อนี้
4. **หน้าที่บางบทบาทห้ามเข้า:** เพิ่มบทบาท `auditor` ที่ไม่มี `parameter:read` · ใส่ `beforeLoad` ใน route `/parameters` ให้ throw ไปหน้า "ไม่มีสิทธิ์เข้าหน้านี้" · ซ่อนเมนู Parameters ของบทบาทนี้ · test ทั้ง 3 ชั้น (เมนู, route, API)
5. **ดู focus ring หายด้วยตาเอง:** comment `sx={[FOCUS_RING, ...]}` ใน GuardedButton แล้วกด Tab ใน drawer ของ viewer · เทียบกับปุ่ม "ปิด" · จากนั้นรัน `GuardedButton.test.tsx` ดูว่าล้มที่บรรทัดไหน
6. **reload แล้ว session หาย:** login แล้วกด reload · ถูกพาไป login (token อยู่ในหน่วยความจำเท่านั้น) · คิดก่อนวัน 5: ถ้าจะให้ reload แล้วยัง login อยู่ ต้องเก็บอะไรไว้ที่ไหน และแต่ละที่เสี่ยงอะไร (localStorage, sessionStorage, cookie httpOnly)

## 7. ตัวเลข bundle (production · gzip · JS เท่านั้น · size-limit)

| check                        | วัน 3      | วัน 4      | ต่าง   | limit  |
| ---------------------------- | --------- | --------- | ----- | ------ |
| entry (ทุกหน้าโหลด)            | 170.90 kB | 171.43 kB | +0.53 | 173 kB |
| /dashboard                   | 336.73 kB | 336.37 kB | −0.36 | 339 kB |
| /proposals (หน้าแรก)          | 264.02 kB | 264.69 kB | +0.67 | 265 kB |
| /exceptions                  | 242.33 kB | 241.98 kB | −0.35 | 244 kB |
| /parameters/$sku/$locationId | 243.67 kB | 244.31 kB | +0.64 | 246 kB |

- **entry +0.53:** route ใหม่ 2 ตัว (`/login` กับ `_authenticated` · `beforeLoad` กับ `validateSearch` ไม่ถูกแยก chunk) · `safeRedirect` · `can` · การ subscribe session
- **ระหว่างทางเกินเกณฑ์:** ตอน `explainDenied` + label ภาษาไทยอยู่ไฟล์เดียวกับ `can` ได้ entry 171.84 และ `/proposals` **265.11 (เกิน 113 B · size-limit exit 1)** · แยกเป็น `deniedReason.ts` แล้ว entry −0.41 · ไม่ต้องขยับเกณฑ์
- **ทำไม /dashboard กับ /exceptions เล็กลง:** วัน 3 ทุกไฟล์ route import `LoginPanel` ไว้แสดงแทนหน้าเมื่อยังไม่ login → `useMutation` + `LoginPanel` อยู่ใน closure ของทุกหน้า · วันนี้ `LoginPanel` อยู่ใน chunk ของ `/login` อย่างเดียว · ตรวจจาก manifest: closure ของ `/exceptions` และ `/dashboard` ไม่มี `useMutation-*.js` แล้ว · `/proposals` ยังมีเพราะใช้อนุมัติ
- ส่วน `/parameters/...` โตเพราะ entry โต (หน้านั้นใช้ `useMutation` อยู่แล้ว ไม่ได้อะไรคืน)
