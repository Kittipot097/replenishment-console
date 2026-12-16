# สัปดาห์ 2 วัน 4: ฟอร์ม (บันทึกไว้ทบทวน)

งานตาม PLAN: หน้าแก้ Replenishment Parameter ด้วย React Hook Form + Zod · validation ข้ามฟิลด์ (`min ≤ reorderPoint ≤ max`) · แสดง error จาก server ตรงฟิลด์ที่ผิด · เตือนเมื่อปิดหน้าโดยยังไม่บันทึก

> **สรุปสั้น:** ฟอร์มเก็บค่าเป็นข้อความแล้วให้ Zod แปลงเป็นตัวเลข · กฎข้ามฟิลด์เตือนที่ช่องเดียวกับเซิร์ฟเวอร์ (เทียบกับ `validateParameter` 2,000 กรณี ตรงกันทุกกรณี) · error 400 ลงใต้ช่องที่ผิดและ focus ช่องบนสุด · 409 แสดงตารางค่าที่ต่างให้ผู้ใช้เลือก · ออกจากหน้าทั้งในแอปและปิดแท็บถูกถาม
> สิ่งที่ควรจำที่สุดมาจาก mutation test: รอบแรก **5 จาก 10 ตัวรอด** ทั้งที่ test ผ่านหมด · ตัวที่อันตรายคือ ลบ `when` ออกจาก `superRefine` แล้วช่องที่กรอกถูกได้ error ของช่องอื่น แต่ test ไม่เห็น เพราะ helper ดูแค่ข้อความแรกของแต่ละช่อง (ข้อ 4.1) · เพิ่ม test 6 ตัวแล้วเหลือรอด 1 ตัวที่ไม่ใช่บั๊ก (ข้อ 4.2)

## 1. อ่านโค้ดตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                         | สิ่งที่ควรสังเกต                                                                                                                                                              |
| ---- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | [parameterSchema.ts](../../src/features/parameters/parameterSchema.ts)                                      | input เป็นข้อความ output เป็นตัวเลข (`z.input` ≠ `z.output`) · `abort: true` · `superRefine` + `when` · error ของ reorderPoint > max ไปลงที่ **maxStock**                      |
| 2    | [parameterSchema.test.ts](../../src/features/parameters/parameterSchema.test.ts)                            | test เทียบกับ `validateParameter` ของเซิร์ฟเวอร์ 2,000 กรณี · `allIssues` (ทุกข้อความ) ต่างจาก `fieldErrors` (ข้อความแรก) อย่างไร                                                   |
| 3    | [parameters.ts](../../src/api/parameters.ts) + [queryKeys.ts](../../src/api/queryKeys.ts) (`parameterKeys`) | GET แบบ list แล้ว `find` คู่ที่ตรง · ไม่มี = `null` (สร้างใหม่ด้วย version 0)                                                                                                      |
| 4    | [ParameterEditPage.tsx](../../src/features/parameters/ParameterEditPage.tsx)                                | `key` มี sku + สาขา แต่**ไม่มี version** · `throwOnError` เฉพาะตอนยังไม่มีข้อมูล                                                                                                  |
| 5    | [ParameterForm.tsx](../../src/features/parameters/ParameterForm.tsx)                                        | `useForm<Input, unknown, Output>` · `base` กับ `latest` · `applyServerError` · `useBlocker` · `numberField` (`inputRef`) · radio ผ่าน `Controller` + `slotProps.input.ref` |
| 6    | [ParameterLookupPage.tsx](../../src/features/parameters/ParameterLookupPage.tsx)                            | ฟอร์มเล็กอีกตัว: Zod แปลง SKU เป็นตัวใหญ่ก่อนตรวจรูปแบบ · ตัวอย่างลิงก์ที่มี/ไม่มี parameter                                                                                               |
| 7    | [ParameterEditPage.test.tsx](../../src/features/parameters/ParameterEditPage.test.tsx)                      | `rejectSaveWith` (400 ที่เซิร์ฟเวอร์จริงไม่ตอบ) · 409 ทำด้วยการแก้ db ระหว่าง test · กลับไปคู่ที่อยู่ใน cache                                                                             |

## 2. การตัดสินใจที่ควรเข้าใจ

1. **ช่องตัวเลขเก็บเป็นข้อความ ไม่ใช้ `type="number"`** · `type=number` คืน `''` เมื่อพิมพ์ค่าที่ไม่ใช่ตัวเลข (บอกผู้ใช้ไม่ได้ว่าผิดตรงไหน) · รับ `1e3` · หมุนล้อเมาส์แล้วค่าเปลี่ยน · พิมพ์ `1,500` ไม่ได้ · เราใช้ `inputMode="numeric"` (มือถือได้แป้นตัวเลข) แล้วให้ Zod ตัดเว้นวรรค/จุลภาค ตรวจ `^\d+$` แล้วค่อย `Number()` · ผลคือฟอร์มมี 2 type: ค่าในช่อง (`ParameterFormInput` ข้อความ) กับค่าที่ส่ง (`ParameterFormOutput` ตัวเลข) จึงต้องบอก `useForm<Input, unknown, Output>` ให้ `handleSubmit` ได้ตัวเลข
2. **error ข้ามฟิลด์อยู่ที่ช่องเดียวกับเซิร์ฟเวอร์** · reorderPoint < min → ที่ reorderPoint · reorderPoint > max → ที่ **maxStock** (เซิร์ฟเวอร์ใส่ที่นี่) · ถ้าฟอร์มเตือนที่ reorderPoint แต่เซิร์ฟเวอร์เตือนที่ maxStock ผู้ใช้จะเห็นสองแบบสำหรับปัญหาเดียว · test เทียบทั้งสองฝั่ง 2,000 กรณี ฟอร์มยอมเข้มกว่าได้อย่างเดียว (ทศนิยม: เซิร์ฟเวอร์รับ 1.5 ฟอร์มไม่รับ ข้อ 3.3)
3. **`mode: 'onTouched'` + `deps`** · ไม่เตือนระหว่างพิมพ์ครั้งแรก (พิมพ์ "1" ของ "150" แล้วโดนเตือนว่าน้อยไป) · ออกจากช่องแล้วเตือน หลังจากนั้นตรวจทุกครั้งที่พิมพ์ · `deps` ทำให้แก้ minStock แล้ว error ที่ reorderPoint หายเอง (ไม่มี `deps` ผู้ใช้แก้ถูกแล้วแต่ error ค้างที่อีกช่อง)
4. **`base` กับ `latest`** · `base` = parameter ตอนที่ผู้ใช้เริ่มแก้ (ใช้ version นี้ตอนบันทึก) · `latest` = ค่าล่าสุดจาก query · ต่างกันเมื่อมีคนอื่นบันทึกไปแล้ว → แสดง `ConflictPanel` · **ไม่บันทึกทับเอง** ผู้ใช้เลือก "ใช้ค่าในระบบ" (`reset(latest)`) หรือ "เก็บค่าของฉัน" (`reset(latest, { keepValues: true })` = ค่าตั้งต้นและ version เป็นของล่าสุด ค่าในช่องยังเป็นของผู้ใช้ แล้วกดบันทึกเอง)
5. **`key` ของฟอร์มคือ `sku|สาขา` ไม่มี version** · `useForm` อ่าน `defaultValues` ครั้งเดียวตอน mount → เปลี่ยนคู่ต้อง mount ใหม่ · แต่ถ้าใส่ version ด้วย 409 → refetch → version ใหม่ → ฟอร์ม mount ใหม่ สิ่งที่ผู้ใช้พิมพ์หายหมด (M4 ล้ม 5 test)
6. **error จากเซิร์ฟเวอร์** · 400 + `fields` → `setError` ทีละช่อง เรียงตามลำดับบนจอ focus ช่องบนสุด · field ที่ไม่ใช่ช่องในฟอร์ม (เช่น `version`) ไปอยู่ในข้อความรวม `root.server` ไม่หายเงียบ · error แบบ `server` หายเองเมื่อผู้ใช้แก้ช่องนั้น (resolver ตรวจใหม่แล้วทับ)
7. **เตือนตอนออกจากหน้า** · `useBlocker({ shouldBlockFn: () => isDirty, enableBeforeUnload: isDirty, withResolver: true })` · ในแอป (คลิกเมนู, back) ใช้ Dialog ของเราเอง · ปิดแท็บ/reload เบราว์เซอร์ถามเอง (ข้อความกำหนดไม่ได้) · `isDirty` เทียบค่ากับ `defaultValues` ไม่ใช่ "เคยพิมพ์" → แก้กลับเป็นค่าเดิมแล้วออกได้ไม่ถาม · บันทึกแล้ว `reset(saved)` → ไม่ dirty
8. **viewer ใช้ `disabled` ของ `useForm`** ทั้งฟอร์มทีเดียว · ไม่ซ่อนช่อง (ยังต้องดูค่าได้) แต่ไม่มีปุ่มบันทึก · ช่องที่ disabled ไม่ถูกตรวจและไม่ถูกส่ง (เป็นพฤติกรรมของ RHF)
9. **ช่องว่างที่ยังไม่ครอบ: logout** · `useBlocker` ดักเฉพาะการเปลี่ยน route · ปุ่มออกจากระบบล้าง session แล้ว guard แสดง LoginPanel ใน route เดิม → ค่าที่แก้หายโดยไม่ถาม (เขียนไว้ในคอมเมนต์ · แบบฝึกข้อ 2)

## 3. ผลการทดลอง

### 3.1 ลองในเบราว์เซอร์ (dev server · planner · `mock.latency=0` แล้วคืนเป็น `random`)

| ลอง                                                  | ผล                                                                                                                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| maxStock 366 → 40 (reorderPoint 50)                  | ระหว่างพิมพ์ไม่เตือน · กด Tab แล้วเตือน "ต้องไม่น้อยกว่าจุดสั่งซื้อ (50)" ที่ maxStock                                                                                        |
| ปุ่ม DEV "ส่งโดยไม่ตรวจ" ด้วยค่าเดิม                        | เซิร์ฟเวอร์ตอบ 400 → ข้อความของเซิร์ฟเวอร์ "ต้องไม่น้อยกว่า reorderPoint" ลงที่ maxStock (ช่องเดียวกับฟอร์ม) · `document.activeElement` = `param-maxStock` · มีข้อความรวมด้านบน |
| กดลิงก์ Parameters ขณะแก้ค้าง                            | Dialog "ออกจากหน้านี้โดยไม่บันทึก?" ([ภาพ](img/w2d4-blocker.jpg)) · "อยู่ต่อ" ค่ายังอยู่                                                                                 |
| PUT จากอีก "ผู้ใช้" ด้วย token approver                   | **403** `approver ไม่มีสิทธิ์ parameter:edit` · ใน mock มีแต่ planner แก้ parameter ได้                                                                              |
| PUT จาก planner อีกคน (version 1 → 2) แล้วกดบันทึกในฟอร์ม | 409 → ตาราง 3 ช่องที่ต่าง ([ภาพ](img/w2d4-conflict-409.jpg)) · ปุ่มบันทึก disabled จนกว่าจะเลือก                                                                      |
| "เก็บค่าของฉันไว้" → บันทึก                                | หัวฟอร์มเป็น "เวอร์ชัน 2" ค่าในช่องยังเป็นของฉัน → บันทึกได้ "บันทึกแล้ว (เวอร์ชัน 3)"                                                                                        |
| แก้ leadTime แล้ว navigate ทั้งหน้า (เหมือนพิมพ์ URL)        | เบราว์เซอร์ขึ้น "Leave site?" (beforeunload) · กด "ยกเลิกการแก้" แล้ว navigate ได้ไม่ถาม                                                                             |

### 3.2 Mutation test (แก้โค้ดทีละจุด รัน test ของหน้านี้ แล้วคืนค่า)

| mutation                          | รอบแรก (27 test)                                               | หลังเพิ่ม test (33 test)                                                |
| --------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| M1 ไม่มี `deps` ที่ minStock          | ✅ ล้ม 1                                                        | ✅ ล้ม 1                                                              |
| M2 ไม่มี `when` ใน `superRefine`    | ⚠️ **ไม่ล้ม** (ข้อ 4.1)                                           | ✅ ล้ม 3 (`allIssues`)                                                |
| M3 `ref` แทน `inputRef`           | ⚠️ ไม่ล้ม                                                        | ⚠️ ไม่ล้ม · ไม่ใช่บั๊ก (ข้อ 4.2) แก้คอมเมนต์ที่เขียนผิด                           |
| M4 ใส่ version ใน `key`            | ✅ ล้ม 5 (ครั้งแรก sed ใช้ชื่อตัวแปรผิด ล้ม 12 จาก ReferenceError ไม่นับ) | ✅ ล้ม 5                                                              |
| M5 ไม่มี `key`                      | ⚠️ **ไม่ล้ม** (ข้อ 4.3)                                           | ✅ ล้ม 1 (กลับไปคู่ที่อยู่ใน cache)                                          |
| M6 `shouldBlockFn: () => false`   | ✅ ล้ม 1                                                        | ✅ ล้ม 1                                                              |
| M7 ไม่มี `keepValues`               | ✅ ล้ม 1                                                        | ✅ ล้ม 1                                                              |
| M8 `mode: 'onChange'`             | ✅ ล้ม 1                                                        | ✅ ล้ม 1                                                              |
| M9 ไม่มี `abort: true`              | ⚠️ ไม่ล้ม (ข้อความที่สองอยู่หลังข้อความแรก)                             | ✅ ล้ม 1                                                              |
| M10 `shouldFocus: true` ทุกช่อง     | ⚠️ ไม่ล้ม (test มี field เดียว)                                    | ✅ ล้ม 1 · **พบว่าลำดับ focus ตาม key ของ JSON** แก้เป็นลำดับบนจอ (ข้อ 4.4) |
| M10b ไม่เรียง field ก่อน `setError`  | –                                                              | ✅ ล้ม 1                                                              |
| M11 radio ไม่มี ref · M11b ref ทุกปุ่ม | –                                                              | ✅ ล้ม 1 ทั้งคู่ (ไม่มี ref = ไม่ focus · ทุกปุ่ม = ปุ่มสุดท้ายได้ ref)              |

### 3.3 Zod 4 กับ `when` (ค่าเดียวกัน ต่างแค่มี/ไม่มี `when`)

ค่าตั้งต้น min 10 · reorderPoint 50 · max 100 แล้วเปลี่ยนทีละช่อง:

| เปลี่ยน                       | มี `when`                         | ไม่มี `when`                                                  |
| --------------------------- | -------------------------------- | ----------------------------------------------------------- |
| reorderPoint = `9999999999` | reorderPoint: ตัวเลขยาวเกินไป      | + **maxStock**: ต้องไม่น้อยกว่าจุดสั่งซื้อ (9999999999) ← ช่องที่กรอกถูก |
| minStock = `1000000000`     | minStock: ตัวเลขยาวเกินไป          | + **reorderPoint**: ต้องไม่น้อยกว่าสต๊อกขั้นต่ำ (1000000000)        |
| maxStock = `-5`             | maxStock: กรอกเป็นจำนวนเต็ม ไม่ติดลบ | + maxStock: ต้องไม่น้อยกว่าจุดสั่งซื้อ (50)                          |
| maxStock = `''`             | maxStock: กรอกสต๊อกสูงสุด           | เหมือนกัน (`abort` ทำให้ Zod ข้าม refine เอง)                   |
| minStock = `1x`             | minStock: กรอกเป็นจำนวนเต็ม ไม่ติดลบ | เหมือนกัน (`'1x' < 50` เป็น false เพราะ NaN)                   |

ฟอร์มกับเซิร์ฟเวอร์: 2,000 กรณีจำนวนเต็มรอบขอบทุกกฎ ช่องที่ผิดตรงกันทุกกรณี (ยกเว้นที่ตั้งใจ: เมื่อฟอร์มมีช่องผิดอยู่แล้วจะยังไม่ตรวจกฎข้ามฟิลด์ เซิร์ฟเวอร์อาจบอกเพิ่มที่ reorderPoint/maxStock) · ทศนิยม `1.5`: เซิร์ฟเวอร์รับ ฟอร์มไม่รับ (ฟอร์มเข้มกว่า ยอมได้)

## 4. เรื่องที่ไม่คาดคิด

1. **test ผ่านหมด แต่ช่องที่กรอกถูกได้ error ของช่องอื่น** · Zod 4 รัน `superRefine` ของ object ต่อแม้ช่องข้างในผิด ถ้า issue นั้นไม่ใช่ `abort` (`regex`, `max` ของ string ไม่ abort) และค่าที่ได้คือ**ข้อความดิบที่ยังไม่แปลง** · `'9999999999' > 100` เป็น true (JavaScript แปลงเป็นตัวเลขให้) → เตือนที่ maxStock ทั้งที่ maxStock ถูก (ข้อ 3.3) · ตอนเขียน schema เจอแค่กรณีช่องว่าง แก้ด้วย `when` · แต่ test ที่เขียนไว้ดูแค่**ข้อความแรก**ของแต่ละช่อง (เลียนแบบ RHF) และกรณีช่องว่างถูก `abort` จัดการอยู่แล้ว → ลบ `when` ออก test ยังผ่าน · แก้ด้วย `allIssues` ที่เทียบทุกข้อความ
2. **ส่ง `ref` ไปที่ div ครอบของ TextField ก็ยัง focus ได้** · คอมเมนต์เดิมเขียนว่า "focus ไม่ได้" แต่ M3 ไม่ล้ม · อ่าน `react-hook-form` dist: `register()` เห็นว่า element ไม่มี `.value` จึงเรียก `querySelectorAll('input,select,textarea')[0]` เอง · แต่ `Controller` เรียก `elm.focus()` ตรงๆ ไม่หาให้ → radio ต้องส่ง ref ถึง `<input type=radio>` จริง (M11 ล้ม) · ยังใช้ `inputRef` เพื่อไม่พึ่งพฤติกรรมที่ไม่ได้เขียนไว้ในเอกสาร
3. **ลบ `key` ออกแล้ว test "เปลี่ยนคู่" ยังผ่าน** · ไปคู่ใหม่ที่ยังไม่เคยโหลด query เป็น pending → แสดง Skeleton → ฟอร์มถูก unmount เอง · ปัญหาเกิดเฉพาะคู่ที่อยู่ใน cache แล้ว (ไม่มีช่วงโหลดคั่น) → ฟอร์มตัวเดิมแสดงค่าของคู่ก่อน · test ใหม่: A → B → กลับ A
4. **focus ช่องที่ผิดตามลำดับ key ของ JSON** · เดิมวน `Object.entries(error.fields)` → เซิร์ฟเวอร์ส่ง `{ maxStock, minStock }` แล้ว focus maxStock ทั้งที่ minStock อยู่บนกว่า · แก้ให้เรียงตามลำดับช่องบนจอ (เหมือน `handleSubmit` ของ RHF)
5. **MUI 9: `Radio` ไม่มี `inputRef` แล้ว** (tsc ฟ้อง) · ส่งผ่าน `slotProps={{ input: { ref } }}` · ใส่เฉพาะปุ่มแรก ใส่ทุกปุ่ม = ปุ่มสุดท้ายได้ ref (M11b)
6. **ข้อความรวม `root.server` ค้างอยู่หลังแก้ช่องที่ผิดแล้ว** (เห็นในเบราว์เซอร์) · RHF ล้าง error ของช่องเมื่อตรวจใหม่ แต่ `root` ล้างตอน submit ครั้งถัดไปเท่านั้น · ยังไม่แก้ (แบบฝึกข้อ 4)
7. **chunk ชื่อ `zod` ใน build ไม่ใช่ Zod** · เป็น react-hook-form + resolver (มี `shouldUnregister` 15 ที่) · Zod อยู่ใน index ตั้งแต่ก่อนวันนี้ (ใช้ตรวจ search params) · ชื่อ chunk มาจาก module แรกที่ rolldown เจอ อย่าเชื่อชื่อ
8. ใน dev server ครั้งแรกจอขาว 1–2 วินาที เพราะ `mock.latency=random` ไม่ใช่บั๊ก

## 5. ทบทวนตัวเอง

<details><summary>1. ทำไมช่องตัวเลขเป็นข้อความ แล้วต้องบอก useForm 3 type</summary>

`type=number` ทิ้งค่าที่พิมพ์ผิด (ได้ `''`) รับ `1e3` และพิมพ์จุลภาคไม่ได้ · เก็บเป็นข้อความแล้วให้ Zod ตรวจรูปแบบก่อนแปลง → ข้อความ error ตรงกับสิ่งที่ผู้ใช้พิมพ์ · schema จึงมี input (ข้อความ) ≠ output (ตัวเลข) · `useForm<Input, Context, Output>`: ค่าในช่อง/`defaultValues`/`watch` เป็น Input · `handleSubmit` ได้ Output

</details>

<details><summary>2. superRefine ได้ค่าอะไรมาเมื่อมีช่องที่ผิด และ when แก้อะไร</summary>

Zod 4 ข้าม refine ของ object เมื่อมี issue แบบ abort เท่านั้น · issue อื่น (regex, max ของ string) ยังรัน refine ด้วย**ค่าดิบ** (ข้อความที่ยังไม่ transform) · เปรียบเทียบข้อความกับตัวเลขใน JS แปลงให้เงียบๆ จึงได้ error ปลอม บางครั้งที่ช่องที่กรอกถูก · `when: (p) => p.issues.length === 0` = ตรวจกฎข้ามฟิลด์เมื่อทุกช่องผ่านกฎของตัวเองแล้วเท่านั้น

</details>

<details><summary>3. ทำไม key ไม่มี version และถ้าใส่จะเกิดอะไร</summary>

`useForm` อ่าน `defaultValues` ครั้งเดียว ต้องการ mount ใหม่เมื่อเปลี่ยน "สิ่งที่แก้" (คู่ sku/สาขา) · version เปลี่ยนเมื่อมีคนบันทึก ซึ่งเป็นตอนที่ผู้ใช้มีค่าที่พิมพ์ค้าง (409) · ใส่ version ใน key → refetch แล้วฟอร์ม mount ใหม่ ค่าที่พิมพ์หาย และหลังบันทึกเองก็ mount ใหม่จนข้อความ "บันทึกแล้ว" หาย (M4 ล้ม 5 test)

</details>

<details><summary>4. "เก็บค่าของฉันไว้" ทำอะไรกับ state บ้าง</summary>

`setBase(latest)` → บันทึกครั้งหน้าใช้ version ล่าสุด (เซิร์ฟเวอร์รับ) · `reset(toFormValues(latest), { keepValues: true })` → ค่าตั้งต้นเป็นของล่าสุด แต่ค่าในช่องไม่เปลี่ยน → `isDirty` เทียบกับค่าล่าสุด ปุ่มบันทึกเปิด และ blocker ยังถาม · ผู้ใช้ต้องกดบันทึกเอง (ตั้งใจ ไม่ทับให้อัตโนมัติ)

</details>

<details><summary>5. blocker ครอบอะไร และไม่ครอบอะไร</summary>

ครอบ: เปลี่ยน route ในแอป (ลิงก์, `navigate`, back/forward) ผ่าน `shouldBlockFn` · ปิดแท็บ/reload/พิมพ์ URL ผ่าน `beforeunload` · ไม่ครอบ: logout (state เปลี่ยน route ไม่เปลี่ยน) · token หมดอายุแล้ว refresh ไม่ได้ · ปิดเบราว์เซอร์ทั้งโปรแกรมบางกรณี · และข้อความใน beforeunload กำหนดเองไม่ได้

</details>

<details><summary>6. ทำไม mutation 5 ตัวรอดในรอบแรก ทั้งที่ test ครอบ "ทุกเกณฑ์ของ PLAN"</summary>

test ตรวจผลลัพธ์ที่ผู้ใช้เห็นในกรณีปกติ แต่ไม่ตรวจกรณีที่ทำให้โค้ดบรรทัดนั้นจำเป็น · `when`: helper ดูข้อความแรก · `key`: มีช่วงโหลดคั่นทำให้ unmount เอง · focus หลายช่อง: test มี field เดียว · `abort`: ข้อความที่เกินอยู่ลำดับสอง · ทุกตัวต้องการ "กรณีที่ต่างออกไป 1 อย่าง" ไม่ใช่ test เพิ่มจำนวนมาก

</details>

<details><summary>7. error จากเซิร์ฟเวอร์ไปลงที่ไหน</summary>

400 + `fields` ที่ชื่อตรงกับช่อง → ใต้ช่องนั้น (`setError` type `server`) เรียงตามลำดับบนจอ focus ช่องบนสุด · fields อื่น + ข้อความรวม → `root.server` ด้านบนฟอร์ม · 409 → โหลดค่าล่าสุดแล้วแสดง ConflictPanel · อื่นๆ (500, network) → ข้อความจาก `describeError` ด้านบน

</details>

## 6. ฝึกเองต่อ

1. ลบ `when` ใน [parameterSchema.ts](../../src/features/parameters/parameterSchema.ts) แล้วรันเฉพาะ test เดิมที่ใช้ `fieldErrors` (ข้ามกลุ่ม "ไม่ลากข้อความอื่นมาด้วย") ให้เห็นว่าผ่าน · แล้วเปิดเบราว์เซอร์พิมพ์ reorderPoint `9999999999` ดูว่า maxStock ขึ้นแดงไหม · คืนค่า แล้วอธิบายว่า test ควรตรวจอะไรถึงจะจับได้
2. logout ตอนมีค่าค้าง: ทำให้ถามก่อน (ทางเลือก: ปุ่ม logout เช็ค "มีฟอร์มค้าง" ผ่าน context · หรือเก็บร่างไว้ใน `sessionStorage` แล้วคืนหลัง login) · เลือกแบบไหนและทำไม
3. หน้า Exceptions: แถวประเภท `MISSING_PARAMETER` มีลิงก์ไปหน้าสร้าง parameter ของคู่นั้น
4. ข้อความรวม `root.server` ค้างหลังแก้ช่องแล้ว (ข้อ 4.6): ควรหายเมื่อไร · ลองล้างด้วย `clearErrors('root.server')` เมื่อค่าเปลี่ยน แล้วคิดว่าข้อความของ field ที่ไม่ใช่ช่อง (`version: …`) ควรหายด้วยไหม
5. ConflictPanel แสดง `u-planner` (id) · ทำให้แสดงชื่อ · ข้อมูลชื่อควรมาจากไหน (API หรือ client)
6. วัดว่า bundle ของหน้าแก้ลดได้เท่าไรถ้า lazy load ConflictPanel และ Dialog (ส่วนที่ผู้ใช้ส่วนใหญ่ไม่เห็น) · คุ้มไหม

## 7. ตัวเลข bundle (production · ยังไม่ได้ปรับ · ขนาดจาก `vite build --manifest` รวม chunk ที่ route โหลด)

| หน้า                                  | chunk ที่โหลด                                                                                                                                                  | รวม                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| `/proposals` วัน 3                    | index 574.7 + LoginPanel 95.4 + proposals 112.4 + 8.9 + useTable 60.2                                                                                        | 851.7 kB (gzip 263.2)     |
| `/proposals` วัน 4                    | index 575.7 + LoginPanel 93.3 + proposals 105.7 + 8.9 + useTable 46.1 + ชิ้น MUI ที่แยกออกมา (QueryBoundary 10.1, DialogTitle 7.0, MenuItem 4.2, SwitchBase 2.5) | **853.7 kB** (gzip 266.4) |
| `/exceptions` วัน 4                   | index 575.7 + LoginPanel 93.3 + exceptions 56.2 + useTable 46.1 + ชิ้น MUI 25.4                                                                                | 796.6 kB (gzip 248.8)     |
| `/parameters` (ใหม่)                  | index 575.7 + LoginPanel 93.3 + **RHF 47.9** + parameters.index 6.3 + MenuItem 4.2                                                                           | **727.8 kB** (gzip 229.4) |
| `/parameters/$sku/$locationId` (ใหม่) | index 575.7 + LoginPanel 93.3 + **RHF 47.9** + **หน้าแก้ 20.1** + QueryBoundary 10.1 + DialogTitle 7.0 + อื่นๆ 5.3                                               | **759.4 kB** (gzip 240.9) |

- react-hook-form + `@hookform/resolvers` = 47.9 kB (gzip 16.8) โหลดเฉพาะ 2 หน้าที่มีฟอร์ม (chunk ชื่อ `zod` ข้อ 4.7) · หน้าอื่นไม่ได้รับผล
- หน้า proposals +2.0 kB (+0.2%) · rolldown แบ่ง chunk ใหม่เพราะมีหน้าใช้ชิ้น MUI ร่วมกันมากขึ้น (useTable 60.2 → 46.1 เพราะชิ้น MUI ย้ายออกไปเป็น chunk ของตัวเอง)
- วิธีวัด: build วัน 3 ใน `git worktree` + build วัน 4 ด้วย `--manifest` แล้วรวมไฟล์ตาม `imports` ของ route (ไม่รวม dynamic import ที่ยังไม่โหลด)

test: 176 → **209** (schema 18 · หน้าแก้ + หน้าเลือก 15) · `pnpm check` ผ่าน
