import { describe, expect, it } from 'vitest'
import { safeRedirect } from './redirect'

describe('safeRedirect', () => {
  it.each([
    ['/proposals', '/proposals'],
    ['/proposals?search=SKU-0001&page=2', '/proposals?search=SKU-0001&page=2'],
    ['/parameters/SKU-000001/ST-001#form', '/parameters/SKU-000001/ST-001#form'],
  ])('path ในแอป: %s → คงไว้', (input, expected) => {
    expect(safeRedirect(input)).toBe(expected)
  })

  // ทุกตัวขึ้นต้นด้วยอะไรที่ "ดูเหมือน" path แต่เบราว์เซอร์อ่านเป็นโดเมนอื่น หรือไม่ใช่ path เลย
  it.each([
    ['https://evil.example/login', 'URL เต็ม'],
    ['//evil.example', 'protocol-relative: ใช้ http/https ตามหน้าปัจจุบัน'],
    ['/\\evil.example', 'เบราว์เซอร์อ่าน \\ เป็น / → //evil.example'],
    ['/\t/evil.example', 'parser ตัด tab ทิ้ง → //evil.example'],
    ['/\n/evil.example', 'parser ตัดขึ้นบรรทัดทิ้ง'],
    ['javascript:alert(1)', 'ไม่ขึ้นต้นด้วย /'],
    ['proposals', 'relative: ขึ้นกับหน้าปัจจุบัน'],
    ['/login?redirect=/proposals', 'วนกลับหน้า login'],
    ['/..//evil.example', 'parser ตัด .. ออก เหลือ //evil.example'],
    ['', 'ว่าง'],
    [undefined, 'ไม่มีค่า'],
    [['/proposals'], 'ไม่ใช่ string (search param ที่ parse เป็น array)'],
  ] as [unknown, string][])('%j (%s) → fallback', (input, why) => {
    expect(safeRedirect(input), why).toBe('/')
    expect(safeRedirect(input, '/dashboard')).toBe('/dashboard')
  })

  it('ผลลัพธ์ทุกแบบอยู่ origin เดิมเสมอ (รวม %2F ที่ถูก encode ไว้)', () => {
    for (const input of ['/%2F%2Fevil.example', '/..//evil.example', '/./\\/evil.example', '/%5Cevil.example']) {
      const out = safeRedirect(input)
      expect(new URL(out, 'https://app.example').origin, `${input} → ${out}`).toBe('https://app.example')
    }
  })
})
