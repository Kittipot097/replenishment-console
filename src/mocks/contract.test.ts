// สัญญาของ API (สัปดาห์ 4 วัน 3) · กัน bug-3 ใน docs/debugging/
//
// ฝั่งแอปเชื่อ type ใน domain/types.ts (`onHand: number`) แต่ type ไม่ได้ตรวจอะไรตอนรันจริง
// ถ้าเซิร์ฟเวอร์เริ่มส่ง null มา แอปไม่ล้ม แต่แสดง "0" เงียบๆ (Intl.NumberFormat แสดง null เป็น 0)
// test นี้ไล่ใบเสนอ "ทุกใบ" ผ่าน API แล้วตรวจรูปร่างตาม docs/API.md · พังเมื่อไรบอกได้ว่าใบไหน ช่องไหน ได้ค่าอะไร
// (ทำกับ API จริงได้เหมือนกัน: รันกับ staging ก่อน deploy ฝั่งแอป)

import { describe, expect, it } from 'vitest'
import * as z from 'zod'
import { requiresReason } from '../domain/replenishment'
import { issueTokens } from './auth'

const BASE = globalThis.location?.origin ?? 'http://localhost'
const count = z.number().int().nonnegative()

const proposal = z.strictObject({
  id: z.string().regex(/^PRP-\d{6}$/),
  sku: z.string().regex(/^SKU-\d{6}$/),
  productName: z.string().min(1),
  category: z.string().min(1),
  locationId: z.string().min(1),
  onHand: count,
  onOrder: count,
  forecastDaily: z.number().nonnegative(),
  suggestedQty: count,
  finalQty: count.nullable(),
  status: z.enum(['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED']),
  reason: z.string().nullable(),
  createdAt: z.iso.datetime(),
  version: z.number().int().positive(),
})

const page = z.object({
  items: z.array(z.unknown()),
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
})

describe('สัญญาของ GET /api/proposals', () => {
  it('ทุกใบ (ทุกหน้า) มีรูปร่างตาม docs/API.md', async () => {
    const auth = { Authorization: `Bearer ${issueTokens('viewer').accessToken}` }
    const problems: string[] = []
    let total = Infinity
    let seen = 0
    for (let n = 1; seen < total; n++) {
      const res = await fetch(`${BASE}/api/proposals?page=${n}&pageSize=500`, { headers: auth })
      const body = page.parse(await res.json())
      total = body.total
      seen += body.items.length
      if (body.items.length === 0) break
      for (const item of body.items) {
        const result = proposal.safeParse(item)
        if (!result.success) {
          const id = (item as { id?: string }).id ?? '?'
          for (const issue of result.error.issues) problems.push(`${id}.${issue.path.join('.')}: ${issue.message}`)
          continue
        }
        // กฎที่ PATCH บังคับตอนรับ ต้องจริงกับข้อมูลที่ส่งออกด้วย (DOMAIN.md) · ไม่อย่างนั้นแก้ช่องอื่นแล้วโดนปฏิเสธเพราะค่าที่ไม่ได้กรอก
        const p = result.data
        if (p.finalQty !== null && requiresReason(p.suggestedQty, p.finalQty) && !p.reason)
          problems.push(`${p.id}.reason: finalQty ต่างจากที่แนะนำเกิน 30% แต่ไม่มีเหตุผล`)
      }
    }
    expect(seen).toBe(total)
    // แสดงแค่ 5 ข้อแรก + จำนวนทั้งหมด: พังทีละหลายพันใบ ข้อความยาวจนอ่านไม่ได้
    expect(problems.length === 0 ? [] : [...problems.slice(0, 5), `… รวม ${problems.length} ข้อ`]).toEqual([])
  })
})
