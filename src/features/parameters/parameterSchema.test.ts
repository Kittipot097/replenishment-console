import { describe, expect, it } from 'vitest'
import { validateParameter } from '../../domain/replenishment'
import { NEW_PARAMETER, parameterSchema, toFormValues, type ParameterFormInput } from './parameterSchema'

const valid: ParameterFormInput = {
  minStock: '10',
  reorderPoint: '50',
  maxStock: '200',
  leadTimeDays: '7',
  safetyStockDays: '3',
  reviewCycle: 'WEEKLY',
}

/** error ของแต่ละช่อง (ข้อความแรก) · ช่องที่ผ่านไม่อยู่ใน object */
function fieldErrors(input: ParameterFormInput) {
  const r = parameterSchema.safeParse(input)
  if (r.success) return {}
  // ข้อความแรกของแต่ละช่อง (zodResolver ของ React Hook Form ก็ใช้ข้อความแรก)
  const errors: Record<string, string> = {}
  for (const i of r.error.issues) errors[String(i.path[0])] ??= i.message
  return errors
}

describe('parameterSchema: แต่ละช่อง', () => {
  it('ข้อความแปลงเป็นตัวเลข: รับจุลภาคและเว้นวรรค', () => {
    expect(parameterSchema.parse({ ...valid, maxStock: ' 1,200 ' })).toMatchObject({ maxStock: 1200 })
  })

  it.each([
    ['', 'กรอกสต๊อกขั้นต่ำ'],
    ['-1', 'กรอกเป็นจำนวนเต็ม ไม่ติดลบ'],
    ['2.5', 'กรอกเป็นจำนวนเต็ม ไม่ติดลบ'],
    ['1e3', 'กรอกเป็นจำนวนเต็ม ไม่ติดลบ'], // Number('1e3') = 1000 ถ้าไม่ตรวจรูปแบบก่อนจะผ่าน
    ['1234567890', 'ตัวเลขยาวเกินไป'],
  ])('minStock = %j → %s', (value, message) => {
    expect(fieldErrors({ ...valid, minStock: value }).minStock).toBe(message)
  })

  it('ขอบเขต: maxStock > 0 · leadTime 1–60 · safetyStock 0–30', () => {
    expect(fieldErrors({ ...valid, minStock: '0', reorderPoint: '0', maxStock: '0' }).maxStock).toBe('ต้องมากกว่า 0')
    expect(fieldErrors({ ...valid, leadTimeDays: '0' }).leadTimeDays).toBeDefined()
    expect(fieldErrors({ ...valid, leadTimeDays: '61' }).leadTimeDays).toBeDefined()
    expect(fieldErrors({ ...valid, leadTimeDays: '60', safetyStockDays: '30' })).toEqual({})
    expect(fieldErrors({ ...valid, safetyStockDays: '31' }).safetyStockDays).toBeDefined()
  })
})

describe('parameterSchema: กฎข้ามฟิลด์ min ≤ reorderPoint ≤ max', () => {
  it('reorderPoint น้อยกว่า min → error ที่ reorderPoint พร้อมบอกค่าที่ต้องไม่น้อยกว่า', () => {
    expect(fieldErrors({ ...valid, minStock: '60' })).toEqual({ reorderPoint: 'ต้องไม่น้อยกว่าสต๊อกขั้นต่ำ (60)' })
  })

  it('reorderPoint มากกว่า max → error ที่ maxStock (ตำแหน่งเดียวกับเซิร์ฟเวอร์)', () => {
    expect(fieldErrors({ ...valid, maxStock: '40' })).toEqual({ maxStock: 'ต้องไม่น้อยกว่าจุดสั่งซื้อ (50)' })
  })

  it('เท่ากันได้ทั้งสองฝั่ง', () => {
    expect(fieldErrors({ ...valid, minStock: '50', reorderPoint: '50', maxStock: '50' })).toEqual({})
  })

  it('มีช่องที่ยังผิดอยู่ → ยังไม่ตรวจกฎข้ามฟิลด์ (ไม่เตือนจากค่าที่กรอกไม่เสร็จ)', () => {
    expect(fieldErrors({ ...valid, minStock: '60', maxStock: '' })).toEqual({ maxStock: 'กรอกสต๊อกสูงสุด' })
  })
})

/**
 * ทุกข้อความ ไม่ใช่แค่ข้อความแรกของแต่ละช่อง
 * mutation test: ลบ `when` หรือ `abort` ออกแล้ว test ด้านบน (ที่ดูข้อความแรก) ยังผ่านหมด
 * เพราะข้อความที่เกินมาอยู่ "หลัง" ข้อความที่ถูก หรืออยู่ "อีกช่อง" ที่ test ไม่ได้ดู
 */
function allIssues(input: ParameterFormInput) {
  const r = parameterSchema.safeParse(input)
  return r.success ? [] : r.error.issues.map((i) => [i.path.join('.'), i.message])
}

describe('parameterSchema: ช่องที่ผิดไม่ลากข้อความอื่นมาด้วย', () => {
  it.each<[string, Partial<ParameterFormInput>, string[][]]>([
    // ไม่มี when: '9999999999' (ยาวเกิน ยังเป็นข้อความ) > 200 เป็นจริง → เตือนที่ maxStock ซึ่งกรอกถูกแล้ว
    ['reorderPoint ยาวเกิน', { reorderPoint: '9999999999' }, [['reorderPoint', 'ตัวเลขยาวเกินไป']]],
    ['minStock ยาวเกิน', { minStock: '1000000000' }, [['minStock', 'ตัวเลขยาวเกินไป']]],
    // ไม่มี when: 50 > '-5' → ข้อความที่สองซ้อนที่ช่องเดียวกัน
    ['maxStock ติดลบ', { maxStock: '-5' }, [['maxStock', 'กรอกเป็นจำนวนเต็ม ไม่ติดลบ']]],
    // ไม่มี abort: ช่องว่างได้ "กรอก…" + "กรอกเป็นจำนวนเต็ม…"
    ['minStock ว่าง', { minStock: '' }, [['minStock', 'กรอกสต๊อกขั้นต่ำ']]],
  ])('%s → ข้อความเดียว ที่ช่องนั้น', (_name, patch, expected) => {
    expect(allIssues({ ...valid, ...patch })).toEqual(expected)
  })
})

/**
 * ฟอร์มกับเซิร์ฟเวอร์ต้องตัดสินตรงกัน: ถ้าฟอร์มผ่านแต่เซิร์ฟเวอร์ไม่ผ่าน ผู้ใช้กดบันทึกแล้วเจอ error ที่ฟอร์มไม่เคยเตือน
 * ถ้าฟอร์มไม่ผ่านแต่เซิร์ฟเวอร์ผ่าน ผู้ใช้บันทึกค่าที่ถูกต้องไม่ได้
 * ลองทุกค่าผสมรอบๆ ขอบของแต่ละกฎ (5 × 5 × 5 × 4 × 4 = 2,000 กรณี) เทียบชื่อช่องที่ผิด
 */
describe('ฟอร์มกับ validateParameter ของเซิร์ฟเวอร์ตัดสินตรงกัน', () => {
  it('จำนวนเต็มรอบขอบทุกกฎ: ช่องที่ผิดตรงกันทุกกรณี', () => {
    const mismatches: string[] = []
    let cases = 0
    for (const minStock of [0, 1, 49, 50, 51])
      for (const reorderPoint of [0, 49, 50, 51, 200])
        for (const maxStock of [0, 1, 50, 199, 200])
          for (const leadTimeDays of [0, 1, 60, 61])
            for (const safetyStockDays of [0, 30, 31, 5]) {
              cases++
              const values = { minStock, reorderPoint, maxStock, leadTimeDays, safetyStockDays }
              const server = Object.keys(validateParameter(values)).sort()
              const client = Object.keys(
                fieldErrors({
                  minStock: String(minStock),
                  reorderPoint: String(reorderPoint),
                  maxStock: String(maxStock),
                  leadTimeDays: String(leadTimeDays),
                  safetyStockDays: String(safetyStockDays),
                  reviewCycle: 'DAILY',
                }),
              ).sort()
              // ต้องตรงกันทุกช่อง ยกเว้นกรณีเดียว: มีช่องที่ผิดกฎของตัวเองอยู่ ฟอร์มยังไม่ตรวจกฎข้ามฟิลด์ (test ข้างบน)
              // ส่วนเซิร์ฟเวอร์ตรวจทุกกฎพร้อมกัน → เซิร์ฟเวอร์มีได้เกินเฉพาะช่องของกฎข้ามฟิลด์
              const extra = server.filter((f) => !client.includes(f))
              const missing = client.filter((f) => !server.includes(f))
              const ok =
                missing.length === 0 &&
                (extra.length === 0 || (client.length > 0 && extra.every((f) => CROSS_FIELD.includes(f))))
              if (!ok) mismatches.push(`${JSON.stringify(values)} server=${server} client=${client}`)
            }
    expect(cases).toBe(2000)
    expect(mismatches).toEqual([])
  })

  it('ทุกค่าที่ฟอร์มยอมรับ เซิร์ฟเวอร์ยอมรับ · แต่เซิร์ฟเวอร์รับทศนิยม ฟอร์มไม่รับ (ฟอร์มเข้มกว่า)', () => {
    const decimal = { minStock: 1.5, reorderPoint: 2, maxStock: 10, leadTimeDays: 7, safetyStockDays: 3 }
    expect(validateParameter(decimal)).toEqual({})
    expect(fieldErrors({ ...valid, minStock: '1.5', reorderPoint: '2', maxStock: '10' }).minStock).toBeDefined()
  })
})

/** ช่องที่กฎข้ามฟิลด์ใส่ error (ทั้งฟอร์มและเซิร์ฟเวอร์) */
const CROSS_FIELD = ['reorderPoint', 'maxStock']

describe('toFormValues', () => {
  it('parameter ที่มีอยู่ → ข้อความในช่อง · ยังไม่มี → ค่าเริ่มต้นของรายการใหม่', () => {
    expect(
      toFormValues({
        sku: 'SKU-1',
        locationId: 'ST-001',
        minStock: 1,
        reorderPoint: 2,
        maxStock: 3,
        leadTimeDays: 4,
        safetyStockDays: 5,
        reviewCycle: 'DAILY',
        updatedBy: 'x',
        updatedAt: '2026-01-01T00:00:00Z',
        version: 2,
      }),
    ).toEqual({
      minStock: '1',
      reorderPoint: '2',
      maxStock: '3',
      leadTimeDays: '4',
      safetyStockDays: '5',
      reviewCycle: 'DAILY',
    })
    expect(toFormValues(null)).toBe(NEW_PARAMETER)
  })
})
