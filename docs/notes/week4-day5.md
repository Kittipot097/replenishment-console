# สัปดาห์ 4 วัน 5: CI/CD (บันทึกไว้ทบทวน)

งานตาม PLAN: แยก job: lint → typecheck → unit → e2e → size-limit · preview deploy ทุก PR · มี badge ใน README

> **สรุปสั้น:** [ci.yml](../../.github/workflows/ci.yml) แยกเป็น 6 job รันทุก push (ทุก branch) และทุก PR · **รอบล่าสุดบน GitHub เขียวทุก job** (run 50752669016, commit `4337347`) · preview บน Netlify พร้อมแล้ว รอเจ้าของ repo ใส่ secrets
>
> เจอระหว่างทาง:
>
> - **CI ติดตั้งไม่ผ่านตั้งแต่ branch วัน 4** (pnpm 12 ล้มที่ build script ของ esbuild ที่ยังไม่มีใครตัดสินใจ) · ไม่มีใครรู้ เพราะ CI เดิมรันเฉพาะ PR และ main · แก้แล้ว (ข้อ 4.1)
> - **e2e ของ Storybook ล้มเฉพาะบน CI:** axe ของ addon ชนกับ axe ของ test (ข้อ 4.2)
> - **unit ล้ม 1 รอบบน CI แล้วไม่ล้มอีก** · ยังไม่รู้สาเหตุ (ข้อ 4.3 · ติดตามต่อใน [week4-followup.md](week4-followup.md))
>
> **สิ่งที่ควรจำที่สุด:** CI ที่ไม่รัน = CI ที่ไม่รู้ว่าพัง · ทุก branch ต้องได้ผลตั้งแต่ push ไม่ต้องรอใครเปิด PR

## เกณฑ์ผ่านของสัปดาห์ 4 (สถานะหลังวันนี้)

| เกณฑ์                                                | สถานะ      | หลักฐาน                                                                |
| --------------------------------------------------- | ---------- | --------------------------------------------------------------------- |
| CI เขียวทุกขั้น และมี test ที่ล้มจริงเมื่อลบ rollback logic ทิ้ง | ✅         | run 50752669016 เขียว 5 job (preview ข้ามเพราะไม่ใช่ PR) · rollback: วัน 1 |
| Storybook แสดง component หลักครบ 4 สถานะ             | ✅         | วัน 4                                                                  |
| อธิบาย bug ทั้ง 3 จุดได้ว่าใช้เครื่องมืออะไรหาเจอ             | ⬜ (ของคุณ) | แล็บ [docs/debugging/](../debugging/README.md)                         |

เกณฑ์ค้างของสัปดาห์ 3 "CI ล้มจริงเมื่อ bundle เกินเกณฑ์" ทำบน GitHub ได้แล้ว (CI รันทุก branch) · ต้อง push branch ที่ตั้งใจให้เกิน · รอเจ้าของ repo ตกลงก่อน (ข้อ 6 แบบฝึกข้อ 1)

> **อัปเดต 2026-12-23:** ทำแล้ว · ผมไม่ควรเลื่อนข้อนี้ไปรอคุณตกลง เพราะเป็นงานใน PLAN ที่ไม่ต้องใช้บัญชีหรือการตัดสินใจของคุณ · [run 51221269952](https://github.com/Kittipot097/replenishment-console/actions/runs/51221269952) ล้มเฉพาะ `build + size-limit` ([notes สัปดาห์ 4 วัน 6 ข้อ 8.4](week4-day6.md))

## 1. อ่านตามลำดับนี้

| ลำดับ | ไฟล์                                                                                                                          | สิ่งที่ควรสังเกต                                                                         |
| ---- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 1    | [ci.yml](../../.github/workflows/ci.yml) (ภาพบนสุด)                                                                           | `needs` · ทำไม size อยู่ job เดียวกับ build · `concurrency` · preview ข้ามเมื่อไม่มี secrets |
| 2    | [.github/actions/setup](../../.github/actions/setup/action.yml)                                                              | ขั้นตอนที่ทุก job ทำซ้ำอยู่ที่เดียว                                                            |
| 3    | [pnpm-workspace.yaml](../../pnpm-workspace.yaml)                                                                             | `strictDepBuilds: false` และเหตุผล                                                   |
| 4    | [visual-baseline.yml](../../.github/workflows/visual-baseline.yml) + `test.skip` ใน [visual.e2e.ts](../../e2e/visual.e2e.ts) | ทำไมไม่ใช้ `--update-snapshots=missing` ใน CI                                         |
| 5    | README หัวข้อ CI/CD                                                                                                            | ขั้นตอนเปิด preview ที่เจ้าของ repo ต้องทำเอง                                              |

## 2. การตัดสินใจที่ควรเข้าใจ

### 2.1 แยก job และลำดับ

PLAN เขียน lint → typecheck → unit → e2e → size-limit · ทำเป็นกราฟแทนเส้นตรง:

- lint กับ typecheck ไม่พึ่งกัน → รันขนาน (ใช้ ~20 วินาทีทั้งคู่)
- unit กับ build + size ไม่พึ่งกัน → รันขนานหลังด่านแรกผ่าน
- e2e แพงที่สุด (build แอป + Storybook + เบราว์เซอร์) → รอ unit ผ่านก่อน
- size-limit อยู่ job เดียวกับ build: อ่าน `dist/.vite/manifest.json` · แยก job ต้องส่ง dist ข้าม job (artifact) เปลืองเวลาโดยไม่ได้อะไร

แยก job ได้อะไร: ล้มแล้วเห็นจากชื่อ job ว่าด่านไหน · job ที่ไม่ล้มยังรันต่อให้ (เดิมทุกขั้นอยู่ job เดียว lint ล้ม = ไม่รู้ผลของ test เลย ซึ่งเคยเกิดจริงสัปดาห์ 1)

### 2.2 รันทุก branch ไม่ใช่แค่ PR

เดิม `on: pull_request` + push เข้า main · branch ของแต่ละวันไม่เคยได้ผล CI เพราะยังไม่มี PR → ข้อ 4.1 หลุดมาหนึ่งวันเต็ม · ราคา: push ใน branch ที่มี PR รัน 2 รอบ (push + pull_request) · repo เป็น public นาที CI ฟรี · `concurrency` ยกเลิกรอบเก่าของ ref เดียวกันเมื่อ push ใหม่

### 2.3 `strictDepBuilds: false`

pnpm 12 ล้มทั้งการติดตั้งถ้ามีแพ็กเกจที่มี build script แต่ยังไม่มีใครตัดสินใจ · esbuild (มากับ Storybook) มี postinstall · สองทาง:

| ทาง                             | ผล                                                           | ใครตัดสิน     |
| ------------------------------- | ------------------------------------------------------------ | ----------- |
| `pnpm approve-builds` → อนุญาต   | script รันตอนติดตั้งทุกเครื่องรวม CI                                | เจ้าของ repo |
| `strictDepBuilds: false` (เลือก) | script ไม่รัน และไม่ล้ม · เหมือนเครื่อง dev ตอนนี้ · ไม่ได้อนุญาตอะไรเพิ่ม | –           |

ตรวจแล้วว่า esbuild ใช้งานได้โดยไม่รัน script (binary ของเครื่องมาเป็น optional dependency) · pnpm ยังแสดงรายการที่รออนุมัติทุกครั้ง ไม่ได้ซ่อน

### 2.4 preview บน Netlify เมื่อมี secrets เท่านั้น

- ไม่มี secrets → step แรกพิมพ์ notice ว่าทำไมข้าม แล้ว step ที่เหลือข้าม · CI ยังเขียว (repo ที่ยังไม่ตั้งค่าหรือ PR จาก fork ไม่ควรแดง)
- build ด้วย `VITE_ENABLE_MOCKS=true` (ไม่มี backend จริง · mock อยู่ใน service worker) · Storybook ที่ `/storybook/`
- `_redirects` (`/* /index.html 200`): Netlify ใช้เฉพาะเมื่อไม่มีไฟล์จริง → `/proposals` ได้ index.html แต่ `mockServiceWorker.js` ไม่ถูกแตะ
- ความเห็นใน PR: แก้อันเดิม (หาด้วย marker) ไม่เพิ่มใหม่ทุก push
- **ยังไม่ได้ทดสอบจริง** (ไม่มี secrets) · ส่วนที่ทดสอบแล้วคือ "ไม่มี secrets → ข้าม"

### 2.5 visual test บน CI: ข้ามอย่างเปิดเผย ไม่ใช่ผ่านหลอกๆ

ภาพต้นแบบมีของ macOS เท่านั้น · บน Linux ทางเลือก:

- `--update-snapshots=missing`: test "ผ่าน" ทุกรอบด้วยการเขียนภาพใหม่ = ไม่ได้เทียบอะไร (เขียวหลอก)
- **`test.skip` เมื่อไม่มีภาพของระบบนั้น (เลือก)**: เห็นใน report ว่า skipped พร้อมเหตุผล · ในเครื่องยังล้มถ้าไม่มีภาพ
- workflow "visual baseline (linux)" กดรันเอง → artifact → คนดูภาพแล้ว commit · ภาพต้นแบบคือ "สิ่งที่ถูก" ต้องมีคนดูก่อนรับ

ตรวจแล้วว่าเงื่อนไข skip ได้ path ที่ถูก (`dashboard-chromium-darwin.png` ในเครื่อง → `-linux.png` บน CI)

## 3. ผลบน GitHub (อ่านผ่าน API สาธารณะ ไม่ใช้ token)

| run         | commit    | lint   | typecheck | unit    | build + size | e2e    | หมายเหตุ                                                                  |
| ----------- | --------- | ------ | --------- | ------- | ------------ | ------ | ------------------------------------------------------------------------ |
| 50750843736 | `fbb14e4` | ✅ 20s | ✅ 20s    | ✅ 147s | ✅ 17s       | ❌ 80s | storybook e2e: "Axe is already running" (ข้อ 4.2) · ผ่าน 15 ข้าม 1 (visual) |
| 50752093455 | `fa1fada` | ✅     | ✅        | ❌      | ✅           | –      | ข้อ 4.3                                                                   |
| 50752669016 | `4337347` | ✅     | ✅        | ✅      | ✅           | ✅     | เขียวทั้งหมด                                                                |

ก่อนวันนี้ ถ้า branch วัน 4 ได้รัน CI: **ล้มตั้งแต่ติดตั้ง** (ทดลองใน worktree แบบเดียวกับ CI: `ERR_PNPM_IGNORED_BUILDS`)

## 4. เรื่องที่ไม่คาดคิด

### 4.1 CI ติดตั้งไม่ผ่านมาตั้งแต่วัน 4 โดยไม่มีใครรู้

วัน 4 ติดตั้ง Storybook · pnpm พิมพ์ error เรื่อง esbuild แต่แพ็กเกจติดตั้งครบและทุกอย่างในเครื่องใช้ได้ จึงไปต่อ · ก่อนแก้ CI วันนี้ลอง `CI=true pnpm install --frozen-lockfile` ใน worktree เปล่า → **exit 1** · ในเครื่องผ่านเพราะ `node_modules` มีอยู่แล้ว · บนเครื่อง CI ที่เริ่มจากศูนย์จะล้มทุก job

ไม่มีใครเห็นเพราะ CI ไม่ได้รันกับ branch (ข้อ 2.2) · ถ้า merge branch วัน 4 เข้า main ตรงๆ main จะแดงทันที (เขียนไว้ใน LESSONS)

### 4.2 axe สองตัวชนกันเฉพาะบน CI

addon a11y ของ Storybook สั่ง axe ตรวจเองทุกครั้งที่เปิด story · test ก็สั่ง axe · ในเครื่องเร็ว addon ตรวจเสร็จก่อน · บน CI ช้ากว่า → "Axe is already running" · ทดลองในเครื่อง: ใส่ `globals=a11y.manual:!true` ใน URL แล้ว addon ไม่โหลด axe เลย (request ไปที่ไฟล์ axe: 1 → 0) · ใน Storybook ยังตรวจอัตโนมัติเหมือนเดิม

### 4.3 unit ล้มหนึ่งรอบบน CI (ยังไม่รู้สาเหตุ)

run ที่สอง unit ล้ม · commit นั้นแก้แค่ไฟล์ e2e · annotation บอกแค่ "exit code 1" และ log ของ job ต้องใช้ token ถึงจะอ่านได้ · ในเครื่องรันแบบจำกัด 2 worker (ใกล้เครื่องของ GitHub) 3 รอบ ผ่านทั้ง 458 ตัว (68–128 วินาที) · run ถัดไปบน CI ผ่าน

สมมติฐาน: test ที่รอได้นานสุด 3 วินาทีหมดเวลาเมื่อเครื่อง CI ช้า (unit บน CI 147 วินาที ช้ากว่าในเครื่องราว 5 เท่า) · **ยังไม่ได้ยืนยัน** · เพิ่ม `--reporter=github-actions` ให้ test ที่ล้มขึ้นเป็น annotation · ครั้งหน้าที่เกิดจะรู้ว่าตัวไหน (แบบฝึกข้อ 3)

> **อัปเดต 2026-12-23 ([week4-followup.md](week4-followup.md)):** ยังไม่รู้สาเหตุ · ทำเครื่องให้ช้ากว่า CI 2.5 เท่าแล้วยังผ่าน → สมมติฐานข้างบนอ่อนลง · และ reporter `github-actions` ที่เพิ่มไว้ **ไม่พอ**: ไม่สร้าง annotation ให้ error ที่ไม่มีตำแหน่งในโค้ดของเรา (เช่น worker ตาย) · CI ใส่ท้าย log เป็น annotation แล้ว พิสูจน์บน GitHub ([run 51231186161](https://github.com/Kittipot097/replenishment-console/actions/runs/51231186161))

### 4.4 Claude เรียก API ของ GitHub จนเกินโควต้า

ตรวจผล CI ด้วย API สาธารณะ (60 ครั้งต่อชั่วโมงต่อ IP เมื่อไม่ใช้ token) · เช็กทุก 30 วินาทีทั้งที่ CI ใช้ราว 5 นาที และลูปสุดท้ายไม่หยุดเมื่อ API ตอบ error → หมดโควต้าไปราว 40 นาที · ไม่กระทบบัญชีหรือ CI แต่การเรียก API แบบไม่ใช้ token จากเครื่องนี้ใช้ไม่ได้ช่วงนั้น · หลังจากนั้นเช็กครั้งเดียวต่อรอบหลังเวลาที่ CI น่าจะจบ และหยุดเมื่อได้ error

## 5. ทบทวนตัวเอง

<details>
<summary>1. ทำไม size-limit ไม่แยกเป็น job ของตัวเองตามลำดับใน PLAN</summary>

size-limit อ่านผลของ build (manifest) · แยก job ต้อง build ซ้ำหรือส่ง dist ข้าม job ผ่าน artifact · ได้แค่ "ชื่อ job แยก" แลกกับเวลา · ชื่อ job "build + size-limit" บอกได้อยู่แล้ว และ step ที่ล้มบอกว่า build หรือ size

</details>

<details>
<summary>2. preview ไม่มี secrets ทำไมไม่ให้ CI แดง</summary>

repo ที่ยังไม่ได้ตั้งค่า หรือ PR จาก fork (ไม่ได้ secrets) ไม่ได้ทำอะไรผิด · แดงแปลว่าโค้ดมีปัญหา · ข้ามพร้อม notice บอกเหตุผล คนเห็นว่าต้องทำอะไร

</details>

<details>
<summary>3. ทำไม CI ต้องติดตั้งด้วย `--frozen-lockfile` และทำไมในเครื่องไม่เห็นปัญหาของ esbuild</summary>

frozen = ติดตั้งตาม lockfile เป๊ะ ห้ามแก้ lockfile · ได้ dependency ชุดเดียวกับที่ test ในเครื่อง · ในเครื่อง `node_modules` มีอยู่แล้วจากการติดตั้งครั้งก่อน · error ของ pnpm ตอน `add` ไม่ได้ทำให้อะไรหาย · เครื่อง CI เริ่มจากศูนย์ทุกรอบ จึงเจอ error ตั้งแต่ขั้นแรก · ทดลองแบบ CI ได้ด้วย worktree เปล่า + `CI=true`

</details>

<details>
<summary>4. test ล้มบน CI ครั้งเดียวแล้วผ่าน ควรทำอย่างไร</summary>

ไม่ใส่ retry ปิด · ไม่สรุปว่า "สุ่ม ไม่เป็นไร" · ทำให้ครั้งหน้ามีหลักฐาน (reporter ที่บอกชื่อ test, artifact) · ลองจำลองสภาพของ CI ในเครื่อง (worker น้อย, เครื่องช้า) · จดไว้ว่ายังไม่รู้

</details>

## 6. ฝึกเองต่อ

1. **CI ล้มเมื่อ bundle เกิน (เกณฑ์สัปดาห์ 3):** สร้าง branch ใหม่ · ใน `src/lib/withDefault.ts` เปลี่ยน `import * as z from 'zod/mini'` เป็น `from 'zod'` (zod ตัวเต็มกลับเข้า entry) · push · ดูแท็บ Actions: job "build + size-limit" ควรแดงที่ step `pnpm size` · ลบ branch นั้น · เขียน LESSONS ช่อง ⬜ หลังข้อนี้
2. **เปิด preview:** ทำตาม README หัวข้อ CI/CD (Netlify + secrets) · เปิด PR ของ branch ไหนก็ได้ · ดูความเห็นที่มีลิงก์ · push อีกครั้งแล้วดูว่าความเห็นถูกแก้ ไม่ใช่เพิ่ม
3. **unit ที่ล้มครั้งเดียว:** ถ้าเกิดอีก เปิด annotation ใน PR ดูชื่อ test · เทียบกับสมมติฐานในข้อ 4.3
4. **ภาพต้นแบบ Linux:** สร้างแล้ว 2026-12-23 ([week4-followup.md](week4-followup.md) ข้อ 8) · ฝึกต่อได้: เปิด `e2e/__screenshots__/visual.e2e.ts/` เทียบภาพ linux กับ darwin (font ภาษาไทยต่างกันแค่ไหน · ทำไมป้ายวันที่บนแกนไม่ตรงกัน)

## 7. ตัวเลข bundle

ไม่เปลี่ยน (แก้แค่ CI และ test) · ที่ว่างที่เหลือ: `/dashboard` 1.26 kB, `/proposals` 1.14 kB, entry 0.88 kB · ยังไม่ขยับเกณฑ์: เกณฑ์มีไว้ให้ล้มเมื่อโตโดยไม่ตั้งใจ ถ้าวัน 6 หรือหลังจากนั้นโตด้วยเหตุผล ค่อยแก้พร้อมเหตุผลใน PR นั้น
