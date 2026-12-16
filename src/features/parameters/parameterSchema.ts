// สัปดาห์ 2 วัน 4: กฎของฟอร์ม replenishment parameter (Zod 4)
//
// ฟอร์มเก็บ "ข้อความที่พิมพ์" (string) ไม่ใช่ตัวเลข แล้วให้ schema แปลงเป็นตัวเลขตอนตรวจ:
//   input  (สิ่งที่อยู่ในช่อง)      { minStock: '1,200', ... }
//   output (สิ่งที่ส่งให้ API)       { minStock: 1200, ... }
// ทำไมไม่ใช้ <input type="number"> + valueAsNumber:
//   - ช่องว่างกลายเป็น NaN · "1,200" กลายเป็นค่าว่าง (เบราว์เซอร์ไม่รับจุลภาค) → ข้อความ error ไม่ตรงกับที่ผู้ใช้พิมพ์
//   - เลื่อนล้อเมาส์ผ่านช่องแล้วค่าเปลี่ยนเอง (Chrome) ซึ่งอันตรายกับตัวเลขสต๊อก
//   - isDirty เทียบ "ข้อความ" กับค่าเริ่มต้น ตรงกับที่ผู้ใช้เห็น
// แลกกับ: ต้องใช้ type 2 ตัว (z.input / z.output) ดู ParameterForm.tsx

import { z } from 'zod'
import type { ParameterValues } from '../../api/parameters'
import type { ReplenishmentParameter } from '../../domain/types'

export const PARAMETER_LABEL = {
  minStock: 'สต๊อกขั้นต่ำ (minStock)',
  reorderPoint: 'จุดสั่งซื้อ (reorderPoint)',
  maxStock: 'สต๊อกสูงสุด (maxStock)',
  leadTimeDays: 'ระยะเวลารอของ (วัน)',
  safetyStockDays: 'สต๊อกกันชน (วัน)',
  reviewCycle: 'รอบทบทวน',
} as const satisfies Record<keyof ParameterValues, string>

export const REVIEW_CYCLE_LABEL = { DAILY: 'ทุกวัน', WEEKLY: 'ทุกสัปดาห์' } as const

/**
 * จำนวนเต็มไม่ติดลบ รับจุลภาคคั่นหลักพัน ("1,200") และเว้นวรรคหน้าหลัง
 * จำนวนเต็มเท่านั้น: สต๊อกนับเป็นหน่วย และวันเป็นจำนวนเต็มอยู่แล้ว
 * (API รับทศนิยมสำหรับสต๊อก = ฟอร์มเข้มกว่า API · ทุกค่าที่ฟอร์มยอมรับ API ยอมรับด้วย ดู test)
 */
const wholeNumber = (label: string) =>
  z
    .string()
    .transform((s) => s.trim().replaceAll(',', ''))
    .pipe(
      z
        .string()
        // abort: ช่องว่างแล้วไม่ต้องตรวจรูปแบบต่อ (ไม่อย่างนั้นได้ 2 ข้อความ "กรอก…" + "กรอกเป็นจำนวนเต็ม…")
        .min(1, { message: `กรอก${label}`, abort: true })
        .regex(/^\d+$/, 'กรอกเป็นจำนวนเต็ม ไม่ติดลบ')
        // ไม่ให้เกิน 9 หลัก: Number() ของตัวเลขยาวมากเพี้ยนได้ และสต๊อกระดับนี้ไม่มีจริง
        .max(9, 'ตัวเลขยาวเกินไป')
        .transform(Number),
    )

export const parameterSchema = z
  .object({
    minStock: wholeNumber('สต๊อกขั้นต่ำ'),
    reorderPoint: wholeNumber('จุดสั่งซื้อ'),
    maxStock: wholeNumber('สต๊อกสูงสุด').pipe(z.number().min(1, 'ต้องมากกว่า 0')),
    leadTimeDays: wholeNumber('ระยะเวลารอของ').pipe(
      z.number().min(1, 'ต้องอยู่ระหว่าง 1–60 วัน').max(60, 'ต้องอยู่ระหว่าง 1–60 วัน'),
    ),
    safetyStockDays: wholeNumber('สต๊อกกันชน').pipe(z.number().max(30, 'ต้องอยู่ระหว่าง 0–30 วัน')),
    reviewCycle: z.enum(['DAILY', 'WEEKLY'], 'เลือกรอบทบทวน'),
  })
  // กฎข้ามฟิลด์: minStock ≤ reorderPoint ≤ maxStock
  .superRefine(
    (v, ctx) => {
      // error ไปอยู่ช่องไหน: ใช้ที่เดียวกับเซิร์ฟเวอร์ (validateParameter ใน domain/replenishment.ts)
      // ถ้าไม่ตรงกัน กฎเดียวกันจะแสดงคนละช่อง แล้วแต่ว่าใครตรวจเจอ
      if (v.reorderPoint < v.minStock) {
        ctx.addIssue({
          code: 'custom',
          path: ['reorderPoint'],
          message: `ต้องไม่น้อยกว่าสต๊อกขั้นต่ำ (${v.minStock.toLocaleString()})`,
        })
      }
      if (v.reorderPoint > v.maxStock) {
        ctx.addIssue({
          code: 'custom',
          path: ['maxStock'],
          message: `ต้องไม่น้อยกว่าจุดสั่งซื้อ (${v.reorderPoint.toLocaleString()})`,
        })
      }
    },
    {
      // ตรวจเมื่อทุกช่องผ่านกฎของตัวเองแล้วเท่านั้น
      // ค่าเริ่มต้นของ Zod 4: ข้ามเฉพาะเมื่อมี issue แบบ "abort" · ส่วน min/regex ของ string ไม่ abort
      // → ไม่ใส่ when แล้ว maxStock ว่าง: v.maxStock เป็น '' (ยังไม่แปลงเป็นตัวเลข) · 50 > '' เป็น true
      //   → เตือน "ต้องไม่น้อยกว่าจุดสั่งซื้อ" ที่ช่องที่ยังว่าง (test จับได้ ดู notes วันนี้)
      when: (payload) => payload.issues.length === 0,
    },
  )

/** ค่าในช่องของฟอร์ม (string ทั้งหมด ยกเว้นรอบทบทวน) */
export type ParameterFormInput = z.input<typeof parameterSchema>
/** ค่าที่ผ่านการตรวจแล้ว พร้อมส่ง API */
export type ParameterFormOutput = z.output<typeof parameterSchema>

// ตรวจตอน compile ว่า output ของฟอร์มส่งให้ API ได้พอดี (ถ้า ParameterValues เพิ่มฟิลด์ TypeScript จะฟ้องตรงนี้)
const _check: ParameterValues = {} as ParameterFormOutput
void _check

/** คู่ที่ยังไม่มี parameter: ค่าเริ่มต้นที่ผ่านกฎ (ให้ผู้ใช้แก้จากตรงนี้ แทนการเริ่มจากช่องว่างทั้งหมด) */
export const NEW_PARAMETER: ParameterFormInput = {
  minStock: '0',
  reorderPoint: '0',
  maxStock: '',
  leadTimeDays: '7',
  safetyStockDays: '3',
  reviewCycle: 'WEEKLY',
}

export function toFormValues(p: ReplenishmentParameter | null): ParameterFormInput {
  if (!p) return NEW_PARAMETER
  return {
    minStock: String(p.minStock),
    reorderPoint: String(p.reorderPoint),
    maxStock: String(p.maxStock),
    leadTimeDays: String(p.leadTimeDays),
    safetyStockDays: String(p.safetyStockDays),
    reviewCycle: p.reviewCycle,
  }
}
