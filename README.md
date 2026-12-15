# Replenishment Console (practice)

[![CI](https://github.com/Kittipot097/replenishment-console/actions/workflows/ci.yml/badge.svg)](https://github.com/Kittipot097/replenishment-console/actions/workflows/ci.yml)

repo สำหรับฝึก frontend สาย **data-heavy React + TypeScript** โดยทำหน้าจอจัดการการเติมสต๊อก (supply chain replenishment) ที่ทีมฝ่ายปฏิบัติการใช้จริง ได้แก่ ตั้งค่าพารามิเตอร์ ตรวจและอนุมัติใบเสนอสั่งของ ดูรายการผิดปกติ และดู dashboard

เป้าหมายมี 2 ข้อ

1. เติมความรู้ที่งาน Senior Frontend สาย supply chain ต้องใช้ แต่ยังไม่เคยทำจริง ได้แก่ server state, ตารางข้อมูลใหญ่, virtualization, performance, RBAC และกราฟ
2. ได้ผลงานที่เปิดให้คนอื่นดูได้ มีทั้ง test, CI และตัวเลขที่วัดผลได้จริง

## Stack

| เรื่อง         | ใช้                                                   |
| ------------ | ---------------------------------------------------- |
| พื้นฐาน        | React 19, TypeScript (strict), Vite, pnpm            |
| Server state | TanStack Query                                       |
| Client state | Zustand (เขียนตัวเดียวกันด้วย Redux Toolkit อีกรอบเพื่อเทียบ) |
| ตาราง        | TanStack Table + TanStack Virtual                    |
| ฟอร์ม         | React Hook Form + Zod                                |
| UI           | MUI (เลือกแล้ว ดูหัวข้อ Decisions)                        |
| กราฟ         | Recharts (ลอง ECharts เทียบภายหลัง)                    |
| Mock API     | MSW (Mock Service Worker)                            |
| Routing      | TanStack Router (เลือกแล้ว ดูหัวข้อ Decisions)            |
| Test         | Vitest + Testing Library + MSW, Playwright + axe     |
| คุณภาพ        | oxlint, Prettier, size-limit, Storybook              |
| CI/CD        | GitHub Actions + preview deploy (Vercel / Netlify)   |

## เอกสาร

| ไฟล์                                      | เนื้อหา                                                         |
| ---------------------------------------- | ------------------------------------------------------------- |
| [docs/START-HERE.md](docs/START-HERE.md) | **อ่านก่อน:** วิธีรัน, ของที่มีแล้ว, สิ่งที่เปลี่ยนในปี 2026, งานสัปดาห์ 1 วัน 1 |
| [docs/PLAN.md](docs/PLAN.md)             | แผน 4 สัปดาห์ แบ่งงานรายวัน พร้อมเกณฑ์ว่าผ่านเมื่อไร                    |
| [docs/DOMAIN.md](docs/DOMAIN.md)         | ข้อมูลและกฎธุรกิจของงานเติมสต๊อก ใช้สร้าง mock data                   |
| [docs/API.md](docs/API.md)               | สัญญา API ปลอม (MSW) ที่ฝั่ง frontend เรียก                         |
| [docs/INTERVIEW.md](docs/INTERVIEW.md)   | คลังคำถามเทคนิคพร้อมประเด็นที่คำตอบดีควรมี                            |
| [docs/LESSONS.md](docs/LESSONS.md)       | บันทึกปัญหาที่เจอและวิธีแก้ เขียนทุกวัน                                  |
| [docs/notes/](docs/notes/)               | บันทึกทบทวนรายวัน: โค้ดทำอะไร ผลการทดลอง และคำถามทบทวนตัวเอง       |

## ความคืบหน้า

| สัปดาห์ | หัวข้อ                                      | สถานะ |
| ----- | ----------------------------------------- | ----- |
| 0     | ตั้งโปรเจกต์ + mock API                      | ✅    |
| 1     | Server state (TanStack Query)             | ⬜    |
| 2     | ตาราง, virtualization, ฟอร์ม, client state | ⬜    |
| 3     | Performance, กราฟ, RBAC                   | ⬜    |
| 4     | Testing, debugging, design system, CI/CD  | ⬜    |

## กติกาที่ตั้งไว้กับตัวเอง

- ทำทีละ branch ทีละหัวข้อ และเปิด PR ให้ตัวเองรีวิวทุกครั้ง
- ทุกฟีเจอร์ต้องมีสถานะครบ 4 แบบ คือ loading, empty, error และ success
- ถ้าบอกว่า "เร็วขึ้น" ต้องมีตัวเลขก่อนและหลังประกอบเสมอ
- เขียน LESSONS.md ทุกวัน แม้มีแค่บรรทัดเดียว

## Decisions

| วันที่        | เรื่อง       | เลือก                | เหตุผล                                                                                                                                               | ตัวที่ไม่เลือก                                                                         |
| ---------- | ---------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 2026-12-14 | UI library | **MUI**             | ต่อกับ TanStack Table ที่เขียนเองได้ง่าย ทำให้ได้ฝึกตารางจริงในสัปดาห์ 2 · เห็นในประกาศรับสมัครงานบ่อย · ปรับ theme ต่อเป็น design system ได้ (สัปดาห์ 4)                  | Ant Design: ตารางสำเร็จรูปทำงานแทนเยอะเกินไป ทำให้ไม่ได้ฝึก TanStack Table               |
| 2026-12-14 | Router     | **TanStack Router** | search params แบบ type-safe และตรวจด้วย Zod ได้ เหมาะกับโจทย์ "เก็บฟิลเตอร์ไว้ใน URL" (สัปดาห์ 1 วัน 2) · ทำงานร่วมกับ TanStack Query ได้ดี (preload ผ่าน `loader`) | React Router: ใช้แพร่หลายกว่า แต่ search params เป็น string ต้อง parse และตรวจ type เอง |
| 2026-12-14 | Linter     | **oxlint**          | เป็นค่าเริ่มต้นของ template Vite ตอนนี้ และเร็วกว่ามาก                                                                                                       | ESLint: ระบบ plugin ใหญ่กว่า                                                        |
