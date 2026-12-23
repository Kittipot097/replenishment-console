# สัปดาห์ 4 ติดตามงาน: test ที่ล้มแบบสุ่ม 2 เรื่อง (บันทึกไว้ทบทวน)

งานที่ค้างจากสัปดาห์ 4 (ไม่ได้อยู่ใน PLAN แต่ notes บอกว่ายังไม่รู้สาเหตุ):

- unit ล้ม 1 รอบบน CI แล้วไม่ล้มอีก ([วัน 5 ข้อ 4.3](week4-day5.md))
- e2e ค้างทั้งชุด 2 ช่วงแล้วหายไปเอง ([วัน 2 ข้อ 4.1](week4-day2.md))

> **สรุปสั้น:** ทั้งสองเรื่อง **ยังไม่รู้สาเหตุ** · ทำซ้ำไม่ได้ทั้งคู่ (unit 10 รอบ: 9 รอบปกติ + 1 รอบเครื่องโหลดเต็ม · e2e 8 รอบ 136 test) · สิ่งที่ได้วันนี้:
>
> - **ตัดสมมติฐานเดิมของ unit ทิ้ง:** "test รอเกิน 3 วินาทีเพราะเครื่อง CI ช้า" · ทำเครื่องให้ช้ากว่า CI 2.5 เท่าแล้วยังผ่าน และ test ที่ช้าที่สุดยังห่างจากเพดานมาก
> - **เจอช่องโหว่ที่ทำให้ไม่มีหลักฐาน:** reporter `github-actions` ของ Vitest ไม่สร้าง annotation ให้ error ที่ไม่มีตำแหน่งในโค้ดของเรา เช่น worker ตาย · CI จึงบอกแค่ "exit code 1" · แก้แล้ว: ท้าย log ขึ้นเป็น annotation เมื่อ unit ล้ม · **พิสูจน์บน GitHub แล้ว** ([run 51231186161](https://github.com/Kittipot097/replenishment-console/actions/runs/51231186161))
> - **e2e:** หลักฐานที่แนบเมื่อ test ล้มบอกได้แล้วว่า MSW เริ่มทำงานหรือยัง → แยกสองอาการของวัน 2 ได้ · ตัดสมมติฐาน 2 ข้อทิ้ง (Chrome อัปเดตตัวเอง, e2e รันซ้อนกัน)
>
> **สิ่งที่ควรจำที่สุด:** test ที่ล้มแบบสุ่มแล้วทำซ้ำไม่ได้ สิ่งแรกที่ต้องถามคือ "ครั้งหน้าที่มันเกิด เราจะเห็นอะไร" · ถ้าคำตอบคือ "exit code 1" ให้แก้ตรงนั้นก่อน ไม่ใช่เดาสาเหตุ

## เกณฑ์ผ่าน (ตั้งเองสำหรับงานนี้)

| เกณฑ์                                                          | สถานะ | หลักฐาน                                                                                                                 |
| ------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------- |
| unit ล้มด้วยสาเหตุใดก็ตาม → อ่านสาเหตุได้จาก annotation (ไม่ต้องล็อกอิน) | ✅    | [run 51231186161](https://github.com/Kittipot097/replenishment-console/actions/runs/51231186161) (branch ชั่วคราว ลบแล้ว) |
| step ยังล้มตาม `pnpm test` หลังต่อท่อเข้า `tee`                     | ✅    | run เดียวกัน: step `pnpm test … \| tee unit.log` = failure                                                               |
| e2e ค้าง → หลักฐานแยกได้ว่า MSW เริ่มแล้วหรือยัง                       | ✅    | ข้อ 3.4 (ทดลองทั้งสองแบบ)                                                                                                 |
| รู้สาเหตุของทั้งสองเรื่อง                                            | ❌    | ทำซ้ำไม่ได้ (ข้อ 3.1, 3.5)                                                                                                 |
| visual test บน CI รันจริง (ไม่ skipped) และผ่าน                   | ✅    | [run 51236974796](https://github.com/Kittipot097/replenishment-console/actions/runs/51236974796) "17 passed" (ข้อ 8)    |

ตรวจก่อน commit: `pnpm check` · `pnpm e2e` (ตัวเลขอยู่ข้อ 7)

## 1. อ่านตามลำดับนี้

| ลำดับ | ไฟล์                                                                   | สิ่งที่ควรสังเกต                                                    |
| ---- | --------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1    | [.github/workflows/ci.yml](../../.github/workflows/ci.yml) job `unit` | `shell: bash` (= `-eo pipefail`) · step ถัดไป `if: failure()`   |
| 2    | [scripts/ci-log-tail.mjs](../../scripts/ci-log-tail.mjs)              | เลือกส่วนไหนของ log · escape ข้อความหลายบรรทัดของ workflow command |
| 3    | [e2e/fixtures.ts](../../e2e/fixtures.ts) fixture `page`               | `mswStarted` มาจากข้อความใน console ของ MSW                     |

## 2. การตัดสินใจ

### 2.1 แก้ที่หลักฐาน ไม่แก้ที่ test

ไม่รู้ว่า test ไหนล้ม จึงไม่มี test ให้แก้ · การเพิ่ม timeout หรือ retry คือการเดา และถ้าเดาผิดจะซ่อนปัญหาจริง (repo นี้ไม่ใช้ retry ตั้งแต่วัน 2 ด้วยเหตุผลเดียวกัน) · สิ่งที่แน่ใจได้คือครั้งที่แล้วเราไม่เห็นอะไรเลย ซึ่งแก้ได้และพิสูจน์ได้

### 2.2 annotation ไม่ใช่ artifact

log ของ job และ artifact ต้องล็อกอิน GitHub ถึงจะเปิดได้ · annotation อ่านผ่าน API สาธารณะได้ และขึ้นในหน้า PR ทันที · ใส่เฉพาะส่วนที่บอกสาเหตุ (ส่วน "Unhandled Errors" / "Failed Tests" ของ Vitest + บรรทัดสรุป) ถ้าไม่มีส่วนนั้นใช้ 40 บรรทัดท้าย (ล้มที่ pnpm หรือที่อื่น) · ตัดที่ 6,000 ตัวอักษร

### 2.3 อ่าน "MSW เริ่มแล้ว" จาก console ไม่แก้โค้ดแอป

MSW พิมพ์ "[MSW] Mocking enabled." เมื่อ `worker.start()` จบ · fixture ฟัง console อยู่แล้ว (consoleGuard) · ไม่ต้องใส่โค้ดเพื่อ test ใน `main.tsx`

## 3. ผลการทดลอง

### 3.1 unit: ทำให้เครื่องช้าแล้วล้มไหม

รัน `yes` 10 ตัว (CPU 10 core เต็ม) แล้วรัน Vitest แบบ 2 worker:

| ทดลอง                                | ผล                    | เวลา                                  |
| ------------------------------------ | --------------------- | ------------------------------------- |
| เครื่องโหลดเต็ม · 2 worker              | 458 ผ่าน               | 328 วินาที                              |
| ปกติ · 2 worker · 9 รอบ (ไม่นับรอบ 5 ¹) | 458 ผ่านทุกรอบ          | 64–202 วินาที (รอบ 7–8 รันพร้อม e2e loop) |
| CI ที่ผ่าน (3 run)                      | –                     | 127, 128, 134 วินาที                    |
| CI ที่ล้ม (run 50752093455)             | exit 1 · ไม่มีรายละเอียด | 91 วินาที                               |

¹ รอบ 5 ล้มเพราะผมลบไฟล์ test ทดลอง (ข้อ 3.3) ระหว่างที่รอบนั้นรันอยู่ ("Cannot find module") · test ทั้ง 458 ตัวในรอบนั้นผ่าน · ไม่นับ

ช้ากว่า CI 2.5 เท่าแล้วยังผ่าน · test ที่ช้าที่สุดตอนเครื่องโหลดเต็ม 5.5 วินาที (เพดาน `testTimeout` 20 วินาที) · สมมติฐานเดิม "เครื่องช้าจน `findBy` เกิน 3 วินาที" อ่อนลงมาก (ยังตัดทิ้งไม่ได้ 100% เพราะวัดได้แค่เวลาของทั้ง test ไม่ใช่ของ `waitFor` แต่ละครั้ง)

หน่วยความจำ: process ของ Vitest ใหญ่สุด 691 MB (เครื่องของ GitHub 16 GB) · ไม่น่าใช่หน่วยความจำเต็ม

### 3.2 reporter ไม่รายงานอะไรบ้าง

อ่านโค้ดของ `GithubActionsReporter` (Vitest 5.1.2): error ทุกตัวต้องมีตำแหน่งในไฟล์ (`result.nearest`) ไม่มี = `continue` (ข้ามไปเงียบๆ) · error ที่เกิดใน node_modules หรือ worker ตายจึงไม่มี annotation

### 3.3 ทำให้ worker ตายจริง

test ชั่วคราวที่ `process.kill(process.pid, 'SIGKILL')`:

| ที่ไหน                           | exit | annotation จาก reporter                                                                                                   | ไฟล์อื่นรันต่อไหม                   |
| ------------------------------ | ---- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| ในเครื่อง (2 ไฟล์ + ตัวนี้)          | 1    | 0                                                                                                                         | ต่อ (2 passed (3))              |
| ในเครื่อง (ทั้งชุด)                 | 1    | –                                                                                                                         | ต่อ (45 passed (46) · 132 วินาที) |
| GitHub หลังแก้ (run 51231186161) | 1    | 1 ของ reporter ไม่มี · **ของ `ci-log-tail.mjs` 1** ("Worker exited unexpectedly with signal SIGKILL … zz-ci-crash.test.ts") | ต่อ (45 passed (46))            |

ตรงกับที่เห็นใน run ที่ล้มทุกอย่าง (exit 1 ไม่มีรายละเอียด) · **แต่ไม่ได้พิสูจน์ว่าครั้งนั้นคือ worker ตาย** · test ที่ล้มธรรมดาก่อนวัน 5 ก็ให้ผลเดียวกัน เพราะตอนนั้นยังไม่มี reporter `github-actions`

worker ตายแล้วไฟล์อื่นยังรันต่อ → เวลา 91 วินาทีที่สั้นกว่าปกติ **ไม่ใช่** หลักฐานว่า run หยุดกลางทาง · น่าจะเป็นความต่างของเครื่อง runner

### 3.4 e2e: หลักฐานแยกสองอาการได้จริงไหม

test ชั่วคราวที่ตั้งใจให้ล้ม 2 แบบ แล้วเปิด `service-worker.json` ที่แนบมา:

| แบบ                                                    | `mswStarted` | `controller` |
| ------------------------------------------------------ | ------------ | ------------ |
| แอปขึ้นแล้ว แต่หาข้อความที่ไม่มี                                | `true`       | `activated`  |
| `navigator.serviceWorker.register` ไม่จบ (worker ไม่เริ่ม) | `false`      | `null`       |

ลองแบบแรกด้วย `page.route('**/mockServiceWorker.js')` ให้ค้าง → test **ผ่าน** · Playwright ไม่ดักการโหลดสคริปต์ของ service worker จึงต้องเปลี่ยนไปแทน `register` ใน init script

### 3.5 e2e: ทำซ้ำได้ไหม · ย้อนดูช่วงที่ค้าง

`pnpm e2e` 8 รอบติด: **136 test ผ่านหมด** (23–59 วินาทีต่อรอบ · รอบ 7–8 รันพร้อม unit loop)

ย้อนดู transcript ของวัน 2 (2026-12-21 UTC):

| ช่วง           | เกิดอะไร                                                      |
| ------------- | ------------------------------------------------------------ |
| 01:33 – 01:35 | flow 3 ตัวค้าง 2 รอบติด (login ได้ 200 · request ถัดไปไม่มีคำตอบ)   |
| 01:36         | test debug ผ่าน แล้วผ่านทุกรอบหลังจากนั้น · ไม่ได้แก้โค้ดของแอประหว่างนั้น |
| 01:47 – 01:49 | a11y ค้าง 5 จาก 12 (รวมหน้า login ที่ไม่ต้องรออะไร = แอปไม่ render) |

**ตัดทิ้งเพิ่ม:**

- Chrome อัปเดตตัวเองระหว่างนั้น: รุ่นที่ติดตั้งในเครื่องลงวันที่ 16, 18, 22 ธ.ค. · ไม่มีวันที่ 21
- e2e สองชุดรันซ้อนกัน: ตอนตรวจครั้งแรกผมเข้าใจว่ามีคำสั่ง e2e ถูกย้ายไปรันเบื้องหลัง · จริงๆ คือคำว่า "background color" ในผลของ axe · พอร์ต 4180 ว่างก่อนรอบที่ค้าง

**โค้ดที่ทำให้ "ค้าง" แทน "error":** ทั้งสองฝั่งของ MSW รอโดยไม่มี timeout

- service worker: `sendToClient()` ส่ง request ให้หน้าเว็บแล้วรอคำตอบไม่มีกำหนด → หน้าเว็บไม่ตอบ = request ค้าง (status −1 ใน trace) · ตรงกับช่วงแรก
- หน้าเว็บ: `enable()` รอ worker เป็น `activated` และรอข้อความ `MOCKING_ENABLED` ไม่มีกำหนด · `main.tsx` render หลัง `worker.start()` จบ → แอปไม่ขึ้นเลย · ตรงกับช่วงที่สอง

## 4. เรื่องที่ไม่คาดคิด

### 4.1 commit ผ่านทั้งที่ lint ล้ม

`pnpm lint 2>&1 | tail -3 && git commit` · exit ของท่อคือของ `tail` (0) → commit เกิดขึ้นทั้งที่ oxlint ล้ม (`no-control-regex` ที่ regex ตัดสีของ terminal) · ปัญหาเดียวกับที่ใส่ `pipefail` ใน CI วันนี้ · แก้: `set -o pipefail` ก่อนสั่ง · เปลี่ยน regex เป็น `stripVTControlCharacters` ของ Node · amend ก่อน push

### 4.2 การทดลองของผมทำให้ loop ล้ม

ลบไฟล์ test ทดลองระหว่างที่ unit loop รอบ 5 กำลังรัน → "Cannot find module" · ถ้าไม่เปิด log ดูจะนับเป็น "ล้มแบบสุ่ม" ได้ · หลังจากนั้นไม่สลับ branch ในเครื่องระหว่างที่ loop รันอยู่

## 5. คำถามทบทวนตัวเอง

<details>
<summary>1. ทำไมไม่เพิ่ม timeout หรือเปิด retry ให้ unit แล้วจบ</summary>

ไม่รู้ว่าล้มเพราะอะไร · ถ้าเป็นเรื่องเวลา retry ซ่อนไว้ · ถ้าไม่ใช่ (worker ตาย, error ที่ไม่มีใครจับ) retry ไม่ช่วยและทำให้เห็นยากขึ้น · แก้ให้ครั้งหน้ามีหลักฐานก่อน

</details>

<details>
<summary>2. `cmd | tee log` ใน GitHub Actions ทำไมต้องระบุ `shell: bash`</summary>

ไม่ระบุ shell = `bash -e {0}` ไม่มี pipefail · exit ของท่อเป็นของ `tee` (0 เสมอ) → step เขียวทั้งที่ test ล้ม · `shell: bash` = `bash --noprofile --norc -eo pipefail {0}` · พิสูจน์แล้วบน GitHub ว่า step ล้มตาม `pnpm test`

</details>

<details>
<summary>3. เวลา 91 วินาทีที่สั้นกว่าปกติบอกอะไร</summary>

ไม่บอกอะไร · ทดลองแล้วว่า worker ตายแล้ว Vitest ยังรันไฟล์อื่นจนครบ · ตัวเลขที่ดูเหมือนเป็นเบาะแสต้องลองทำให้เกิดก่อนใช้เป็นหลักฐาน

</details>

<details>
<summary>4. ถ้า e2e ค้างอีก ดูอะไรก่อน</summary>

`service-worker.json` ของ test ที่ล้ม: `mswStarted: false` = แอปรอ worker อยู่ (ดูสถานะ `installing` / `waiting`) · `true` แต่ `pending` มี URL ของ `/api/` = worker ส่งต่อแล้วหน้าเว็บไม่ตอบ · แล้วเปิด trace ดู console ของหน้าในช่วงนั้น

</details>

## 6. ฝึกเองต่อ

1. **ดู annotation จริง:** เปิด [run 51231186161](https://github.com/Kittipot097/replenishment-console/actions/runs/51231186161) → job `unit` · เทียบ annotation สองอัน ("exit code 1" กับ "ท้าย log") ว่าอันไหนบอกได้ว่าเกิดอะไร
2. **ทำให้ test ล้มแบบธรรมดา:** แก้ค่าที่ test คาดไว้ใน test ตัวไหนก็ได้ → `pnpm test 2>&1 | tee /tmp/u.log; node scripts/ci-log-tail.mjs /tmp/u.log unit` · ดูว่าสคริปต์เลือกส่วน "Failed Tests" · คืนค่า
3. **pipefail:** `bash -c 'false | tee /dev/null'; echo $?` แล้ว `bash -o pipefail -c 'false | tee /dev/null'; echo $?` · เขียน LESSONS ช่อง ⬜ หลังข้อนี้

## 7. ตัวเลข

ไม่ได้แก้โค้ดในแอป (`git diff week4/day6-wrapup -- src` ว่าง) · ขนาด bundle เท่ากับวัน 6 ทุกหน้า:

| หน้า        | gzip      | เกณฑ์   |
| ---------- | --------- | ------ |
| entry      | 172.12 kB | 173 kB |
| proposals  | 265.86 kB | 267 kB |
| exceptions | 242.88 kB | 244 kB |
| parameters | 245.08 kB | 246 kB |
| dashboard  | 337.74 kB | 339 kB |

ตรวจก่อน commit: `pnpm check` ผ่าน (lint, format, typecheck, 458 test, build, size) · `pnpm e2e` 17 passed

## 8. ภาพต้นแบบของ visual test บน Linux (A1 · 2026-12-23)

ค้างจากวัน 5: CI ข้าม visual test (ไม่มีภาพของ Linux) · เดิมต้องให้เจ้าของ repo กด workflow บน GitHub

> **ผล:** CI รัน visual test จริงแล้ว ([run 51236974796](https://github.com/Kittipot097/replenishment-console/actions/runs/51236974796): "17 passed" · ก่อนหน้า "1 skipped · 16 passed") · แต่ไม่ได้ผ่านในรอบแรก (ข้อ 8.2)

### 8.1 สร้างภาพใน Docker

image `mcr.microsoft.com/playwright:v1.66.1-noble` (linux/amd64 · ตรงกับเวอร์ชันของ `@playwright/test`) · คำสั่งเดียวกับ workflow: `CI=1 VISUAL_BASELINE=1 playwright test e2e/visual.e2e.ts --update-snapshots=all` · ติดตั้ง dependency ใหม่ใน container (`node_modules` ของ macOS ใช้ใน Linux ไม่ได้: rolldown, oxlint เป็น binary ของแต่ละระบบ)

เปิดดูภาพเทียบกับของ macOS: ตัวเลข การ์ด กราฟแท่ง เส้นกราฟตรงกัน · ต่างที่ font (ไทยเป็น Loma · ตัวหนาบางจุดไม่หนา เพราะ font ที่มีไม่มีน้ำหนักนั้น) และป้ายวันที่บนแกน x (ตัวอักษรกว้างต่างกัน Recharts จึงเลือกป้ายต่างกัน) · รันเทียบกับภาพนี้ใน container 3 รอบ ผ่านทุกรอบ

### 8.2 รอบแรกบน GitHub ล้ม: font ของเครื่อง GitHub ไม่เหมือนใน image

[run 51235680189](https://github.com/Kittipot097/replenishment-console/actions/runs/51235680189): **22,128 pixel ต่างกัน** (2% ของภาพ) · job `e2e` เดิมรันบน `ubuntu-latest` + `playwright install --with-deps` ซึ่งได้ชุด font ต่างจาก image

ใน image: แอปใช้ `system-ui` → ไม่มี → `sans-serif` = WenQuanYi Zen Hei · ภาษาไทย = Loma (`fc-match`) · บนเครื่องของ GitHub เลือก font ตัวไหน **ไม่ได้ตรวจ** (ต้องรันคำสั่งในเครื่องนั้น) · รู้จากผลเท่านั้นว่าภาพต่างกัน

| ทาง                                    | ผล                                                                 |
| -------------------------------------- | ------------------------------------------------------------------ |
| **job `e2e` รันใน image เดียวกัน (เลือก)** | ภาพที่สร้างในเครื่องใช้กับ CI ได้ · ใครมี Docker ก็สร้างได้ ไม่ต้อง login GitHub |
| ใส่ web font ในแอป                      | ไม่ขึ้นกับเครื่อง แต่ bundle ใหญ่ขึ้น (entry เหลือที่ว่างจากเกณฑ์ 0.88 kB)        |
| ให้เจ้าของ repo กด workflow บน GitHub    | ได้ภาพที่ตรงกับเครื่อง GitHub แต่ภาพนั้นสร้างในเครื่องไม่ได้ และต้องใช้บัญชี         |

### 8.3 หลังเปลี่ยน

- `ci.yml` job `e2e` และ `visual-baseline.yml`: `container: mcr.microsoft.com/playwright:v1.66.1-noble` (`--ipc=host`) · ไม่ต้อง `playwright install` แล้ว
- เวลาของ job `e2e`: 77 → 87 วินาที (ติดตั้ง chromium 19 วินาที → ดึงและเปิด container 22 วินาที · `pnpm e2e` 46 → 44 วินาที)
- `pnpm e2e:baseline:linux`: สร้างภาพในเครื่อง · `-v /work/node_modules` กัน `node_modules` ของ macOS (ตรวจแล้ว: ไฟล์ใน `node_modules` ของเครื่องไม่ถูกแก้ · Vite ในเครื่องยังใช้ได้) · **ภาพที่ได้ตรงกับที่ commit ทุก byte** (md5 เดียวกัน)
- ต้องเปลี่ยน tag ของ image พร้อมกัน 3 ที่เมื่ออัปเดต Playwright: `ci.yml`, `visual-baseline.yml`, script ใน `package.json` (README หัวข้อ CI/CD)

### 8.4 สิ่งที่ควรจำ

ภาพต้นแบบที่ "ดูถูกต้อง" ยังไม่พอ ต้องสร้างในเครื่องแบบเดียวกับที่ใช้เทียบ · รอบนี้รู้ล่วงหน้าว่า font อาจต่าง จึง push เพื่อดูผลบน GitHub ก่อนแก้เอกสาร และไม่รายงานว่าเสร็จจนกว่า CI จะบอกว่า "17 passed"
